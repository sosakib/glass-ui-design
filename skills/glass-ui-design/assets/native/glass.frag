#version 460 core
// glass-ui-design · Flutter backdrop shader (Impeller) · MIT
// Use through GlassLens in glass_surface.dart. Flutter sets uSize and uBackdrop itself.
#include <flutter/runtime_effect.glsl>
uniform vec2 uSize;
uniform float uRadius;
uniform float uRefraction;
uniform float uBevel;
uniform float uIor;
uniform float uDispersion;
uniform sampler2D uBackdrop;
out vec4 fragColor;

float sdf(vec2 p) {
  vec2 q = abs(p - uSize * 0.5) - uSize * 0.5 + uRadius;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - uRadius;
}
float lateral(float x) {
  if (x >= 1.0) return 0.0;
  float u = 1.0 - max(x, 0.004);
  float s = pow(u, 1.6) * pow(1.0 - pow(u, 2.6), 1.0 / 2.6 - 1.0);
  float si = s / sqrt(1.0 + s * s);
  return tan(asin(si) - asin(si / uIor));
}
vec3 back(vec2 p) {
  vec2 uv = clamp(p / uSize, 0.0, 1.0);
#ifdef IMPELLER_TARGET_OPENGLES
  uv.y = 1.0 - uv.y;
#endif
  return texture(uBackdrop, uv).rgb;
}
void main() {
  vec2 p = FlutterFragCoord().xy;
  float halfMin = min(uSize.x, uSize.y) * 0.5;
  float zone = max(min(halfMin * uBevel, halfMin * 0.999), 1.0);
  float x = max(-sdf(p), 0.0) / zone;
  float e = max(1.0, zone * 0.5 * smoothstep(0.0, 0.55, x));
  vec2 slope = vec2(sdf(p + vec2(e, 0.0)) - sdf(p - vec2(e, 0.0)), sdf(p + vec2(0.0, e)) - sdf(p - vec2(0.0, e))) / (2.0 * e);
  vec2 shift = -slope * lateral(x) * halfMin * uRefraction;
  float k = uDispersion * 0.3;
  fragColor = vec4(back(p + shift * (1.0 - k)).r, back(p + shift).g, back(p + shift * (1.0 + k)).b, 1.0);
}
