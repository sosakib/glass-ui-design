/*! glass-ui-design · glass.js · MIT · no dependencies
 *
 * Works as <script src="glass.js">, as a side-effect import, or with require().
 * Everything hangs off one global: GlassUI.
 *
 *   GlassUI.auto()                       edge refraction for .glass over live DOM (Chromium)
 *   GlassUI.stage(container, {background}) real refraction over a known backdrop (any WebGL2 browser)
 *   GlassUI.nav(el) / GlassUI.toggles(el)  behaviour for .glass-nav and .glass-toggle
 *   GlassUI.icon(canvas, {logo, look})     turn a flat logo into a glass tile
 *   new GlassUI.Renderer(canvas)           the raw engine, for canvases and video
 *   GlassUI.LOOKS, GlassUI.material(T)     the same numbers glass.css uses
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.GlassUI = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ════════════════════════ material: one dial, 0–100 ════════════════════════ */

  /** What a given transparency means. glass.css, the engine and every exporter use this. */
  function material(transparency = 70, frost = null) {
    const t = clamp(+transparency, 0, 100) / 100;
    const f = frost == null ? 100 * (1 - t * t) : clamp(+frost, 0, 100);
    return {
      transparency: t * 100,
      fill: 1 - t,                          // alpha of the tint layer
      frost: f,                             // 0–100
      blur: f * 0.24,                       // px, as in CSS blur()
      saturate: 1 + 1.6 * t * (1 - t),      // 1 at both ends, 1.4 in the middle
      rim: 0.2 + 0.5 * t,                   // the edge carries the shape as the body fades
    };
  }

  /* The 30 parameters. Sizes in % are relative to the shape, so one look fits a
     44 px button and a 600 px card. Sizes in px are CSS pixels. */
  const DEFAULTS = {
    // refraction
    refraction: 80,      // 0–300 %   how far the backdrop shifts at the edge
    bevel: 40,           // 0–200 %   width of the curved zone, edge inwards
    ior: 1.5,            // 1–3       index of refraction: water 1.33, glass 1.5, diamond 2.4
    dispersion: 25,      // 0–100     rainbow spread
    bendAxis: 100,       // 0–100     0 = towards the centre, 100 = along the edge normal
    smoothing: 40,       // 0–100     filters stair-steps where the image is squeezed
    // body
    transparency: 88,    // 0–100     the main dial
    frost: null,         // 0–100     null = derived from transparency
    edgeFrost: 0,        // 0–100     extra blur only inside the bevel
    tint: "#0e1118",
    saturation: 100,     // 0–200     100 = automatic
    mix: 100,            // 0–100     whole effect against the untouched backdrop
    feather: 0,          // 0–50 px
    merge: 0,            // 0–200 px  shapes of one layer melt together
    // light
    light: 100,          // 0–300
    lightAngle: -35,     // -180–180  0 = from the top, clockwise
    lightColor: "#ffffff",
    lightWidth: 3,       // 0.5–50 px
    lightSoftness: 40,   // 0–100
    lightWrap: 45,       // 0–100     how far the light runs around the shape
    backLight: 55,       // 0–100 %   light on the opposite edge
    rim: 30,             // 0–100     fine line all around
    rimWidth: 1,         // 0.5–20 px
    glint: 0,            // 0–100     round highlight inside, for drops and lenses
    glintSize: 60,       // 10–200 %
    // shadow
    shadow: 28,          // 0–100     0 = off
    shadowDistance: 10,  // 0–200 px
    shadowSoftness: 34,  // 0–200 px
    shadowColor: "#000000",
    // output
    quality: 1,          // 1–4       1, 4, 9 or 16 samples per pixel
  };

  const LOOKS = {
    studio:  { transparency: 86, frost: 16, refraction: 92, bevel: 40, ior: 1.52, dispersion: 34, lightAngle: -80, light: 115, lightWidth: 3, lightWrap: 40, backLight: 60, rim: 26 },
    clear:   { transparency: 92, frost: 6, refraction: 56, bevel: 24, ior: 1.45, dispersion: 10, lightAngle: 0, light: 80, lightWidth: 1.6, lightSoftness: 20, rim: 26, shadow: 16 },
    frosted: { transparency: 62, frost: 88, refraction: 34, bevel: 24, ior: 1.45, dispersion: 8, lightAngle: -20, light: 95, lightWidth: 1.4, lightSoftness: 10, rim: 34, shadow: 22 },
    reading: { transparency: 40, frost: 100, refraction: 34, bevel: 26, ior: 1.45, dispersion: 10, lightAngle: -35, light: 90, lightWidth: 2, rim: 24, shadow: 26 },
    crystal: { transparency: 98, frost: 0, refraction: 105, bevel: 30, ior: 1.8, dispersion: 92, lightAngle: -45, light: 150, lightWidth: 1.4, lightSoftness: 0, lightWrap: 60, backLight: 85, rim: 40, shadow: 20 },
    droplet: { transparency: 97, frost: 0, refraction: 120, bevel: 200, ior: 1.4, dispersion: 16, lightAngle: -40, light: 90, lightWidth: 6, lightSoftness: 80, backLight: 90, rim: 22, glint: 62, glintSize: 60, shadow: 38, shadowDistance: 12, shadowSoftness: 22 },
    neon:    { transparency: 78, frost: 4, refraction: 130, bevel: 92, ior: 1.5, dispersion: 38, lightAngle: 0, light: 95, lightWidth: 1.6, lightSoftness: 15, backLight: 45, rim: 34, shadow: 30, tint: "#070910" },
  };

  /** Resolve a look name or object plus overrides into all 30 parameters. */
  function resolve(look, overrides) {
    const base = typeof look === "string" ? LOOKS[look] : look;
    if (typeof look === "string" && !base) throw new Error(`Unknown look "${look}". Use one of: ${Object.keys(LOOKS).join(", ")}`);
    return Object.assign({}, DEFAULTS, base, overrides);
  }

  /* ════════════════════════ colour ════════════════════════ */

  let probe;
  function rgb(color) {
    if (Array.isArray(color)) return color.slice(0, 3);
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color);
    if (hex) {
      const h = hex[1].length === 3 ? hex[1].replace(/./g, "$&$&") : hex[1];
      return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    }
    if (typeof document === "undefined") throw new Error(`Colour "${color}" needs a browser; use #rrggbb here`);
    probe = probe || new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = color;
    probe.fillRect(0, 0, 1, 1);
    return [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v / 255);
  }

  /* ════════════════════════ optics, shared by shader and SVG path ════════════════════════
     x is the position inside the bevel: 0 at the edge, 1 where the glass turns flat.
     The surface is a quarter superellipse. Snell's law gives the sideways shift. */

  function lateral(x, ior, power) {
    if (x >= 1) return 0;
    const u = 1 - Math.max(x, 0.004);
    const slope = Math.pow(u, power - 1) * Math.pow(1 - Math.pow(u, power), 1 / power - 1);
    const sin = slope / Math.hypot(1, slope);
    return Math.tan(Math.asin(sin) - Math.asin(sin / ior));
  }
  /** Beyond 90 px the bevel grows slowly, so big panels do not turn into fishbowls. */
  const opticalSize = (half) => (half <= 90 ? half : 90 + (half - 90) * 0.35);
  const bevelPower = (bevel) => (bevel >= 100 ? 2 : 2 + (100 - bevel) * 0.012);

  /* ════════════════════════ shaders ════════════════════════ */

  const VERT = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

  const COPY = `#version 300 es
  precision highp float; uniform sampler2D uTex; uniform vec2 uRes; uniform vec4 uPlace; uniform vec4 uFill; out vec4 o;
  void main(){
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 uv = (p - uPlace.xy) / uPlace.zw;
    bool inside = all(greaterThanEqual(uv, vec2(0.))) && all(lessThanEqual(uv, vec2(1.)));
    vec4 c = texture(uTex, vec2(uv.x, 1. - uv.y));
    o = vec4(inside ? mix(uFill.rgb, c.rgb, c.a) : uFill.rgb, 1.);
  }`;

  const GLASS = `#version 300 es
  precision highp float;
  #define MAX 8
  #define TAPS 24
  uniform sampler2D uBack, uMask;
  uniform vec2 uRes;
  uniform int uCount, uQuality, uOverlay;
  uniform vec4 uBox[MAX];          // centre, half size
  uniform vec3 uForm[MAX];         // radius, corner exponent, is mask
  uniform vec4 uMaskBox; uniform float uMaskIn;
  uniform float uMerge, uFeather, uUnit;
  uniform vec4 uBend;              // refraction, bevel, ior, dispersion
  uniform vec4 uBend2;             // bend axis, smoothing, frost px, edge frost px
  uniform vec4 uBody;              // tint rgb, fill
  uniform vec4 uBody2;             // saturation, mix, power, -
  uniform vec4 uLight;             // rgb, strength
  uniform vec4 uLight2;            // direction to light xy, width, softness
  uniform vec4 uLight3;            // wrap, back, rim, rim width
  uniform vec2 uGlint;             // strength, size
  uniform vec4 uShadow;            // rgb, opacity
  uniform vec2 uShadow2;           // distance, softness
  out vec4 o;

  float boxSd(vec2 p, vec4 b, vec2 f){
    vec2 q = abs(p - b.xy) - b.zw + f.x;
    vec2 m = max(q, 0.);
    float corner = f.y <= 2.01 ? length(m) : pow(pow(m.x, f.y) + pow(m.y, f.y), 1. / f.y);
    return min(max(q.x, q.y), 0.) + corner - f.x;
  }
  float maskSd(vec2 p){
    vec2 q = (p - uMaskBox.xy) / uMaskBox.zw;
    vec2 c = clamp(q, 0., 1.);
    return texture(uMask, c).r * uUnit + length((q - c) * uMaskBox.zw);
  }
  float one(int i, vec2 p){ return uForm[i].z > .5 ? maskSd(p) : boxSd(p, uBox[i], uForm[i].xy); }

  float sdf(vec2 p){
    float d = one(0, p);
    for(int i = 1; i < uCount; i++){
      float e = one(i, p);
      if(uMerge > 0.){ float h = max(uMerge - abs(d - e), 0.) / uMerge; d = min(d, e) - h*h*uMerge*.25; }
      else d = min(d, e);
    }
    return d;
  }
  vec2 grad(vec2 p){
    const vec2 e = vec2(1., 0.);
    vec2 g = vec2(sdf(p+e.xy) - sdf(p-e.xy), sdf(p+e.yx) - sdf(p-e.yx));
    float l = length(g);
    return l > 1e-4 ? g / l : vec2(0.);
  }
  // Slope over a wider step, not normalised. Where two sides meet it shrinks to zero,
  // so a bevel that spans the whole shape reads as one lens instead of a folded envelope.
  vec2 wideGrad(vec2 p, float e){
    return vec2(sdf(p+vec2(e,0.)) - sdf(p-vec2(e,0.)), sdf(p+vec2(0.,e)) - sdf(p-vec2(0.,e))) / (2. * e);
  }
  // centre and half size of the shape that dominates here
  vec4 nearest(vec2 p){
    vec4 sum = vec4(0.); float w = 0.;
    for(int i = 0; i < uCount; i++){
      float k = exp(-max(one(i, p), -200.) / (uMerge * .5 + 6.));
      sum += uBox[i] * k; w += k;
    }
    return sum / max(w, 1e-6);
  }
  float lateral(float x, float ior, float power){
    if(x >= 1.) return 0.;
    float u = 1. - max(x, .004);
    float s = pow(u, power - 1.) * pow(1. - pow(u, power), 1. / power - 1.);
    float si = s / sqrt(1. + s*s);
    return tan(asin(si) - asin(si / ior));
  }
  vec3 back(vec2 p, float lod){ return textureLod(uBack, vec2(p.x, uRes.y - p.y) / uRes, lod).rgb; }

  vec4 shade(vec2 p){
    float sd = sdf(p);
    vec3 bg = back(p, 0.);
    vec2 L = uLight2.xy;

    // shadow falls away from the light, only outside the glass
    float ssd = sdf(p + L * uShadow2.x);
    float shadow = uShadow.a * smoothstep(uShadow2.y, -uShadow2.y, ssd);

    float soft = 1. + 2. * uFeather;
    float cover = clamp(.5 - sd / soft, 0., 1.);
    if(cover <= 0.){
      return uOverlay == 1 ? vec4(uShadow.rgb * shadow, shadow) : vec4(mix(bg, uShadow.rgb, shadow), 1.);
    }

    vec2 n = grad(p);
    vec4 near = nearest(p);
    float halfMin = min(near.z, near.w);
    float cap = 90. * uUnit;
    float size = halfMin <= cap ? halfMin : cap + (halfMin - cap) * .35;
    float zone = max(min(size * uBend.y, halfMin * .999), 1.);
    float d = max(-sd, 0.);
    float x = d / zone;

    // refraction
    vec2 toCentre = near.xy - p;
    toCentre /= max(length(toCentre), 1e-3);
    vec2 slope = wideGrad(p, max(1., zone * .5 * smoothstep(0., .55, x)));
    vec2 dir = mix(toCentre * min(length(slope), 1.), -slope, uBend2.x);
    float shift = lateral(x, uBend.z, uBody2.z) * size * uBend.x;

    // one set of taps does frost and dispersion together
    // how strongly neighbouring pixels spread apart in the backdrop, from the slope of the shift
    float next = lateral((d + 1.) / zone, uBend.z, uBody2.z) * size * uBend.x;
    float squeeze = clamp(abs(1. + next - shift), 1., 24.);
    float radius = uBend2.z * 2. + uBend2.w * 2. * (1. - clamp(x, 0., 1.));
    float lod = max(log2(max(radius * .36, 1.)), log2(squeeze) * uBend2.y * 2.);
    vec3 col = vec3(0.), weight = vec3(0.);
    // no colour split, no spectral weights: plain frost stays neutral
    float split = clamp(shift * uBend.w / (radius * .35 + 1.5), 0., 1.);
    for(int i = 0; i < TAPS; i++){
      float fi = float(i) + .5;
      float r = sqrt(fi / float(TAPS));
      float a = fi * 2.39996323;
      float wave = fract(fi * .61803399) * 2. - 1.;         // -1 red … 1 blue
      vec3 w = mix(vec3(.5), max(1. - abs(wave - vec3(-.62, 0., .62)) / vec3(.72), 0.), split) * exp(-1.8 * r * r);
      vec2 q = p + dir * shift * (1. + wave * uBend.w) + vec2(cos(a), sin(a)) * r * radius;
      col += back(q, lod) * w; weight += w;
    }
    col /= weight;

    float grey = dot(col, vec3(.2126, .7152, .0722));
    col = clamp(mix(vec3(grey), col, uBody2.x), 0., 1.);
    col = mix(col, uBody.rgb, uBody.a);

    // light: a band that is brightest where the edge faces the light
    float facing = dot(n, L);
    float k = mix(4., .8, uLight3.x);
    float front = pow(clamp(facing * .5 + .5, 0., 1.), k);
    float behind = pow(clamp(-facing * .5 + .5, 0., 1.), k) * uLight3.y;
    float band = exp(-pow(d / uLight2.z, mix(2.4, .85, uLight2.w)));
    float dark = exp(-d / (uLight2.z * 1.8)) * (1. - max(front, behind));
    col *= 1. - .22 * dark * min(uLight.a, 1.);              // keeps the edge visible on white
    float line = exp(-pow(d / uLight3.w, 2.)) * uLight3.z;
    float add = band * (front + behind) * uLight.a * .72 + line * .6;
    col = 1. - (1. - col) * (1. - clamp(uLight.rgb * add, 0., 1.));

    // glint
    if(uGlint.x > 0.){
      vec2 c = near.xy + L * (near.zw - halfMin * .58);
      float g = length((p - c) / (halfMin * uGlint.y * .55));
      col = 1. - (1. - col) * (1. - uLight.rgb * uGlint.x * exp(-2.6 * g * g));
    }

    float amount = cover * uBody2.y;
    if(uOverlay == 1){
      float s = shadow * (1. - cover);
      return vec4(col * amount + uShadow.rgb * s, amount + s);
    }
    return vec4(mix(mix(bg, uShadow.rgb, shadow * (1. - cover)), col, amount), 1.);
  }

  void main(){
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    if(uQuality <= 1){ o = shade(p); return; }
    vec4 sum = vec4(0.);
    for(int y = 0; y < uQuality; y++) for(int x = 0; x < uQuality; x++)
      sum += shade(p + (vec2(x, y) + .5) / float(uQuality) - .5);
    o = sum / float(uQuality * uQuality);
  }`;

  /* ════════════════════════ renderer ════════════════════════ */

  function program(gl, frag) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace("[0]", "");
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  /** Refracts a known backdrop. Coordinates are CSS pixels, origin top left. */
  class Renderer {
    static supported() {
      if (typeof document === "undefined") return false;
      const gl = document.createElement("canvas").getContext("webgl2");
      if (gl) gl.getExtension("WEBGL_lose_context")?.loseContext();
      return !!gl;
    }

    /** overlay: draw only glass and shadow on a transparent canvas, so the page shows around it. */
    constructor(canvas, { dpr = null, overlay = false } = {}) {
      this.canvas = canvas;
      this.overlay = overlay;
      this.dpr = dpr;
      const gl = (this.gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }));
      if (!gl) throw new Error("WebGL2 is not available");
      this.place = { fit: "cover" };
      this._init();
      canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener("webglcontextrestored", () => { this._init(); this.lost = false; this.onrestore?.(); });
    }

    _init() {
      const gl = this.gl;
      this.copy = program(gl, COPY);
      this.glass = program(gl, GLASS);
      gl.bindVertexArray(gl.createVertexArray());
      this.source = this._texture(gl.LINEAR);
      this.blank = this._texture(gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      this.scenes = null;
      this.masks = new WeakMap();
      this.uploaded = null;
    }

    _texture(min) {
      const gl = this.gl, t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    resize(width, height) {
      const dpr = this.dpr || (typeof devicePixelRatio === "number" ? Math.min(devicePixelRatio, 2) : 1);
      this.unit = dpr;
      this.width = width;
      this.height = height;
      const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
        this._dropScenes();
      }
      return this;
    }

    _dropScenes() {
      this.scenes?.forEach((s) => { this.gl.deleteTexture(s.tex); this.gl.deleteFramebuffer(s.fbo); });
      this.scenes = null;
    }

    _sceneBuffers() {
      if (this.scenes) return this.scenes;
      const gl = this.gl, w = this.canvas.width, h = this.canvas.height;
      this.scenes = [0, 1].map(() => {
        const tex = this._texture(gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return { tex, fbo };
      });
      return this.scenes;
    }

    /**
     * source: image, video, canvas, ImageBitmap, or a CSS colour.
     * place:  { fit: "cover" | "contain" | "fill", x, y, width, height, position: [0–1, 0–1], color }
     */
    setBackground(source, place) {
      this.back = source;
      if (place) this.place = place;
      this.uploaded = null;
      return this;
    }

    _upload() {
      const gl = this.gl, s = this.back;
      const color = typeof s === "string" ? s : this.place.color || "#000000";
      const fill = [...rgb(color), 1];
      if (!s || typeof s === "string") return { tex: this.blank, place: [0, 0, 1, 1], fill };
      const sw = s.videoWidth || s.naturalWidth || s.displayWidth || s.width;
      const sh = s.videoHeight || s.naturalHeight || s.displayHeight || s.height;
      const ready = sw && sh && !(s.readyState !== undefined && s.readyState < 2) && s.complete !== false;
      if (!ready) return { tex: this.blank, place: [0, 0, 1, 1], fill };
      const isStill = typeof HTMLImageElement !== "undefined" && s instanceof HTMLImageElement;
      if (!isStill || this.uploaded !== s) {
        gl.bindTexture(gl.TEXTURE_2D, this.source);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        this.uploaded = s;
      }
      const { fit = "cover", x = 0, y = 0, width = this.width, height = this.height, position = [0.5, 0.5] } = this.place;
      let w = width, h = height;
      if (fit !== "fill") {
        const k = (fit === "contain" ? Math.min : Math.max)(width / sw, height / sh);
        w = sw * k;
        h = sh * k;
      }
      return { tex: this.source, place: [x + (width - w) * position[0], y + (height - h) * position[1], w, h].map((v) => v * this.unit), fill };
    }

    _mask(mask) {
      const gl = this.gl;
      let m = this.masks.get(mask);
      if (!m) {
        const tex = this._texture(gl.LINEAR);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, mask.width, mask.height, 0, gl.RED, gl.FLOAT, mask.data);
        this.masks.set(mask, (m = { tex }));
      }
      return m.tex;
    }

    /**
     * layers: [{ shapes: [{ x, y, width, height, radius, corner }], look, params, mask }]
     * Up to 8 shapes per layer. Later layers refract earlier ones.
     */
    render(layers = []) {
      if (this.lost || this.gl.isContextLost()) return this;
      if (!this.width) this.resize(this.canvas.clientWidth || this.canvas.width, this.canvas.clientHeight || this.canvas.height);
      const gl = this.gl, W = this.canvas.width, H = this.canvas.height, k = this.unit;
      const scenes = this._sceneBuffers();
      const src = this._upload();
      gl.viewport(0, 0, W, H);
      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);

      gl.useProgram(this.copy.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(this.copy.u.uTex, 0);
      gl.uniform2f(this.copy.u.uRes, W, H);
      gl.uniform4fv(this.copy.u.uPlace, src.place);
      gl.uniform4fv(this.copy.u.uFill, src.fill);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scenes[0].fbo);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (this.overlay) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      else gl.drawArrays(gl.TRIANGLES, 0, 3);

      let from = 0;
      layers.forEach((layer, index) => {
        const shapes = (layer.shapes || []).slice(0, 8);
        if (layer.mask) shapes.splice(0, shapes.length, { ...layer.mask.box, isMask: true });
        if (!shapes.length) return;
        const P = resolve(layer.look, layer.params);
        const M = material(P.transparency, P.frost);
        const { p, u } = this.glass;
        gl.useProgram(p);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, scenes[from].tex);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.uniform1i(u.uBack, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, layer.mask ? this._mask(layer.mask) : this.blank);
        gl.uniform1i(u.uMask, 1);

        const box = new Float32Array(32), form = new Float32Array(24);
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        shapes.forEach((s, i) => {
          const hw = (s.width / 2) * k, hh = (s.height / 2) * k, cx = s.x * k + hw, cy = s.y * k + hh;
          // a mask is as thick as its thickest stroke, not as its bounding box
          box.set(s.isMask ? [cx, cy, layer.mask.inside * k, layer.mask.inside * k] : [cx, cy, hw, hh], i * 4);
          form.set([Math.min((s.radius ?? 24) * k, hw, hh), s.corner || 2, s.isMask ? 1 : 0], i * 3);
          x0 = Math.min(x0, cx - hw); y0 = Math.min(y0, cy - hh); x1 = Math.max(x1, cx + hw); y1 = Math.max(y1, cy + hh);
        });
        if (layer.mask) {
          const b = layer.mask.box;
          gl.uniform4f(u.uMaskBox, b.x * k, b.y * k, b.width * k, b.height * k);
        }
        const a = (P.lightAngle * Math.PI) / 180;
        gl.uniform2f(u.uRes, W, H);
        gl.uniform1i(u.uCount, shapes.length);
        gl.uniform1i(u.uQuality, clamp(Math.round(P.quality), 1, 4));
        gl.uniform4fv(u.uBox, box);
        gl.uniform3fv(u.uForm, form);
        gl.uniform1f(u.uUnit, k);
        gl.uniform1f(u.uMerge, P.merge * k);
        gl.uniform1f(u.uFeather, P.feather * k);
        gl.uniform4f(u.uBend, P.refraction / 100, P.bevel / 100, Math.max(P.ior, 1), (P.dispersion / 100) * 0.42);
        gl.uniform4f(u.uBend2, P.bendAxis / 100, P.smoothing / 100, M.blur * k, P.edgeFrost * 0.24 * k);
        gl.uniform4f(u.uBody, ...rgb(P.tint), M.fill);
        gl.uniform4f(u.uBody2, (M.saturate * P.saturation) / 100, P.mix / 100, bevelPower(P.bevel), 0);
        gl.uniform4f(u.uLight, ...rgb(P.lightColor), P.light / 100);
        gl.uniform4f(u.uLight2, Math.sin(a), -Math.cos(a), Math.max(P.lightWidth, 0.3) * k, P.lightSoftness / 100);
        gl.uniform4f(u.uLight3, P.lightWrap / 100, P.backLight / 100, P.rim / 100, Math.max(P.rimWidth, 0.3) * k);
        gl.uniform2f(u.uGlint, P.glint / 100, Math.max(P.glintSize, 5) / 100);
        gl.uniform4f(u.uShadow, ...rgb(P.shadowColor), P.shadow / 100);
        gl.uniform2f(u.uShadow2, P.shadowDistance * k, Math.max(P.shadowSoftness, 0.5) * k);

        const pad = (P.shadow > 0 ? P.shadowDistance + P.shadowSoftness : 0) * k + (P.feather + P.merge * 0.3 + 2) * k;
        const sx = Math.floor(Math.max(0, x0 - pad)), sy = Math.floor(Math.max(0, H - (y1 + pad)));
        const sw = Math.ceil(Math.min(W, x1 + pad)) - sx, sh = Math.ceil(Math.min(H, H - (y0 - pad))) - sy;
        if (sw <= 0 || sh <= 0) return;

        if (index < layers.length - 1) {
          const to = 1 - from;
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scenes[from].fbo);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scenes[to].fbo);
          gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, scenes[to].fbo);
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(sx, sy, sw, sh);
          gl.uniform1i(u.uOverlay, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.disable(gl.SCISSOR_TEST);
          this._next = to;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(sx, sy, sw, sh);
        gl.uniform1i(u.uOverlay, this.overlay ? 1 : 0);
        if (this.overlay) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND);
        gl.disable(gl.SCISSOR_TEST);
        if (index < layers.length - 1) from = this._next;
      });
      return this;
    }

    destroy() {
      this._dropScenes();
      this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  }

  /* ════════════════════════ masks: any drawing becomes a glass shape ════════════════════════ */

  /** Squared distance transform of one row or column (Felzenszwalb and Huttenlocher). */
  function edt1d(f, d, v, z, n) {
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let s;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r));
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) ** 2 + f[v[k]];
    }
  }
  function edt(grid, w, h) {
    const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
      edt1d(f, d, v, z, h);
      for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
      edt1d(f, d, v, z, w);
      for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x]);
    }
    return grid;
  }

  /**
   * Turn the alpha of a canvas into a glass shape.
   * box = where it sits, in CSS px. The canvas may have any resolution.
   */
  function maskFrom(canvas, box, soften = 1) {
    const w = canvas.width, h = canvas.height, scale = box.width / w;
    const px = canvas.getContext("2d").getImageData(0, 0, w, h).data;
    const out = new Float64Array(w * h), inn = new Float64Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const a = px[i * 4 + 3] / 255;
      out[i] = a >= 1 ? 0 : a <= 0 ? 1e10 : Math.max(0, 0.5 - a) ** 2;
      inn[i] = a <= 0 ? 0 : a >= 1 ? 1e10 : Math.max(0, a - 0.5) ** 2;
    }
    edt(out, w, h);
    edt(inn, w, h);
    let data = new Float32Array(w * h), inside = 0;
    for (let i = 0; i < w * h; i++) data[i] = (out[i] - inn[i]) * scale;
    // a light blur rounds the ridge in the middle of each stroke, so it does not refract as a crease
    for (let pass = 0; pass < soften * 2; pass++) {
      const next = new Float32Array(data);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        next[i] = (data[i] * 4 + (data[i - 1] + data[i + 1] + data[i - w] + data[i + w]) * 2 + data[i - w - 1] + data[i - w + 1] + data[i + w - 1] + data[i + w + 1]) / 16;
      }
      data = next;
    }
    for (let i = 0; i < w * h; i++) inside = Math.max(inside, -data[i]);
    return { data, width: w, height: h, box, inside: Math.max(inside, 1) };
  }

  /** Glass lettering for canvases and video. x, y = top left of the text box. */
  function maskText(text, { x = 0, y = 0, font = "700 160px system-ui, sans-serif", size = 160, letterSpacing = "0px", scale = 1.5 } = {}) {
    const c = document.createElement("canvas"), g = c.getContext("2d");
    g.font = font;
    g.letterSpacing = letterSpacing;
    const m = g.measureText(text), pad = 12;
    const w = Math.ceil(m.width) + pad * 2, h = Math.ceil(size * 1.3) + pad * 2;
    c.width = w * scale;
    c.height = h * scale;
    g.scale(scale, scale);
    g.font = font;
    g.letterSpacing = letterSpacing;
    g.textBaseline = "alphabetic";
    g.fillText(text, pad, pad + size);
    return maskFrom(c, { x: x - pad, y: y - pad, width: w, height: h });
  }

  /** The visible lines of an element's text, in viewport coordinates. */
  function textLines(el) {
    const lines = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
    while (walk.nextNode()) {
      const node = walk.currentNode, style = getComputedStyle(node.parentElement);
      let line = null;
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getClientRects()[0];
        if (!r || !r.width) continue;
        if (!line || Math.abs(line.top - r.top) > r.height / 2) lines.push((line = { text: "", left: r.left, top: r.top, height: r.height, style }));
        line.text += node.data[i];
      }
    }
    return lines;
  }
  function maskElementText(el, rect) {
    // tight line heights let letters stick out of their box, so leave room for them
    const scale = Math.min(2, 1600 / rect.width), pad = Math.max(8, Math.ceil(parseFloat(getComputedStyle(el).fontSize) * 0.35));
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = Math.ceil((rect.width + pad * 2) * scale);
    c.height = Math.ceil((rect.height + pad * 2) * scale);
    g.scale(scale, scale);
    for (const l of textLines(el)) {
      const s = l.style;
      g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      g.letterSpacing = s.letterSpacing === "normal" ? "0px" : s.letterSpacing;
      const m = g.measureText(l.text), asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
      const text = s.textTransform === "uppercase" ? l.text.toUpperCase() : l.text;
      g.fillText(text, l.left - rect.left + pad, l.top - rect.top + pad + (l.height - asc - desc) / 2 + asc);
    }
    return Object.assign(maskFrom(c, { x: -pad, y: -pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }), { pad });
  }

  /* ════════════════════════ stage: real refraction on HTML over a known backdrop ════════════════════════ */

  const prefers = (q) => typeof matchMedia === "function" && matchMedia(q).matches;
  const wantsSolid = () => prefers("(prefers-reduced-transparency: reduce)") || prefers("(prefers-contrast: more)") || prefers("(forced-colors: active)");

  function readParams(el, style) {
    const P = {}, num = (name) => parseFloat(style.getPropertyValue(name));
    P.transparency = num("--glass-transparency");
    const frost = num("--glass-frost");
    if (!Number.isNaN(frost)) P.frost = frost;
    P.lightAngle = num("--glass-light-angle");
    const tint = style.getPropertyValue("--glass-tint").trim();
    if (tint) {
      // resolve light-dark() and named colours against this element
      el.__glassTint = el.__glassTint || {};
      const key = tint + style.colorScheme;
      if (el.__glassTint.key !== key) {
        const s = document.createElement("i");
        s.style.cssText = "position:absolute;visibility:hidden;color:var(--glass-tint)";
        el.append(s);
        el.__glassTint = { key, value: rgb(getComputedStyle(s).color) };
        s.remove();
      }
      P.tint = el.__glassTint.value;
    }
    for (const [k, v] of Object.entries(el.dataset)) {
      const name = k.startsWith("glass") && k[5] ? k[5].toLowerCase() + k.slice(6) : null;
      if (name && name in DEFAULTS) P[name] = Number.isNaN(+v) ? v : +v;
    }
    return P;
  }

  /**
   * Draw every [data-glass] element inside `container` with the engine.
   *   background: element (img, video, canvas), CSS colour, or function (ctx, width, height, seconds)
   *   data-glass="look"            studio, clear, frosted, reading, crystal, droplet, neon
   *   data-glass-group="name"      members melt together (see data-glass-merge)
   *   data-glass-<parameter>="n"   any of the 30 parameters, e.g. data-glass-refraction="90"
   *   class "glass-text"           the lettering itself becomes glass
   * Returns null when WebGL2 is missing or the user prefers solid surfaces: the CSS look stays.
   */
  function stage(container, { background, fixed = container === document.body, dpr = null, live = null } = {}) {
    if (typeof container === "string") container = document.querySelector(container);
    if (wantsSolid() || !Renderer.supported()) return null;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "glass-canvas";
    canvas.style.cssText = `position:${fixed ? "fixed" : "absolute"};inset:0;width:100%;height:100%;z-index:-1;pointer-events:none`;
    const cs = getComputedStyle(container);
    if (!fixed && cs.position === "static") container.style.position = "relative";
    container.style.isolation = "isolate";
    container.prepend(canvas);
    const el = background instanceof Element ? background : null;
    if (el && getComputedStyle(el).zIndex === "auto") {
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      el.style.zIndex = -2;
    }
    const engine = new Renderer(canvas, { overlay: true, dpr });
    const painter = typeof background === "function" ? document.createElement("canvas") : null;
    if (painter) {
      painter.style.cssText = canvas.style.cssText + ";z-index:-2";
      painter.setAttribute("aria-hidden", "true");
      container.prepend(painter);
    }
    const isLive = live ?? (!!painter || (el && el.tagName !== "IMG"));
    let last = "", raf = 0, stopped = false, elements = [], force = true;

    const scan = () => {
      const now = [...container.querySelectorAll("[data-glass]")];
      elements.filter((e) => !now.includes(e)).forEach((e) => delete e.dataset.glassLive);
      now.forEach((e) => { if (!("glassLive" in e.dataset)) e.dataset.glassLive = ""; });
      elements = now;
      force = true;
    };
    const watch = new MutationObserver(scan);
    watch.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-glass"] });
    scan();

    function frame(now) {
      if (stopped) return;
      raf = requestAnimationFrame(frame);
      draw(now / 1000);
    }
    function draw(seconds = 0) {
      const view = canvas.getBoundingClientRect();
      if (!view.width || !view.height) return;
      const layers = [], groups = new Map();
      let key = `${view.width}x${view.height}`;
      for (const e of elements) {
        const r = e.getBoundingClientRect();
        if (!r.width || r.bottom < view.top - 80 || r.top > view.bottom + 80 || r.right < view.left - 80 || r.left > view.right + 80) continue;
        const style = getComputedStyle(e);
        if (style.visibility === "hidden") continue;
        const box = { x: r.left - view.left, y: r.top - view.top, width: r.width, height: r.height };
        const params = readParams(e, style);
        const look = e.dataset.glass || "studio";
        const radius = style.borderTopLeftRadius;
        const px = radius.endsWith("%") ? (parseFloat(radius) / 100) * Math.min(r.width, r.height) : parseFloat(radius);
        key += `|${box.x.toFixed(2)},${box.y.toFixed(2)},${box.width.toFixed(2)},${box.height.toFixed(2)},${px},${look},${JSON.stringify(params)}`;
        if (e.classList.contains("glass-text")) {
          const id = `${e.textContent}|${style.font}|${style.letterSpacing}|${r.width.toFixed(1)}`;
          if (e.__glassMask?.id !== id) e.__glassMask = { id, mask: maskElementText(e, r) };
          const m = e.__glassMask.mask;
          m.box = { x: box.x - m.pad, y: box.y - m.pad, width: box.width + m.pad * 2, height: box.height + m.pad * 2 };
          layers.push({ mask: m, look, params: Object.assign({ bendAxis: 75, bevel: 130 }, params) });
          continue;
        }
        const shape = { ...box, radius: px, corner: e.classList.contains("glass-squircle") ? 3.2 : 2 };
        const group = e.dataset.glassGroup;
        if (group && groups.has(group) && groups.get(group).shapes.length < 8) { groups.get(group).shapes.push(shape); continue; }
        const layer = { shapes: [shape], look, params };
        if (group) { params.merge ??= 24; groups.set(group, layer); }
        layers.push(layer);
      }
      const playing = isLive && !(el && el.tagName === "VIDEO" && el.paused && !force);
      if (key === last && !playing && !force) return;
      last = key;
      force = false;
      engine.resize(view.width, view.height);
      if (painter) {
        const k = engine.unit;
        if (painter.width !== canvas.width || painter.height !== canvas.height) { painter.width = canvas.width; painter.height = canvas.height; }
        const g = painter.getContext("2d");
        g.setTransform(k, 0, 0, k, 0, 0);
        background(g, view.width, view.height, seconds);
        engine.back = painter;
        engine.place = { fit: "fill" };
      } else if (el) {
        const b = el.getBoundingClientRect(), s = getComputedStyle(el);
        const pos = s.objectPosition.split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5));
        engine.back = el;
        engine.place = { fit: el.tagName === "CANVAS" || s.objectFit === "fill" ? "fill" : s.objectFit, x: b.left - view.left, y: b.top - view.top, width: b.width, height: b.height, position: pos,
          color: getComputedStyle(container).backgroundColor.startsWith("rgba(0, 0, 0, 0)") ? "#000000" : getComputedStyle(container).backgroundColor };
      } else engine.setBackground(background || "#101218");
      engine.render(layers);
    }
    engine.onrestore = () => { force = true; };
    if (el && el.tagName === "IMG") el.addEventListener("load", () => { force = true; });
    document.fonts?.ready.then(() => { elements.forEach((e) => delete e.__glassMask); force = true; });
    raf = requestAnimationFrame(frame);

    return {
      canvas, engine, draw,
      invalidate() { force = true; },
      /** Stop the clock and draw single frames yourself, e.g. from window.renderAt(t). */
      manual() { cancelAnimationFrame(raf); stopped = true; return this; },
      destroy() {
        stopped = true;
        cancelAnimationFrame(raf);
        watch.disconnect();
        elements.forEach((e) => delete e.dataset.glassLive);
        engine.destroy();
        canvas.remove();
        painter?.remove();
      },
    };
  }

  /* ════════════════════════ refract: live DOM, Chromium only ════════════════════════ */

  let defs, ids = 0;
  function canRefractDom() {
    if (typeof navigator === "undefined" || wantsSolid()) return false;
    const brands = navigator.userAgentData?.brands;
    const chromium = brands ? brands.some((b) => b.brand === "Chromium") : /Chrome\/\d+/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent);
    return chromium && CSS.supports("backdrop-filter", "blur(1px)");
  }

  /** Displacement map: red = shift in x, green = shift in y, 0.5 = none. */
  function displacement(w, h, radius, P) {
    const k = Math.min(1, 640 / Math.max(w, h)), cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
    const hw = w / 2, hh = h / 2, halfMin = Math.min(hw, hh), size = opticalSize(halfMin);
    const zone = Math.max(Math.min((size * P.bevel) / 100, halfMin * 0.999), 1), r = Math.min(radius, halfMin), power = bevelPower(P.bevel);
    const max = Math.max(lateral(0, P.ior, power) * size * (P.refraction / 100), 1);
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const g = c.getContext("2d"), img = g.createImageData(cw, ch);
    const sdf = (px, py) => {
      const qx = Math.abs(px) - hw + r, qy = Math.abs(py) - hh + r;
      return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
    };
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const px = ((x + 0.5) / cw) * w - hw, py = ((y + 0.5) / ch) * h - hh;
      const u = Math.max(-sdf(px, py), 0) / zone, v = clamp(u / 0.55, 0, 1), e = Math.max(1, zone * 0.5 * v * v * (3 - 2 * v));
      const s = u >= 1 ? 0 : (lateral(u, P.ior, power) * size * (P.refraction / 100)) / max / (2 * e);
      const i = (y * cw + x) * 4;
      // 8 bits are coarse for a large shift: ordered dither turns visible steps into fine grain
      const n = (0.06711056 * x + 0.00583715 * y) % 1, grain = s ? ((52.9829189 * n) % 1) - 0.5 : 0;
      img.data[i] = 127.5 - (sdf(px + e, py) - sdf(px - e, py)) * s * 127.5 + grain;
      img.data[i + 1] = 127.5 - (sdf(px, py + e) - sdf(px, py - e)) * s * 127.5 + grain;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return { url: c.toDataURL(), scale: max * 2 };
  }

  /** Bend the live page behind one element. Returns null where the browser cannot. */
  function refract(el, look, overrides) {
    if (!canRefractDom()) return null;
    const P = resolve(look || el.dataset.glassLook || "studio", overrides);
    if (!defs) {
      defs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      defs.setAttribute("aria-hidden", "true");
      defs.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
      document.body.append(defs);
    }
    const id = `glass-refraction-${++ids}`, holder = document.createElementNS("http://www.w3.org/2000/svg", "g");
    defs.append(holder);
    let was = "";
    const build = () => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h) return;
      const radius = getComputedStyle(el).borderTopLeftRadius, r = radius.endsWith("%") ? (parseFloat(radius) / 100) * Math.min(w, h) : parseFloat(radius) || 0;
      const key = `${w}|${h}|${r}`;
      if (key === was) return;
      was = key;
      const { url, scale } = displacement(w, h, r, P), k = (P.dispersion / 100) * 0.3;
      const channel = (name, s, matrix) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${(scale * s).toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="d${name}"/><feColorMatrix in="d${name}" values="${matrix}" result="${name}"/>`;
      holder.innerHTML = `<filter id="${id}-${w}x${h}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feImage href="${url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
        ${channel("r", 1 - k, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0")}
        ${channel("g", 1, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0")}
        ${channel("b", 1 + k, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0")}
        <feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/><feGaussianBlur stdDeviation="${clamp(scale / 160, 0, 0.9).toFixed(2)}"/></filter>`;
      el.style.setProperty("--glass-refraction", `url(#${id}-${w}x${h})`);
    };
    build();
    const watch = new ResizeObserver(build);
    watch.observe(el);
    return { update: build, destroy() { watch.disconnect(); holder.remove(); el.style.removeProperty("--glass-refraction"); } };
  }

  /** Refract every .glass under root, now and later. Skips elements the engine already draws. */
  function auto(root = document.body, options = {}) {
    nav(root);
    toggles(root);
    if (!canRefractDom()) return null;
    const handles = new Map();
    const lookOf = (el) => el.dataset.glassLook || Object.keys(LOOKS).find((n) => el.classList.contains(`glass-${n}`)) || options.look || "studio";
    const scan = () => {
      for (const [el, h] of handles) if (!el.isConnected) { h.destroy(); handles.delete(el); }
      root.querySelectorAll(".glass:not([data-glass-live]):not([data-glass-flat]), .glass-lens").forEach((el) => {
        if (handles.has(el)) return;
        const lens = el.classList.contains("glass-lens");
        const h = refract(el, lens ? "droplet" : lookOf(el), lens ? { refraction: 46, bevel: 90, dispersion: 60 } : options.params);
        if (h) handles.set(el, h);
      });
    };
    scan();
    let queued = false;
    const watch = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; scan(); }); } });
    watch.observe(root, { childList: true, subtree: true });
    return { count: () => handles.size, destroy() { watch.disconnect(); handles.forEach((h) => h.destroy()); handles.clear(); } };
  }

  /* ════════════════════════ behaviour ════════════════════════ */

  const all = (root, selector) => [...(root.matches?.(selector) ? [root] : []), ...root.querySelectorAll(selector)];

  /** Gliding lens for .glass-nav. In-page links and buttons move the current mark by themselves. */
  function nav(root = document.body) {
    const anchored = typeof CSS !== "undefined" && CSS.supports("anchor-name: --a") && CSS.supports("left: anchor(left)");
    all(root, ".glass-nav").forEach((bar) => {
      if (bar.__glassNav) return;
      bar.__glassNav = true;
      const items = () => [...bar.children].filter((c) => c.matches("a, button"));
      const isCurrent = (i) => (i.hasAttribute("aria-current") && i.getAttribute("aria-current") !== "false") || i.getAttribute("aria-selected") === "true";
      let lens = bar.querySelector(":scope > .glass-lens");
      if (!lens) {
        lens = document.createElement("span");
        lens.className = "glass-lens";
        lens.setAttribute("aria-hidden", "true");
        bar.append(lens);
      }
      const place = () => {
        const cur = items().find(isCurrent);
        lens.hidden = !cur;
        if (!cur || anchored) return;
        lens.dataset.js = "";
        lens.style.setProperty("--lens-x", `${cur.offsetLeft}px`);
        lens.style.setProperty("--lens-y", `${cur.offsetTop}px`);
        lens.style.setProperty("--lens-w", `${cur.offsetWidth}px`);
        lens.style.setProperty("--lens-h", `${cur.offsetHeight}px`);
      };
      bar.addEventListener("click", (e) => {
        const item = e.target.closest("a, button");
        if (!item || item.parentElement !== bar) return;
        const inPage = item.tagName === "BUTTON" || (item.getAttribute("href") || "").startsWith("#");
        if (!inPage) return;
        const attr = items().some((i) => i.hasAttribute("aria-selected")) ? "aria-selected" : "aria-current";
        items().forEach((i) => (attr === "aria-selected" ? i.setAttribute(attr, String(i === item)) : i === item ? i.setAttribute(attr, "page") : i.removeAttribute(attr)));
      });
      new MutationObserver(place).observe(bar, { attributes: true, subtree: true, childList: true, attributeFilter: ["aria-current", "aria-selected"] });
      new ResizeObserver(place).observe(bar);
      place();
    });
  }

  /** Click handling for .glass-toggle. data-glass-select="single" on a parent makes it a radio-like group. */
  function toggles(root = document.body) {
    all(root, ".glass-toggle").forEach((b) => {
      if (b.__glassToggle) return;
      b.__glassToggle = true;
      const attr = b.hasAttribute("aria-checked") ? "aria-checked" : "aria-pressed";
      if (!b.hasAttribute(attr)) b.setAttribute(attr, "false");
      b.addEventListener("click", () => {
        const on = b.getAttribute(attr) !== "true", group = b.closest('[data-glass-select="single"]');
        if (group && on) group.querySelectorAll(`.glass-toggle[${attr}="true"]`).forEach((o) => o.setAttribute(attr, "false"));
        b.setAttribute(attr, String(on));
        b.dispatchEvent(new CustomEvent("glass-toggle", { bubbles: true, detail: { on } }));
      });
    });
  }

  /* ════════════════════════ icon: a flat logo becomes a glass tile ════════════════════════ */

  const ICON_LOOKS = {
    deep:     { refraction: 82, bevel: 96, ior: 1.55, dispersion: 74, light: 85, lightWidth: 5, lightSoftness: 70, backLight: 60, rim: 30, corner: 3.2, zoom: 1.04 },
    clear:    { refraction: 74, bevel: 52, ior: 1.5, dispersion: 70, light: 110, lightWidth: 2, lightSoftness: 30, backLight: 70, rim: 45, corner: 3.2, zoom: 1.0 },
    spectrum: { refraction: 104, bevel: 74, ior: 1.6, dispersion: 100, light: 105, lightWidth: 3, lightSoftness: 40, backLight: 80, rim: 45, corner: 3.2, zoom: 1.02 },
    ink:      { refraction: 92, bevel: 130, ior: 1.5, dispersion: 40, light: 70, lightWidth: 6, lightSoftness: 80, backLight: 40, rim: 22, corner: 3.2, zoom: 1.06 },
    pebble:   { refraction: 70, bevel: 200, ior: 1.5, dispersion: 60, light: 85, lightWidth: 7, lightSoftness: 85, backLight: 75, rim: 24, glint: 24, corner: 2, circle: true, zoom: 0.98 },
  };

  async function toImage(source) {
    if (typeof source !== "string") return source;
    const svg = source.trim().startsWith("<svg");
    const img = new Image();
    if (!svg) img.crossOrigin = "anonymous";
    img.src = svg ? "data:image/svg+xml;utf8," + encodeURIComponent(source.includes("xmlns") ? source : source.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')) : source;
    await img.decode();
    return img;
  }

  /**
   * logo:   SVG markup, URL, image or canvas. One colour on transparent works best.
   * look:   deep, clear, spectrum, ink, pebble
   * theme:  "light" | "dark"      ground: image, video or canvas behind the tile (optional)
   * Returns { render(progress 0–1), toBlob() }. progress 0 is the flat logo, 1 the glass tile.
   */
  async function icon(canvas, { logo, look = "deep", theme = "light", ground = null, size = 512, color = null, plate = null, transparent = false, params = {} } = {}) {
    const L = ICON_LOOKS[look];
    if (!L) throw new Error(`Unknown icon look "${look}". Use one of: ${Object.keys(ICON_LOOKS).join(", ")}`);
    const mark = await toImage(logo), behind = await toImage(ground);
    const dark = theme === "dark", ink = color || (dark ? "#f6f7f9" : "#17181c"), body = plate || (dark ? "#07080b" : "#ffffff");
    const S = size, tile = S * 0.66, at = (S - tile) / 2, bg = document.createElement("canvas"), g = bg.getContext("2d");
    const ratio = (mark.naturalWidth || mark.width || 1) / (mark.naturalHeight || mark.height || 1);
    const engine = new Renderer(canvas, { dpr: 1, overlay: transparent });
    const k = 2;                                       // draw at double size for a clean edge
    bg.width = bg.height = S * k;
    const flat = document.createElement("canvas"), f = flat.getContext("2d");
    flat.width = flat.height = S * k;
    const radius = L.circle ? tile / 2 : tile * 0.29;

    function render(progress = 1) {
      const p = clamp(progress, 0, 1), e = p * p * (3 - 2 * p);
      g.setTransform(k, 0, 0, k, 0, 0);
      if (behind) {
        const bw = behind.videoWidth || behind.naturalWidth || behind.width, bh = behind.videoHeight || behind.naturalHeight || behind.height, z = Math.max(S / bw, S / bh);
        g.drawImage(behind, (S - bw * z) / 2, (S - bh * z) / 2, bw * z, bh * z);
      } else {
        const grad = g.createLinearGradient(0, 0, 0, S);
        grad.addColorStop(0, dark ? "#0b0c0f" : "#f1f2f5");
        grad.addColorStop(1, dark ? "#000000" : "#dfe0e6");
        g.fillStyle = grad;
        g.fillRect(0, 0, S, S);
      }
      g.globalAlpha = e * (behind ? 0.42 : 1);
      g.fillStyle = body;
      g.beginPath();
      g.roundRect(at, at, tile, tile, radius);
      g.fill();
      g.globalAlpha = 1;
      const box = tile * (0.62 + (0.78 * L.zoom - 0.62) * e), mw = ratio >= 1 ? box : box * ratio, mh = ratio >= 1 ? box / ratio : box;
      f.setTransform(k, 0, 0, k, 0, 0);
      f.globalCompositeOperation = "source-over";
      f.clearRect(0, 0, S, S);
      f.drawImage(mark, (S - mw) / 2, (S - mh) / 2, mw, mh);
      if (color !== "original") { f.globalCompositeOperation = "source-in"; f.fillStyle = ink; f.fillRect(0, 0, S, S); }
      g.drawImage(flat, 0, 0, S, S);
      const { corner, zoom, circle, ...optics } = L;
      const P = { ...optics, transparency: 100, frost: 0, lightAngle: -35, smoothing: 45, quality: 2, shadow: dark && !behind ? 0 : 30 * e, shadowDistance: S * 0.02, shadowSoftness: S * 0.05, ...params };
      for (const key of ["refraction", "dispersion", "light", "rim", "glint"]) P[key] = (P[key] || 0) * e;
      P.mix = Math.min(100, e * 400);
      engine.resize(S, S);
      engine.setBackground(bg, { fit: "fill" }).render([{ shapes: [{ x: at, y: at, width: tile, height: tile, radius, corner }], params: P }]);
      return canvas;
    }
    render(1);
    return { render, engine, toBlob: (type = "image/png") => new Promise((r) => canvas.toBlob(r, type)) };
  }

  return { version: "1.0.0", DEFAULTS, LOOKS, ICON_LOOKS, material, resolve, rgb, lateral, opticalSize, Renderer, stage, refract, auto, nav, toggles, icon, maskFrom, maskText, canRefractDom };
});
