import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), skill = join(here, "../skills/glass-ui-design"), require = createRequire(import.meta.url);
const G = require(join(skill, "assets/glass.js")), X = require(join(skill, "assets/glass-export.js")), css = readFileSync(join(skill, "assets/glass.css"), "utf8");
const cli = (...a) => spawnSync("node", [join(skill, "scripts/glass.mjs"), ...a], { encoding: "utf8" });

test("30 parameters, 7 looks, and looks use only known parameters", () => {
  assert.equal(Object.keys(G.DEFAULTS).length, 30);
  assert.equal(Object.keys(G.LOOKS).length, 7);
  for (const l of Object.values(G.LOOKS)) for (const k of Object.keys(l)) assert.ok(k in G.DEFAULTS, k);
});
test("the dial is literal and monotonic", () => {
  for (let t = 0; t <= 100; t++) assert.ok(Math.abs(G.material(t).fill - (1 - t / 100)) < 1e-9);
  assert.equal(G.material(100).blur, 0);
  assert.equal(G.material(150).transparency, 100);
  assert.equal(G.material(-5).transparency, 0);
});
test("CSS looks match engine looks", () => {
  for (const [name, l] of Object.entries(G.LOOKS)) {
    const rule = new RegExp(`\\.glass-${name}, \\[data-glass="${name}"\\]\\s*\\{([^}]*)\\}`).exec(css)?.[1];
    assert.ok(rule, name);
    const v = (p) => +new RegExp(`--glass-${p}:\\s*(-?[\\d.]+)`).exec(rule)[1];
    assert.deepEqual([v("transparency"), v("frost"), v("light-angle")], [l.transparency, l.frost, l.lightAngle], name);
  }
});
test("amount classes come after looks, so they win", () => assert.ok(css.indexOf(".glass-40 ") > css.indexOf(".glass-neon,")));
test("every class used in the docs exists", () => {
  const known = new Set([...css.matchAll(/\.(glass[\w-]*)/g)].map((m) => m[1]));
  const own = new Set(["glass-canvas"]);
  for (const f of ["SKILL.md", ...readdirSync(join(skill, "references")).map((n) => "references/" + n)]) {
    const text = readFileSync(join(skill, f), "utf8");
    for (const m of text.matchAll(/class(?:Name)?="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (/^glass(-|$)/.test(c)) assert.ok(known.has(c) || own.has(c), `${f}: ${c}`);
  }
});
test("links and files named in the docs exist", () => {
  for (const f of ["SKILL.md", ...readdirSync(join(skill, "references")).map((n) => "references/" + n)]) {
    const text = readFileSync(join(skill, f), "utf8"), base = dirname(join(skill, f));
    for (const m of text.matchAll(/\]\((?!https?:|#)([^)#]+)/g)) assert.ok(existsSync(join(base, m[1])), `${f} → ${m[1]}`);
    for (const m of text.matchAll(/`((?:assets|scripts)\/[\w./-]+\.\w+)`/g)) assert.ok(existsSync(join(skill, m[1])), `${f} → ${m[1]}`);
  }
});
test("skill metadata fits both Claude Code and Codex", () => {
  const text = readFileSync(join(skill, "SKILL.md"), "utf8"), name = /^name: (.+)$/m.exec(text)[1], description = /^description: (.+)$/m.exec(text)[1];
  assert.equal(name, "glass-ui-design");
  assert.ok(description.length <= 1024, `${description.length}`);
  assert.ok(!/[<>]/.test(description) && !/: /.test(description));
  assert.ok(text.split("\n").length < 500);
});
test("every exporter writes the requested transparency", () => {
  for (const t of X.targets) {
    const out = X.make(t, { look: "frosted", transparency: 60, frost: 64, tint: "#ffffff", radius: 20 });
    assert.ok(out.length > 80 && !/undefined|NaN|\[object/.test(out), `${t}\n${out}`);
    assert.match(out, /0\.4f?\b|40000|\b60\b|\/40\b|#ffffff66|0\.6f?\b|liquidGlass/, t);
  }
  JSON.parse(X.make("tokens", {}));
  JSON.parse(X.make("tauri", {}));
  assert.throws(() => X.make("nope", {}), /Unknown target/);
});
test("published legibility limits are right", () => {
  const max = (tint, ink, ratio) => JSON.parse(cli("contrast", "--transparency", "10", "--tint", tint, "--ink", ink, "--ratio", String(ratio), "--json").stdout).maxTransparency;
  assert.deepEqual([3, 4.5, 7].map((r) => Math.floor(max("#0e1118", "#ffffff", r))), [55, 42, 30]);
  assert.deepEqual([3, 4.5, 7].map((r) => Math.floor(max("#ffffff", "#0b0d12", r))), [63, 52, 39]);
  assert.equal(cli("contrast", "--transparency", "60").status, 1);
  assert.equal(cli("contrast", "--transparency", "40").status, 0);
});
test("audit finds each planted mistake and accepts the library", () => {
  const r = JSON.parse(cli("audit", join(here, "fixtures/bad.html"), "--json").stdout), rules = new Set(r.found.map((f) => f.rule));
  for (const x of ["contrast", "blur-cost", "animated-blur", "opacity", "svg-filter", "prefix", "focus", "icon-name", "semantics"]) assert.ok(rules.has(x), x);
  const good = cli("audit", join(here, "../examples"));
  assert.equal(good.status, 0, good.stdout);
});
test("plan sorts surfaces by role and skips hover rules and gradients", () => {
  const p = JSON.parse(cli("plan", join(here, "fixtures/app.css"), "--json").stdout), by = Object.fromEntries(p.map((x) => [x.what, x]));
  assert.deepEqual(Object.keys(by), [".navbar", ".card", ".modal", ".data-table"]);
  assert.equal(by[".navbar"].role, "navigation");
  assert.equal(by[".modal"].role, "overlay");
  assert.equal(by[".data-table"].use, "keep solid");
});
test("bad input gives a clear message, not a stack trace", () => {
  for (const a of [["export", "nope"], ["nonsense"], ["export", "css", "--look", "nope"], ["audit", "/does/not/exist"]]) { const r = cli(...a); assert.equal(r.status, 2, a.join(" ")); assert.ok(!/\n\s+at /.test(r.stderr), r.stderr); }
});
