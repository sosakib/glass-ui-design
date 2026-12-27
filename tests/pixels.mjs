// Measures real rendered CSS: is the dial literal, and does .glass-legible keep its promise?
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), ".."), skill = join(root, "skills/glass-ui-design"), dir = mkdtempSync(join(tmpdir(), "glass-px-"));
const T = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], S = 60, rows = [];
for (const scheme of ["light", "dark"]) for (const back of ["#000000", "#ffffff"]) for (const kind of ["plain", "legible"]) rows.push({ scheme, back, kind });
const html = `<!doctype html><link rel="stylesheet" href="${pathToFileURL(join(skill, "assets/glass.css"))}"><style>body{margin:0}.r{display:flex;height:${S}px}.g{width:${S}px;height:${S}px;--glass-radius:0px;--glass-rim:0;--glass-depth:0;box-shadow:none}.g::before{box-shadow:none!important}.g p{margin:0;width:100%;height:100%;box-sizing:border-box;border-radius:0}</style>` +
  rows.map((r) => `<div class="r" style="background:${r.back};color-scheme:${r.scheme}">${T.map((t) => `<div class="glass g" style="--glass-transparency:${t}">${r.kind === "legible" ? '<p class="glass-legible"></p>' : ""}</div>`).join("")}</div>`).join("");
writeFileSync(join(dir, "p.html"), html);
const w = T.length * S, h = rows.length * S, png = join(dir, "p.png");
execFileSync("node", [join(skill, "scripts/render.mjs"), join(dir, "p.html"), "--out", png, "--w", String(w), "--h", String(h)]);
const px = execFileSync("ffmpeg", ["-loglevel", "error", "-i", png, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1e8 });
rmSync(dir, { recursive: true });
const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
let off = 0, low = Infinity;
rows.forEach((r, y) => T.forEach((t, x) => {
  const i = ((y * S + S / 2) * w + x * S + S / 2) * 3, c = [...px.subarray(i, i + 3)], tint = r.scheme === "light" ? [255, 255, 255] : [14, 17, 24], ink = r.scheme === "light" ? [11, 13, 18] : [255, 255, 255], b = r.back === "#ffffff" ? 255 : 0;
  if (r.kind === "plain") off = Math.max(off, ...c.map((v, k) => Math.abs(v - (tint[k] * (1 - t / 100) + b * t / 100))));
  else low = Math.min(low, ratio(ink, c));
}));
console.log(`${off <= 3 ? "PASS" : "FAIL"} CSS dial is literal: largest error ${off.toFixed(1)} of 255`);
console.log(`${low >= 4.5 ? "PASS" : "FAIL"} .glass-legible, 0–100% on black and white: lowest contrast ${low.toFixed(2)}:1`);
process.exitCode = off <= 3 && low >= 4.5 ? 0 : 1;
