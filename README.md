<p align="center">
  <img src="media/hero.webp" width="100%" alt="Glass UI Design. Milk glass lettering, a glass navigation bar and a clear glass disc bending purple and pink stripes.">
</p>

<p align="center">
  <b>A skill that teaches coding agents to turn any interface into glass.</b><br>
  One dial from solid to 100% transparent, on web, desktop, mobile, slides and games.
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#ask-for-it">Ask for it</a> ·
  <a href="#what-it-makes">What it makes</a> ·
  <a href="#platforms">Platforms</a> ·
  <a href="#tools">Tools</a> ·
  <a href="#how-accurate-it-is">Accuracy</a>
</p>

<p align="center">
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-111?style=flat-square">
  <img alt="No dependencies" src="https://img.shields.io/badge/dependencies-none-111?style=flat-square">
  <img alt="Works with Claude Code, Codex and other agents" src="https://img.shields.io/badge/agents-Claude%20Code%20%C2%B7%20Codex%20%C2%B7%20more-111?style=flat-square">
</p>

---

## One dial

<img src="media/dial.webp" width="100%" alt="Animation: three glass shapes over a wall of coloured type go from solid to frosted to fully clear while a counter runs from 0 to 100 percent.">

**Transparency is literal.** At 70%, the backdrop is 70% of what you see. Blur, saturation and edge light follow from it, because clear glass is not a fainter panel: as the body fades, the edge has to carry the shape.

The same formulas drive the CSS, the WebGL engine and the code for every other platform, so 60% looks like 60% everywhere.

## Install

