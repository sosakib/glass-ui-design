// glass-ui-design · Unity URP glass panel · MIT
// For a quad or a world-space Canvas. Turn on "Opaque Texture" in the URP asset. Transparent objects behind the panel are
// not in that texture; for glass over UI, render the UI below with a second camera into a texture and sample that instead.
Shader "GlassUI/Panel"
{
    Properties
    {
        _Tint ("Tint", Color) = (0.055, 0.067, 0.094, 1)
        _Size ("Size in px", Vector) = (320, 180, 0, 0)
        _Radius ("Corner radius px", Float) = 24
        _Transparency ("Transparency", Range(0, 1)) = 0.7
        _BlurPx ("Blur px", Range(0, 24)) = 8
        _Refraction ("Refraction", Range(0, 3)) = 0.6
        _Bevel ("Bevel", Range(0, 2)) = 0.45
        _Ior ("Index of refraction", Range(1, 3)) = 1.5
        _Dispersion ("Dispersion", Range(0, 1)) = 0.3
    }
    SubShader
    {
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent" "RenderPipeline" = "UniversalPipeline" }
        Blend SrcAlpha OneMinusSrcAlpha
        ZWrite Off
        Cull Off
        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/DeclareOpaqueTexture.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _Tint;
                float4 _Size;
                float _Radius, _Transparency, _BlurPx, _Refraction, _Bevel, _Ior, _Dispersion;
            CBUFFER_END

            struct Attributes { float4 positionOS : POSITION; float2 uv : TEXCOORD0; };
            struct Varyings { float4 positionCS : SV_POSITION; float2 uv : TEXCOORD0; float4 screen : TEXCOORD1; };

            Varyings vert(Attributes v)
            {
                Varyings o;
                o.positionCS = TransformObjectToHClip(v.positionOS.xyz);
                o.uv = v.uv;
                o.screen = ComputeScreenPos(o.positionCS);
                return o;
            }
            float sdf(float2 p)
            {
                float2 q = abs(p - _Size.xy * 0.5) - _Size.xy * 0.5 + _Radius;
                return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - _Radius;
            }
            float lateral(float x)
            {
                if (x >= 1.0) return 0.0;
                float u = 1.0 - max(x, 0.004);
                float s = pow(u, 1.6) * pow(1.0 - pow(u, 2.6), 1.0 / 2.6 - 1.0);
                float si = s / sqrt(1.0 + s * s);
                return tan(asin(si) - asin(si / _Ior));
            }
            float3 frosted(float2 uv, float2 px)
            {
                float3 sum = 0;
                float total = 0;
                for (int i = 0; i < 16; i++)
                {
                    float r = sqrt((i + 0.5) / 16.0), a = i * 2.39996, w = exp(-1.8 * r * r);
                    sum += SampleSceneColor(uv + float2(cos(a), sin(a)) * r * _BlurPx * 2.0 * px) * w;
                    total += w;
                }
                return sum / total;
            }
            half4 frag(Varyings i) : SV_Target
            {
                float2 uv = i.screen.xy / i.screen.w, p = i.uv * _Size.xy;
                float d = sdf(p), halfMin = min(_Size.x, _Size.y) * 0.5;
                float zone = max(min(halfMin * _Bevel, halfMin * 0.999), 1.0), x = max(-d, 0.0) / zone;
                float e = max(1.0, zone * 0.5 * smoothstep(0.0, 0.55, x));
                float2 slope = float2(sdf(p + float2(e, 0)) - sdf(p - float2(e, 0)), sdf(p + float2(0, e)) - sdf(p - float2(0, e))) / (2.0 * e);
                float2 shift = -slope * lateral(x) * halfMin * _Refraction;
                float2 px = max(length(ddx(uv)) / max(length(ddx(p)), 1e-5), 1e-6).xx;
                shift *= px;
                float k = _Dispersion * 0.3;
                float3 c = float3(frosted(uv + shift * (1.0 - k), px).r, frosted(uv + shift, px).g, frosted(uv + shift * (1.0 + k), px).b);
                c = lerp(c, _Tint.rgb, 1.0 - _Transparency);
                float rim = exp(-pow(max(-d, 0.0) / 1.8, 2.0)) * (0.25 + 0.75 * abs(dot(slope, normalize(float2(-0.5, 0.8)))));
                c = 1.0 - (1.0 - c) * (1.0 - 0.6 * rim);
                float aa = max(fwidth(d), 1e-4);
                return half4(c, saturate(0.5 - d / aa));
            }
            ENDHLSL
        }
    }
}
