# Glass as a design language

## What glass says

Glass tells people: *this floats above your content and will get out of the way.* It is a depth signal before it is a decoration. When everything is glass, nothing floats, and the signal is gone.

## The three layers

1. **Backdrop**: photo, video, colour field, map, game scene, or the user's content scrolling past.
2. **Content**: text, tables, forms, media. Solid or directly on the backdrop.
3. **Glass**: navigation, controls and temporary overlays above both.

Test: if removing the surface would leave people without *information*, it is content. If it would leave them without a *control*, it can be glass.

| Good glass | Leave solid |
|---|---|
| Tab bars, toolbars, floating navigation | Articles, long forms, tables, code |
| Player controls, map controls, camera UI | The main action on a plain page |
| Menus, popovers, dialogs (dense) | Error messages and legal text |
| HUD panels, lower thirds, slide callouts | Anything over a flat single colour |

## Hierarchy through transparency

Do not use one value everywhere. More important or more text means denser.

- Dialog 25–40 · menu 35–45 · sidebar 50–65 · navigation 55–75 · floating button 80–92 · lens or icon 95–100

A primary action needs more than a brighter rim: tint it (`.glass-tinted`, transparency 30–50) or make it the only solid element.

## Colour

- Glass borrows its colour from behind. Keep the tint neutral, and use a coloured tint only to carry meaning.
- One accent per screen. Tinted glass next to tinted glass turns muddy.
- Light glass suits bright, airy backdrops; dark glass suits media and night scenes. Match the tint to the backdrop's brightness. Mixing the two makes grey.
- Saturation goes up slightly under frost (up to 1.4). Blur averages colours towards grey, and this brings them back.

## Light

- Pick one light angle per screen, usually top left (−35°). Rims, glints and shadows follow it.
- The rim is brightest towards the light, dim across, bright again on the far side. A uniform white border looks like plastic.
- Shadows are wide and faint. Clear glass lets light through, so its shadow is weaker than that of a solid card.

## Shape

- Round, continuous corners. Sharp corners have no bevel to bend light.
- Concentric radii: inner radius = outer radius − padding. A pill inside a 30 px bar with 5 px padding has a 25 px radius.
- Neighbours share one radius family. Pills for controls, 20–28 px for panels.

## Type and icons on glass

- Go one weight heavier than on solid: 500–600 for labels, 400–500 for text at 15 px or larger.
- Avoid thin fonts, small grey text and long lines. Keep it to a title and a few short lines above 50% transparency.
- Icons filled or with strokes of 2 px and up.
- Never let letters sit exactly where the bevel bends the backdrop. Keep at least 14 px of padding.

## Motion

- Glass has weight. Use springs that settle in 0.4–0.6 s, with little overshoot.
- Press: scale to 0.97. Hover: brighter rim, not a different blur.
- Let glass *form* on entry, from clear to its value, rather than only fading in.
- A selection lens glides between items. It does not disappear and reappear.
- With reduced motion, change state without travel.

## Choosing a style

| Brief | Look | Transparency | Notes |
|---|---|---|---|
| Finance, health, admin | reading, frosted | 25–50 | Glass only in navigation and overlays |
| Consumer app, travel, weather | studio, frosted | 55–80 | Strong photography does the work |
| Music, video, camera | clear, droplet | 80–95 | Dark tint, white icons |
| Developer tool, night dashboard | neon | 70–80 | Dark backdrop with a few lights |
| Launch page, luxury, jewellery | crystal, 3D body | 90–100 | One hero object, little text |
| Kids, games | droplet | 70–95 | Bright tint, big shapes, bouncy springs |

## Quick critique

1. Squint. Do the floating things float?
2. Is the glass edge visible on the brightest and the darkest part of the backdrop?
3. Can you read every label without effort?
4. Do all highlights come from one side?
5. Take one glass surface away. Is the screen better? Then leave it out.
