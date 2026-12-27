/*! glass-ui-design · glass3d.js · MIT · no dependencies
 *
 * One solid glass body, ray traced per pixel in WebGL2: Snell refraction on the way in and out,
 * total internal reflection, one path per colour band, softbox reflections, optional tint.
 *
 *   const body = new Glass3D(canvas, { shape: "disc", mode: "calm", background: img });
 *   body.start();                      // live, follows the pointer
 *   body.render(1.5);                  // or one exact frame, for video
 *
 * shape: disc | pill | sphere | drop | lens      mode: calm | liquid | rainbow
 * flowing: stream (poured from above) | melt (drips) | fill (a button filling up); speed, viscosity, fill
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Glass3D = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SHAPES = ["disc", "pill", "sphere", "drop", "lens", "stream", "melt", "fill"];
  // moving glass is seen from its own angle; reach = half width and height of the traced area, in body sizes
  const FLOWS = {
    stream: { tilt: [-24, 10], sway: 0.25, reach: [0.8, 2] },
    melt: { tilt: [-8, 14], sway: 0.35, reach: [0.72, 1.3] },
    fill: { tilt: [-14, 10], sway: 0.35, reach: [0.72, 0.45] },
  };
  const MODES = {
    calm:    { ior: 1.46, dispersion: 30, wave: 0 },
    liquid:  { ior: 1.42, dispersion: 45, wave: 1 },
    rainbow: { ior: 1.5, dispersion: 100, wave: 0 },
  };
  const DEFAULTS = {
    shape: "disc", mode: "calm",
    size: 0.62,            // of the shorter canvas side
    position: [0.5, 0.5],  // centre, 0–1
    tilt: [-28, 24],       // degrees around x and y
    spin: 0,               // degrees around the view axis
    sway: 1,               // 0 = still, 1 = slow idle movement
    pointer: true,         // tilt follows mouse or finger
    transparency: 100,     // 0 = opaque tint, 100 = clear
    tint: "#9ec5ff",
    depth: 0.75,           // distance to the backdrop, in body sizes
    softbox: 1,            // strength of the studio lights
    iridescence: 0,        // 0–100, colours of a thin film on the surface
    film: 420,             // film thickness in nm, 50–1200: picks the colours
    speed: 1,              // flowing shapes: 0 = frozen
    viscosity: 55,         // flowing shapes: 0 = water, 100 = honey
    fill: null,            // shape "fill": 0–1, or null to fill and empty by itself
    quality: 1,            // 2 = supersampled, for stills and video
    backdrop: true,        // false = transparent around the body
  };

  const VERT = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

  // One small program per shape: compiles fast, and no pixel pays for shapes it does not show.
  const frag = (shape, wave) => `#version 300 es
  #define SHAPE ${shape}
  #define WAVE ${wave}
  precision highp float;
  uniform sampler2D uTex;
  uniform vec2 uRes, uCentre;
  uniform vec4 uCover;                 // backdrop placement: offset, size (0–1 space)
  uniform mat3 uRot;                   // world to body
  uniform float uScale, uTime, uWave, uIor, uDisp, uDepth, uSoft, uClear, uIrid, uFilm;
  uniform vec3 uTint, uFill, uFlow;    // flow: time, viscosity 0–1, level
  uniform vec2 uReach;
  uniform float uStep;
  uniform int uQuality, uBackdrop, uHasTex;
  out vec4 o;

  // everything below adds up light, not screen values
  vec3 decode(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
  vec3 encode(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  float fresnel(float c, float n){                                // share of light mirrored, exact, unpolarised
    float t = sqrt(1. - (1. - c*c) / (n*n)), s = (c - n*t) / (c + n*t), p = (t - n*c) / (t + n*c);
    return .5 * (s*s + p*p);
  }
  vec3 film(float c, float nm, float n){                          // the same with a thin coating, at 650, 532 and 450 nm (Airy)
    const float f = 2.;
    float s2 = 1. - c*c, cf = sqrt(1. - s2 / (f*f)), cg = sqrt(1. - s2 / (n*n));
    vec3 k = cos(4. * 3.14159265 * f * nm * cf / vec3(650., 532., 450.));
    vec2 a = vec2((c - f*cf) / (c + f*cf), (cf - f*c) / (cf + f*c)), b = vec2((f*cf - n*cg) / (f*cf + n*cg), (f*cg - n*cf) / (f*cg + n*cf));
    vec2 q = a*a + b*b, r = 2.*a*b, m = 1. + a*a*b*b;
    return .5 * ((q.x + r.x*k) / (m.x + r.x*k) + (q.y + r.y*k) / (m.y + r.y*k));
  }

  float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h*h*k*.25; }
  float gDrip = 0.;                                               // melt: which drip, counted from the nearest one
  float shape(vec3 p){                                            // y points down
  #if SHAPE == 0                                                  // disc: rounded cylinder facing the viewer
      vec2 d = vec2(length(p.xy) - .30, abs(p.z) - .015);
      return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - .20;
  #elif SHAPE == 1                                                // pill
      vec3 q = p; q.x -= clamp(q.x, -.27, .27);
      vec2 d = vec2(length(q.xy) - .06, abs(q.z) - .01);
      return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - .165;
  #elif SHAPE == 2
      return length(p) - .46;
  #elif SHAPE == 3                                                // drop: round cone, tip up
      const float r1 = .31, r2 = .035, h = .50;
      float b = (r1 - r2) / h, a = sqrt(1. - b * b);
      vec2 q = vec2(length(p.xz), .15 - p.y);
      float k = dot(q, vec2(-b, a));
      if(k < 0.) return length(q) - r1;
      if(k > a * h) return length(q - vec2(0., h)) - r2;
      return dot(q, vec2(a, b)) - r1;
  #elif SHAPE == 4                                                // lens: two spheres intersected
      float a = length(p - vec3(0., 0., .62)) - .80, b = length(p + vec3(0., 0., .62)) - .80;
      return -smin(-a, -b, .05);
  #elif SHAPE == 5                                                // stream: thins as it speeds up (same volume everywhere), then spreads
      float t = uFlow.x, thick = uFlow.y;
      float r = mix(.07, .13, thick) * pow(1. + 4. * max(p.y + .6, 0.), -.25);
      r *= 1. + mix(.16, .06, thick) * sin(p.y * 10. - t * 4.) * sin(p.y * 4.3 - t * 2.3 + 1.);
      vec2 c = p.xz - vec2(.028 * sin(p.y * 3.4 - t * 1.3), .02 * cos(p.y * 2.7 - t)) * smoothstep(.4, -.3, p.y);
      float column = max(length(c) - r, p.y - .30), away = length(p.xz);
      vec3 q = (p - vec3(0., .34, 0.)) / vec3(1., .3, 1.);
      float pool = (length(q) - .40) * .34 - mix(.013, .004, thick) * sin(away * 38. - t * 6.) * exp(-away * 5.);
      return smin(column, pool, mix(.10, .20, thick));
  #elif SHAPE == 6                                                // melt: a slab whose lower edge drips
      float t = uFlow.x, thick = uFlow.y;
      vec3 q = abs(p - vec3(0., -.30, 0.)) - vec3(.40, .10, .02);
      float slab = length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - .07;
      const float cell = .165;
      float id = clamp(floor(p.x / cell + .5) + gDrip, -2., 2.), x = p.x - id * cell, rnd = fract(sin(id * 12.9898 + 4.) * 43758.5453);
      float k = fract(t * (.11 + .05 * rnd) + rnd), grow = smoothstep(0., .78, k) * (1. - smoothstep(.80, 1., k));
      float tip = -.12 + (.10 + .34 * rnd) * grow + .06, fat = mix(.030, .046, thick) * (.85 + .3 * rnd);
      float y = clamp(p.y, -.15, tip), run = length(vec3(x, p.y - y, p.z)) - fat * mix(1., .62, smoothstep(-.2, tip, y));
      float drop = length(vec3(x, p.y - tip - 9. * max(k - .78, 0.) * max(k - .78, 0.) * 2.5, p.z)) - fat * 1.35 * smoothstep(.12, .6, k);
      float d = smin(smin(run, drop, .05), slab, mix(.05, .08, thick) * smoothstep(-.26, -.14, p.y) + .001);
      return d;
  #else                                                           // fill: a pill up to a moving front
      float t = uFlow.x, thick = uFlow.y;
      vec3 q = p; q.x -= clamp(q.x, -.27, .27);
      vec2 d = vec2(length(q.xy) - .06, abs(q.z) - .01);
      float pill = min(max(d.x, d.y), 0.) + length(max(d, 0.)) - .165;
      float front = p.x - mix(-.62, .62, uFlow.z) - mix(.035, .012, thick) * sin(p.y * 13. + t * 3.) + p.y * p.y * 1.2;
      return -smin(-pill, -front, .14);
  #endif
  }
  float map(vec3 p){
    float d = shape(p);
  #if SHAPE == 6
    d = min(d, .1125 - abs(p.x - clamp(floor(p.x / .165 + .5), -2., 2.) * .165) + step(.33, abs(p.x)));   // never step past the next drip unseen
  #endif
  #if WAVE
    vec3 q = p * 7.;
    d += uWave * .021 * (sin(q.x + uTime * .9 + 1.6 * sin(q.y * .7 - uTime * .5)) + sin(q.y * 1.2 - uTime * .7 + 1.3 * sin(q.z + q.x * .6)));
  #endif
    return d;
  }
  vec3 normal(vec3 p){
    const vec2 e = vec2(1., -1.) * .0012;
    return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
  }

  float panel(vec3 d, vec3 c, vec3 u, vec3 v, vec2 s){             // a soft rectangular studio light
    float t = dot(d, c);
    if(t <= 0.) return 0.;
    vec3 h = d / t - c;
    vec2 q = abs(vec2(dot(h, u), dot(h, v))) - s;
    return smoothstep(.10, -.10, max(q.x, q.y));
  }
  vec3 studio(vec3 d){
    vec3 key = normalize(vec3(-.55, -.75, .55)), fill = normalize(vec3(.9, .25, .35)), low = normalize(vec3(-.15, .95, .1));
    float k = panel(d, key, normalize(cross(key, vec3(0., 0., 1.))), normalize(cross(key, cross(key, vec3(0., 0., 1.)))), vec2(.50, .26));
    float f = panel(d, fill, vec3(0., 0., 1.), normalize(cross(fill, vec3(0., 0., 1.))), vec2(.20, .75));
    float l = panel(d, low, vec3(1., 0., 0.), normalize(cross(low, vec3(1., 0., 0.))), vec2(.8, .12));
    return uSoft * (vec3(1.) * k * 3.2 + vec3(.72, .84, 1.) * f * 1.7 + vec3(1., .9, .8) * l * 1.2);   // brighter than white, like real lamps
  }

  vec3 image(vec2 p, float lod){                                   // p in body units around the centre, y down
    vec2 px = (uCentre + p * uScale) / uRes;
    if(uHasTex == 0) return decode(uFill);
    vec2 uv = (px - uCover.xy) / uCover.zw;
    return decode(textureLod(uTex, vec2(uv.x, 1. - uv.y), lod).rgb);
  }
  // what a ray sees after leaving the glass: the backdrop plane, or the studio around it
  vec3 world(vec3 p, vec3 d){
    float down = -d.z;
    vec3 env = studio(d);
    if(down <= .02) return env + image(vec2(0.), 7.) * .18;
    vec2 hit = p.xy + d.xy * (p.z + uDepth) / down;
    float slope = length(d.xy) / down;
    float keep = smoothstep(6., 1.6, slope);
    return mix(image(p.xy, 7.) * .25, image(hit, clamp(slope * .7, 0., 4.)), keep) + env * .3;
  }

  // path through the body for one index of refraction
  vec3 trace(vec3 p, vec3 n, vec3 d, float ior, out float len){
    vec3 dir = refract(d, n, 1. / ior);
    vec3 q = p - n * .004;
    len = 0.;
    float carry = 1.;
    for(int b = 0; b < 5; b++){
      float t = 0.;
      for(int i = 0; i < 36; i++){
        float s = -map(uRot * (q + dir * t));
        if(s < .0006 && t > .004) break;
        t += max(s * uStep, .0016);
        if(t > 2.) break;
      }
      q += dir * t;
      len += t;
      vec3 m = normalize(transpose(uRot) * normal(uRot * q));
      vec3 leave = refract(dir, -m, ior);
      if(dot(leave, leave) > 0.) return world(q, leave) * carry;
      dir = reflect(dir, -m);
      q -= m * .004;
      carry *= .97;
    }
    return world(q, dir) * carry;
  }

  vec4 shade(vec2 frag){
    vec2 s = (frag - uCentre) / uScale;                            // body units, y down
    vec3 bg = uBackdrop == 1 ? image(s, 0.) : vec3(0.);
    float bgA = uBackdrop == 1 ? 1. : 0.;
    if(abs(s.x) > uReach.x || abs(s.y) > uReach.y) return vec4(bg, bgA);
    vec3 d = vec3(0., 0., -1.), p = vec3(s, .8);
    float t = 0., near = 1e3;
    bool hit = false;
    for(int i = 0; i < 72; i++){
      float h = map(uRot * (p + d * t));
      near = min(near, h);
      if(h < .0008){ hit = true; break; }
      t += h * uStep;
      if(t > 1.7) break;
    }
    // contact shadow on the backdrop
    float shade = 0.;
    if(!hit){
      if(uBackdrop == 1){
        vec3 q = vec3(s - vec2(-.05, .10), 0.);
        float far = shape(uRot * q);
  #if SHAPE == 6
        gDrip = 1.; far = min(far, shape(uRot * q)); gDrip = -1.; far = min(far, shape(uRot * q)); gDrip = 0.;
  #endif
        shade = .52 * smoothstep(.16, -.10, far);
        bg *= 1. - shade;
      }
      return vec4(bg, bgA);
    }
    p += d * t;
    vec3 n = normalize(transpose(uRot) * normal(uRot * p));
    float cosI = clamp(-dot(d, n), 0., 1.);
    float mirrored = fresnel(cosI, uIor);

    vec3 col = vec3(0.), sum = vec3(0.);
    float len = 0., one;
    const int BANDS = 7;
    for(int i = 0; i < BANDS; i++){
      float w = float(i) / float(BANDS - 1) * 2. - 1.;              // red … blue
      vec3 weight = max(1. - abs(w - vec3(-.62, 0., .62)) / vec3(.66), 0.);
      col += trace(p, n, d, uIor + w * uDisp, one) * weight;
      sum += weight; len += one;
    }
    col /= sum;
    len /= float(BANDS);

    // tint: absorption along the path, so thick parts colour more than thin ones
    vec3 absorb = -log(clamp(uTint, .02, .995)) * 5. * (1. - uClear);
    col *= exp(-absorb * len);
    vec3 solid = decode(uTint) * (.25 + .75 * clamp(dot(n, normalize(vec3(-.4, -.6, .7))), 0., 1.));
    col = mix(col, solid, pow(1. - uClear, 2.2));

    vec3 mirror = studio(reflect(d, n));
    col = mix(col, mirror + image(s, 6.) * .15 * uSoft, mirrored);
    if(uIrid > 0.){                                                // soap and oil: the film is uneven, so its colours run
      vec3 q = uRot * p * 4.;
      vec3 r = film(cosI, uFilm * (1. + .2 * (sin(q.x + 1.3 * sin(q.y * 1.3 + uTime * .4)) + sin(q.y * 1.6 - 1.2 * sin(q.z + q.x)))), uIor);
      col = col * (1. - r * uIrid) + r * uIrid * (.42 + mirror);
    }

    float edge = clamp(cosI * uScale * .09 + .15, 0., 1.);          // soften the silhouette
    return vec4(mix(bg, max(col, 0.), edge), mix(bgA, 1., edge));
  }
  void main(){
    vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec4 c = vec4(0.);
    int n = uQuality <= 1 ? 1 : 2;
    for(int i = 0; i < n * n; i++) c += shade(frag + (vec2(i % n, i / n) + .5) / float(n) - .5) / float(n * n);   // one call site: half the compile time
    o = c.a > .001 ? vec4(encode(c.rgb / c.a) * c.a, c.a) : vec4(0.);
  }`;

  function hexToRgb(c) {
    const m = /^#([0-9a-f]{6})$/i.exec(c);
    if (!m) throw new Error(`Use a #rrggbb colour, got "${c}"`);
    return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  }

  class Glass3D {
    static get SHAPES() { return SHAPES; }
    static get MODES() { return Object.keys(MODES); }
    /** Colours are mixed as light, not as screen values. */
    static get LIGHT() { return true; }

    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.options = {};
      const gl = (this.gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }));
      if (!gl) throw new Error("WebGL2 is not available");
      this._init();
      this.look = [0, 0];
      this.aim = [0, 0];
      canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
      canvas.addEventListener("webglcontextrestored", () => this._init());
      this._move = (e) => {
        if (this.options.pointer === false) return;
        const r = canvas.getBoundingClientRect();
        this.aim = [((e.clientY - r.top) / r.height - 0.5) * -36, ((e.clientX - r.left) / r.width - 0.5) * 44];
      };
      canvas.addEventListener("pointermove", this._move);
      canvas.addEventListener("pointerleave", () => (this.aim = [0, 0]));
      this.set(options);
    }

    _init() {
      const gl = this.gl;
      this.programs = {};
      gl.bindVertexArray(gl.createVertexArray());
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      this.uploaded = null;
    }

    /** The program for one shape, built when it is first needed. */
    _program(shape, wave) {
      const gl = this.gl, id = `${shape} ${wave}`;
      if (this.programs[id]) return this.programs[id];
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag(shape, wave)]]) {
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
        const { name } = gl.getActiveUniform(p, i);
        u[name] = gl.getUniformLocation(p, name);
      }
      return (this.programs[id] = { p, u });
    }

    /** Change any option. background: image, video, canvas or #rrggbb. */
    set(options) {
      if (options.shape && !SHAPES.includes(options.shape)) throw new Error(`Unknown shape "${options.shape}". Use one of: ${SHAPES.join(", ")}`);
      if (options.mode && !MODES[options.mode]) throw new Error(`Unknown mode "${options.mode}". Use one of: ${Object.keys(MODES).join(", ")}`);
      Object.assign(this.options, options);
      if ("background" in options) this.uploaded = null;
      return this;
    }

    render(seconds = 0) {
      const gl = this.gl, c = this.canvas, mode = MODES[this.options.mode || DEFAULTS.mode], flow = FLOWS[this.options.shape];
      const o = { ...DEFAULTS, ...mode, ...flow, ...this.options };
      if (gl.isContextLost()) return this;
      const wave = flow ? 0 : mode.wave * (o.waves ?? 1);          // flowing shapes bring their own movement
      const { p: program, u } = this._program(SHAPES.indexOf(o.shape), wave ? 1 : 0);
      const dpr = o.dpr || Math.min(globalThis.devicePixelRatio || 1, 1.5);
      if (c.clientWidth && !o.fixedSize) {
        const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      }
      const W = c.width, H = c.height, b = o.background, isColor = !b || typeof b === "string";
      gl.viewport(0, 0, W, H);
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      let has = 0, cover = [0, 0, 1, 1];
      if (!isColor) {
        const sw = b.videoWidth || b.naturalWidth || b.width, sh = b.videoHeight || b.naturalHeight || b.height;
        if (sw && sh && !(b.readyState !== undefined && b.readyState < 2) && b.complete !== false) {
          const still = typeof HTMLImageElement !== "undefined" && b instanceof HTMLImageElement;
          if (!still || this.uploaded !== b) {
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.generateMipmap(gl.TEXTURE_2D);
            this.uploaded = b;
          }
          const k = Math.max(W / sw, H / sh), w = (sw * k) / W, h = (sh * k) / H;
          cover = [(1 - w) / 2, (1 - h) / 2, w, h];
          has = 1;
        }
      }
      const rad = Math.PI / 180;
      this.look = this.look.map((v, i) => v + (this.aim[i] - v) * 0.12);
      const ax = (o.tilt[0] + this.look[0] + 7 * o.sway * Math.sin(seconds * 0.62)) * rad, ay = (o.tilt[1] + this.look[1] + 10 * o.sway * Math.cos(seconds * 0.47)) * rad, az = (o.spin + 5 * o.sway * Math.sin(seconds * 0.31)) * rad;
      const [sx, cx, sy, cy, sz, cz] = [Math.sin(ax), Math.cos(ax), Math.sin(ay), Math.cos(ay), Math.sin(az), Math.cos(az)];
      gl.uniformMatrix3fv(u.uRot, false, [
        cy * cz, -cy * sz, sy,
        cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy,
        sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy,
      ]);
      gl.uniform2f(u.uRes, W, H);
      gl.uniform2f(u.uCentre, W * o.position[0], H * o.position[1]);
      gl.uniform4fv(u.uCover, cover);
      gl.uniform1f(u.uScale, Math.min(W, H) * o.size);
      gl.uniform1f(u.uTime, seconds);
      const thick = Math.min(1, Math.max(0, o.viscosity / 100)), pace = seconds * o.speed * (1.5 - thick);
      gl.uniform1f(u.uWave, wave);
      gl.uniform1f(u.uStep, wave || flow ? 0.8 : 1);
      gl.uniform2fv(u.uReach, flow ? flow.reach : [0.78, 0.78]);
      gl.uniform3f(u.uFlow, pace, thick, o.fill ?? 0.5 - 0.5 * Math.cos(pace * 0.8));
      gl.uniform1f(u.uIor, o.ior);
      gl.uniform1f(u.uDisp, (o.dispersion / 100) * 0.13);
      gl.uniform1f(u.uDepth, o.depth);
      gl.uniform1f(u.uSoft, o.softbox);
      gl.uniform1f(u.uIrid, o.iridescence / 100);
      gl.uniform1f(u.uFilm, o.film);
      gl.uniform1f(u.uClear, Math.min(1, Math.max(0, o.transparency / 100)));
      gl.uniform3fv(u.uTint, hexToRgb(o.tint));
      gl.uniform3fv(u.uFill, hexToRgb(isColor ? b || "#0b0d12" : "#0b0d12"));

      gl.uniform1i(u.uQuality, o.quality);
      gl.uniform1i(u.uBackdrop, o.backdrop ? 1 : 0);
      gl.uniform1i(u.uHasTex, has);
      gl.uniform1i(u.uTex, 0);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return this;
    }

    start() {
      this.stop();
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { this.render(0); return this; }
      const loop = (now) => { this.raf = requestAnimationFrame(loop); if (this.visible !== false) this.render(now / 1000); };
      this.seen = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting));
      this.seen.observe(this.canvas);
      this.raf = requestAnimationFrame(loop);
      return this;
    }
    stop() { cancelAnimationFrame(this.raf); this.seen?.disconnect(); return this; }
    destroy() { this.stop(); this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  }
  return Glass3D;
});
