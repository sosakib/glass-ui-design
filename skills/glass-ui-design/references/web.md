# Glass on the web

Contents: [Layers of technique](#layers-of-technique) · [CSS recipe](#the-css-recipe) · [Useful CSS](#css-worth-knowing) · [Tailwind](#tailwind) · [React and Vue](#react-vue-svelte) · [Traps](#traps) · [Performance](#performance) · [Support](#support)

## Layers of technique

1. **CSS only**: `backdrop-filter`, gradients, masks. Works on any page content. No bending.
2. **`GlassUI.auto()`**: adds an SVG displacement filter per element, so the live page bends at the edges with colour fringes. Chromium only; elsewhere nothing changes.
3. **`GlassUI.stage()`**: WebGL2 draws the glass over a backdrop it knows (image, video, canvas, function). Full optics in every current browser. It cannot see ordinary DOM content.
4. **`Glass3D`**: a ray-traced object.

Start with 1. Add 2 as progressive enhancement. Use 3 for heroes, players and landing pages where the look matters in Safari and Firefox too.

## The CSS recipe

What `.glass` does, for when you must write it by hand:

```css
.surface { position: relative; isolation: isolate; border-radius: 24px; }
.surface::before {                       /* body: tint + frost, on a pseudo-element so nested glass works */
  content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit;
  background: linear-gradient(145deg, rgb(255 255 255 / .12), transparent 42%), rgb(14 17 24 / .4);
  -webkit-backdrop-filter: blur(15px) saturate(1.4);
  backdrop-filter: blur(15px) saturate(1.4);
}
.surface::after {                        /* rim: a gradient ring, cut out with a mask */
  content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1.25px; pointer-events: none;
  background: linear-gradient(145deg, rgb(255 255 255 / .8), rgb(255 255 255 / .1) 45%, rgb(255 255 255 / .5));
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
```

Plus the solid versions for `prefers-reduced-transparency`, `prefers-contrast` and `forced-colors`.

## CSS worth knowing

| Technique | Use in glass |
|---|---|
| `@property --x { syntax: "<number>" }` | Makes the transparency dial animatable |
| `color-mix(in srgb, var(--tint) 40%, transparent)` | Alpha from any colour token |
| `light-dark(a, b)` + `color-scheme` | One class for both themes |
| `mask … exclude` | Gradient borders that follow rounded corners |
| `conic-gradient` in the ring | Rainbow edge |
| `corner-shape: superellipse(1.6)` | Continuous corners where supported, round elsewhere |
| Anchor positioning | A selection lens that follows `[aria-current]` without script |
| `linear()` easing | Real springs in transitions |
| `mask-image: linear-gradient(#000 60%, transparent)` on a blurred layer | Progressive blur under a header. Put the mask on the blur layer itself, never on a parent |
| `animation-timeline: scroll()` | Raise the density as content scrolls beneath |
| `env(safe-area-inset-*)` | Bars on phones with notches |

Denser on scroll, without script:

```css
@supports (animation-timeline: scroll()) {
  .header { animation: settle linear both; animation-timeline: scroll(); animation-range: 0 200px; }
  @keyframes settle { from { --glass-transparency: 95 } to { --glass-transparency: 55 } }
}
```

## Tailwind

Import `glass.css` next to Tailwind and use both: `class="glass glass-card glass-60 p-8 max-w-md"`. Load it after preflight. To keep Tailwind utilities stronger, use `@import "./glass.css" layer(components);`.

Without the file: `node scripts/glass.mjs export tailwind --transparency 60 --tint "#ffffff"`.

Do not add `border`, `bg-*` or `backdrop-blur-*` to a `.glass` element.

## React, Vue, Svelte

It is classes and custom properties, so no wrapper is required. A small one is handy:

```tsx
type Look = "studio" | "clear" | "frosted" | "reading" | "crystal" | "droplet" | "neon";
export function Glass({ as: Tag = "div", look = "studio", transparency, className = "", style, ...rest }:
  { as?: React.ElementType; look?: Look; transparency?: number } & React.HTMLAttributes<HTMLElement>) {
  const dial = transparency === undefined ? {} : { "--glass-transparency": transparency };
  return <Tag className={`glass glass-${look} ${className}`} style={{ ...dial, ...style } as React.CSSProperties} {...rest} />;
}
```

`glass.js` touches the DOM only when called. Import it for its side effect in a client component and call `GlassUI.auto()` once in an effect; call `destroy()` on cleanup. It watches for added and removed elements itself.

```tsx
useEffect(() => { let g; import("./glass.js").then(() => { g = globalThis.GlassUI.auto(); }); return () => g?.destroy(); }, []);
```

## Traps

| Symptom | Cause | Fix |
|---|---|---|
| Glass inside glass shows no blur | The parent has `backdrop-filter` itself and becomes the backdrop root | Put the filter on `::before` (as `.glass` does) |
| Glass sees only its parent | A parent has `filter`, `opacity < 1`, `mask`, `clip-path`, `mix-blend-mode` or matching `will-change` | Move that property to a sibling |
| No blur in Safari at all | `url()` in `backdrop-filter`: WebKit drops the whole list | Let `glass.js` set it, only in Chromium |
| Blur shows square corners | Radius missing on the filtered element | `border-radius: inherit` on the pseudo-element |
| Colour seams at the edges | Bright pixels outside are not sampled | Expected at large blur; hide it with the rim |
| Text became blurry | `filter: blur()` instead of `backdrop-filter` | Use the backdrop version |
| Glass on a white page looks like nothing | No backdrop | See transform.md, step 3 |
| Menu or tooltip is cut off | `overflow: hidden` on the glass | Use `popover` or a portal |
| Flicker while a parent animates opacity | Backdrop root changes during the animation | Animate transform, or the glass itself |

## Performance

- On a stage, glass that overlaps other glass costs an extra copy and blur of the scene. Side by side is cheap.
- `rain`, `fluted` and heavy frost are the slowest looks. Over a moving backdrop keep them to a card or a bar, or pass `{ dpr: 1 }` to `GlassUI.stage()`. A still backdrop is drawn once and then costs nothing.

- Cost grows with *blurred area × blur radius*. A full-width header is fine. A full-screen blur under a playing video is not.
- Aim for at most 6–8 glass surfaces visible at once. Give long lists solid rows.
- Above 40 px of blur nothing visible changes.
- `GlassUI.stage()` redraws only when something moved, or while its video or canvas is running.
- Do not put `will-change` on everything. It uses memory and can break nesting.
- On weak devices raise the fill to 86% and remove the blur; it still reads as glass.

## Support

`backdrop-filter`, `color-mix`, `@property`, `light-dark()` and `:has()` are in all current major browsers. Safari before 18 needs `-webkit-backdrop-filter`. Without support, `.glass` falls back to an 86% fill.
