/* glass-ui-design · backdrops.js · MIT
   Procedural test backdrops. Glass only proves itself over something hard, so try "type" and "grid" first.
   No image files, nothing to license. Each entry: (ctx, width, height, seconds) => void */
(function () {
  const TAU = Math.PI * 2;
  const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  function blobs(g, w, h, t, base, colors, spread = 0.6) {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    colors.forEach(([c, x, y, r], i) => {
      const cx = w * (x + 0.05 * Math.sin(t * 0.5 + i * 1.7)), cy = h * (y + 0.06 * Math.cos(t * 0.42 + i * 2.1)), rad = Math.max(w, h) * r * spread;
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(0, c);
      grad.addColorStop(1, c.replace(/[\d.]+\)$/, "0)"));
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    });
  }

  window.BACKDROPS = {
    /* folded silk ribbons */
    silk(g, w, h, t = 0) {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#12061f"); bg.addColorStop(0.5, "#3a0d3f"); bg.addColorStop(1, "#0a0a1e");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      const n = 46, s = Math.max(w, h);
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1), hue = 335 - 95 * k + 12 * Math.sin(t * 0.3);
        g.beginPath();
        for (let x = -20; x <= w + 20; x += 14) {
          const u = x / s, y = h * (-0.25 + 1.5 * k) + s * 0.10 * Math.sin(u * 5.2 + k * 3.4 + t * 0.35) + s * 0.045 * Math.sin(u * 11 - k * 6 + t * 0.5);
          x === -20 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.lineWidth = s * 0.018 * (0.35 + 0.65 * Math.abs(Math.sin(k * 9 + 0.6)));
        g.strokeStyle = `hsl(${hue} 92% ${36 + 30 * Math.abs(Math.sin(k * 7 + 1))}% / .82)`;
        g.stroke();
      }
    },
    /* dusk over layered hills */
    dusk(g, w, h, t = 0) {
      const sky = g.createLinearGradient(0, 0, 0, h);
      [[0, "#1c2a5e"], [0.35, "#8a4f9e"], [0.58, "#f0795f"], [0.72, "#ffd08a"], [1, "#ffe7b8"]].forEach(([a, c]) => sky.addColorStop(a, c));
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      const sx = w * 0.64, sy = h * 0.56, r = Math.min(w, h) * 0.12;
      const glow = g.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 5);
      glow.addColorStop(0, "rgba(255,240,205,.85)"); glow.addColorStop(1, "rgba(255,220,170,0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#fff6df";
      g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill();
      [["#a5577f", 0.62, 0.07], ["#6b3a78", 0.70, 0.08], ["#3d2a63", 0.79, 0.07], ["#1b1b43", 0.88, 0.06]].forEach(([c, y, a], i) => {
        g.fillStyle = c;
        g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) {
          const u = x / w;
          g.lineTo(x, h * (y - a * (Math.sin(u * (4 + i * 1.7) + i * 2.2 + t * 0.03 * (i + 1)) * 0.6 + Math.sin(u * (11 + i * 3) + i) * 0.28)));
        }
        g.lineTo(w, h); g.fill();
      });
    },
    /* city lights out of focus */
    bokeh(g, w, h, t = 0) {
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#04060f"); bg.addColorStop(1, "#141029");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      const r = rand(77), colors = ["255,150,60", "255,80,90", "90,190,255", "255,225,150", "150,110,255", "70,230,200"];
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 95; i++) {
        const x = r() * w, y = h * (0.12 + 0.88 * Math.pow(r(), 0.75)), s = Math.min(w, h) * (0.012 + 0.055 * r()), c = colors[Math.floor(r() * colors.length)], a = 0.25 + 0.5 * r() * (0.7 + 0.3 * Math.sin(t * 1.3 + i));
        g.fillStyle = `rgba(${c},${a * 0.75})`;
        g.beginPath(); g.arc(x + 8 * Math.sin(t * 0.2 + i), y, s, 0, TAU); g.fill();
        g.strokeStyle = `rgba(${c},${a})`;
        g.lineWidth = 1.5;
        g.stroke();
      }
      g.globalCompositeOperation = "source-over";
    },
    /* bright botanical paper cut */
    garden(g, w, h, t = 0) {
      g.fillStyle = "#f6efe2";
      g.fillRect(0, 0, w, h);
      const r = rand(2024), s = Math.min(w, h), colors = ["#0f7a5c", "#1fa37a", "#f2653c", "#ffb238", "#16496b", "#e8436b", "#7fc8a9"];
      for (let i = 0; i < 64; i++) {
        const x = r() * w, y = r() * h, a = r() * TAU + 0.06 * Math.sin(t * 0.6 + i), len = s * (0.12 + 0.2 * r());
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.fillStyle = colors[Math.floor(r() * colors.length)];
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -len * 0.42, len, 0); g.quadraticCurveTo(len * 0.5, len * 0.42, 0, 0); g.fill();
        g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(len * 0.06, 0); g.lineTo(len * 0.92, 0); g.stroke();
        g.restore();
      }
    },
    /* wall of type: the hardest test for refraction */
    type(g, w, h, t = 0) {
      g.fillStyle = "#0b0c10";
      g.fillRect(0, 0, w, h);
      const size = Math.max(54, h / 6.2), words = ["LIGHT BENDS", "EDGE · RIM", "SEE THROUGH", "0 → 100", "CLEAR DEPTH", "REFRACT"], colors = ["#ff5b3a", "#f4f1ea", "#4f7dff", "#ffc247", "#f4f1ea", "#28c49a"];
      g.font = `800 ${size}px "Helvetica Neue", Arial, sans-serif`;
      g.textBaseline = "top";
      for (let i = 0; i * size * 1.02 < h + size; i++) {
        const word = words[i % words.length] + "   ", width = g.measureText(word).width, shift = ((t * 26 * (i % 2 ? 1 : -1) + i * 130) % width + width) % width;
        g.fillStyle = colors[i % colors.length];
        for (let x = -shift; x < w; x += width) g.fillText(word, x, i * size * 1.02);
      }
    },
    /* thin lines: shows bending precisely */
    grid(g, w, h) {
      g.fillStyle = "#eef0f4";
      g.fillRect(0, 0, w, h);
      g.lineWidth = 1.5;
      for (let i = 0; i * 26 < Math.max(w, h); i++) {
        g.strokeStyle = i % 5 ? "#aab3c5" : "#3557ff";
        g.beginPath(); g.moveTo(i * 26, 0); g.lineTo(i * 26, h); g.moveTo(0, i * 26); g.lineTo(w, i * 26); g.stroke();
      }
    },
    aurora(g, w, h, t = 0) {
      blobs(g, w, h, t, "#060a18", [["rgba(40,120,255,.9)", 0.16, 0.2, 0.7], ["rgba(160,60,255,.85)", 0.78, 0.18, 0.7], ["rgba(0,220,190,.75)", 0.62, 0.85, 0.7], ["rgba(255,80,140,.7)", 0.12, 0.92, 0.6]]);
    },
    paper(g, w, h, t = 0) {
      blobs(g, w, h, t, "#eef1f7", [["rgba(140,180,255,.8)", 0.14, 0.2, 0.7], ["rgba(255,170,190,.75)", 0.84, 0.14, 0.6], ["rgba(255,225,150,.75)", 0.8, 0.9, 0.6], ["rgba(160,235,215,.75)", 0.1, 0.95, 0.6]]);
    },
  };
})();
