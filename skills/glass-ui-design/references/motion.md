# Motion, video and ads

`scripts/render.mjs` records any page, frame by frame, with exact timing. The result does not depend on how fast the computer is.

```bash
node scripts/render.mjs scene.html --out clip.mp4 --w 1080 --h 1920 --seconds 8
node scripts/render.mjs scene.html --out clip.mov --alpha          # ProRes 4444 with transparency, for editing apps
node scripts/render.mjs scene.html --out still.png --at 0,2.5,6    # check frames before a full render
```

Formats: `.mp4`, `.mov` (ProRes 4444), `.webm`, `.gif`, `.webp`, `.png`, `.jpg`. Transparent: `.mov`, `.webm`, `.webp`, `.png`.

## A scene is one function

```html
<script>
  window.duration = 8;
  const stage = GlassUI.stage("#scene", { background: paint }).manual();   // no live clock
  window.renderAt = (t) => {
    card.style.translate = `0 ${40 * (1 - ease(t / 0.8))}px`;
    card.style.setProperty("--glass-transparency", 100 - 40 * ease((t - 0.2) / 0.8));
    stage.invalidate();
    stage.draw(t);
  };
</script>
```

- Everything is a function of `t`. No `Date.now()`, no timers, no random numbers without a fixed seed.
- Pages without `renderAt` work too, if they only use CSS or Web Animations.
- For a seamless loop, build motion from `sin(2π t / duration)`.
- Portrait and landscape from the same scene: position in percent and render twice with other `--w` and `--h`.
- `quality: 2` or `--scale 2` for clean edges in final renders.

## Order of layers

1. Backdrop: image, video or painted canvas
2. Flat glass panels (`stage`)
3. 3D body (`Glass3D` with the same backdrop at the same size, so the picture lines up)
4. Icons and text on the glass
5. Captions

## Glass over existing footage

Glass can only bend what it is given. Put the footage in the scene as the backdrop and render the finished picture. A transparent clip carries tint, rim, light and shadow, but the footage under it in the editing app will not refract.

For a `<video>` backdrop, seek in `renderAt`: set `video.currentTime = t` and wait for the `seeked` event before drawing.

## Ads and reels

- First second: the glass already moving over something high-contrast.
- One idea per scene, 1.5–2.5 s. CSS blur against real refraction side by side explains the effect at once.
- Show the bending: move the glass over type or lines, or move the backdrop under the glass.
- Cut on the beat; let springs settle before the cut.
- Keep text and controls inside the safe areas: for 9:16, away from the top 14% and the bottom 20%.
- Music or voice: `ffmpeg -i clip.mp4 -i voice.m4a -c:v copy -c:a aac -shortest out.mp4`

## Before a long render

Render three stills. Look at them. Then the clip.
