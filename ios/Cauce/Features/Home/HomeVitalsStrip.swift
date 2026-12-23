import SwiftUI

/// Signos vitales: horizontal scroll of compact glass capsules with asymmetric widths.
struct HomeVitalsStrip: View {
    let summary: SnapshotSummary

    private var vitals: [HomeVital] {
        let toolCalls = summary.toolCalls
        let toolsValue = toolCalls > 0 ? CauceFormat.percent(summary.toolSuccessRate) : "—"
        let toolsCaption: String
        if toolCalls > 0 {
            let callsText = "\(CauceFormat.int(toolCalls)) \(toolCalls == 1 ? "llamada" : "llamadas")"
            toolsCaption = "éxito · \(callsText)"
        } else {
            toolsCaption = "sin llamadas"
        }

        return [
            HomeVital(
                id: "cache",
                label: "Caché",
                value: CauceFormat.percent(summary.cacheHitRate),
                numericValue: summary.cacheHitRate,
                caption: "aciertos de caché",
                symbol: "memorychip",
                tint: .cauceTeal,
                minWidth: 146
            ),
            HomeVital(
                id: "ttft",
                label: "TTFT",
                value: CauceFormat.duration(ms: summary.medianFirstTokenMs),
                numericValue: summary.medianFirstTokenMs ?? 0,
                caption: "primer token",
                symbol: "timer",
                tint: .cauceAqua,
                minWidth: 134
            ),
            HomeVital(
                id: "output",
                label: "Salida",
                value: CauceFormat.speed(summary.medianOutputSpeed),
                numericValue: summary.medianOutputSpeed ?? 0,
                caption: "velocidad media",
                symbol: "speedometer",
                tint: .cauceCoral,
                minWidth: 152
            ),
            HomeVital(
                id: "cost",
                label: "Coste",
                value: CauceFormat.currency(summary.cost),
                numericValue: summary.cost,
                caption: "hoy",
                symbol: "dollarsign.circle.fill",
                tint: .cauceAmber,
                minWidth: 136
            ),
            HomeVital(
                id: "tools",
                label: "Herramientas",
                value: toolsValue,
                numericValue: toolCalls > 0 ? summary.toolSuccessRate : 0,
                caption: toolsCaption,
                symbol: "wrench.and.screwdriver",
                tint: .cauceSky,
                minWidth: 148
            )
        ]
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Signos vitales")
                .font(.cauceRounded(.headline, weight: .bold))
                .foregroundStyle(Color.cauceInk)
                .accessibilityAddTraits(.isHeader)
                .padding(.horizontal, 20)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(alignment: .top, spacing: 10) {
                    ForEach(vitals) { vital in
                        HomeVitalCard(vital: vital)
                    }
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - Vital card

private struct HomeVital: Identifiable {
    let id: String
    let label: String
    let value: String
    let numericValue: Double
    let caption: String
    let symbol: String
    let tint: Color
    let minWidth: CGFloat
}

private struct HomeVitalCard: View {
    let vital: HomeVital

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 6) {
                ZStack {
                    Circle()
                        .fill(vital.tint.opacity(0.16))
                        .frame(width: 20, height: 20)
                    Image(systemName: vital.symbol)
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(vital.tint)
                }
                .accessibilityHidden(true)
                Text(vital.label)
                    .font(.cauceBody(.caption, weight: .medium))
                    .foregroundStyle(Color.cauceMuted)
                    .lineLimit(1)
            }

            Text(vital.value)
                .font(.cauceRounded(.title2, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .contentTransition(.numericText(value: vital.numericValue))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .animation(reduceMotion ? nil : .cauceSoft, value: vital.numericValue)

            Text(vital.caption)
                .font(.cauceBody(.caption, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .frame(minWidth: vital.minWidth, minHeight: 78, alignment: .leading)
        .cauceGlassCapsule(tint: Color.cauceGlassTint, interactive: false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(vital.label): \(vital.value), \(vital.caption)"))
    }
}
