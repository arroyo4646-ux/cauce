import SwiftUI

// MARK: - Glass modifiers

extension View {
    /// Floating Liquid Glass instrument panel (radius 28 by default), with one soft shadow.
    /// Falls back to a solid translucent fill when Reduce Transparency is enabled.
    func cauceGlassPanel(cornerRadius: CGFloat = 28, tint: Color? = nil) -> some View {
        modifier(CauceGlassPanelModifier(cornerRadius: cornerRadius, tint: tint))
    }

    /// Capsule glass for controls and chips. Use `interactive: true` only on tappable glass.
    func cauceGlassCapsule(tint: Color? = nil, interactive: Bool = true) -> some View {
        modifier(CauceGlassCapsuleModifier(tint: tint, interactive: interactive))
    }
}

private struct CauceGlassPanelModifier: ViewModifier {
    let cornerRadius: CGFloat
    let tint: Color?

    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    @ViewBuilder
    func body(content: Content) -> some View {
        if reduceTransparency {
            content
                .background(
                    RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                        .fill(Color.cauceGlassFill)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                        .strokeBorder(Color.cauceLine, lineWidth: 0.75)
                )
                .shadow(color: Color.black.opacity(0.18), radius: 22, x: 0, y: 12)
        } else {
            content
                .glassEffect(.regular.tint(tint ?? .cauceGlassTint), in: .rect(cornerRadius: cornerRadius))
                .shadow(color: Color.black.opacity(0.20), radius: 24, x: 0, y: 14)
        }
    }
}

private struct CauceGlassCapsuleModifier: ViewModifier {
    let tint: Color?
    let interactive: Bool

    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    @ViewBuilder
    func body(content: Content) -> some View {
        if reduceTransparency {
            content
                .background(Capsule(style: .continuous).fill(Color.cauceGlassFill))
                .overlay(Capsule(style: .continuous).strokeBorder(Color.cauceLine, lineWidth: 0.75))
        } else if interactive {
            content.glassEffect(.regular.tint(tint).interactive(), in: .capsule)
        } else {
            content.glassEffect(.regular.tint(tint), in: .capsule)
        }
    }
}

// MARK: - Chips

/// Capsule filter chip: selected = solid coral with contrasting text; unselected = glass.
/// Visual height is 36 pt (grows with Dynamic Type); the hit area is at least 44 pt tall.
struct CauceChip: View {
    let title: String
    let isSelected: Bool
    var action: () -> Void

    init(title: String, isSelected: Bool, action: @escaping () -> Void) {
        self.title = title
        self.isSelected = isSelected
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            chipSurface
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(title))
        .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : [.isButton])
    }

    @ViewBuilder
    private var chipSurface: some View {
        if isSelected {
            label
                .background(Capsule(style: .continuous).fill(Color.cauceCoral))
        } else {
            label.cauceGlassCapsule(interactive: true)
        }
    }

    private var label: some View {
        Text(title)
            .font(.cauceRounded(.subheadline, weight: .semibold))
            .foregroundStyle(isSelected ? Color.cauceOnAccent : Color.cauceInk)
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, 16)
            .frame(minHeight: 36)
    }
}

/// Horizontal scrolling range selector (Hoy · 7 días · 30 días · Todo) built on `CauceChip`.
/// It carries no outer horizontal padding: place it inside your content margins.
struct CauceRangeChips: View {
    let ranges: [SnapshotRange]
    @Binding var selection: SnapshotRange
    var onChange: ((SnapshotRange) -> Void)? = nil

    init(
        ranges: [SnapshotRange] = SnapshotRange.allCases,
        selection: Binding<SnapshotRange>,
        onChange: ((SnapshotRange) -> Void)? = nil
    ) {
        self.ranges = ranges
        self._selection = selection
        self.onChange = onChange
    }

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            GlassEffectContainer(spacing: 8) {
                HStack(spacing: 8) {
                    ForEach(ranges) { range in
                        CauceChip(title: range.title, isSelected: range == selection) {
                            select(range)
                        }
                    }
                }
                .padding(.vertical, 2)
            }
        }
        .accessibilityElement(children: .contain)
    }

    private func select(_ range: SnapshotRange) {
        guard range != selection else { return }
        selection = range
        onChange?(range)
    }
}

// MARK: - Icon button

/// 44 pt circular interactive glass button with an SF Symbol and an accessibility label.
struct CauceIconButton: View {
    let systemName: String
    let label: String
    var action: () -> Void

    init(systemName: String, label: String, action: @escaping () -> Void) {
        self.systemName = systemName
        self.label = label
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            Image(systemName: systemName)
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(Color.cauceInk)
                .frame(width: 44, height: 44)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .cauceGlassCapsule(tint: Color.cauceGlassTint, interactive: true)
        .accessibilityLabel(Text(label))
    }
}
