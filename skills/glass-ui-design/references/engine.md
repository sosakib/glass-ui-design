# Engine: parameters, stage, text, icons, 3D

Contents: [Stage](#stage-glass-on-html-over-a-known-backdrop) · [30 parameters](#the-30-parameters) · [Renderer](#renderer-canvas-and-video) · [Lettering](#glass-lettering) · [Icons](#icons) · [3D bodies](#3d-bodies)

`glass.js` has no dependencies and no build step. It works from a file on disk. Load it as a classic script, or import it for its side effect and use `globalThis.GlassUI`.

## Stage: glass on HTML over a known backdrop

```html
<section id="hero">
  <img src="hero.jpg" alt="" style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover">
  <h1 class="glass glass-text" data-glass="crystal">Clear</h1>
  <button class="glass glass-btn" data-glass="studio">Start</button>
</section>
<script src="glass.js"></script>
<script>
  const stage = GlassUI.stage("#hero", { background: document.querySelector("#hero > img") });
</script>
```

- `background`: an `img`, `video` or `canvas` element, a CSS colour, or a function `(ctx, width, height, seconds)` that paints a canvas.
- `data-glass="look"` marks an element. It keeps its size, radius, events and accessibility; only the drawing changes.
- `data-glass-refraction="90"` sets any parameter. `--glass-transparency`, `--glass-frost`, `--glass-tint` and `--glass-light-angle` are read from CSS, so classes like `.glass-60` work.
- `data-glass-group="player"` lets up to 8 elements melt together; `data-glass-merge="30"` sets how far.
- Images and videos from other domains need CORS headers and `crossorigin`, or the browser refuses to use them.
- Returns `null` without WebGL2, or when the user prefers solid surfaces. The CSS look stays.
- `stage.invalidate()` redraws once; `stage.destroy()` cleans up. Moved, added and removed elements are noticed on their own.
- Rotated elements are drawn as their bounding box. Use the CSS level for those.

## The 30 parameters

Percentages are relative to the shape, so a look fits a button and a card alike. Pixels are CSS pixels.

| Group | Parameter | Range | Effect |
|---|---|---|---|
| Refraction | `refraction` | 0–300 % | How far the backdrop shifts at the edge |
| | `bevel` | 0–200 % | Width of the curved zone. From 100 the whole shape is a lens |
| | `ior` | 1–3 | Index of refraction: water 1.33, glass 1.5, diamond 2.4 |
| | `dispersion` | 0–100 | Rainbow fringes |
| | `bendAxis` | 0–100 | 0 = towards the centre, 100 = along the edge. Lettering: 60–80 |
| | `smoothing` | 0–100 | Filters stair-steps where the image is squeezed |
| Body | `transparency` | 0–100 | The main dial |
| | `frost` | 0–100 | Blur; `null` derives it from transparency |
| | `edgeFrost` | 0–100 | Extra blur only in the bevel |
| | `tint` | colour | Body colour |
| | `saturation` | 0–200 | 100 = automatic |
| | `mix` | 0–100 | Whole effect against the untouched backdrop |
| | `feather` | 0–50 px | Soft outline |
| | `merge` | 0–200 px | Shapes in one layer melt together |
| Light | `light` | 0–300 | Edge light |
| | `lightAngle` | −180–180° | 0 = from the top, clockwise |
| | `lightColor` | colour | |
| | `lightWidth` | 0.5–50 px | |
| | `lightSoftness` | 0–100 | Sharp line to broad sheen |
| | `lightWrap` | 0–100 | How far the light runs around the shape |
| | `backLight` | 0–100 % | Light on the far edge |
| | `rim` | 0–100 | Fine line all around |
| | `rimWidth` | 0.5–20 px | |
| | `glint` | 0–100 | Round highlight for drops and lenses |
| | `glintSize` | 10–200 % | |
| Shadow | `shadow` | 0–100 | 0 = off |
| | `shadowDistance` | 0–200 px | Falls away from the light |
| | `shadowSoftness` | 0–200 px | |
| | `shadowColor` | colour | |
| Output | `quality` | 1–4 | 1, 4, 9 or 16 samples per pixel. 1 live, 2–3 for export |

Recipes: *thicker glass* raise bevel and refraction together · *cut crystal* narrow bevel, high ior and dispersion, light softness 0 · *water* bevel 200, glint 60, ior 1.33 · *cheap plastic look* too much rim with too little refraction · *noisy edges* more smoothing or less refraction.

## Renderer: canvas and video

```js
const r = new GlassUI.Renderer(canvas).resize(1280, 720).setBackground(image);
r.render([
  { look: "studio", shapes: [{ x: 80, y: 80, width: 360, height: 200, radius: 40 }] },
  { look: "droplet", params: { merge: 40 }, shapes: [{ x: 480, y: 120, width: 90, height: 90, radius: 45 }, { x: 560, y: 120, width: 90, height: 90, radius: 45 }] },
]);
```

Later layers refract earlier ones. `corner: 3.2` gives continuous corners. `{ overlay: true }` in the constructor draws only glass on a transparent canvas.

## Glass lettering

On a stage: class `glass-text`. Bold, large type works best (700+, from 60 px). In a canvas:

```js
const mask = GlassUI.maskText("Hello", { x: 100, y: 200, size: 160, font: "800 160px system-ui" });
r.render([{ mask, look: "crystal", params: { bendAxis: 70, bevel: 130 } }]);
```

`GlassUI.maskFrom(canvas, box)` turns any drawing with transparency into glass.

## Icons

```js
const icon = await GlassUI.icon(canvas, { logo: svgMarkupOrUrl, look: "deep", theme: "dark", size: 1024 });
icon.render(0.5);                    // 0 = flat logo … 1 = glass tile, for a morph
const png = await icon.toBlob();
```

Looks: `deep` thick tile with warm and cold fringes · `clear` folded rim · `spectrum` strongest rainbow · `ink` tips run into the edge · `pebble` round, domed. `ground` puts an image, video or canvas behind the tile. `color: "original"` keeps the logo's colours. `transparent: true` leaves out the ground.

Simple, bold, one-colour marks work best. Check the result at 32 px.

## 3D bodies

```js
const body = new Glass3D(canvas, { shape: "disc", mode: "calm", background: img });
body.start();            // live, tilts with the pointer, pauses off screen
body.render(1.5);        // one exact frame
```

- `shape`: `disc`, `pill`, `sphere`, `drop`, `lens`. `mode`: `calm`, `liquid` (moving surface), `rainbow`.
- `transparency` and `tint` absorb light along the path, so thick parts colour more. 0 is opaque.
- `backdrop: false` keeps the canvas transparent around the body. Give it a `background` anyway, since that is what it refracts. To sit on a page seamlessly, use the same picture at the same place.
- `size`, `position`, `tilt`, `spin`, `sway`, `pointer`, `ior`, `dispersion`, `depth`, `softbox`, `quality`.
- Cost grows with the canvas area. Keep live canvases near 600 px, one per screen.
