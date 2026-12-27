# Transparency and legibility

## The numbers

With `t = transparency / 100`:

| Value | Formula | 0 | 25 | 50 | 75 | 100 |
|---|---|---|---|---|---|---|
| Tint alpha (fill) | `1 − t` | 1 | .75 | .50 | .25 | 0 |
| Frost | `100 × (1 − t²)` | 100 | 94 | 75 | 44 | 0 |
| Blur | `frost × 0.24 px` | 24 | 22.5 | 18 | 10.5 | 0 |
| Saturation | `1 + 1.6 × t × (1 − t)` | 1 | 1.3 | 1.4 | 1.3 | 1 |
| Rim light | `0.2 + 0.5 × t` | .20 | .33 | .45 | .58 | .70 |

`glass.css`, `glass.js`, the exporters and the native files all use these formulas, so 60% looks like 60% everywhere. In code: `GlassUI.material(60)`.

One difference is physical: the engine blurs *light*, as real frosted glass does, so small bright things stay bright and spread. Browsers blur the stored colour values, which makes them darker. Over lights at night, `GlassUI.stage()` looks clearly better than CSS.

## Two dials, four characters

| | Low frost | High frost |
|---|---|---|
| **High transparency** | Clear glass: see details | Frosted glass: see colours, not details |
| **Low transparency** | Tinted, smoked glass | Milk glass: a hint of colour |

If someone says "more transparent", ask which they mean only if the picture does not settle it. "I can't see the photo" means less frost. "It looks too heavy" means more transparency.

## Why text fails on glass

Contrast is set by the *mix* of tint and backdrop, and the backdrop changes. Check against black and white: together they bound every possible backdrop.

Highest transparency that is still safe over **any** backdrop:

| | 3:1 (large text, icons) | 4.5:1 (text) | 7:1 |
|---|---|---|---|
| White text, dark glass `#0e1118` | 55% | 42% | 30% |
| Dark text, light glass `#ffffff` | 63% | 52% | 39% |

Blur does not appear in this table. Frost removes *detail* that competes with letters, which helps reading a lot, but a large white area stays white however much it is blurred.

`node scripts/glass.mjs contrast` computes this for any colours. Add `--backdrop "#20304a,#101820"` when the backdrop is known.

## Four ways to go clearer and stay readable

Use the first that fits.

1. **Know the backdrop.** If you control the image, check its real colours. White text on 92% glass over a dark photo can reach 13:1.
2. **Back the text, not the surface.** `.glass-legible` around the text adds exactly the fill that is missing for 4.5:1 and leaves the rest of the panel clear.
   ```html
   <div class="glass glass-card glass-85"><p class="glass-legible">Always readable.</p></div>
   ```
3. **Dim the backdrop.** A gradient under the glass, for example the lower third of a video: `linear-gradient(transparent, rgb(0 0 0 / .55))`.
4. **Take the text off.** Label beside or below the glass, icon inside it. Icons need 3:1.

A text shadow or halo helps the eye but does not count towards contrast ratios. `glass.css` adds a faint halo above 45%; treat it as a bonus.

If a tint is a brand colour, check it: white on mid-tone orange or green fails even at 0% transparency. `contrast` then reports that no transparency works.

## Respecting preferences

| Setting | What to do |
|---|---|
| Reduce transparency | Fill 97–100%, no blur |
| Increase contrast | Solid fill, visible border, no halo |
| Forced colours (Windows) | System colours, real border, no pseudo-elements |
| Reduce motion | No gliding lens, no press scaling |
| Battery saver, old device | Fill 86%, no blur |

`glass.css` covers these. A user-facing slider is a good idea too: bind it to `--glass-transparency` on `:root` and store the value.

```js
slider.oninput = () => document.documentElement.style.setProperty("--glass-transparency", slider.value);
```
