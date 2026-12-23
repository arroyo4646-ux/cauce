import SwiftUI

/// One session inside a day group: model orb, two-line title, project · model · time,
/// compact tokens and cache rate. Active sessions add PulseDot + "En curso".
/// Rows live inside a single glass panel per group (never glass-on-glass).
struct SessionRow: View {
    let session: SessionSummary

    private var metaLine: String {
        let project = SessionListFilter.projectLabel(session)
        let model = SessionListFilter.modelLabel(session.model)
        let clock = CauceFormat.time(session.updatedAt)
        return "\(project) · \(model) · \(clock)"
    }

    var body: some View {
        HStack(alignment: .center, spacing: 12) {
            ModelOrb(
                providerID: session.model.providerID,
                modelID: session.model.id,
                size: 34
            )

            VStack(alignment: .leading, spacing: 3) {
                Text(session.displayTitle)
                    .font(.cauceRounded(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)

                HStack(spacing: 6) {
                    if session.isSubagent {
                        SessionSubagentTag()
                    }
                    Text(metaLine)
                        .font(.cauceBody(.caption))
                        .foregroundStyle(Color.cauceMuted)
                        .lineLimit(1)
                        .truncationMode(.tail)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            trailing
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, minHeight: 64, alignment: .leading)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(Self.accessibilityText(for: session)))
        .accessibilityHint(Text("Abre el detalle de la sesión"))
    }

    private var trailing: some View {
        VStack(alignment: .trailing, spacing: 3) {
            Text(CauceFormat.tokens(session.totalTokens))
                .font(.cauceRounded(.subheadline, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
                .minimumScaleFactor(0.8)

            if session.isActive {
                HStack(spacing: 4) {
                    PulseDot(color: .cauceCoral, active: true, size: 6)
                    Text("En curso")
                        .font(.cauceRounded(.caption, weight: .semibold))
                        .foregroundStyle(Color.cauceCoral)
                        .lineLimit(1)
                }
            }

            Text("caché \(CauceFormat.percent(session.cacheHitRate, decimals: 0))")
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .monospacedDigit()
                .lineLimit(1)
        }
        .multilineTextAlignment(.trailing)
        .fixedSize(horizontal: true, vertical: false)
        .layoutPriority(1)
    }

    /// "Título, proyecto, modelo, tokens, estado" — the whole row is read as one element.
    static func accessibilityText(for session: SessionSummary) -> String {
        var parts: [String] = [session.displayTitle]
        if session.isSubagent { parts.append("subagente") }
        parts.append(SessionListFilter.projectLabel(session))
        let modelName = session.model.name.trimmingCharacters(in: .whitespacesAndNewlines)
        parts.append(modelName.isEmpty ? session.model.id : modelName)
        parts.append("\(CauceFormat.tokens(session.totalTokens, compact: false)) tokens")
        parts.append(session.status.label)
        return parts.joined(separator: ", ")
    }
}
