// glass-ui-design · Godot 4 canvas shader · MIT
// Put it on a ColorRect or Panel and set `size` to the node size. Glass on glass needs a BackBufferCopy between the two.
shader_type canvas_item;

uniform sampler2D screen : hint_screen_texture, repeat_disable, filter_linear_mipmap;
uniform vec2 size = vec2(320.0, 180.0);
uniform float radius = 24.0;
uniform vec4 tint : source_color = vec4(0.055, 0.067, 0.094, 1.0);
uniform float transparency : hint_range(0.0, 1.0) = 0.7;
uniform float blur_px : hint_range(0.0, 24.0) = 8.0;
uniform float refraction : hint_range(0.0, 3.0) = 0.6;
uniform float bevel : hint_range(0.0, 2.0) = 0.45;
uniform float ior : hint_range(1.0, 3.0) = 1.5;
uniform float dispersion : hint_range(0.0, 1.0) = 0.3;
uniform vec2 light = vec2(-0.5, -0.8);

float sdf(vec2 p) {
	vec2 q = abs(p - size * 0.5) - size * 0.5 + radius;
	return min(max(q.x, q.y), 0.0) + length(max(q, vec2(0.0))) - radius;
}
float lateral(float x) {
	if (x >= 1.0) { return 0.0; }
	float u = 1.0 - max(x, 0.004);
	float s = pow(u, 1.6) * pow(1.0 - pow(u, 2.6), 1.0 / 2.6 - 1.0);
	float si = s / sqrt(1.0 + s * s);
	return tan(asin(si) - asin(si / ior));
}
vec3 frosted(vec2 uv, vec2 px) {
	if (blur_px < 0.5) { return textureLod(screen, uv, 0.0).rgb; }
	vec3 sum = vec3(0.0);
	float total = 0.0;
	for (int i = 0; i < 16; i++) {
		float r = sqrt((float(i) + 0.5) / 16.0);
		float a = float(i) * 2.39996;
		float w = exp(-1.8 * r * r);
		sum += textureLod(screen, uv + vec2(cos(a), sin(a)) * r * blur_px * 2.0 * px, log2(max(blur_px * 0.7, 1.0))).rgb * w;
		total += w;
	}
	return sum / total;
}
void fragment() {
	vec2 p = UV * size;
	float d = sdf(p);
	float half_min = min(size.x, size.y) * 0.5;
	float zone = max(min(half_min * bevel, half_min * 0.999), 1.0);
	float x = max(-d, 0.0) / zone;
	float e = max(1.0, zone * 0.5 * smoothstep(0.0, 0.55, x));
	vec2 slope = vec2(sdf(p + vec2(e, 0.0)) - sdf(p - vec2(e, 0.0)), sdf(p + vec2(0.0, e)) - sdf(p - vec2(0.0, e))) / (2.0 * e);
	// screen pixels per node unit, so scaled nodes refract correctly
	vec2 to_uv = abs(vec2(dFdx(SCREEN_UV.x) / max(abs(dFdx(p.x)), 1e-5), dFdy(SCREEN_UV.y) / max(abs(dFdy(p.y)), 1e-5)));
	vec2 shift = -slope * lateral(x) * half_min * refraction * to_uv;
	float k = dispersion * 0.3;
	vec3 c = vec3(frosted(SCREEN_UV + shift * (1.0 - k), to_uv).r, frosted(SCREEN_UV + shift, to_uv).g, frosted(SCREEN_UV + shift * (1.0 + k), to_uv).b);
	c = mix(c, tint.rgb, 1.0 - transparency);
	float facing = dot(slope, normalize(light));
	float rim = exp(-pow(max(-d, 0.0) / 1.8, 2.0)) * (0.25 + 0.75 * abs(facing));
	c = 1.0 - (1.0 - c) * (1.0 - 0.6 * rim);
	COLOR = vec4(c, clamp(0.5 - d, 0.0, 1.0));
}
