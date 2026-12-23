import SwiftUI

/// Últimas sesiones: the three most recent sessions inside a single glass panel.
struct HomeRecentSessionsPanel: View {
    let snapshot: Snapshot

    private var recent: [SessionSummary] {
        Array(snapshot.sessions.prefix(3))
    }

    var body: some View {
        panelContent
            .frame(maxWidth: .infinity, alignment: .leading)
            .cauceGlassPanel(cornerRadius: 28)
    }

    @ViewBuilder
    private var panelContent: some View {
        if recent.isEmpty {
            CauceEmptyState(
                title: "Sin sesiones todavía",
                message: "Cuando OpenCode trabaje hoy, tus sesiones aparecerán aquí."
            )
        } else {
            let rows = recent
            VStack(spacing: 0) {
                ForEach(rows.indices, id: \.self) { index in
                    if index > 0 {
                        HomeHairline()
                    }
                    HomeSessionRowLink(session: rows[index])
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 4)
        }
    }
}

// MARK: - Row link

private struct HomeSessionRowLink: View {
    let session: SessionSummary

    private var metaLine: String {
        "\(session.project.name) · \(session.model.shortName) · \(CauceFormat.time(session.updatedAt))"
    }

    private var cacheLine: String {
        "\(CauceFormat.percent(session.cacheHitRate, decimals: 0)) en caché"
    }

    private var accessibilityText: String {
        var parts: [String] = []
        if session.isActive {
            parts.append("En curso.")
        }
        parts.append("\(session.displayTitle).")
        parts.append("Proyecto \(session.project.name), modelo \(session.model.name), \(CauceFormat.time(session.updatedAt)).")
        parts.append("\(CauceFormat.tokens(session.totalTokens)) tokens.")
        parts.append("Caché \(CauceFormat.percent(session.cacheHitRate, decimals: 0)).")
        return parts.joined(separator: " ")
    }

    var body: some View {
        NavigationLink(value: session) {
            HStack(alignment: .center, spacing: 12) {
                ModelOrb(providerID: session.model.providerID, modelID: session.model.id, size: 30)

                VStack(alignment: .leading, spacing: 3) {
                    HStack(alignment: .center, spacing: 6) {
                        if session.isActive {
                            PulseDot(color: .cauceCoral, active: true, size: 7)
                        }
                        Text(session.displayTitle)
                            .font(.cauceRounded(.subheadline, weight: .semibold))
                            .foregroundStyle(Color.cauceInk)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    Text(metaLine)
                        .font(.cauceBody(.caption, weight: .medium))
                        .foregroundStyle(Color.cauceMuted)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                }

                Spacer(minLength: 8)

                VStack(alignment: .trailing, spacing: 2) {
                    Text(CauceFormat.tokens(session.totalTokens))
                        .font(.cauceRounded(.subheadline, weight: .bold))
                        .monospacedDigit()
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(1)
                    Text(cacheLine)
                        .font(.cauceBody(.caption2, weight: .medium))
                        .monospacedDigit()
                        .foregroundStyle(Color.cauceMuted)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                }
                .fixedSize(horizontal: true, vertical: false)
            }
            .padding(.vertical, 12)
            .frame(minHeight: 56)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText))
        .accessibilityHint(Text("Abre el detalle de la sesión"))
        .accessibilityAddTraits(.isButton)
    }
}
