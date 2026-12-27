// glass-ui-design · Flutter glass surface · MIT
// Works everywhere Flutter runs. With Impeller and shaders/glass.frag declared in pubspec.yaml
// (flutter: shaders: [shaders/glass.frag]) the edge also refracts and splits colour.
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

class GlassSurface extends StatelessWidget {
  const GlassSurface({
    super.key,
    required this.child,
    this.transparency = 70,
    this.frost,
    this.tint,
    this.borderRadius = 24,
    this.padding = EdgeInsets.zero,
    this.lens,
  });

  /// 0 solid … 100 clear.
  final double transparency;

  /// 0–100. Null derives the frost from [transparency].
  final double? frost;
  final Color? tint;
  final double borderRadius;
  final EdgeInsetsGeometry padding;

  /// Optional refraction. Load it once with [GlassLens.load].
  final GlassLens? lens;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final color = tint ?? (dark ? const Color(0xFF0E1118) : Colors.white);
    final t = (transparency.clamp(0, 100)) / 100;
    final blur = (frost ?? 100 * (1 - t * t)) * 0.24;
    final radius = BorderRadius.circular(borderRadius);
    final solid = media.highContrast || t == 0;
    final content = Padding(padding: padding, child: child);

    if (solid) {
      return DecoratedBox(
        decoration: BoxDecoration(color: color, borderRadius: radius, border: Border.all(color: dark ? Colors.white54 : Colors.black45)),
        child: content,
      );
    }
    final rim = 0.2 + 0.5 * t;
    final body = CustomPaint(
      foregroundPainter: _Rim(borderRadius, rim),
      child: ColoredBox(color: color.withValues(alpha: 1 - t), child: content),
    );
    final blurFilter = ui.ImageFilter.blur(sigmaX: blur, sigmaY: blur, tileMode: TileMode.mirror);
    return ClipRRect(
      borderRadius: radius,
      child: lens == null || !ui.ImageFilter.isShaderFilterSupported
          ? BackdropFilter(filter: blurFilter, child: body)
          : LayoutBuilder(
              builder: (context, box) => BackdropFilter(
                filter: ui.ImageFilter.compose(outer: lens!.filter(borderRadius * media.devicePixelRatio), inner: blurFilter),
                child: body,
              ),
            ),
    );
  }
}

/// Edge refraction through shaders/glass.frag. The engine supplies size and backdrop.
class GlassLens {
  GlassLens._(this._program);
  final ui.FragmentProgram _program;

  static Future<GlassLens> load([String asset = 'shaders/glass.frag']) async => GlassLens._(await ui.FragmentProgram.fromAsset(asset));

  ui.ImageFilter filter(double radius, {double refraction = 0.6, double bevel = 0.45, double ior = 1.5, double dispersion = 0.3}) {
    final shader = _program.fragmentShader()
      ..setFloat(2, radius)
      ..setFloat(3, refraction)
      ..setFloat(4, bevel)
      ..setFloat(5, ior)
      ..setFloat(6, dispersion);
    return ui.ImageFilter.shader(shader);
  }
}

class _Rim extends CustomPainter {
  const _Rim(this.radius, this.strength);
  final double radius;
  final double strength;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect.deflate(0.6), Radius.circular(math.max(0, radius - 0.6))),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Colors.white.withValues(alpha: math.min(1, strength * 1.4)),
            Colors.white.withValues(alpha: strength * 0.2),
            Colors.white.withValues(alpha: strength * 0.8),
          ],
        ).createShader(rect),
    );
  }

  @override
  bool shouldRepaint(_Rim old) => old.radius != radius || old.strength != strength;
}
