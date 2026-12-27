# Desktop apps: macOS, Windows, Electron, Tauri, Linux

Two kinds of glass exist on the desktop. **In-window** glass blurs your own content. **Behind-window** glass shows the desktop through the window. Decide which one before writing code; most requests for a "transparent app" mean the second.

## macOS

| System | API |
|---|---|
| macOS 26+ | SwiftUI `.glassEffect(_:in:)`, AppKit `NSGlassEffectView`, `.buttonStyle(.glass)` |
| Earlier | SwiftUI materials (`.ultraThinMaterial`), AppKit `NSVisualEffectView` |

- Copy `assets/native/GlassSurface.swift` (SwiftUI) or `GlassWindow.swift` (AppKit). Both pick the right API, map the transparency dial and respect Reduce Transparency.
- Toolbars, sidebars, sheets and menus become glass by themselves when built with the current SDK. Remove custom backgrounds there before adding anything.
- Put neighbouring glass into one `GlassEffectContainer` (`NSGlassEffectContainerView` in AppKit). Glass cannot sample other glass.
- The system owns blur and refraction. `transparency` selects regular or clear and sets the tint strength.
- See-through window: `window.isOpaque = false`, `window.backgroundColor = .clear`, then an `NSVisualEffectView` with `.behindWindow`.

## Windows

| Need | Use |
|---|---|
| Long-lived main window | Mica: `<Window.SystemBackdrop><MicaBackdrop/></Window.SystemBackdrop>` (Windows 11) |
| Flyouts, light windows | `DesktopAcrylicBackdrop` |
| Panel over your own content | `AcrylicBrush` with `TintOpacity` = 1 − transparency |

- Mica only takes the wallpaper's colour; it is not see-through. If the user wants to *see* what is behind, use acrylic.
- Built-in backdrops do not expose tint or opacity. For a dial over the whole window, lay a colour with your alpha over `DesktopAcrylicBackdrop`.
- Acrylic has a fixed blur. Frost does not apply.
- Always set `FallbackColor`. Windows switches acrylic off in Battery Saver, with Transparency effects off and in high contrast.
- Remove opaque page and grid backgrounds, or nothing shows through.

## Electron

```js
const win = new BrowserWindow({
  backgroundColor: "#00000000",
  ...(process.platform === "darwin" && { vibrancy: "under-window", visualEffectState: "active", titleBarStyle: "hiddenInset" }),
  ...(process.platform === "win32" && { backgroundMaterial: "acrylic" }),        // Windows 11 22H2+
});
```

```css
html, body { background: transparent; }
.app { background: rgb(14 17 24 / calc(1 - var(--glass-transparency) / 100)); }
```

- The system blurs what is behind the window. CSS `backdrop-filter` only sees your page, so do not stack both on the root.
- `win.setVibrancy()` and `win.setBackgroundMaterial()` change it at runtime. Vibrancy types: `sidebar`, `menu`, `hud`, `under-window`, …
- Linux has no standard material: use a solid or slightly transparent window.
- Glass *inside* the window: `glass.css` and `GlassUI.auto()`. Electron is Chromium, so live refraction works on every system.

## Tauri 2

`node scripts/glass.mjs export tauri --transparency 60` prints the window config. `liquidGlassRegular` and `liquidGlassClear` need a recent Tauri 2 and macOS 26; `hudWindow` is the fallback for older macOS and `acrylic` covers Windows. Effects need `"transparent": true`, and on macOS `"macOSPrivateApi": true`, which the App Store does not accept.

The webview is WebKit on macOS and Linux: `GlassUI.auto()` stays at the CSS level there. For real refraction use `GlassUI.stage()`.

## Checks

- Test over a white window, a dark window and a busy wallpaper.
- Test the inactive window state: macOS and Windows change the material when a window loses focus.
- Resize quickly. Transparent windows can show trails when the root keeps an opaque layer.
