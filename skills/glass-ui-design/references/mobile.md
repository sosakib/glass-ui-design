# Mobile: iOS, Android, Flutter, React Native

## iOS and iPadOS

- iOS 26+: `.glassEffect(.regular.tint(…).interactive(), in: shape)`, `GlassEffectContainer`, `.buttonStyle(.glass)`. Tab bars, toolbars and sheets are glass already: remove custom backgrounds first.
- Copy `assets/native/GlassSurface.swift`. It uses Liquid Glass on iOS 26, a material before that, and a solid fill with Reduce Transparency or Increase Contrast.
- `.clear` is for media only and needs a dimmed backdrop for text. The file switches to it at 85% and above.
- Morph between states with `glassEffectID` inside one container.
- Do not animate `opacity` on glass. Use `glassEffectTransition` or switch the glass in and out.

## Android

| Need | Use |
|---|---|
| Compose, all versions | Haze 2: `Modifier.hazeSource(state)` on the content, `Modifier.hazeBlur(…)` on the glass. Android 11 and older show a translucent fill by default |
| Refraction out of the box | `haze-glass` with `GlassStyle.regular` or `.clear` |
| Your own optics | `assets/native/glass.agsl` through `RuntimeShader` (Android 13+) |
| Behind a dialog window | `FLAG_BLUR_BEHIND` / `setBackgroundBlurRadius` (Android 12+, may be off on the device) |

`node scripts/glass.mjs export compose --transparency 60` prints a matching Haze style. Check the current Haze release for exact names.

Material 3 expects tonal surfaces. Keep glass for bars, sheets and media controls, and keep Material's shapes and touch feedback.

## Flutter

Copy `assets/native/glass_surface.dart`:

```dart
GlassSurface(transparency: 60, borderRadius: 28, padding: const EdgeInsets.all(20), child: child)
```

- For edge refraction, add `glass.frag` under `flutter: shaders:`, load it once with `GlassLens.load()` and pass it as `lens`. It needs Impeller; elsewhere the widget falls back to blur.
- Several blurred widgets in one view: wrap them in `BackdropGroup` and use `BackdropFilter.grouped` to share the blur.
- Never put a `BackdropFilter` without a clip into a list. It blurs the whole screen.

## React Native and Expo

- iOS 26: `expo-glass-effect` with `GlassView` and `GlassContainer`. Check `isLiquidGlassAvailable()`.
- Elsewhere: `expo-blur`. On Android wrap the content in `BlurTargetView` and pass `blurTarget` and `blurMethod`.
- `node scripts/glass.mjs export react-native --transparency 60` prints both branches.
- Avoid `opacity` below 1 on a `GlassView` or its parents: the effect can disappear.
- React Native Web can use `glass.css` directly.

## For every phone

- Thumb reach: bars at the bottom, floating, 8–12 px from the edges and above the home indicator.
- Targets 44 pt (iOS) or 48 dp (Android), whatever the visible glass size.
- One blurred bar at the top, one at the bottom, at most one floating control while scrolling.
- Test outdoors-bright and dark mode, with long text and large type settings.
- Read the system settings: Reduce Transparency (iOS), high contrast text and battery saver (Android).
