#!/usr/bin/env node
// Glass toolbox: looks, exports, contrast maths, project audit and conversion plan. No npm packages, Node 18+.
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
const require = createRequire(import.meta.url);
const GlassUI = require("../assets/glass.js"), GlassExport = require("../assets/glass-export.js");

const HELP = `glass.mjs <command> [options]

  new <card | button | nav | toggle | body>   one finished page in one file: open it, change it, copy from it
      --look fluted --transparency 60 --background photo.jpg --text "Hello" --out glass.html
      body: --shape disc|pill|sphere|drop|lens|stream|melt|fill --mode calm|liquid|rainbow
  looks                         list the built-in looks
  export <target | all>         code for one platform
      --look studio --transparency 0-100 --frost 0-100 --tint "#fff" --ink "#000" --radius 24
      targets: ${GlassExport.targets.join(", ")}
  contrast                      is text readable on this glass?
      --transparency 60 --tint "#0e1118" --ink "#ffffff" [--backdrop "#a1b2c3,#ffffff"] [--ratio 4.5]
  audit <path> [--json]         find glass mistakes in CSS, HTML, JSX, Vue and Svelte (exit code 1 on errors)
  plan <path> [--json]          list solid surfaces that could become glass, with a suggested look`;

/* ───────── contrast ───────── */
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratioOf = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const over = (top, alpha, under) => top.map((v, i) => v * alpha + under[i] * (1 - alpha));
/** Lowest contrast across backdrops. Black and white bound every possible backdrop. */
const worst = (ink, tint, fill, backs = [[0, 0, 0], [1, 1, 1]]) => Math.min(...backs.map((b) => ratioOf(ink, over(tint, fill, b))));
function neededFill(ink, tint, target, backs) {
  if (worst(ink, tint, 1, backs) < target) return null;
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; worst(ink, tint, mid, backs) >= target ? (hi = mid) : (lo = mid); }
  return hi;
}

/* ───────── reading stylesheets ───────── */
const NAMED = { white: [1, 1, 1], black: [0, 0, 0] };
function color(value) {
  const s = value.trim().toLowerCase();
  if (NAMED[s]) return { rgb: NAMED[s], a: 1 };
  let m = /^#([0-9a-f]{3,8})$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = h.replace(/./g, "$&$&");
    if (h.length !== 6 && h.length !== 8) return null;
    return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
  }
  m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3 || p.some((v) => /[a-z(]/.test(v))) return null;
    const alpha = p[3] === undefined ? 1 : p[3].endsWith("%") ? parseFloat(p[3]) / 100 : +p[3];
    return { rgb: p.slice(0, 3).map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : +v / 255)), a: alpha };
  }
  return null;
}
function rules(css, offset = 0) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")), out = [], stack = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{") { stack.push({ selector: text.slice(start, i).split(";").pop().trim(), from: i + 1, own: "" }); start = i + 1; }
    else if (text[i] === "}") {
      const r = stack.pop();
      if (!r) { start = i + 1; continue; }
      r.own += text.slice(start, i);
      const decl = {};
      for (const d of r.own.split(";")) { const k = d.indexOf(":"); if (k > 0) decl[d.slice(0, k).trim().toLowerCase()] = d.slice(k + 1).replace(/!important/, "").trim(); }
      if (r.selector && !r.selector.startsWith("@")) out.push({ selector: r.selector.replace(/\s+/g, " "), decl, line: offset + text.slice(0, r.from).split("\n").length, context: stack.map((s) => s.selector).filter((s) => s.startsWith("@")) });
      start = i + 1;
      if (stack.length) stack[stack.length - 1].own += "";
    } else if (text[i] === ";" && stack.length) { stack[stack.length - 1].own += text.slice(start, i + 1); start = i + 1; }
  }
  return out;
}
const SKIP = new Set(["node_modules", "dist", "build", "out", "coverage", "vendor", "Pods", ".git", ".next", ".nuxt", ".svelte-kit", ".turbo", "target"]);
const STYLE = new Set([".css", ".scss", ".less", ".pcss"]), MARKUP = new Set([".html", ".htm", ".vue", ".svelte", ".astro", ".jsx", ".tsx", ".js", ".ts"]);
function files(path) {
  if (statSync(path).isFile()) return [path];
  return readdirSync(path, { withFileTypes: true }).flatMap((e) => {
    if (SKIP.has(e.name) || (e.name.startsWith(".") && e.isDirectory())) return [];
    const p = join(path, e.name);
    if (e.isDirectory()) return files(p);
    const x = extname(e.name);
    return (STYLE.has(x) || MARKUP.has(x)) && !/\.min\.|\.d\.ts$|\.test\.|\.spec\./.test(e.name) && statSync(p).size < 1.5e6 ? [p] : [];
  });
}
function load(path) {
  const root = resolve(path);
  return files(root).map((file) => {
    const text = readFileSync(file, "utf8"), x = extname(file);
    const list = STYLE.has(x) ? rules(text) : [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].flatMap((m) => rules(m[1], text.slice(0, m.index).split("\n").length - 1));
    return { file: relative(process.cwd(), file) || file, text, rules: list, markup: MARKUP.has(x), library: /glass-ui-design · glass/.test(text.slice(0, 200)) };
  });
}
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

