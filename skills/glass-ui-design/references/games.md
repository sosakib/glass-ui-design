# Games and real-time 3D

## HUD design

- Glass suits panels that stay over moving scenes: inventory, map, dialogue, pause menu. Numbers read in a split second (health, ammo) need a dark backing or an outline.
- Moving backdrops change contrast every frame. Stay at 30–45% transparency for text, or dim the scene when a menu opens.
- Blur costs fill rate. Blur the scene *once* into a small texture and let every panel sample it.
- Keep the light angle of the HUD fixed. A slight parallax or a moving glint sells the depth.

## Animation

| Moment | Glass does |
|---|---|
| Panel opens | Scale 0.96 → 1, transparency 100 → target, 0.35 s spring |
| Selection moves | One lens glides; neighbours do not change |
| Damage or alert | Tint pulses, never the blur |
| Item collected | A droplet detaches and melts into the counter (`merge`) |
| Boss or level intro | 3D body in `liquid` mode with the logo behind it |

Sprite sheets and cut-ins: render frames with `scripts/render.mjs --alpha --out clip.webm`, or stills with `--at 0,0.033,0.066,…`.

## Godot 4

`assets/native/glass.gdshader` on a `ColorRect` or `Panel`. Update `size` when the node resizes. A second glass panel above the first needs a `BackBufferCopy` node in between, because Godot copies the screen only once by itself.

## Unity (URP)

`assets/native/GlassURP.shader` on a quad or world-space canvas. Turn on *Opaque Texture* in the URP asset. That texture holds opaque objects only: transparent effects and other UI do not appear behind the glass. For glass over UI, render the lower UI with a second camera into a texture and sample that.

## Unreal

- UMG: `Background Blur` widget (strength = blur) with an image above it for tint and rim.
- World: translucent material, *Lighting Mode: Surface ForwardShading*, refraction by index of refraction, roughness for frost, thin translucent shading model for coloured glass.

## three.js and React Three Fiber

```js
const glass = new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0.08, ior: 1.5, thickness: 0.6, dispersion: 3, clearcoat: 1 });
scene.environment = envMap;
```

- `node scripts/glass.mjs export three --transparency 80` prints matching values. `roughness` is frost, `attenuationColor` is tint.
- Without an environment map glass looks like grey plastic. This is the most common mistake.
- `thickness` is in world units. 0 gives a soap bubble.
- Transmissive objects do not see each other, only opaque ones.
- One hero object instead of a full scene: `assets/glass3d.js` needs no library.

## Browser games

Canvas or WebGL game with HTML HUD: `.glass` over the game canvas works directly. For real refraction pass the game canvas to `GlassUI.stage(container, { background: gameCanvas })`. If the picture stays black, create the game's context with `preserveDrawingBuffer: true` or draw the HUD in the same frame.

## Checked and unchecked

The Godot, Unity and Android shaders share the optics of the web engine and pass a syntax check, but they were not run inside those engines here. Open them in the user's project and look before calling it done.
