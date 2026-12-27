# Design tools, images, icons, social, email

## Figma

Select a layer, *Effects → Glass*. The plugin API takes the same values:

| Dial | Figma |
|---|---|
| transparency | Fill opacity = 100 − transparency |
| frost | `radius` (Frost), in px of blur |
| refraction, bevel, dispersion | Refraction 0–1, Depth, Dispersion 0–1 |
| light, light angle | Light intensity, light angle |

`node scripts/glass.mjs export figma --transparency 60 --look crystal` prints the effect. Save it as an effect style and the numbers as variables, so design and code share names: `glass/nav/transparency = 60`.

## Prompts for image and video models

Describe optics, not the word "glassmorphism". Order: object, material, backdrop, light, camera, mood.

> Rounded glass panel, 60% transparent, softly frosted, thick bevelled edge that bends the scene behind it, thin rainbow fringes on the rim, single softbox from the upper left, in front of [backdrop], front view, shallow depth, no text

- 0–30% "smoked glass, dense" · 40–70% "frosted, colours visible, details dissolved" · 80–100% "optically clear, only edges and highlights visible"
- Ask for *no text* and set the type yourself.
- For consistent sets, keep the light and material sentence identical and change only object and backdrop.
- Real, editable UI should be built, not generated.

## App icons

- `GlassUI.icon()` for a tile from a logo, see [engine.md](engine.md#icons). Export at 1024 px.
- Apple platforms render their own glass: deliver flat layers for Icon Composer, not baked glass.
- Check at 32 px and in greyscale.

## Social graphics and thumbnails

- Bake with `render.mjs`: 1080 × 1350, 1080 × 1920, 1280 × 720.
- One glass element, one line of text at 7:1. Fine rims vanish in compression, so set `rimWidth` to 2 or more and render at `--scale 2`.
- Keep the backdrop to two or three colours.

## Email

Email programs do not support backdrop filters. Use a baked picture with alt text, and set text and buttons as normal HTML on a solid colour that matches the picture.

## Print

Glass needs a light source and a backdrop, so bake it at 300 dpi. Clear glass on white paper shows only its shadow: choose a coloured backdrop.

## Hand-over

Give developers the look name, the transparency per surface, the tint, and the backdrop. `node scripts/glass.mjs export tokens --transparency 60` writes design tokens.
