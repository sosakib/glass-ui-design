# Working on this repository

The product is the folder `skills/glass-ui-design`. Everything an agent needs at run time lives there. `examples`, `media` and `tests` are not installed with it.

- Rules for *using* the skill are in `skills/glass-ui-design/SKILL.md`. Read it before changing anything visual.
- No dependencies and no build step. `glass.js`, `glass3d.js` and `glass-export.js` must keep working from a file on disk, as a classic script and through `require()`.
- `GlassUI.material()` in `glass.js` is the source of truth for the transparency formulas. If you change it, change `glass.css`, the native files and `references/transparency.md` too. The tests compare CSS and engine.
- Looks exist twice: `LOOKS` in `glass.js` and the look classes in `glass.css`.
- Write all code here from scratch or from sources with a compatible license, and name them. Do not copy code or media from commercial packs.

## Checks

```bash
node --test tests/unit.mjs
node tests/pixels.mjs
node skills/glass-ui-design/scripts/render.mjs tests/browser.html --out /tmp/t.png     # prints PASS or FAIL lines
```

After a visual change, render `examples/gallery.html` and `examples/looks.html` and look at them.
