# Component markup

All of these work with CSS alone. `GlassUI.auto()` adds edge refraction, a script fallback for the gliding lens, and click handling for toggles. For toggles without it, change `aria-pressed` yourself.

## Navigation: four designs

```html
<nav class="glass glass-nav glass-nav-tube glass-studio" aria-label="Main">
  <a href="/" aria-current="page">Home</a>
  <a href="/work">Work</a>
  <a href="/shop">Shop</a>
  <span class="glass-lens" aria-hidden="true"></span>
</nav>
```

| Class | Design | Use |
|---|---|---|
| `glass-nav-tube` | Long pill, sits in the page | Section navigation, segmented control |
| `glass-nav-capsule` | Floating, sticky, centred | Marketing sites, portfolios |
| `glass-nav-header` | Full width, lit on the lower edge. Put the name in `.glass-brand` | Apps, documentation |
| `glass-nav-tabbar` | Icon above label, equal widths | Mobile, 3–5 items |

- The lens follows `aria-current` (or `aria-selected` for tabs). Your router only has to update that attribute.
- `.glass-lens` is optional in the markup when `glass.js` runs. Without a lens, the current item gets a filled background.
- Put scrolling content *under* the bar, with matching padding at the top or bottom of the page.

## Buttons

```html
<button class="glass glass-btn glass-studio">Get started</button>
<button class="glass glass-btn glass-tinted glass-40" style="--glass-accent:#1d4ed8; --glass-ink:#fff">Save</button>
<button class="glass glass-icon-btn glass-circle glass-droplet" aria-label="Play"><svg …></svg></button>
```

## Glowing toggles

```html
<div class="glass glass-plate glass-pill glass-80" role="group" aria-label="Mode" data-glass-select="single">
  <button class="glass glass-toggle glass-60" aria-pressed="true" style="--glass-glow:#ff2a2a">On air</button>
  <button class="glass glass-toggle glass-60" aria-pressed="false" style="--glass-glow:#7a4dff">Wind down</button>
</div>
```

- Light fills the pill and falls on the plate and its neighbours. `--glass-glow` sets the colour.
- `data-glass-select="single"` allows one at a time. Leave it out for independent switches.
- Listen for `glass-toggle` (`event.detail.on`).
- `.glass-plate-tilt` shows the plate at an angle, for hero images. Keep working controls flat.
- Do not rely on colour alone: the pressed state also changes `aria-pressed`, and a changing label or icon helps.

## Switch, slider, progress

```html
<label><input type="checkbox" role="switch" class="glass-switch"> Wi-Fi</label>
<input type="range" class="glass-slider" aria-label="Volume">
<div class="glass glass-progress" role="progressbar" aria-valuenow="64" aria-label="Upload"><span style="--value:64"></span></div>
```

## Input

```html
<label class="glass glass-input glass-frosted"><svg …></svg><input type="search" placeholder="Search" aria-label="Search"></label>
```

Forms with many fields: solid fields, glass only around the form at most.

## Menu, dialog, toast

```html
<button class="glass glass-btn" popovertarget="more">More</button>
<div id="more" popover class="glass glass-menu glass-reading" style="border:0; background:none">
  <button>Duplicate</button><button>Archive</button>
</div>

<dialog class="glass glass-reading">
  <h2>Delete project?</h2><p>This cannot be undone.</p>
  <form method="dialog"><button class="glass glass-btn glass-40">Cancel</button><button class="solid-danger">Delete</button></form>
</dialog>

<div class="glass glass-toast glass-frosted" role="status">Saved</div>
```

`popover` and `<dialog>` open in the top layer, so no parent can break their backdrop. Keep the destructive action solid.

## Cards

```html
<article class="glass glass-card glass-reading"><h3>Berlin</h3><p>24°, clear sky</p></article>
<article class="glass glass-card" style="--glass-transparency:88"><p class="glass-legible">Clear card, safe text.</p></article>
```

## Entrance

`.glass-enter` forms the glass out of clear air. Stagger siblings with `animation-delay`.
