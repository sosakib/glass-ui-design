#!/usr/bin/env node
// Record any page to PNG, MP4, ProRes 4444 with alpha, WebM with alpha, GIF or WebP. Frame-exact, no npm packages.
// Needs Node 22+, a Chromium browser, and ffmpeg for everything except PNG.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const HELP = `render.mjs <page.html | url> --out <file> [options]

  --out file        .png .jpg .mp4 .mov (ProRes 4444) .webm .gif .webp   default out.png
  --w --h           size in CSS px                                     default 1280 720
  --scale           pixel density                                      default 1
  --fps             frames per second                                  default 60
  --seconds         clip length; default window.duration, else 5
  --at 1.5          time of a still in seconds; several: --at 0,1.5,3
  --alpha           transparent background (.png .mov .webm .webp)
  --query a=1&b=2   appended to the page address
  --selector css    crop to one element
  --wait ms         extra settling time before the first frame          default 300
  --browser path    Chrome, Chromium, Edge or Brave

How time works: if the page defines window.renderAt(seconds), it is awaited for every frame.
Otherwise every CSS and Web Animation on the page is paused and set to that time.`;

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: {
  out: { type: "string", default: "out.png" }, w: { type: "string", default: "1280" }, h: { type: "string", default: "720" }, scale: { type: "string", default: "1" },
  fps: { type: "string", default: "60" }, seconds: { type: "string" }, at: { type: "string" }, alpha: { type: "boolean", default: false }, query: { type: "string" },
  selector: { type: "string" }, wait: { type: "string", default: "300" }, browser: { type: "string" }, help: { type: "boolean", default: false },
} });
if (o.help || !positionals[0]) { console.log(HELP); process.exit(o.help ? 0 : 1); }

const W = +o.w, H = +o.h, fps = +o.fps, scale = +o.scale, out = resolve(o.out), kind = extname(out).slice(1).toLowerCase();
const STILL = ["png", "jpg", "jpeg"], MOVING = {
  mp4: ["-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart"],
  mov: ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0"],
  webm: ["-c:v", "libvpx-vp9", "-crf", "24", "-b:v", "0", "-pix_fmt", o.alpha ? "yuva420p" : "yuv420p"],
  gif: ["-vf", "split[a][b];[a]palettegen=max_colors=200:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a", "-loop", "0"],
  webp: ["-c:v", "libwebp", "-quality", "78", "-compression_level", "4", "-loop", "0"],
};
const still = STILL.includes(kind);
if (!still && !MOVING[kind]) fail(`Unknown output type ".${kind}". Use ${[...STILL, ...Object.keys(MOVING)].join(", ")}`);
if (o.alpha && ["jpg", "jpeg", "mp4", "gif"].includes(kind)) fail(`.${kind} cannot store transparency. Use .png, .mov, .webm or .webp`);

function fail(message) { console.error(message); process.exit(1); }

function findBrowser() {
  const list = [o.browser, process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"];
  return list.find((p) => p && existsSync(p)) || fail("No Chromium browser found. Pass --browser /path/to/chrome");
}

const profile = mkdtempSync(join(tmpdir(), "glass-render-"));
const chrome = spawn(findBrowser(), ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--hide-scrollbars",
  "--disable-extensions", "--disable-component-update", "--disable-background-networking", "--disable-sync", "--disable-breakpad",
  "--allow-file-access-from-files", "--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : []), "--force-color-profile=srgb", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Windows keeps the profile locked until the browser's child processes are gone too, so end the whole tree.
process.on("exit", () => {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(chrome.pid), "/t", "/f"], { stdio: "ignore" });
  else chrome.kill();
  for (let i = 0; i < 100 && existsSync(profile); i++) try { rmSync(profile, { recursive: true, force: true }); } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); }
  if (existsSync(profile)) console.error(`Could not delete ${profile}`);
});
process.on("SIGINT", () => process.exit(130));

async function connect() {
  const file = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 200 && !existsSync(file); i++) await sleep(50);
  if (!existsSync(file)) fail("The browser did not start");
  await sleep(50);
  const port = readFileSync(file, "utf8").split("\n")[0];
  const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const ws = new WebSocket(pages.find((p) => p.type === "page").webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  const open = new Map(), listeners = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const p = open.get(d.id); open.delete(d.id); d.error ? p.no(new Error(d.error.message)) : p.ok(d.result); }
    else listeners.get(d.method)?.(d.params);
  };
  return { send: (method, params = {}) => new Promise((ok, no) => { open.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); }), on: (e, f) => listeners.set(e, f), close: () => ws.close() };
}

const page = await connect();
const run = async (expression) => {
  const r = await page.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) fail(`Page error: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
  return r.result.value;
};
await page.send("Page.enable");
await page.send("Runtime.enable");
page.on("Runtime.exceptionThrown", (e) => console.error("page:", e.exceptionDetails.exception?.description || e.exceptionDetails.text));
page.on("Runtime.consoleAPICalled", (e) => { if (["error", "warning", "log"].includes(e.type)) console.error(`page ${e.type}:`, ...e.args.map((a) => a.value ?? a.description)); });
// the recording shows the glass, whatever transparency and motion settings this computer has
await page.send("Emulation.setEmulatedMedia", { features: ["prefers-reduced-transparency", "prefers-reduced-motion"].map((name) => ({ name, value: "no-preference" })) });
await page.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: scale, mobile: false });
if (o.alpha) await page.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });

