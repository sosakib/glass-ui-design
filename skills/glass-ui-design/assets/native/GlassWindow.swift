// glass-ui-design · AppKit glass panel · MIT
// macOS 26 uses NSGlassEffectView. Earlier systems use NSVisualEffectView and show the desktop behind the window.
import AppKit

@MainActor
public func makeGlassPanel(content: NSView, transparency: Double = 70, tint: NSColor = .windowBackgroundColor, cornerRadius: CGFloat = 24) -> NSView {
    let clear = min(max(transparency, 0), 100) / 100
    if NSWorkspace.shared.accessibilityDisplayShouldReduceTransparency || clear == 0 {
        let solid = NSView()
        solid.wantsLayer = true
        solid.layer?.backgroundColor = tint.cgColor
        solid.layer?.cornerRadius = cornerRadius
        pin(content, in: solid)
        return solid
    }
    if #available(macOS 26.0, *) {
        let glass = NSGlassEffectView()
        glass.style = clear >= 0.85 ? .clear : .regular
        glass.cornerRadius = cornerRadius
        glass.tintColor = tint.withAlphaComponent(1 - clear)
        glass.contentView = content
        return glass
    }
    let blur = NSVisualEffectView()
    blur.material = .hudWindow
    blur.blendingMode = .behindWindow
    blur.state = .active
    blur.wantsLayer = true
    blur.layer?.cornerRadius = cornerRadius
    blur.layer?.masksToBounds = true
    let wash = NSView()
    wash.wantsLayer = true
    wash.layer?.backgroundColor = tint.withAlphaComponent(1 - clear).cgColor
    pin(wash, in: blur)
    pin(content, in: blur)
    return blur
}

@MainActor
private func pin(_ child: NSView, in parent: NSView) {
    child.translatesAutoresizingMaskIntoConstraints = false
    parent.addSubview(child)
    NSLayoutConstraint.activate([
        child.leadingAnchor.constraint(equalTo: parent.leadingAnchor), child.trailingAnchor.constraint(equalTo: parent.trailingAnchor),
        child.topAnchor.constraint(equalTo: parent.topAnchor), child.bottomAnchor.constraint(equalTo: parent.bottomAnchor),
    ])
}
