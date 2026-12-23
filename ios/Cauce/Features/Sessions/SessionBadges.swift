import SwiftUI

/// Hairline separator used inside our own glass panels (never glass-on-glass).
struct SessionHairline: View {
    var body: some View {
        Rectangle()
            .fill(Color.cauceLine)
            .frame(height: 0.75)
            .accessibilityHidden(true)
    }
}

/// Subtle microtag that marks subagent sessions in rows, headers and lists.
struct SessionSubagentTag: View {
    var body: some View {
        Text("subagente")
            .font(.cauceRounded(.caption2, weight: .semibold))
            .foregroundStyle(Color.cauceMuted)
            .lineLimit(1)
            .padding(.horizontal, 6)
            .padding(.vertical, 2)
            .background(Capsule(style: .continuous).fill(Color.cauceInk.opacity(0.06)))
            .overlay(Capsule(style: .continuous).strokeBorder(Color.cauceLine, lineWidth: 0.75))
            .fixedSize(horizontal: true, vertical: false)
            .accessibilityLabel(Text("Subagente"))
    }
}

/// Small status capsule: Completada (aqua), En curso (coral + PulseDot), Fallida (coral),
/// Interrumpida (amber). Colour is always paired with the written state.
struct SessionStatusPill: View {
    let status: SessionStatus

    private var tone: Color {
        switch status {
        case .active, .failed: return .cauceCoral
        case .completed: return .cauceAqua
        case .interrupted: return .cauceAmber
        }
    }

    var body: some View {
        HStack(spacing: 5) {
            if status == .active {
                PulseDot(color: .cauceCoral, active: true, size: 6)
            }
            Text(status.label)
                .font(.cauceRounded(.caption, weight: .semibold))
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
        }
        .foregroundStyle(tone)
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(Capsule(style: .continuous).fill(tone.opacity(0.14)))
        .overlay(Capsule(style: .continuous).strokeBorder(tone.opacity(0.26), lineWidth: 0.75))
        .fixedSize(horizontal: true, vertical: false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Estado: \(status.label)"))
    }
}
