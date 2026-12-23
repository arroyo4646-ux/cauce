import Foundation
import SwiftUI

// MARK: - Lecturas

/// Narrative insight rows from `snapshot.insights`: tone dot, title, detail and optional large value.
struct InsightsReadingsPanel: View {
    let insights: [Insight]

    var body: some View {
        InsightsPanel("Lecturas") {
            VStack(spacing: 0) {
                ForEach(insights.indices, id: \.self) { index in
                    if index > 0 {
                        InsightsHairline()
                    }
                    row(insights[index])
                }
            }
        }
    }

    private func row(_ insight: Insight) -> some View {
        let trimmedValue = insight.value.trimmingCharacters(in: .whitespacesAndNewlines)
        return HStack(alignment: .top, spacing: 10) {
            Circle()
                .fill(dotColor(insight.tone))
                .frame(width: 9, height: 9)
                .padding(.top, 5)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text(insight.title)
                    .font(.cauceRounded(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .fixedSize(horizontal: false, vertical: true)
                if !insight.detail.isEmpty {
                    Text(insight.detail)
                        .font(.cauceBody(.footnote))
                        .foregroundStyle(Color.cauceMuted)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer(minLength: 8)
            if !trimmedValue.isEmpty {
                Text(trimmedValue)
                    .font(.cauceRounded(.title2, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(valueColor(insight.tone))
                    .lineLimit(1)
                    .minimumScaleFactor(0.65)
                    .layoutPriority(1)
                    .padding(.top, 1)
            }
        }
        .padding(.vertical, 11)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText(insight, value: trimmedValue)))
    }

    private func dotColor(_ tone: InsightTone) -> Color {
        switch tone {
        case .positive: return .cauceAqua
        case .neutral: return .cauceSky
        case .warning: return .cauceCoral
        }
    }

    private func valueColor(_ tone: InsightTone) -> Color {
        switch tone {
        case .warning: return .cauceCoral
        case .positive: return .cauceAqua
        case .neutral: return .cauceInk
        }
    }

    private func accessibilityText(_ insight: Insight, value: String) -> String {
        var text = "\(insight.tone.label): \(insight.title)."
        if !insight.detail.isEmpty {
            text += " \(insight.detail)"
        }
        if !value.isEmpty {
            text += " \(value)."
        }
        return text
    }
}

// MARK: - Cartera de modelos

/// Model portfolio: orb, name + provider/variant, share %, stacked composition bar and totals.
struct InsightsModelsPanel: View {
    let models: [ModelUsage]

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var barsGrown = false
    @State private var didAnimate = false

    var body: some View {
        InsightsPanel("Cartera de modelos", subtitle: "Reparto del flujo por modelo") {
            if models.isEmpty {
                Text("Sin consumo de modelos en este periodo.")
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            } else {
                VStack(spacing: 0) {
                    ForEach(models.indices, id: \.self) { index in
                        if index > 0 {
                            InsightsHairline()
                        }
                        row(models[index], index: index)
                    }
                }
            }
        }
        .onAppear {
            guard !didAnimate else { return }
            didAnimate = true
            barsGrown = true
        }
    }

    private func row(_ model: ModelUsage, index: Int) -> some View {
        let shareText = CauceFormat.percent(model.share, decimals: model.share >= 0.1 ? 0 : 1)
        let subtitleText = subtitle(for: model)
        return VStack(alignment: .leading, spacing: 7) {
            HStack(alignment: .center, spacing: 10) {
                ModelOrb(providerID: model.providerID, modelID: model.id, size: 30)
                VStack(alignment: .leading, spacing: 1) {
                    Text(model.name.isEmpty ? model.shortName : model.name)
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                    Text(subtitleText)
                        .font(.cauceBody(.caption))
                        .foregroundStyle(Color.cauceMuted)
                        .lineLimit(1)
                        .truncationMode(.middle)
                }
                Spacer(minLength: 8)
                Text(shareText)
                    .font(.cauceRounded(.headline, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
            }
            InsightsModelShareBar(
                cacheRead: model.cacheReadTokens,
                input: model.inputTokens,
                reasoning: model.reasoningTokens,
                output: model.outputTokens,
                cacheWrite: model.cacheWriteTokens,
                total: model.totalTokens
            )
            .scaleEffect(x: (barsGrown || reduceMotion) ? 1 : 0.001, anchor: .leading)
            .animation(
                reduceMotion ? nil : .easeOut(duration: 0.6).delay(Double(min(index, 9)) * 0.035),
                value: barsGrown
            )
            Text(detailLine(for: model))
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.vertical, 11)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText(for: model, shareText: shareText, subtitle: subtitleText)))
    }

    private func subtitle(for model: ModelUsage) -> String {
        let provider = model.providerID.trimmingCharacters(in: .whitespacesAndNewlines)
        let variant = (model.variant ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if !provider.isEmpty && !variant.isEmpty { return "\(provider) · \(variant)" }
        if !provider.isEmpty { return provider }
        if !variant.isEmpty { return variant }
        return "Modelo"
    }

    private func detailLine(for model: ModelUsage) -> String {
        let stepsText = model.steps == 1 ? "1 paso" : "\(model.steps) pasos"
        return "\(CauceFormat.tokens(model.totalTokens)) tokens · \(stepsText) · caché \(CauceFormat.percent(model.cacheHitRate)) · \(CauceFormat.currency(model.cost))"
    }

    private func accessibilityText(for model: ModelUsage, shareText: String, subtitle: String) -> String {
        let name = model.name.isEmpty ? model.shortName : model.name
        let stepsText = model.steps == 1 ? "1 paso" : "\(model.steps) pasos"
        return "\(name), \(subtitle), \(shareText) del flujo, \(CauceFormat.tokens(model.totalTokens)) tokens, \(stepsText), caché \(CauceFormat.percent(model.cacheHitRate)), \(CauceFormat.currency(model.cost))."
    }
}

/// Stacked composition bar for a model: cache read (teal), input (aqua), cache write (sky),
/// reasoning (amber) and output (coral). Widths are proportional to the model's total tokens.
private struct InsightsModelShareBar: View {
    let cacheRead: Double
    let input: Double
    let reasoning: Double
    let output: Double
    let cacheWrite: Double
    let total: Double

    private var segments: [(value: Double, color: Color)] {
        [
            (max(0, cacheRead.isFinite ? cacheRead : 0), .cauceTokenCache),
            (max(0, input.isFinite ? input : 0), .cauceTokenInput),
            (max(0, cacheWrite.isFinite ? cacheWrite : 0), .cauceTokenCacheWrite),
            (max(0, reasoning.isFinite ? reasoning : 0), .cauceTokenReasoning),
            (max(0, output.isFinite ? output : 0), .cauceTokenOutput)
        ]
    }

    var body: some View {
        let items = segments
        let kindSum = items.reduce(0.0) { $0 + $1.value }
        let denominator = max(max(0, total.isFinite ? total : 0), kindSum)
        GeometryReader { proxy in
            let width = proxy.size.width
            ZStack(alignment: .leading) {
                Capsule().fill(Color.cauceInk.opacity(0.07))
                if denominator > 0 {
                    HStack(spacing: 0) {
                        ForEach(items.indices, id: \.self) { index in
                            let item = items[index]
                            if item.value > 0 {
                                Rectangle()
                                    .fill(item.color)
                                    .frame(width: max(2, width * CGFloat(item.value / denominator)))
                            }
                        }
                    }
                }
            }
            .frame(width: width, height: 9)
            .clipShape(Capsule(style: .continuous))
        }
        .frame(height: 9)
        .accessibilityHidden(true)
    }
}

// MARK: - Herramientas

/// Top 5 tools by calls: symbol, name, calls, share bar (aqua with coral failures) and reliability.
struct InsightsToolsPanel: View {
    let tools: [ToolUsage]

    private var visible: [ToolUsage] { Array(tools.prefix(5)) }

    var body: some View {
        InsightsPanel("Herramientas", subtitle: "Llamadas y fiabilidad") {
            if visible.isEmpty {
                Text("Sin llamadas a herramientas en este periodo.")
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            } else {
                VStack(spacing: 0) {
                    ForEach(visible.indices, id: \.self) { index in
                        if index > 0 {
                            InsightsHairline()
                        }
                        row(visible[index])
                    }
                }
            }
        }
    }

    private func row(_ tool: ToolUsage) -> some View {
        let callsText = CauceFormat.int(tool.calls)
        let caption = captionText(for: tool)
        return VStack(alignment: .leading, spacing: 7) {
            HStack(alignment: .center, spacing: 8) {
                Image(systemName: InsightsFormat.toolSymbol(tool.name))
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(Color.cauceMuted)
                    .frame(width: 18, alignment: .leading)
                    .accessibilityHidden(true)
                Text(tool.name)
                    .font(.cauceRounded(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
                    .truncationMode(.middle)
                Spacer(minLength: 8)
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(callsText)
                        .font(.cauceRounded(.subheadline, weight: .bold))
                        .monospacedDigit()
                        .foregroundStyle(Color.cauceInk)
                    Text(tool.calls == 1 ? "llamada" : "llamadas")
                        .font(.cauceBody(.caption))
                        .foregroundStyle(Color.cauceMuted)
                }
                .fixedSize(horizontal: true, vertical: false)
            }
            InsightsToolShareBar(calls: tool.calls, failed: tool.failed, share: tool.share)
            Text(caption)
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.vertical, 11)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(tool.name): \(callsText) \(tool.calls == 1 ? "llamada" : "llamadas"), \(caption)"))
    }

    private func captionText(for tool: ToolUsage) -> String {
        guard tool.calls > 0 else { return "Sin llamadas registradas" }
        var parts: [String] = ["\(CauceFormat.percent(tool.successRate)) éxito"]
        if tool.failed > 0 {
            parts.append("\(tool.failed) \(tool.failed == 1 ? "fallo" : "fallos")")
        }
        if let duration = tool.avgDurationMs {
            parts.append("media \(CauceFormat.duration(ms: duration))")
        }
        return parts.joined(separator: " · ")
    }
}

private struct InsightsToolShareBar: View {
    let calls: Int
    let failed: Int
    let share: Double

    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let clamped = max(0, min(1, share.isFinite ? share : 0))
            let totalWidth: CGFloat = calls > 0 ? max(2, width * CGFloat(clamped)) : 0
            let failedFraction: Double = calls > 0 ? max(0, min(1, Double(max(0, failed)) / Double(calls))) : 0
            let failedWidth: CGFloat
            if failed > 0 && totalWidth > 0 {
                failedWidth = min(totalWidth, max(1.5, totalWidth * CGFloat(failedFraction)))
            } else {
                failedWidth = 0
            }
            let okWidth = max(0, totalWidth - failedWidth)
            ZStack(alignment: .leading) {
                Capsule().fill(Color.cauceInk.opacity(0.07))
                HStack(spacing: 0) {
                    if okWidth > 0 {
                        Rectangle().fill(Color.cauceAqua).frame(width: okWidth)
                    }
                    if failedWidth > 0 {
                        Rectangle().fill(Color.cauceCoral).frame(width: failedWidth)
                    }
                }
                .frame(height: 5)
            }
            .frame(width: width, height: 5)
            .clipShape(Capsule(style: .continuous))
        }
        .frame(height: 5)
        .accessibilityHidden(true)
    }
}

// MARK: - Proyectos

/// Top 5 projects: name, share %, share bar, sessions/tokens and last activity relative to the snapshot.
struct InsightsProjectsPanel: View {
    let projects: [ProjectUsage]
    let generatedAt: Double

    private var visible: [ProjectUsage] { Array(projects.prefix(5)) }

    var body: some View {
        InsightsPanel("Proyectos", subtitle: "Dónde se concentra el trabajo") {
            if visible.isEmpty {
                Text("Sin proyectos con actividad en este periodo.")
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            } else {
                VStack(spacing: 0) {
                    ForEach(visible.indices, id: \.self) { index in
                        if index > 0 {
                            InsightsHairline()
                        }
                        row(visible[index])
                    }
                }
            }
        }
    }

    private func row(_ project: ProjectUsage) -> some View {
        let shareText = CauceFormat.percent(project.share, decimals: project.share >= 0.1 ? 0 : 1)
        let sessionsText = "\(project.sessions) \(project.sessions == 1 ? "sesión" : "sesiones")"
        let tokensText = CauceFormat.tokens(project.totalTokens)
        let relativeText = CauceFormat.relative(project.lastActiveAt, now: generatedAt)
        return VStack(alignment: .leading, spacing: 7) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(project.name)
                    .font(.cauceRounded(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
                    .truncationMode(.middle)
                Spacer(minLength: 8)
                Text(shareText)
                    .font(.cauceRounded(.subheadline, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
            }
            InsightsShareBar(fraction: project.share, color: .cauceAqua, height: 5)
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("\(sessionsText) · \(tokensText) tokens")
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                Spacer(minLength: 6)
                Text(relativeText)
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
        }
        .padding(.vertical, 11)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(project.name): \(shareText) del flujo, \(sessionsText), \(tokensText) tokens, última actividad \(relativeText)."))
    }
}