const target = positionals[0];
let url = /^https?:|^file:/.test(target) ? target : pathToFileURL(resolve(target)).href;
if (o.query) url += (url.includes("?") ? "&" : "?") + o.query;
const loaded = new Promise((r) => page.on("Page.loadEventFired", r));
await page.send("Page.navigate", { url });
await loaded;
await run("document.fonts.ready.then(() => window.ready).then(() => true)");
await sleep(+o.wait);

let clip;
if (o.selector) {
  const b = await run(`(() => { const e = document.querySelector(${JSON.stringify(o.selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; })()`);
  if (!b) fail(`Nothing matches ${o.selector}`);
  clip = { ...b, scale: 1 };
}
const seek = (t) => run(`(async () => {
  const t = ${t};
  if (typeof window.renderAt === "function") await window.renderAt(t);
  else document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t * 1000; });
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return true; })()`);
const shot = async (format = "png") => Buffer.from((await page.send("Page.captureScreenshot", { format, ...(format === "jpeg" ? { quality: 92 } : {}), ...(clip ? { clip, captureBeyondViewport: true } : {}) })).data, "base64");

mkdirSync(dirname(out), { recursive: true });
const times = o.at ? o.at.split(",").map(Number) : null;
if (still) {
  const list = times || [null];
  for (const [i, t] of list.entries()) {
    if (t !== null) await seek(t);
    const file = list.length > 1 ? out.replace(/(\.\w+)$/, `-${String(i + 1).padStart(2, "0")}$1`) : out;
    writeFileSync(file, await shot(kind === "png" ? "png" : "jpeg"));
    console.log(file);
  }
} else {
  const seconds = +(o.seconds || (await run("window.duration || 5"))), frames = Math.round(seconds * fps);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-", ...MOVING[kind], out], { stdio: ["pipe", "inherit", "inherit"] });
  ff.on("error", () => fail("ffmpeg was not found. Install it, or write .png stills"));
  const done = new Promise((r) => ff.on("close", r));
  for (let i = 0; i < frames; i++) {
    await seek(i / fps);
    if (!ff.stdin.write(await shot())) await new Promise((r) => ff.stdin.once("drain", r));
    if (process.stderr.isTTY) process.stderr.write(`\rframe ${i + 1}/${frames}`);
  }
  ff.stdin.end();
  if (await done) fail("ffmpeg could not write the file");
  console.log(`${out}  ${frames} frames, ${seconds} s at ${fps} fps`);
}
page.close();
process.exit(0);
