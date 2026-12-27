# Converting an existing interface

The goal is the same product in a new material: same structure, same behaviour, same words.

## 1. Look and list

- Run the app or open the screens. Note the backdrop of each screen: image, colour, scrolling content, or nothing.
- `node scripts/glass.mjs plan <path>` lists solid, lifted surfaces with a role and a suggested class. It reads CSS, HTML, JSX, Vue, Svelte and Tailwind classes. Treat it as a first draft: it judges by names.
- `node scripts/glass.mjs audit <path>` shows existing glass problems.

## 2. Decide

Sort surfaces into four groups:

| Group | Action |
|---|---|
| Navigation, toolbars, floating controls | Glass first. Largest effect, lowest risk |
| Menus, dialogs, toasts | Dense glass (25–45) |
| Cards | Glass only if the page has a backdrop worth showing |
| Text, tables, forms, code | Stay solid |

Tell the user what you leave solid and why, in one line. If they want everything as glass, do it, and protect text with `.glass-legible`.

## 3. Give it a backdrop

Most products sit on white or grey, where glass is invisible. Options, from quiet to loud:

1. Content scrolling under fixed navigation. Often enough on its own.
2. Two or three large, soft colour fields from the brand palette, fixed behind the page.
3. A photo, illustration or video in the hero, with solid sections below.

Add it as one fixed element at `z-index: -1` on the body, not per card.

## 4. Convert

Keep the project's own tokens and components. Two routes:

**Add classes** when you can edit the markup:

```diff
- <header class="navbar">
+ <header class="navbar glass glass-nav-header glass-frosted">
```

**Map a mixin or variables** when you cannot. Put the glass rules on the existing selectors:

```css
.navbar, .dropdown-menu { position: relative; isolation: isolate; background: none; }
.navbar::before, .dropdown-menu::before {
  content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit;
  background: color-mix(in srgb, var(--surface) 40%, transparent);
  -webkit-backdrop-filter: blur(15px) saturate(1.4); backdrop-filter: blur(15px) saturate(1.4);
}
```

Then remove what fights the glass:

- opaque `background` on the element *and* on wrappers inside it
- hard one-colour borders (the rim replaces them)
- strong, tight shadows
- `overflow: hidden` on parents that cut off the shadow
- `filter`, `opacity < 1`, `mask` or `will-change` on parents: they stop glass from seeing the page

Do not keep both an old border and the new rim.

## 5. One dial for the product

```css
:root { --glass-transparency: 60; }
.dialog { --glass-transparency: 35; }   /* denser where people read */
```

For relative steps, define your own scale once: `--nav: 60; --menu: 40; --button: 85`.

## 6. Check

- Compare screenshots before and after at the same size. Nothing should have moved.
- Scroll real content under every fixed glass element, including white images and black images.
- Open every overlay. Tab through everything.
- Turn on reduced transparency and dark mode.
- `audit` again: no errors.

## Reporting back

State which surfaces became glass and at what transparency, which stayed solid, what backdrop was added, and the lowest measured contrast.