/* ───────── audit ───────── */
function audit(path) {
  const all = load(path), mine = all.filter((f) => !f.library), found = [];
  const add = (level, file, line, rule, message, fix) => found.push({ level, file, line, rule, message, fix });
  const everything = all.map((f) => f.text).join("\n");
  const usesLibrary = all.some((f) => f.library) || /glass\.css/.test(everything);
  let glassRules = 0;
  for (const f of mine) {
    for (const r of f.rules) {
      const d = r.decl, bf = d["backdrop-filter"] || d["-webkit-backdrop-filter"];
      if (!bf || /^none\b/.test(bf)) {
        if (/^(none|0)$/.test(d.outline || "") && /:focus(?!-visible)/.test(r.selector)) add("error", f.file, r.line, "focus", `${r.selector} removes the focus outline`, "Style :focus-visible with a two-tone ring instead");
        continue;
      }
      glassRules++;
      if (d["backdrop-filter"] && !d["-webkit-backdrop-filter"]) add("warn", f.file, r.line, "prefix", `${r.selector} has no -webkit-backdrop-filter`, "Add the prefixed line for Safari 17 and older");
      if (/url\(/.test(bf)) add("error", f.file, r.line, "svg-filter", `${r.selector} puts url() in backdrop-filter`, "WebKit then drops the whole filter. Let glass.js add it in Chromium only");
      const blur = /blur\(\s*([\d.]+)(px|rem)/.exec(bf);
      if (blur && blur[1] * (blur[2] === "rem" ? 16 : 1) > 40) add("warn", f.file, r.line, "blur-cost", `${r.selector} blurs ${blur[1]}${blur[2]}`, "Above about 40px the look barely changes but the cost keeps rising");
      if (/\ball\b|backdrop-filter/.test(d.transition || "")) add("warn", f.file, r.line, "animated-blur", `${r.selector} animates backdrop-filter`, "Animate transform, opacity of a sibling layer, or --glass-transparency on small elements");
      if (d.opacity && +d.opacity < 1) add("warn", f.file, r.line, "opacity", `${r.selector} uses opacity ${d.opacity}`, "This fades the text as well. Lower the fill alpha instead");
      const bg = color(d["background-color"] || d.background || ""), ink = color(d.color || "");
      if (bg && ink) {
        const c = worst(ink.rgb, bg.rgb, bg.a);
        if (c < 4.5) {
          const need = neededFill(ink.rgb, bg.rgb, 4.5);
          add("error", f.file, r.line, "contrast", `${r.selector}: text can drop to ${c.toFixed(1)}:1 on an unlucky backdrop`, need === null ? "These two colours never reach 4.5:1. Change the text colour" : `Raise the fill alpha from ${bg.a} to ${(Math.ceil(need * 100) / 100).toFixed(2)}, or put the text on a .glass-legible backing`);
        }
      }
    }
    if (f.markup) {
      for (const m of f.text.matchAll(/<(button|a)\b[^>]*glass-icon-btn[^>]*>/g)) if (!/aria-label|aria-labelledby|title=/.test(m[0])) add("error", f.file, lineOf(f.text, m.index), "icon-name", "Icon button without a name", 'Add aria-label="…"');
      for (const m of f.text.matchAll(/<(div|span)\b[^>]*\bglass-(btn|toggle)\b[^>]*>/g)) add("error", f.file, lineOf(f.text, m.index), "semantics", `<${m[1]}> used as a control`, "Use <button>, or <a href> for navigation");
      for (const m of f.text.matchAll(/backdrop-blur(?:-[\w[\].]+)?/g)) { glassRules++; const l = f.text.slice(f.text.lastIndexOf("\n", m.index) + 1, f.text.indexOf("\n", m.index)); if (/\btransition-all\b/.test(l)) add("warn", f.file, lineOf(f.text, m.index), "animated-blur", "transition-all on a blurred element", "Use transition-transform or transition-colors"); }
    }
  }
  const any = mine[0]?.file || path;
  if (glassRules && !usesLibrary) {
    if (!/prefers-reduced-transparency/.test(everything)) add("error", any, 1, "reduced-transparency", "No prefers-reduced-transparency rule in this project", "Give every glass surface a solid version for people who ask for one");
    if (!/prefers-contrast|contrast-more/.test(everything)) add("warn", any, 1, "more-contrast", "No prefers-contrast rule in this project", "Use a solid fill and a visible border when more contrast is requested");
  }
  if (glassRules > 12) add("warn", any, 1, "restraint", `${glassRules} glass declarations`, "Glass marks what floats. Keep page content solid and reserve glass for navigation, controls and overlays");
  return { files: mine.length, glassRules, usesLibrary, found: found.sort((a, b) => (a.level > b.level) - (a.level < b.level) || a.file.localeCompare(b.file) || a.line - b.line) };
}

/* ───────── plan ───────── */
const ROLES = [
  [/\b(modal|dialog|sheet|drawer|lightbox)/i, "overlay", "glass glass-panel glass-reading", "Floats above everything; text heavy, so keep it dense"],
  [/\b(dropdown|popover|menu|tooltip|combobox|autocomplete|select-content)/i, "floating", "glass glass-menu glass-reading", "Short-lived layer over unknown content"],
  [/\b(toast|snackbar|notification|alert)/i, "floating", "glass glass-toast glass-frosted", "Short text over unknown content"],
  [/\b(tab-?bar|bottom-?nav|dock)/i, "navigation", "glass glass-nav glass-nav-tabbar glass-frosted", "Content scrolls beneath it"],
  [/\b(nav|navbar|header|topbar|app-?bar|toolbar|title-?bar)/i, "navigation", "glass glass-nav glass-nav-header glass-frosted", "Content scrolls beneath it"],
  [/\b(sidebar|side-?nav|rail|aside)/i, "navigation", "glass glass-sidebar glass-frosted", "Works when something colourful lies behind it"],
  [/\b(btn|button|fab|cta)/i, "control", "glass glass-btn glass-studio", "Only over imagery; on a plain page keep one solid primary button"],
  [/\b(input|search|field|textarea|select)/i, "control", "glass glass-input glass-frosted", "Placeholder needs 4.5:1 as well"],
  [/\b(switch|toggle|chip|badge|tag|pill|segmented)/i, "control", "glass glass-badge glass-55", "Small and short, can be clearer"],
  [/\b(player|controls|hud|overlay|caption)/i, "over media", "glass glass-panel glass-clear", "Sits on image, video or a game scene"],
  [/\b(card|tile|panel|widget|box|stat)/i, "content", "glass glass-card glass-reading", "Only if the page has a backdrop worth showing; otherwise leave solid"],
  [/\b(table|article|prose|content|body|main|page|form|code|editor)/i, "content", "keep solid", "Long reading or data entry: glass costs legibility and adds nothing"],
];
function plan(path) {
  const list = [];
  for (const f of load(path)) {
    if (f.library) continue;
    for (const r of f.rules) {
      if (/::|:hover|:focus|:active|^\d|^from$|^to$/.test(r.selector)) continue;
      const d = r.decl, bg = color(d["background-color"] || d.background || ""), varBg = /^var\(/.test(d["background-color"] || d.background || "");
      if (!(bg && bg.a > 0.9) && !varBg) continue;
      const lifted = d["border-radius"] || d["box-shadow"] || /fixed|sticky|absolute/.test(d.position || "");
      const role = ROLES.find(([re]) => re.test(r.selector.replace(/[.#]/g, " ")));
      if (!role && !lifted) continue;
      list.push({ file: f.file, line: r.line, what: r.selector, role: role?.[1] || "unknown", use: role?.[2] || "decide by role", why: role?.[3] || "Lifted surface without a telling name" });
    }
    if (f.markup) for (const m of f.text.matchAll(/class(?:Name)?=["'`{]+([^"'`]*\bbg-(?:white|black|[a-z]+-\d{2,3}|background|card|popover)\b[^"'`]*)/g)) {
      if (!/\b(rounded|shadow|fixed|sticky|absolute)/.test(m[1])) continue;
      const near = f.text.slice(Math.max(0, m.index - 160), m.index + m[0].length), tag = /<([A-Za-z][\w.]*)[^<]*$/.exec(near)?.[1] || "";
      const role = ROLES.find(([re]) => re.test(`${tag} ${m[1]}`.replace(/([a-z])([A-Z])/g, "$1 $2")));
      list.push({ file: f.file, line: lineOf(f.text, m.index), what: `<${tag}> ${m[1].trim().slice(0, 60)}`, role: role?.[1] || "unknown", use: role?.[2] || "decide by role", why: role?.[3] || "Lifted surface without a telling name" });
    }
  }
  return list;
}

/* ───────── new: a finished page ───────── */
const PARTS = {
  card: (a, t) => `<article class="glass glass-card" ${a} style="max-width:360px"><h2 style="margin:0 0 8px">${t || "Glass card"}</h2><p style="margin:0" class="glass-legible">Text stays readable on its own backing.</p></article>`,
  button: (a, t) => `<button class="glass glass-btn" ${a}>${t || "Get started"}</button>`,
  nav: (a, t) => `<nav class="glass glass-nav glass-nav-tube" ${a} aria-label="Main">${(t || "Home,Work,About").split(",").map((x, i) => `<a href="#${i + 1}"${i ? "" : ' aria-current="page"'}>${x.trim()}</a>`).join("")}</nav>`,
  toggle: (a, t) => `<button class="glass glass-toggle" aria-pressed="true" ${a}>${t || "On Air"}</button>`,
};
function page(kind, o) {
  if (kind !== "body" && !PARTS[kind]) throw new Error(`Name a part: ${[...Object.keys(PARTS), "body"].join(", ")}`);
  const L = GlassUI.resolve(o.look), asset = (f) => readFileSync(new URL(`../assets/${f}`, import.meta.url), "utf8"), safe = (s) => s && s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const { SHAPES, MODES } = require("../assets/glass3d.js");
  if (!SHAPES.includes(o.shape) || !MODES.includes(o.mode)) throw new Error(`Use --shape ${SHAPES.join(", ")} and --mode ${MODES.join(", ")}`);
  const js = kind === "body" ? "glass3d.js" : "glass.js", t = o.transparency === undefined ? null : GlassUI.material(+o.transparency);
  const picture = o.background && (/^(https?|data):/.test(o.background) ? o.background : `data:image/${extname(o.background).slice(1).replace("jpg", "jpeg").replace("svg", "svg+xml")};base64,${readFileSync(o.background).toString("base64")}`);
  const back = picture ? `<img id="back" src="${safe(picture)}" alt=""${/^http/.test(picture) ? ' crossorigin="anonymous"' : ""}>` : `<canvas id="back" width="1600" height="1000"></canvas>`;
  const attrs = `data-glass="${o.look}"${t ? ` style="--glass-transparency:${t.transparency};--glass-frost:${Math.round(t.frost)}"` : ""}`;
  const part = kind === "body" ? '<canvas id="body" style="position:absolute;inset:0;width:100%;height:100%"></canvas>' : PARTS[kind](attrs, safe(o.text)).replace(/style="([^"]*)" style="/, 'style="$1;');
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Glass ${kind}</title>
<style>
${asset("glass.css")}
body { margin: 0; font: 17px/1.5 system-ui, sans-serif; color-scheme: ${rgbLum(L.tint) > 0.5 ? "light" : "dark"}; }
#scene { position: relative; min-height: 100vh; display: grid; place-items: center; }
#back { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
</style>
<main id="scene">${back}
  ${part}
</main>
<script>${asset(js)}</script>${picture ? "" : `\n<script>${asset("backdrops.js")}</script>`}
<script>
const back = document.getElementById("back");
${picture ? "" : 'BACKDROPS.silk(back.getContext("2d"), back.width, back.height, 1);\n'}${kind === "body"
    ? `new Glass3D(document.getElementById("body"), ${JSON.stringify({ shape: o.shape, mode: o.mode, ...(t && { transparency: t.transparency }) })}).set({ background: back }).start();`
    : 'GlassUI.stage("#scene", { background: back });\nGlassUI.nav(); GlassUI.toggles();'}
</script>
</html>
`;
}
const rgbLum = (c) => lum(GlassUI.rgb(c));

/* ───────── command line ───────── */
const { values: o, positionals: [command, arg] } = parseArgs({ allowPositionals: true, options: {
  look: { type: "string", default: "studio" }, transparency: { type: "string" }, frost: { type: "string" }, tint: { type: "string" }, ink: { type: "string" }, radius: { type: "string", default: "24" },
  background: { type: "string" }, text: { type: "string" }, shape: { type: "string", default: "disc" }, mode: { type: "string", default: "calm" }, out: { type: "string", default: "glass.html" },
  backdrop: { type: "string" }, ratio: { type: "string", default: "4.5" }, json: { type: "boolean", default: false }, help: { type: "boolean", default: false } } });
const num = (v) => (v === undefined ? undefined : +v);
const die = (m) => { console.error(m); process.exit(2); };
try {
  if (o.help || !command) console.log(HELP);
  else if (command === "new") {
    if (existsSync(o.out)) die(`${o.out} exists already. Choose another name with --out`);
    writeFileSync(o.out, page(arg, o));
    console.log(`${o.out} is ready: open it in a browser.`);
  } else if (command === "looks") {
    for (const [name, l] of Object.entries(GlassUI.LOOKS)) { const m = GlassUI.material(l.transparency, l.frost); console.log(`${name.padEnd(10)} transparency ${String(l.transparency).padStart(3)}%   blur ${m.blur.toFixed(1).padStart(4)}px   refraction ${String(l.refraction).padStart(3)}   dispersion ${String(l.dispersion).padStart(3)}${l.texture ? `   surface ${l.texture}` : ""}${l.iridescence ? `   colour film ${l.film} nm` : ""}`); }
    console.log(`\nsurfaces   ${GlassUI.TEXTURES.join(", ")}\nedges      ${GlassUI.PROFILES.join(", ")}\nsubstances ${Object.keys(GlassUI.SUBSTANCES).join(", ")}`);
  } else if (command === "export") {
    if (!arg) die("Name a target, or use: export all");
    const options = { look: o.look, transparency: num(o.transparency), frost: num(o.frost), tint: o.tint, ink: o.ink, radius: num(o.radius) };
    // a new transparency without a frost value means: derive the frost again
    if (options.transparency !== undefined && options.frost === undefined) options.frost = GlassUI.material(options.transparency).frost;
    for (const t of arg === "all" ? GlassExport.targets : [arg]) { if (arg === "all") console.log(`\n── ${GlassExport.label(t)} ──`); console.log(GlassExport.make(t, options)); }
  } else if (command === "contrast") {
    const g = GlassExport.define({ look: o.look, transparency: num(o.transparency), tint: o.tint, ink: o.ink }), ink = GlassUI.rgb(g.ink), tint = GlassUI.rgb(g.tint), target = +o.ratio;
    const backs = o.backdrop ? o.backdrop.split(",").map((c) => GlassUI.rgb(c.trim())) : undefined;
    const now = worst(ink, tint, g.m.fill, backs), need = neededFill(ink, tint, target, backs), max = need === null ? null : Math.floor((1 - need) * 1000) / 10;
    const result = { ink: g.ink, tint: g.tint, transparency: g.m.transparency, backdrop: o.backdrop || "any", worstContrast: +now.toFixed(2), target, passes: now >= target, maxTransparency: max };
    if (o.json) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(`${g.ink} on ${g.tint} glass at ${g.m.transparency}% transparency, ${o.backdrop ? "backdrop " + o.backdrop : "any backdrop"}`);
      console.log(`lowest contrast ${result.worstContrast}:1, target ${target}:1  →  ${result.passes ? "passes" : "FAILS"}`);
      console.log(max === null ? "No transparency reaches the target: ink and tint are too close." : `highest transparency that still passes: ${max}%`);
    }
    process.exitCode = result.passes ? 0 : 1;
  } else if (command === "audit") {
    const r = audit(arg || "."), errors = r.found.filter((f) => f.level === "error").length;
    if (o.json) console.log(JSON.stringify(r, null, 2));
    else {
      for (const f of r.found) console.log(`${f.level === "error" ? "✖" : "△"} ${f.file}:${f.line}  [${f.rule}] ${f.message}\n    ${f.fix}`);
      console.log(`${r.found.length ? "\n" : ""}${r.files} files, ${r.glassRules} glass declarations: ${errors} errors, ${r.found.length - errors} warnings`);
    }
    process.exitCode = errors ? 1 : 0;
  } else if (command === "plan") {
    const list = plan(arg || ".");
    if (o.json) console.log(JSON.stringify(list, null, 2));
    else { for (const p of list) console.log(`${p.role.padEnd(11)} ${p.file}:${p.line}  ${p.what}\n            → ${p.use}\n              ${p.why}`); console.log(`\n${list.length} solid surfaces. Convert navigation and floating layers first; content last, if at all.`); }
  } else die(`Unknown command "${command}"\n\n${HELP}`);
} catch (e) { die(e.message); }
