import SwiftUI

/// Ahora mismo: the live session streaming right now, or a calm tide when nothing is running.
struct HomeNowPanel: View {
    let snapshot: Snapshot

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(CauceStore.self) private var store

    private var activeSession: SessionSummary? {
        snapshot.active.first
    }

    /// Demo snapshots are anchored to a fixed instant, so "ahora" is illustrative data.
    private var isExample: Bool { store.isDemo || snapshot.source.kind == "demo" }
    /// Live mode showing cached data while the bridge is unreachable: never claim "en curso".
    private var isOfflineStale: Bool { store.isOfflineWithCache }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            header

            if let active = activeSession {
                NavigationLink(value: active) {
                    activeContent(active)
                }
                .buttonStyle(.plain)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(activeAccessibilityLabel(active)))
                .accessibilityHint(Text("Abre el detalle de la sesión"))
                .accessibilityAddTraits(.isButton)
            } else {
                calmContent
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    // MARK: - Header

    private var header: some View {
        HStack(spacing: 8) {
            PulseDot(active: !isOfflineStale, size: 8)
            Text(isOfflineStale ? "Última sesión conocida" : "Ahora mismo")
                .font(.cauceRounded(.title3, weight: .bold))
                .foregroundStyle(Color.cauceInk)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 8)
            if isOfflineStale {
                Text("Sin conexión")
                    .font(.cauceBody(.caption, weight: .medium))
                    .foregroundStyle(Color.cauceMuted)
            } else if isExample {
                Text("Datos de ejemplo")
                    .font(.cauceBody(.caption, weight: .medium))
                    .foregroundStyle(Color.cauceMuted)
            }
        }
    }

    // MARK: - Active session

    private func activeContent(_ active: SessionSummary) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 12) {
                ModelOrb(providerID: active.model.providerID, modelID: active.model.id, size: 36)
                VStack(alignment: .leading, spacing: 2) {
                    Text(active.displayTitle)
                        .font(.cauceRounded(.headline, weight: .semibold))
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                    Text("\(active.project.name) · \(active.model.shortName)")
                        .font(.cauceBody(.caption, weight: .medium))
                        .foregroundStyle(Color.cauceMuted)
                        .lineLimit(1)
                }
                Spacer(minLength: 6)
                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color.cauceMuted)
                    .padding(.top, 4)
                    .accessibilityHidden(true)
            }

            HStack(alignment: .lastTextBaseline, spacing: 8) {
                Text(CauceFormat.tokens(active.totalTokens))
                    .font(.cauceDisplay(30, relativeTo: .title, weight: .heavy))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .contentTransition(.numericText(value: active.totalTokens))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Spacer(minLength: 6)
                Text(activityLine(active))
                    .font(.cauceBody(.caption, weight: .medium))
                    .foregroundStyle(Color.cauceMuted)
                    .multilineTextAlignment(.trailing)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .animation(reduceMotion ? nil : .cauceSoft, value: active.totalTokens)

            FlowRibbon(lines: 3, showsBead: true, intensity: isOfflineStale ? 0.45 : 0.8, animated: !isOfflineStale)
                .frame(maxWidth: .infinity)
                .frame(height: 40)
                .background(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .fill(Color.caucePanelFill)
                )
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))

            HStack(spacing: 8) {
                Text("Tiempo activo")
                    .font(.cauceBody(.caption, weight: .medium))
                    .foregroundStyle(Color.cauceMuted)
                Spacer(minLength: 8)
                Text(CauceFormat.duration(ms: active.busyMs))
                    .font(.cauceRounded(.subheadline, weight: .semibold))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(Rectangle())
    }

    private func activityLine(_ active: SessionSummary) -> String {
        let relative = CauceFormat.relative(active.updatedAt, now: snapshot.generatedAt)
        if isOfflineStale {
            return relative == "ahora" ? "sin conexión · última actividad reciente" : "sin conexión · \(relative)"
        }
        if relative == "ahora" {
            return isExample ? "en curso · ejemplo, actualizada ahora" : "en curso · actualizada ahora"
        }
        return isExample ? "en curso · ejemplo, \(relative)" : "en curso · actualizada \(relative)"
    }

    private func activeAccessibilityLabel(_ active: SessionSummary) -> String {
        let duration = CauceFormat.duration(ms: active.busyMs)
        let relative = CauceFormat.relative(active.updatedAt, now: snapshot.generatedAt)
        let status: String
        if isOfflineStale {
            status = relative == "ahora" ? "Sin conexión, última actividad reciente" : "Sin conexión, última actividad \(relative)"
        } else if isExample {
            status = "Datos de ejemplo, en curso, actualizada \(relative)"
        } else {
            status = relative == "ahora" ? "En curso, actualizada ahora" : "En curso, actualizada \(relative)"
        }
        return "Sesión: \(active.displayTitle). Proyecto \(active.project.name), modelo \(active.model.name). \(CauceFormat.tokens(active.totalTokens)) tokens. \(status). Tiempo activo \(duration)."
    }

    // MARK: - Calm state

    private var calmContent: some View {
        VStack(alignment: .leading, spacing: 8) {
            FlowRibbon(lines: 3, showsBead: true, intensity: 0.6, animated: false)
                .frame(maxWidth: .infinity)
                .frame(height: 44)
                .opacity(0.9)

            Text("Marea en calma")
                .font(.cauceRounded(.headline, weight: .bold))
                .foregroundStyle(Color.cauceInk)

            Text(calmCopy)
                .font(.cauceBody(.subheadline))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Marea en calma. \(calmCopy)"))
    }

    private var calmCopy: String {
        guard let last = snapshot.sessions.first else {
            return "Sin sesiones activas. Aún no hay actividad hoy."
        }
        let relative = CauceFormat.relative(last.updatedAt, now: snapshot.generatedAt)
        if relative == "ahora" {
            return "Sin sesiones activas. Última actividad ahora."
        }
        return "Sin sesiones activas. Última actividad \(relative)."
    }
}
