# Presentations and documents

Slide apps can make shapes transparent but cannot blur or bend what is behind them. So there are two levels.

| Level | How | Stays editable |
|---|---|---|
| **Native** | Transparent fill, thin light outline, soft shadow | Everything |
| **Baked** | Render backdrop and glass to one picture, put live text on top | Text and charts; the panels are part of the picture |

Default to baked backgrounds with native text. Use native when the user will move the panels around.

## Baked slides

1. Lay out the slide in HTML at 1920 × 1080: backdrop, glass panels, no text.
2. Render it: `node scripts/render.mjs slide.html --out slide-01.png --w 1920 --h 1080 --scale 2`
3. Place the picture as the slide *background*, so nobody drags it by accident.
4. Put native text boxes inside the panels, with the same coordinates. 1920 px = 13.333 in, so 1 px = 6350 EMU.

A single glass panel to reuse: render it with `--alpha --selector .panel`. It has no backdrop then, so it carries rim, tint and shadow but nothing refracted.

## Native values

- Fill transparency equals the dial: 60% on the dial is "Transparency 60%". `node scripts/glass.mjs export powerpoint --transparency 60` prints the shape XML.
- Outline: white, 0.75 pt, 60–70% transparent. A gradient outline from white to transparent looks more like a rim.
- Shadow: black, 74% transparent, blur 20 pt, distance 8 pt.
- Google Slides: custom fill colour with alpha, same numbers. No gradient outlines there.
- Keynote: fill opacity = 100 − transparency. Use Magic Move to let one panel glide between slides.

## Layout for a room

- One glass panel per idea, at most three per slide. Leave the picture visible.
- Text on glass from 24 pt; projector contrast is poor, so aim for 7:1 (dark glass up to 30% transparency) or use a known, dark backdrop.
- Same backdrop across a section. Change panels, not pictures.
- Charts: put glass under the whole chart, not under each bar. Lines and labels in full-strength colours.

## HTML decks

Reveal, Slidev or your own page: use `glass.css` directly, `GlassUI.stage()` for title slides, `Glass3D` for one hero object. Export with `render.mjs --at` for a PDF or handout.

## PDF and print

Printing drops blur, and `glass.css` switches to white panels with a border. If the glass must survive, bake it into the page image at 2× and keep the text live.
