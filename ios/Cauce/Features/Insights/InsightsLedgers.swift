import Foundation
import SwiftUI

// MARK: - Eficiencia

/// Instrument ledger: cache hit rate and leverage, estimated savings (demo only), TTFT,
/// output speed and reasoning share. Rows separated by hairlines inside one glass panel.
struct InsightsEfficiencyPanel: View {
    let snapshot: Snapshot

    var body: some View {
        let summary = snapshot.summary
        let deltas = snapshot.deltas
        VStack(alignment: .leading, spacing: 0) {
            InsightsPanelHeader(title: "Eficiencia", subtitle: "Rendimiento de cada paso")
                .padding(.bottom, 4)
            InsightsLedgerRow(
                label: "Aciertos de caché",
                caption: "caché leída / entrada efectiva",
                value: CauceFormat.percent(summary.cacheHitRate),
                numericValue: summary.cacheHitRate,
                meter: summary.cacheHitRate,
                meterColor: .cauceTeal
            )
            InsightsHairline()
            InsightsLedgerRow(
                label: "Apalancamiento de caché",
                caption: "tokens leídos por cada token nuevo",
                value: "\(CauceFormat.decimal(summary.cacheLeverage, decimals: 1))×",
                numericValue: summary.cacheLeverage
            )
            if let savings = summary.estimatedCacheSavings {
                InsightsHairline()
                InsightsLedgerRow(
                    label: "Ahorro estimado por caché",
                    caption: "estimación con tarifas de ejemplo",
                    value: CauceFormat.currency(savings),
                    numericValue: savings
                )
            } else {
                // Live OpenCode data has no verified price table, so show the real token
                // volume served from cache instead of inventing a dollar estimate.
                InsightsHairline()
                InsightsLedgerRow(
                    label: "Tokens desde caché",
                    caption: "leídos de la caché",
                    value: CauceFormat.tokens(summary.cacheReadTokens),
                    numericValue: summary.cacheReadTokens,
                    meter: summary.cacheHitRate,
                    meterColor: .cauceTeal
                )
            }
            InsightsHairline()
            InsightsLedgerRow(
                label: "Primer token (TTFT)",
                caption: "mediana por paso",
                value: CauceFormat.duration(ms: summary.medianFirstTokenMs),
                numericValue: summary.medianFirstTokenMs,
                delta: deltas.medianFirstTokenMs,
                deltaInvertGood: true
            )
            InsightsHairline()
            InsightsLedgerRow(
                label: "Velocidad de salida",
                caption: "mediana por paso",
                value: CauceFormat.speed(summary.medianOutputSpeed),
                numericValue: summary.medianOutputSpeed
            )
            InsightsHairline()
            InsightsLedgerRow(
                label: "Razonamiento",
                caption: "sobre salida + razonamiento",
                value: CauceFormat.percent(summary.reasoningShare),
                numericValue: summary.reasoningShare,
                delta: deltas.reasoningShare,
                meter: summary.reasoningShare,
                meterColor: .cauceAmber
            )
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }
}

// MARK: - Actividad

/// Instrument ledger: tokens per prompt and step, busy time, active days/streak and tool success.
struct InsightsActivityPanel: View {
    let snapshot: Snapshot

    var body: some View {
        let summary = snapshot.summary
        let deltas = snapshot.deltas
        VStack(alignment: .leading, spacing: 0) {
            InsightsPanelHeader(title: "Actividad", subtitle: "Ritmo y constancia")
                .padding(.bottom, 4)
            InsightsLedgerRow(
                label: "Tokens por prompt",
                caption: "flujo total / prompts",
                value: CauceFormat.tokens(summary.tokensPerPrompt),
                numericValue: summary.tokensPerPrompt,
                delta: deltas.tokensPerPrompt
            )
            InsightsHairline()
            InsightsLedgerRow(
                label: "Tokens por paso",
                caption: "flujo total / pasos",
                value: CauceFormat.tokens(summary.tokensPerStep),
                numericValue: summary.tokensPerStep
            )
            InsightsHairline()
            InsightsLedgerRow(
                label: "Tiempo activo",
                caption: "\(CauceFormat.tokens(summary.tokensPerBusyMinute)) tokens por minuto activo",
                value: CauceFormat.minutes(summary.busyMinutes),
                numericValue: summary.busyMinutes
            )
            InsightsHairline()
            InsightsLedgerRow(
                label: "Días activos",
                caption: "racha de \(summary.streakDays) \(summary.streakDays == 1 ? "día" : "días")",
                value: "\(summary.activeDays)",
                numericValue: Double(summary.activeDays)
            )
            InsightsHairline()
            InsightsLedgerRow(
                label: "Éxito de herramientas",
                caption: toolCaption(summary),
                value: summary.toolCalls > 0 ? CauceFormat.percent(summary.toolSuccessRate) : "—",
                numericValue: summary.toolCalls > 0 ? summary.toolSuccessRate : nil
            )
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private func toolCaption(_ summary: SnapshotSummary) -> String {
        guard summary.toolCalls > 0 else { return "sin llamadas registradas" }
        let calls = CauceFormat.int(summary.toolCalls)
        let callsWord = summary.toolCalls == 1 ? "llamada" : "llamadas"
        if summary.toolFailed <= 0 {
            return "sin fallos en \(calls) \(callsWord)"
        }
        let failed = CauceFormat.int(summary.toolFailed)
        let failedWord = summary.toolFailed == 1 ? "fallo" : "fallos"
        return "\(failed) \(failedWord) en \(calls) \(callsWord)"
    }
}

// MARK: - Shared ledger row

private struct InsightsLedgerRow: View {
    let label: String
    let caption: String
    let value: String
    let numericValue: Double?
    let delta: Double?
    let deltaInvertGood: Bool
    let meter: Double?
    let meterColor: Color

    init(
        label: String,
        caption: String,
        value: String,
        numericValue: Double?,
        delta: Double? = nil,
        deltaInvertGood: Bool = false,
        meter: Double? = nil,
        meterColor: Color = .cauceAqua
    ) {
        self.label = label
        self.caption = caption
        self.value = value
        self.numericValue = numericValue
        self.delta = delta
        self.deltaInvertGood = deltaInvertGood
        self.meter = meter
        self.meterColor = meterColor
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            VStack(alignment: .leading, spacing: 3) {
                Text(label)
                    .font(.cauceRounded(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .fixedSize(horizontal: false, vertical: true)
                Text(caption)
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
                if let meter {
                    InsightsMeter(fraction: meter, color: meterColor)
                        .padding(.top, 4)
                }
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 4) {
                Text(value)
                    .font(.cauceRounded(.title3, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .contentTransition(.numericText(value: numericValue ?? 0))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                if let delta {
                    DeltaPill(value: delta, invertGood: deltaInvertGood, compact: true)
                }
            }
            .layoutPriority(1)
        }
        .padding(.vertical, 12)
        .animation(.cauceSoft, value: numericValue)
        .accessibilityElement(children: .combine)
    }
}

private struct InsightsMeter: View {
    let fraction: Double
    let color: Color

    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let clamped = max(0, min(1, fraction.isFinite ? fraction : 0))
            let fillWidth: CGFloat = clamped > 0 ? max(2, width * CGFloat(clamped)) : 0
            ZStack(alignment: .leading) {
                Capsule().fill(Color.cauceInk.opacity(0.08))
                Capsule()
                    .fill(color)
                    .frame(width: fillWidth)
            }
            .frame(width: width, height: 4)
        }
        .frame(height: 4)
        .frame(maxWidth: 150)
        .accessibilityHidden(true)
    }
}
