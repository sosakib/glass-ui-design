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
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Glass3D = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SHAPES = ["disc", "pill", "sphere", "drop", "lens"];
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
    quality: 1,            // 2 = supersampled, for stills and video
    backdrop: true,        // false = transparent around the body
  };

  const VERT = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

  const FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D uTex;
  uniform vec2 uRes, uCentre;
  uniform vec4 uCover;                 // backdrop placement: offset, size (0–1 space)
  uniform mat3 uRot;                   // world to body
  uniform float uScale, uTime, uWave, uIor, uDisp, uDepth, uSoft, uClear;
  uniform vec3 uTint, uFill;
  uniform int uShape, uQuality, uBackdrop, uHasTex;
  out vec4 o;

  float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h*h*k*.25; }
  float shape(vec3 p){
    if(uShape == 0){                                             // disc: rounded cylinder facing the viewer
      vec2 d = vec2(length(p.xy) - .30, abs(p.z) - .015);
      return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - .20;
    }
    if(uShape == 1){                                             // pill
      vec3 q = p; q.x -= clamp(q.x, -.27, .27);
      vec2 d = vec2(length(q.xy) - .06, abs(q.z) - .01);
      return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - .165;
    }
    if(uShape == 2) return length(p) - .46;
    if(uShape == 3){                                             // drop
      const float r1 = .31, r2 = .035, h = .50;                  // round cone, tip up
      float b = (r1 - r2) / h, a = sqrt(1. - b * b);
      vec2 q = vec2(length(p.xz), .15 - p.y);
      float k = dot(q, vec2(-b, a));
      if(k < 0.) return length(q) - r1;
      if(k > a * h) return length(q - vec2(0., h)) - r2;
      return dot(q, vec2(a, b)) - r1;
    }
    float a = length(p - vec3(0., 0., .62)) - .80, b = length(p + vec3(0., 0., .62)) - .80;
    return -smin(-a, -b, .05);                                    // lens: two spheres intersected
  }
  float map(vec3 p){
    float d = shape(p);
    if(uWave > 0.){
      vec3 q = p * 7.;
      d += uWave * .021 * (sin(q.x + uTime * .9 + 1.6 * sin(q.y * .7 - uTime * .5)) + sin(q.y * 1.2 - uTime * .7 + 1.3 * sin(q.z + q.x * .6)));
    }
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
    return uSoft * (vec3(1.) * k * 5. + vec3(.86, .92, 1.) * f * 3.2 + vec3(1., .95, .9) * l * 2.2);   // brighter than white, like real lamps
  }

  vec3 image(vec2 p, float lod){                                   // p in body units around the centre, y down
    vec2 px = (uCentre + p * uScale) / uRes;
    if(uHasTex == 0) return uFill;
    vec2 uv = (px - uCover.xy) / uCover.zw;
    return textureLod(uTex, vec2(uv.x, 1. - uv.y), lod).rgb;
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
        t += max(s * (uWave > 0. ? .8 : 1.), .0016);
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
    float r = length(s);
    if(r > .78) return vec4(bg, bgA);
    vec3 d = vec3(0., 0., -1.), p = vec3(s, .8);
    float t = 0., near = 1e3;
    bool hit = false;
    for(int i = 0; i < 72; i++){
      float h = map(uRot * (p + d * t));
      near = min(near, h);
      if(h < .0008){ hit = true; break; }
      t += h * (uWave > 0. ? .8 : 1.);
      if(t > 1.7) break;
    }
    // contact shadow on the backdrop
    float shade = 0.;
    if(!hit){
      if(uBackdrop == 1){
        vec3 q = vec3(s - vec2(-.05, .10), 0.);
        shade = .30 * smoothstep(.16, -.10, shape(uRot * q));
        bg *= 1. - shade;
      }
      return vec4(bg, bgA);
    }
    p += d * t;
    vec3 n = normalize(transpose(uRot) * normal(uRot * p));
    float cosI = clamp(-dot(d, n), 0., 1.);
    float f0 = pow((uIor - 1.) / (uIor + 1.), 2.), fresnel = f0 + (1. - f0) * pow(1. - cosI, 5.);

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
    vec3 solid = uTint * (.35 + .65 * clamp(dot(n, normalize(vec3(-.4, -.6, .7))), 0., 1.));
    col = mix(col, solid, pow(1. - uClear, 2.2));

    vec3 mirror = studio(reflect(d, n));
    col = mix(col, mirror + image(s, 6.) * .15, fresnel) + mirror * .05;
    col *= 1. - .35 * pow(1. - cosI, 6.);                           // a thin dark contour

    float edge = clamp(cosI * uScale * .09 + .15, 0., 1.);          // soften the silhouette
    return vec4(mix(bg, col, edge), mix(bgA, 1., edge));
  }
  void main(){
    vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    if(uQuality <= 1){ vec4 c = shade(frag); o = vec4(uBackdrop == 1 ? c.rgb : c.rgb * step(.001, c.a), c.a); return; }
    vec4 c = vec4(0.);
    for(int y = 0; y < 2; y++) for(int x = 0; x < 2; x++) c += shade(frag + vec2(x, y) * .5 - .25);
    o = c * .25;
  }`;

  function hexToRgb(c) {
    const m = /^#([0-9a-f]{6})$/i.exec(c);
    if (!m) throw new Error(`Use a #rrggbb colour, got "${c}"`);
    return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  }

  class Glass3D {
    static get SHAPES() { return SHAPES; }
    static get MODES() { return Object.keys(MODES); }

    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.options = { ...DEFAULTS };
      const gl = (this.gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }));
      if (!gl) throw new Error("WebGL2 is not available");
      this._init();
      this.look = [0, 0];
      this.aim = [0, 0];
      canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
      canvas.addEventListener("webglcontextrestored", () => this._init());
      this._move = (e) => {
        if (!this.options.pointer) return;
        const r = canvas.getBoundingClientRect();
        this.aim = [((e.clientY - r.top) / r.height - 0.5) * -36, ((e.clientX - r.left) / r.width - 0.5) * 44];
      };
      canvas.addEventListener("pointermove", this._move);
      canvas.addEventListener("pointerleave", () => (this.aim = [0, 0]));
      this.set(options);
    }

    _init() {
      const gl = this.gl, p = (this.program = gl.createProgram());
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      this.u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const { name } = gl.getActiveUniform(p, i);
        this.u[name] = gl.getUniformLocation(p, name);
      }
      gl.bindVertexArray(gl.createVertexArray());
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      this.uploaded = null;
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
      const gl = this.gl, c = this.canvas, o = { ...MODES[this.options.mode], ...this.options }, u = this.u;
      const mode = MODES[o.mode], ior = this.options.ior ?? mode.ior, disp = this.options.dispersion ?? mode.dispersion;
      if (gl.isContextLost()) return this;
      const dpr = o.dpr || Math.min(globalThis.devicePixelRatio || 1, 1.5);
      if (c.clientWidth && !o.fixedSize) {
        const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      }
      const W = c.width, H = c.height, b = o.background, isColor = !b || typeof b === "string";
      gl.viewport(0, 0, W, H);
      gl.useProgram(this.program);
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
      gl.uniform1f(u.uWave, mode.wave * (o.waves ?? 1));
      gl.uniform1f(u.uIor, ior);
      gl.uniform1f(u.uDisp, (disp / 100) * 0.13);
      gl.uniform1f(u.uDepth, o.depth);
      gl.uniform1f(u.uSoft, o.softbox);
      gl.uniform1f(u.uClear, Math.min(1, Math.max(0, o.transparency / 100)));
      gl.uniform3fv(u.uTint, hexToRgb(o.tint));
      gl.uniform3fv(u.uFill, hexToRgb(isColor ? b || "#0b0d12" : "#0b0d12"));
      gl.uniform1i(u.uShape, SHAPES.indexOf(o.shape));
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
