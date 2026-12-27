// Ground truth for the optics tests. Written apart from the engine on purpose: vector Snell instead of angles,
// numeric derivatives instead of closed forms, a transfer matrix instead of the Airy formula. Double precision.
(function (root) {
  "use strict";
  const norm = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); }, dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

  /** Direction after a surface. d = unit direction, n = unit normal against d, k = n1 / n2. null = total internal reflection. */
  function refract(d, n, k) {
    const c = -dot(d, n), s2 = k * k * (1 - c * c);
    return s2 > 1 ? null : d.map((v, i) => k * v + (k * c - Math.sqrt(1 - s2)) * n[i]);
  }

  const convex = (p) => (x) => (x >= 1 ? 1 : Math.pow(1 - Math.pow(1 - Math.max(x, 0), p), 1 / p));
  const PROFILES = {
    convex,
    concave: (p) => (x) => 1 - convex(p)(x),
    lip: (p) => (x) => { const u = Math.min(1, Math.max(0, x)), s = u * u * u * (u * (6 * u - 15) + 10), c = convex(p)(x); return c * (1 - s) + (1 - c) * s; },
  };

  /** A ray straight down onto a height field h(a), lying on the backdrop. Returns the sideways shift where it lands. */
  function slab(h, a, ior) {
    const e = 1e-5, slope = (h(a + e) - h(a - e)) / (2 * e), t = refract([0, -1], norm([-slope, 1]), 1 / ior);
    return (t[0] / -t[1]) * h(a);
  }

  /** Straight down through a sphere at the origin, then on to the plane z = -depth. Returns the landing point or null. */
  function sphere(x, y, radius, ior, depth) {
    const r2 = x * x + y * y;
    if (r2 >= radius * radius) return null;
    const p = [x, y, Math.sqrt(radius * radius - r2)], t = refract([0, 0, -1], norm(p), 1 / ior);
    const q = p.map((v, i) => v - 2 * dot(p, t) * t[i]), out = refract(t, norm(q).map((v) => -v), ior);
    if (!out || out[2] >= -1e-3) return null;
    const s = (q[2] + depth) / -out[2];
    return { x: q[0] + out[0] * s, y: q[1] + out[1] * s, chord: Math.hypot(...q.map((v, i) => v - p[i])), slope: Math.hypot(out[0], out[1]) / -out[2] };
  }

  /** Exact Fresnel reflectance for unpolarised light, air to glass, from both amplitude equations. */
  function fresnel(cosI, ior) {
    const cosT = Math.sqrt(1 - (1 - cosI * cosI) / (ior * ior));
    return (((cosI - ior * cosT) / (cosI + ior * cosT)) ** 2 + ((cosT - ior * cosI) / (cosT + ior * cosI)) ** 2) / 2;
  }

  /** Reflectance of one thin film on glass by the characteristic matrix method (Born and Wolf, 1.6). */
  function film(cosI, nm, nFilm, nGlass, lambda) {
    const s2 = 1 - cosI * cosI, cf = Math.sqrt(1 - s2 / nFilm ** 2), cg = Math.sqrt(1 - s2 / nGlass ** 2), b = (2 * Math.PI * nFilm * nm * cf) / lambda;
    const one = (q0, q1, q2) => {                       // admittances of air, film, glass
      const B = [Math.cos(b), (Math.sin(b) * q2) / q1], C = [Math.cos(b) * q2, Math.sin(b) * q1];   // [real, imaginary]
      const n = [q0 * B[0] - C[0], q0 * B[1] - C[1]], d = [q0 * B[0] + C[0], q0 * B[1] + C[1]];
      return (n[0] ** 2 + n[1] ** 2) / (d[0] ** 2 + d[1] ** 2);
    };
    return (one(cosI, nFilm * cf, nGlass * cg) + one(1 / cosI, nFilm / cf, nGlass / cg)) / 2;
  }

  /** Error function, and with it a sharp edge after a Gaussian blur. */
  function gaussEdge(x, sigma) {
    const z = x / (sigma * Math.SQRT2), t = 1 / (1 + 0.3275911 * Math.abs(z));
    const e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
    return 0.5 + 0.5 * Math.sign(z) * e;
  }
  const decode = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), encode = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

  const api = { refract, slab, sphere, fresnel, film, gaussEdge, decode, encode, PROFILES };
  if (typeof module === "object" && module.exports) module.exports = api; else root.TRUTH = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
