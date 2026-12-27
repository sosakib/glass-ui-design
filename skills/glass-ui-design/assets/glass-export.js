/*! glass-ui-design · glass-export.js · MIT
 * Translates one glass definition into native code for each platform.
 * Used by scripts/glass.mjs and studio.html. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./glass.js"));
  else root.GlassExport = factory(root.GlassUI);
})(typeof globalThis !== "undefined" ? globalThis : this, function (GlassUI) {
  "use strict";
  const n = (v, d = 2) => +(+v).toFixed(d);
  const hex = (c) => "#" + GlassUI.rgb(c).map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
  const ints = (c) => GlassUI.rgb(c).map((v) => Math.round(v * 255));
  const floats = (c) => GlassUI.rgb(c).map((v) => n(v, 3));

  /** Everything an exporter needs, from a look and optional overrides. */
  function define({ look = "studio", radius = 24, ink, ...over } = {}) {
    const clean = Object.fromEntries(Object.entries(over).filter(([, v]) => v !== undefined && v !== null));
    const p = GlassUI.resolve(look, clean);
    const m = GlassUI.material(p.transparency, p.frost);
    const tint = hex(p.tint), lum = GlassUI.rgb(tint).reduce((a, b) => a + b) / 3;
    return { look, p, m, radius: +radius, tint, ink: ink ? hex(ink) : lum > 0.5 ? "#0b0d12" : "#ffffff", dark: lum <= 0.5 };
  }

  const T = {
    css: { label: "CSS", lang: "css", make: (g) => `.my-glass {
  --glass-transparency: ${n(g.m.transparency)};
  --glass-frost: ${n(g.m.frost)};
  --glass-tint: ${g.tint};
  --glass-ink: ${g.ink};
  --glass-radius: ${g.radius}px;
  --glass-light-angle: ${n(g.p.lightAngle)};
}
/* <div class="glass my-glass"> with glass.css, or on its own: */
.my-glass-standalone {
  color: ${g.ink};
  background: rgb(${ints(g.tint).join(" ")} / ${n(g.m.fill)});
  -webkit-backdrop-filter: blur(${n(g.m.blur, 1)}px) saturate(${n(g.m.saturate)});
  backdrop-filter: blur(${n(g.m.blur, 1)}px) saturate(${n(g.m.saturate)});
  border: 1px solid rgb(255 255 255 / ${n(g.m.rim * 0.5)});
  border-radius: ${g.radius}px;
  box-shadow: 0 12px 32px -8px rgb(0 0 0 / .26), inset 0 1px 0 rgb(255 255 255 / ${n(g.m.rim)});
}
@media (prefers-reduced-transparency: reduce) {
  .my-glass-standalone { background: ${g.tint}; -webkit-backdrop-filter: none; backdrop-filter: none; }
}` },

    tailwind: { label: "Tailwind", lang: "html", make: (g) => `<!-- Tailwind CSS v4 -->
<div class="rounded-[${g.radius}px] border border-white/${Math.round(g.m.rim * 50)} bg-[${g.tint}]/${Math.round(g.m.fill * 100)} text-[${g.ink}] shadow-xl shadow-black/20
            backdrop-blur-[${n(g.m.blur, 1)}px] backdrop-saturate-[${n(g.m.saturate)}] inset-shadow-[0_1px_0_rgb(255_255_255/${n(g.m.rim)})]
            contrast-more:bg-[${g.tint}] contrast-more:backdrop-blur-none [@media(prefers-reduced-transparency:reduce)]:bg-[${g.tint}]">` },

    engine: { label: "WebGL engine", lang: "js", make: (g) => {
      const base = GlassUI.resolve(g.look), diff = Object.entries(g.p).filter(([k, v]) => JSON.stringify(base[k]) !== JSON.stringify(v));
      return `const stage = GlassUI.stage("#hero", { background: document.querySelector("#hero > img") });
// <div class="glass" data-glass="${g.look}"${diff.map(([k, v]) => ` data-glass-${k.replace(/[A-Z]/g, "-$&").toLowerCase()}="${Array.isArray(v) ? hex(v) : v}"`).join("")}>`;
    } },

    tokens: { label: "Design tokens", lang: "json", make: (g) => JSON.stringify({ glass: {
      transparency: { $type: "number", $value: n(g.m.transparency) }, fill: { $type: "color", $value: g.tint + Math.round(g.m.fill * 255).toString(16).padStart(2, "0") },
      ink: { $type: "color", $value: g.ink }, blur: { $type: "dimension", $value: { value: n(g.m.blur, 1), unit: "px" } }, saturation: { $type: "number", $value: n(g.m.saturate) },
      radius: { $type: "dimension", $value: { value: g.radius, unit: "px" } }, rim: { $type: "number", $value: n(g.m.rim) }, ior: { $type: "number", $value: g.p.ior },
      refraction: { $type: "number", $value: g.p.refraction }, dispersion: { $type: "number", $value: g.p.dispersion } } }, null, 2) },

    figma: { label: "Figma plugin", lang: "js", make: (g) => `// Effects panel: Glass, or in a plugin:
node.fills = [{ type: "SOLID", color: { r: ${floats(g.tint)[0]}, g: ${floats(g.tint)[1]}, b: ${floats(g.tint)[2]} }, opacity: ${n(g.m.fill)} }];
node.effects = [{
  type: "GLASS", visible: true,
  lightAngle: ${n(g.p.lightAngle)}, lightIntensity: ${n(Math.min(g.p.light / 150, 1))},
  refraction: ${n(Math.min(g.p.refraction / 120, 1))}, depth: ${Math.max(1, Math.round(g.p.bevel / 2))},
  dispersion: ${n(g.p.dispersion / 100)}, radius: ${n(g.m.blur, 1)},
}];` },

    swiftui: { label: "SwiftUI", lang: "swift", make: (g) => `// Uses assets/native/GlassSurface.swift
content
    .glassSurface(transparency: ${n(g.m.transparency)}, tint: Color(red: ${floats(g.tint).join(", ").replace(/, ([^,]+), /, ", green: $1, blue: ")}), cornerRadius: ${g.radius})` },

    appkit: { label: "AppKit", lang: "swift", make: (g) => `// macOS 26+. For earlier systems use NSVisualEffectView with .behindWindow blending.
let glass = NSGlassEffectView()
glass.style = ${g.m.transparency >= 85 ? ".clear" : ".regular"}
glass.cornerRadius = ${g.radius}
glass.tintColor = NSColor(srgbRed: ${floats(g.tint).join(", ").replace(/, ([^,]+), /, ", green: $1, blue: ")}, alpha: ${n(g.m.fill)})
glass.contentView = content` },

    compose: { label: "Jetpack Compose", lang: "kotlin", make: (g) => `// Haze 2: dev.chrisbanes.haze:haze and :haze-blur. Put Modifier.hazeSource(hazeState) on what lies behind.
val style = remember {
    HazeBlurStyle {
        blurRadius(${n(g.m.blur, 1)}.dp)
        colorEffects(listOf(HazeColorEffect.tint(Color(0xFF${g.tint.slice(1).toUpperCase()}).copy(alpha = ${n(g.m.fill)}f))))
        fallbackColorEffect(HazeColorEffect.tint(Color(0xFF${g.tint.slice(1).toUpperCase()}).copy(alpha = ${n(Math.max(g.m.fill, 0.86))}f)))
    }
}
Box(
    Modifier
        .clip(RoundedCornerShape(${g.radius}.dp))
        .hazeBlur(input = HazeInput.Backdrop(hazeState), style = style)
        .border(1.dp, Color.White.copy(alpha = ${n(g.m.rim * 0.6)}f), RoundedCornerShape(${g.radius}.dp))
)` },

    flutter: { label: "Flutter", lang: "dart", make: (g) => `// Uses assets/native/glass_surface.dart
GlassSurface(
  transparency: ${n(g.m.transparency)},
  frost: ${n(g.m.frost)},
  tint: const Color(0xFF${g.tint.slice(1).toUpperCase()}),
  borderRadius: ${g.radius},
  child: child,
)` },

    "react-native": { label: "React Native", lang: "tsx", make: (g) => `import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { BlurView } from "expo-blur";

const shape = { borderRadius: ${g.radius}, overflow: "hidden" as const };
export const Surface = ({ children }) =>
  isLiquidGlassAvailable() ? (
    <GlassView glassEffectStyle="${g.m.transparency >= 85 ? "clear" : "regular"}" tintColor="${g.tint}${Math.round(g.m.fill * 255).toString(16).padStart(2, "0")}" style={shape}>{children}</GlassView>
  ) : (
    // Android 12+ also needs blurTarget and blurMethod, see the expo-blur docs
    <BlurView intensity={${Math.round(g.m.frost)}} tint="${g.dark ? "dark" : "light"}" style={shape}>
      <View style={{ backgroundColor: "${g.tint}${Math.round(g.m.fill * 255).toString(16).padStart(2, "0")}" }}>{children}</View>
    </BlurView>
  );` },

    winui: { label: "WinUI 3", lang: "xml", make: (g) => `<!-- In-app glass. Acrylic has a fixed blur, so frost does not apply. -->
<AcrylicBrush x:Key="GlassBrush" TintColor="${g.tint.toUpperCase()}" TintOpacity="${n(g.m.fill)}" TintLuminosityOpacity="${n(g.m.fill)}" FallbackColor="${g.tint.toUpperCase()}" />
<Border Background="{StaticResource GlassBrush}" CornerRadius="${g.radius}" BorderThickness="1" BorderBrush="#${Math.round(g.m.rim * 128).toString(16).padStart(2, "0").toUpperCase()}FFFFFF" />
<!-- Whole window: <Window.SystemBackdrop><DesktopAcrylicBackdrop /></Window.SystemBackdrop> or MicaBackdrop -->` },

    electron: { label: "Electron", lang: "js", make: (g) => `const win = new BrowserWindow({
  ...(process.platform === "darwin" ? { vibrancy: "${g.m.transparency >= 70 ? "under-window" : "sidebar"}", visualEffectState: "active", titleBarStyle: "hiddenInset" } : {}),
  ...(process.platform === "win32" ? { backgroundMaterial: "acrylic" } : {}),   // Windows 11 22H2+
  backgroundColor: "#00000000",
});
// Renderer: html, body { background: transparent } and one root layer:
// background: rgb(${ints(g.tint).join(" ")} / ${n(g.m.fill)});  no backdrop-filter, the system already blurs` },

    tauri: { label: "Tauri 2", lang: "json", make: (g) => `{
  "app": {
    "macOSPrivateApi": true,
    "windows": [{
      "transparent": true,
      "windowEffects": {
        "effects": ["${g.m.transparency >= 85 ? "liquidGlassClear" : "liquidGlassRegular"}", "hudWindow", "acrylic"],
        "state": "active",
        "radius": ${g.radius}
      }
    }]
  }
}` },

    powerpoint: { label: "PowerPoint", lang: "xml", make: (g) => `<!-- Format Shape > Fill > Transparency ${n(g.m.transparency, 0)}%. PowerPoint cannot blur what is behind a shape:
     for real frost, bake the panel into the slide background with scripts/render.mjs. -->
<p:spPr>
  <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 9000"/></a:avLst></a:prstGeom>
  <a:solidFill><a:srgbClr val="${g.tint.slice(1).toUpperCase()}"><a:alpha val="${Math.round(g.m.fill * 100000)}"/></a:srgbClr></a:solidFill>
  <a:ln w="9525"><a:solidFill><a:srgbClr val="FFFFFF"><a:alpha val="${Math.round(g.m.rim * 60000)}"/></a:srgbClr></a:solidFill></a:ln>
  <a:effectLst><a:outerShdw blurRad="254000" dist="101600" dir="5400000" algn="t" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="26000"/></a:srgbClr></a:outerShdw></a:effectLst>
</p:spPr>` },

    three: { label: "three.js", lang: "js", make: (g) => `const glass = new THREE.MeshPhysicalMaterial({
  transmission: ${n(g.m.transparency / 100)},
  roughness: ${n(g.m.frost / 100 * 0.6)},
  ior: ${n(Math.min(g.p.ior, 2.333))},
  thickness: ${n(g.p.bevel / 100)},                 // in world units, scale to your model
  dispersion: ${n(g.p.dispersion / 20)},
  attenuationColor: "${g.tint}",
  attenuationDistance: ${n(0.2 + 4 * (g.m.transparency / 100) ** 2)},
  clearcoat: 1, clearcoatRoughness: 0.05,
});
scene.environment = environmentMap;                // glass without reflections looks like plastic` },

    godot: { label: "Godot 4", lang: "gdscript", make: (g) => `# ColorRect or Panel with a ShaderMaterial using assets/native/glass.gdshader
var m := material as ShaderMaterial
m.set_shader_parameter("size", size)
m.set_shader_parameter("radius", ${g.radius}.0)
m.set_shader_parameter("tint", Color("${g.tint}"))
m.set_shader_parameter("transparency", ${n(g.m.transparency / 100)})
m.set_shader_parameter("blur_px", ${n(g.m.blur, 1)})
m.set_shader_parameter("refraction", ${n(g.p.refraction / 100)})
m.set_shader_parameter("bevel", ${n(g.p.bevel / 100)})
m.set_shader_parameter("ior", ${n(g.p.ior)})
m.set_shader_parameter("dispersion", ${n(g.p.dispersion / 100)})` },

    unity: { label: "Unity URP", lang: "csharp", make: (g) => `// Material with assets/native/GlassURP.shader. Turn on "Opaque Texture" in the URP asset.
material.SetColor("_Tint", new Color(${floats(g.tint).map((v) => v + "f").join(", ")}));
material.SetFloat("_Transparency", ${n(g.m.transparency / 100)}f);
material.SetFloat("_BlurPx", ${n(g.m.blur, 1)}f);
material.SetFloat("_Refraction", ${n(g.p.refraction / 100)}f);
material.SetFloat("_Bevel", ${n(g.p.bevel / 100)}f);
material.SetFloat("_Ior", ${n(g.p.ior)}f);
material.SetFloat("_Dispersion", ${n(g.p.dispersion / 100)}f);
material.SetFloat("_Radius", ${g.radius}f);` },
  };

  return {
    targets: Object.keys(T),
    label: (t) => T[t].label,
    lang: (t) => T[t].lang,
    define,
    make(target, options) {
      if (!T[target]) throw new Error(`Unknown target "${target}". Use one of: ${Object.keys(T).join(", ")}`);
      return T[target].make(define(options));
    },
  };
});