**Any agent**, with the [skills](https://skills.sh) installer:

```bash
npx skills add sosakib/glass-ui-design -g
```

**Claude Code**, as a plugin:

```
/plugin marketplace add sosakib/glass-ui-design
/plugin install glass-ui-design@glass-ui-design
```

**Codex**, by hand:

```bash
git clone https://github.com/sosakib/glass-ui-design && mkdir -p ~/.agents/skills && cp -R glass-ui-design/skills/glass-ui-design ~/.agents/skills/
```

For Claude Code by hand, copy the same folder to `~/.claude/skills/`.

## Ask for it

> Turn this dashboard into glass, 60% transparent. Keep the tables solid.

> Make the menu bar of my Electron app see-through on Mac and Windows.

> The text on my glass cards is hard to read. Fix it without losing the look.

> Make a glass app icon from logo.svg, dark, with a strong rainbow edge.

> Give my Godot pause menu a frosted glass panel at 45%.

> Pour liquid glass over my hero image, slow like honey.

> Show me this card in reeded glass, then with rain on it.

In Codex, name it once: `$glass-ui-design turn this page into glass`.

## Convert what you already have

<img src="media/transform.webp" width="100%" alt="Animation: a white travel planner turns into glass over a sunset as a line sweeps across. Layout and text stay the same.">

Same structure, same words, new material. The skill finds the surfaces that float, picks a look for each, leaves long text and tables solid, adds a backdrop if there is none, and checks every label for contrast.

## What it makes

### Twelve looks

<img src="media/looks.webp" width="100%" alt="Twelve glass looks on different backdrops: studio, clear, frosted, reading, crystal, droplet, neon, fluted, hammered, rain, iridescent and bubble.">

Real refraction from Snell's law, colour fringes, frost, edge light and shadow, with 41 parameters behind each look.

### Surfaces, substances and flowing glass

<img src="media/effects.webp" width="100%" alt="Twelve effects: prism and wave surfaces, dished and raised edges, water, flint and diamond bending the same words by different amounts, two shapes melting together, a poured stream, a dripping bar, a button filling up, and a soap bubble.">

Five patterned surfaces, three edge shapes, nine materials with measured values from ice to diamond, thin-film colour, and glass that pours, drips and fills. Up to eight shapes melt into one.

### Interface parts

<img src="media/components.webp" width="100%" alt="Four glass navigation bars, buttons, inputs, menus, cards, and toggles that glow in red, orange, green and blue.">

Four navigation designs with a gliding lens, glowing toggles, buttons, inputs, menus, dialogs, cards, sliders and toasts. Plain CSS classes on real HTML elements:

```html
<button class="glass glass-btn glass-studio">Get started</button>
<article class="glass glass-card glass-60">60% transparent</article>
<nav class="glass glass-nav glass-nav-capsule glass-crystal glass-40">…</nav>
```

### Icons from a flat logo

<img src="media/icons.webp" width="100%" alt="Ten app icons: flat black and white marks turned into thick glass tiles with rainbow edges.">

### Solid 3D glass

<img src="media/bodies.webp" width="100%" alt="Fifteen ray-traced glass bodies: disc, pill, sphere, drop and lens, each calm, liquid and rainbow.">

Eight shapes, ray traced per pixel in the browser: refraction in and out, total internal reflection, one light path per colour band.

## Platforms

<img src="media/platforms.webp" width="100%" alt="The same glass in a desktop mail app, a phone music player, a racing game HUD, a presentation slide and a light recipe app.">

<sub>Mock-ups drawn with the skill's own CSS.</sub>

| Platform | What the agent gets | Checked here |
|---|---|---|
| Web: CSS, Tailwind, React, Vue, Svelte | `glass.css`, `glass.js`, `glass3d.js` | Rendered and measured in Chromium |
| macOS and iOS | SwiftUI and AppKit files using Liquid Glass, with fallbacks | Type-checked against the macOS 26 SDK |
| Flutter | Widget and backdrop shader | Analyzed; shader compiled for Metal, Vulkan and OpenGL ES |
| Android | Haze 2 style, AGSL shader | Shader syntax only |
| Windows, Electron, Tauri | WinUI brushes, window materials, fallbacks | Written from the official docs |
| React Native | Expo glass and blur components | Written from the official docs |
| Godot, Unity, three.js, Unreal | Shaders, materials, HUD guidance | Godot and Unity shader syntax only |
| PowerPoint, Keynote, Google Slides | Baked and native recipes | Written guidance |
| Figma | Glass effect values and plugin code | Written from the plugin typings |
| Video and ads | Frame-exact recorder, MP4 to transparent ProRes 4444 | Used to make everything on this page |

## Readable by design

Glass fails most often on contrast, so the skill does the arithmetic. Over an **unknown** backdrop, default text keeps a contrast of 4.5:1 up to:

| | Highest safe transparency |
|---|---|
| White text on dark glass | **42%** |
| Dark text on light glass | **52%** |

Above that it reads the real backdrop, dims it, or puts a `.glass-legible` backing behind the text only. That class holds at least 4.5:1 from 0 to 100%, on black and on white.

People who ask their system for less transparency, more contrast, forced colours or less motion get a solid, calm version without extra work.

## Tools

<img src="media/studio.webp" width="100%" alt="Glass Studio: a live preview with draggable glass shapes and a panel with the transparency dial, looks, backdrops and parameters.">

**Glass Studio** (`assets/studio.html`) opens with a double click and works offline. Tune all 41 parameters on your own picture or video, see the contrast live, copy code for any platform.

```bash
cd skills/glass-ui-design
node scripts/glass.mjs new card --look rain             # one finished page to open and change
node scripts/glass.mjs plan ../../my-app/src            # which surfaces could become glass
node scripts/glass.mjs audit ../../my-app/src           # find glass mistakes
node scripts/glass.mjs contrast --transparency 60       # is it readable?
node scripts/glass.mjs export swiftui --transparency 60 # native code, 17 targets
node scripts/render.mjs page.html --out clip.mov --alpha
```

The scripts need no packages. Recording needs Node 22, a Chromium browser and ffmpeg.

## What's inside

```
skills/glass-ui-design/
├── SKILL.md            the workflow
├── references/         12 guides, read only when needed
├── assets/
│   ├── glass.css       material, looks, parts, fallbacks
│   ├── glass.js        refraction engine, navigation, toggles, icons
│   ├── glass3d.js      ray-traced bodies
│   ├── studio.html     visual editor
│   └── native/         SwiftUI, AppKit, Flutter, Android, Godot, Unity
└── scripts/            new, plan, audit, contrast, export, render
examples/               every picture on this page, as source
tests/                  unit, pixel, browser, accuracy and speed tests
```

Try it: open `examples/gallery.html`, `examples/effects.html`, `examples/dial.html` or `examples/transform.html` in a browser.

## How accurate it is

**Light.** `tests/truth.js` calculates what real glass does, separately from the engine: Snell's law through the actual surface, exact Fresnel reflection, thin films by the matrix method, Gaussian frost, a ray-traced solid sphere. The score is 100 minus the average error, as a share of the size of the effect.

| | 1.0 | 1.1 |
|---|---|---|
| Bending at a convex edge | 83.0 | **99.7** |
| Bending at a concave edge · raised lip | – | **99.1 · 99.7** |
| Round lens | 91.6 | **99.1** |
| Colour fringes | 90.1 | **98.0** |
| Frost | 42.1 | **97.8** |
| Edge reflection | – | **99.4** |
| Thin-film colour | – | **100.0** |
| Fluted ribs | – | **98.6** |
| Solid 3D sphere | 99.0 | **99.1** |
| Transparency dial | 99.9 | **99.9** |

– means 1.0 did not have it. The ribs are measured as lenses; hammered glass and raindrops use the same law on irregular shapes and were judged by eye.

**Likeness to other makers' glass.** Seven published pictures of a well-made commercial pack were rebuilt with this engine: same backdrop, automatic search for the closest settings. Pixel agreement, 100 minus the average colour difference, is 89% (1.0: 88%); structural similarity is 0.81 of 1 (1.0: 0.79). It does not reach 98%, and more searching did not help: that pack bends light by a formula of its own, this one by the law of refraction.

**Speed.** Eight glass parts at 1920 × 1080 over a backdrop that changes every frame, on a laptop's built-in AMD graphics:

| | 1.0 | 1.1 |
|---|---|---|
| crystal, clear, droplet, neon, studio | 28–30 ms | **13–16 ms** |
| frosted, reading | 26–27 ms | **22–23 ms** |
| iridescent, bubble, hammered | – | 18–19 ms |
| fluted, rain | – | 25–30 ms |
| 3D body, 600 px | 6–13 ms | 5–8 ms, flowing 5–14 ms |

60 frames a second needs 16.7 ms. A still backdrop is drawn once, then costs nothing.

**Everything else.**

- Each of the 41 parameters changes the rendered picture.
- The CSS dial is within 1 of 255 colour steps of the exact mix, at 11 steps from 0 to 100%.
- 33 browser checks pass in Chromium: optics, moving and removed elements, lost graphics context, navigation, toggles, icons, 3D, flowing glass.

Not tested: Firefox, real phones, and running the shaders inside Godot, Unity or Android. Version 1.0 passed in WebKit; 1.1 has not been run there. Bending the *live page* works in Chromium only; elsewhere the same classes give frosted glass, and `GlassUI.stage()` bends a known picture or video in any WebGL2 browser. Not built: glass that flows around a whole wall of letters.

```bash
node --test tests/unit.mjs && node tests/pixels.mjs
node skills/glass-ui-design/scripts/render.mjs tests/accuracy.html --out accuracy.png
```

## Studied, not copied

These makers set the bar for what glass on a screen can do. Their published work decided which effects had to be covered; no code or media was taken from them.

[Vision Pictures](https://visionpictures.net/p/agentic-liquid-glass) · [kube.io, Liquid Glass with CSS and SVG](https://kube.io/blog/liquid-glass-css-svg/) · [Maxime Heckel, Refraction and dispersion](https://blog.maximeheckel.com/posts/refraction-dispersion-and-other-shader-light-effects/) · [Paper Shaders, Fluted Glass](https://shaders.paper.design/fluted-glass) · [liquidGL](https://github.com/naughtyduk/liquidGL) · [liquid-dom](https://github.com/AndrewPrifer/liquid-dom) · [liquid-glass-react](https://github.com/rdev/liquid-glass-react) · [AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass) · [Callstack liquid-glass](https://github.com/callstack/liquid-glass)

## License

[MIT](LICENSE). Use it in anything, commercial work included.

All code, artwork and examples were written for this project. It is independent and not affiliated with Apple, Microsoft, Google, Figma or any vendor of glass effects. Liquid Glass is a design language by Apple.
