// glass-ui-design · SwiftUI glass surface · MIT
// iOS 26 / macOS 26 use the system's Liquid Glass. Earlier systems get a material with the same tint and rim.
// The system decides blur and refraction, so `transparency` drives the variant and the tint strength.
import SwiftUI

public struct GlassSurface: ViewModifier {
    var transparency: Double            // 0 solid … 100 clear
    var tint: Color
    var cornerRadius: CGFloat
    var interactive: Bool

    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.colorSchemeContrast) private var contrast

    private var clear: Double { min(max(transparency, 0), 100) / 100 }
    private var fill: Double { 1 - clear }
    private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: cornerRadius, style: .continuous) }

    public func body(content: Content) -> some View {
        if reduceTransparency || contrast == .increased || clear == 0 {
            content
                .background(tint, in: shape)
                .overlay(shape.strokeBorder(.primary.opacity(contrast == .increased ? 0.6 : 0.12)))
        } else if #available(iOS 26.0, macOS 26.0, tvOS 26.0, watchOS 26.0, *) {
            content.glassEffect(
                (clear >= 0.85 ? Glass.clear : Glass.regular).tint(tint.opacity(fill)).interactive(interactive),
                in: shape
            )
        } else {
            content
                .background(tint.opacity(fill), in: shape)
                .background(.ultraThinMaterial.opacity(clear >= 0.97 ? 0 : 1), in: shape)
                .overlay(shape.strokeBorder(LinearGradient(
                    colors: [.white.opacity(0.75), .white.opacity(0.12), .white.opacity(0.4)],
                    startPoint: .topLeading, endPoint: .bottomTrailing)))
                .shadow(color: .black.opacity(0.18), radius: 16, y: 8)
        }
    }
}

public extension View {
    /// Apply after layout and text modifiers. Put neighbours in one `GlassEffectContainer`: glass cannot sample other glass.
    func glassSurface(transparency: Double = 70, tint: Color = .clear, cornerRadius: CGFloat = 24, interactive: Bool = false) -> some View {
        modifier(GlassSurface(transparency: transparency, tint: tint, cornerRadius: cornerRadius, interactive: interactive))
    }
}

#Preview {
    ZStack {
        LinearGradient(colors: [.orange, .pink, .indigo], startPoint: .top, endPoint: .bottom).ignoresSafeArea()
        VStack(spacing: 16) {
            ForEach([0.0, 40, 70, 100], id: \.self) { value in
                Text("\(Int(value))%").font(.title2.bold()).frame(width: 220, height: 72)
                    .glassSurface(transparency: value, tint: .black)
            }
        }
    }
}
