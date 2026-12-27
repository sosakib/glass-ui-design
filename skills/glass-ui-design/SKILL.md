---
name: glass-ui-design
description: Design, build and convert any interface into transparent glass with a 0–100% transparency dial. Use for glassmorphism, liquid glass, frosted, translucent, acrylic, vibrancy, blur or see-through UI on web (CSS, React, Vue, Tailwind), macOS, Windows, Electron, Tauri, iOS, Android, Flutter, React Native, game HUDs, three.js, slides, Figma, app icons and video. Also use when someone wants an existing UI to look like glass, be more transparent, or asks why their glass looks flat, muddy or unreadable. Skip for physical glass or for blurring photos.
license: MIT
compatibility: CSS and guidance need nothing. Scripts need Node 18+; rendering images or video needs Node 22+, a Chromium browser and ffmpeg.
---

# Glass UI design

Turn any interface into glass that looks real, stays readable and can be dialled from solid to fully clear.

Paths below are relative to this skill's folder. Copy assets into the user's project; do not link to the skill folder.

## The model: one dial, one derived value

**Transparency, 0–100%,** is how much of the backdrop comes through. It is literal: at 70%, the tint covers 30%.

| Transparency | Reads as | Use for |
|---|---|---|
| 0 | Solid | Users who prefer it; no backdrop; print |
| 5–45 | Dense glass | Dialogs, menus, cards with paragraphs |
| 50–75 | Frosted | Navigation, sidebars, toolbars, toasts |
| 80–95 | Light frost to clear | Buttons, player controls, HUDs over media |
| 100 | Clear glass, no blur, no tint | Lenses, icons, hero objects without text |

**Frost** (blur) follows from transparency unless set: `100 × (1 − t²)`. Set it separately for clear-but-blurred or tinted-but-sharp glass.

As the body fades, the *edge* has to carry the shape. That is why rim light and refraction grow with transparency, and why lowering `opacity` never looks like glass.

## Workflow

1. **Find the platform and the backdrop.** Glass needs something behind it. If the page is a flat colour, say so and add a backdrop (image, gradient, colour field) or leave surfaces solid.
2. **Choose what becomes glass.** Things that float: navigation, controls, overlays. Keep long text, tables, forms and code solid. For an existing project run `node scripts/glass.mjs plan <path>` and follow [references/transform.md](references/transform.md).
3. **Pick a look, then a transparency.** Use the user's number if they gave one. Otherwise take the default of the look.
4. **Check legibility before styling further.** `node scripts/glass.mjs contrast --transparency 60 --tint "#0e1118" --ink "#ffffff"`. Over an unknown backdrop, default text passes 4.5:1 only up to 42% on dark glass and 52% on light glass. Beyond that, use one of the four fixes in [references/transparency.md](references/transparency.md).
5. **Build** with the assets and the reference for the platform.
6. **Look at it.** Render it over the busiest, the brightest and the darkest backdrop it will meet. Fix what you see. Then run `node scripts/glass.mjs audit <path>`.

When the user asks for a transparency that breaks legibility, honour the number on the surface and protect the text (step 4). Do not silently lower it.

## Web in two minutes

Copy `assets/glass.css`, and `assets/glass.js` for refraction and behaviour.

```html
<link rel="stylesheet" href="glass.css">
<button class="glass glass-btn glass-studio">Get started</button>
<article class="glass glass-card glass-60">60% transparent</article>
<nav class="glass glass-nav glass-nav-capsule glass-frosted" aria-label="Main">
  <a href="/" aria-current="page">Home</a><a href="/work">Work</a>
</nav>
<script src="glass.js"></script><script>GlassUI.auto()</script>
```

Classes compose: **material** `.glass` + **part** `.glass-btn` + **look** `.glass-crystal` + **amount** `.glass-40`. The amount wins over the look. Any number works too: `style="--glass-transparency: 37"`. Set it on `:root` to dial the whole app, and animate it like any property.

Which level of glass to use:

| Level | How | Where it works |
|---|---|---|
| CSS | `.glass` | Every current browser |
| Live refraction of the page | `GlassUI.auto()` | Chromium; elsewhere it stays CSS |
| Real refraction over a known image, video or canvas | `GlassUI.stage(el, { background })` + `data-glass="look"` | Every WebGL2 browser, Safari and Firefox included |
| Solid 3D glass object | `assets/glass3d.js` | Every WebGL2 browser |

## Looks

`studio` balanced default · `clear` calm UI · `frosted` panels over busy content · `reading` cards with text · `crystal` cut edges and rainbow · `droplet` water lens · `neon` dark glass over lights (dark backdrops only)

`node scripts/glass.mjs looks` prints their values. `assets/studio.html` opens by double click: offer it when the user wants to tune by hand.

## What to read

| Task | Read |
|---|---|
| Deciding where glass belongs, hierarchy, colour, type, motion | [references/design-language.md](references/design-language.md) |
| Transparency, frost, contrast, text on clear glass | [references/transparency.md](references/transparency.md) |
| Converting an existing UI | [references/transform.md](references/transform.md) |
| CSS techniques, Tailwind, React, Vue, traps, performance | [references/web.md](references/web.md) |
| Markup for navigation, toggles, menus, dialogs, inputs | [references/components.md](references/components.md) |
| The 30 parameters, stage, glass text, icons, 3D bodies | [references/engine.md](references/engine.md) |
| macOS, Windows, Electron, Tauri, Linux | [references/desktop.md](references/desktop.md) |
| iOS, Android, Flutter, React Native | [references/mobile.md](references/mobile.md) |
| PowerPoint, Keynote, Google Slides, HTML decks | [references/presentations.md](references/presentations.md) |
| Unity, Godot, Unreal, three.js, HUDs | [references/games.md](references/games.md) |
| Video, ads, transparent clips, recording a page | [references/motion.md](references/motion.md) |
| Figma, image prompts, app icons, social graphics, email, print | [references/content.md](references/content.md) |

For any platform, `node scripts/glass.mjs export <target> --transparency 60 --tint "#ffffff"` prints matching native code. `export all` lists every target.

## Rules that keep it glass

- **Give it something to bend.** Test over type or thin lines, not over a soft gradient that hides mistakes.
- **One light.** Every rim, glint and shadow on a screen agrees on the same light angle.
- **One glass layer per stack.** Glass on glass only for a control inside a panel. Use `.glass`, whose blur sits on a pseudo-element, so nested glass still sees the page.
- **Always provide the solid version.** `glass.css` handles reduced transparency, more contrast, forced colours, print and missing support. On other platforms wire up the system setting yourself.
- **Real controls.** `<button>`, `<a>`, `aria-current`, `aria-pressed`, visible focus, 44 px targets.
- **Move glass, do not animate blur.** Animate `transform`, or `--glass-transparency` on small elements.
- **Prefer the platform's own glass** on iOS 26+, macOS 26+ and Windows. It adapts to content and settings in ways a copy cannot.
