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
node skills/glass-ui-design/scripts/render.mjs tests/accuracy.html --out /tmp/a.png    # optics against tests/truth.js, prints SCORE lines
node skills/glass-ui-design/scripts/render.mjs tests/perf.html --out /tmp/p.png        # milliseconds per frame; run it alone
```

`tests/browser.html` takes `--query part=flat`, `part=page` or `part=bodies` to run a third of it.

- `tests/truth.js` calculates what light really does, in double precision and with other methods than the shaders use. Never copy a formula from the engine into it, and never change it to raise a score. After touching optics, no score may fall.
- After touching the renderer, compare speed with the last release: `--query against=file:///path/to/old/assets`.
- The 3D shader is compiled once per shape. Do not put all shapes into one program: some graphics drivers need minutes for it, or crash.

After a visual change, render `examples/gallery.html`, `examples/looks.html` and `examples/effects.html` and look at them.
