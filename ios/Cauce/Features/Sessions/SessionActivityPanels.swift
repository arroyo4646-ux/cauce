import Foundation
import SwiftUI

// MARK: - Pulse panel

/// "Pulso de la sesión": per-step stacked chart, a data callout for the selected (or tallest)
/// step and the colour legend. Falls back to a calm message when a session has no steps.
struct SessionPulsePanel: View {
    let steps: [Step]
    @Binding var selectedIndex: Int?
    let hapticsEnabled: Bool

    private var selectedStep: Step? {
        guard let selectedIndex, steps.indices.contains(selectedIndex) else { return nil }
        return steps[selectedIndex]
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            SessionPanelHeading(title: "Pulso de la sesión", detail: "Tokens por paso")

            if steps.isEmpty {
                Text("Esta sesión no registró pasos con tokens.")
                    .font(.cauceBody(.subheadline))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.vertical, 8)
            } else {
                StepPulseChart(
                    steps: steps,
                    selectedIndex: $selectedIndex,
                    hapticsEnabled: hapticsEnabled
                )

                if let selectedStep, let selectedIndex {
                    SessionStepCallout(step: selectedStep, stepNumber: selectedIndex + 1)
                } else {
                    Text("Toca o arrastra sobre una barra para ver el detalle del paso.")
                        .font(.cauceBody(.caption))
                        .foregroundStyle(Color.cauceMuted)
                        .fixedSize(horizontal: false, vertical: true)
                }

                legend
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private var legend: some View {
        SessionChipFlow(spacing: 12, lineSpacing: 6) {
            legendKey("Caché", .cauceTokenCache)
            legendKey("Entrada", .cauceTokenInput)
            legendKey("Razonamiento", .cauceTokenReasoning)
            legendKey("Salida", .cauceTokenOutput)
            legendKey("Caché escrita", .cauceTokenCacheWrite)
        }
        .accessibilityHidden(true)
    }

    private func legendKey(_ title: String, _ color: Color) -> some View {
        HStack(spacing: 5) {
            Circle()
                .fill(color)
                .frame(width: 7, height: 7)
            Text(title)
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .lineLimit(1)
        }
        .fixedSize(horizontal: true, vertical: false)
    }
}

// MARK: - Step callout

/// Detail for the selected step, shown directly under the pulse chart (an inset fill inside
/// the glass panel, never nested glass). Shows step number, time, tokens, finish reason,
/// first-token latency, speed and the tool names used by the step.
struct SessionStepCallout: View {
    let step: Step
    let stepNumber: Int

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("Paso \(stepNumber) · \(CauceFormat.time(step.at))")
                    .font(.cauceRounded(.subheadline, weight: .bold))
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                Spacer(minLength: 6)
                Text(SessionStepVisual.finishLabel(step.finish))
                    .font(.cauceRounded(.caption, weight: .semibold))
                    .foregroundStyle(SessionStepVisual.finishColor(step.finish))
                    .multilineTextAlignment(.trailing)
                    .fixedSize(horizontal: false, vertical: true)
            }

            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    tokenTotal
                    Spacer(minLength: 8)
                    metrics
                }
                VStack(alignment: .leading, spacing: 4) {
                    tokenTotal
                    metrics
                }
            }

            if !step.toolNames.isEmpty {
                SessionToolChipRow(names: step.toolNames, limit: 8)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.caucePanelFill)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color.cauceLine, lineWidth: 0.75)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText))
    }

    private var tokenTotal: some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
            Text(CauceFormat.tokens(step.totalTokens))
                .font(.cauceRounded(.title3, weight: .bold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Text("tokens")
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
        }
    }

    private var metrics: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text("TTFT \(CauceFormat.duration(ms: step.firstTokenMs))")
                .font(.cauceBody(.caption, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
                .monospacedDigit()
            Text(CauceFormat.speed(step.outputSpeed))
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .monospacedDigit()
        }
        .fixedSize(horizontal: true, vertical: false)
    }

    private var accessibilityText: String {
        var parts: [String] = [
            "Paso \(stepNumber)",
            "hora \(CauceFormat.time(step.at))",
            "\(CauceFormat.tokens(step.totalTokens, compact: false)) tokens",
            SessionStepVisual.finishLabel(step.finish)
        ]
        if let first = step.firstTokenMs {
            parts.append("tiempo hasta el primer token \(CauceFormat.duration(ms: first))")
        }
        if let speed = step.outputSpeed {
            parts.append("velocidad \(CauceFormat.speed(speed))")
        }
        if !step.toolNames.isEmpty {
            parts.append("herramientas: \(step.toolNames.joined(separator: ", "))")
        }
        return parts.joined(separator: ", ")
    }
}

// MARK: - Tool chips & wrapping layout

/// Small tinted capsule for a tool name (ink 6 % fill, never glass) with its symbol.
struct SessionToolChip: View {
    let name: String

    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: SessionToolVisual.systemImage(for: name))
                .font(.system(size: 10, weight: .semibold))
                .foregroundStyle(SessionToolVisual.tint(for: name))
            Text(name)
                .font(.cauceRounded(.caption, weight: .semibold))
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .background(Capsule(style: .continuous).fill(Color.cauceInk.opacity(0.06)))
        .fixedSize(horizontal: true, vertical: false)
    }
}

/// Overflow counter capsule ("+3").
struct SessionMoreChip: View {
    let count: Int

    var body: some View {
        Text("+\(max(count, 0))")
            .font(.cauceRounded(.caption, weight: .semibold))
            .foregroundStyle(Color.cauceMuted)
            .monospacedDigit()
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(Capsule(style: .continuous).fill(Color.cauceInk.opacity(0.06)))
            .fixedSize(horizontal: true, vertical: false)
    }
}

/// Lists a step's tool names as chips, capped at `limit`, with a "+N" counter for the rest.
struct SessionToolChipRow: View {
    let names: [String]
    var limit: Int = 6

    private var visible: [String] {
        Array(names.prefix(max(limit, 0)))
    }

    private var remaining: Int {
        max(names.count - visible.count, 0)
    }

    var body: some View {
        SessionChipFlow(spacing: 6, lineSpacing: 6) {
            ForEach(SessionIndexed.wrap(visible)) { item in
                SessionToolChip(name: item.element)
            }
            if remaining > 0 {
                SessionMoreChip(count: remaining)
            }
        }
    }
}

/// Minimal wrapping layout (left to right, then onto a new line). Keeps tool chips readable at
/// every Dynamic Type size instead of clipping or overflowing the panel.
struct SessionChipFlow: Layout {
    var spacing: CGFloat = 6
    var lineSpacing: CGFloat = 6

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let maxWidth = proposal.width ?? .infinity
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        var widest: CGFloat = 0

        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0 && x + size.width > maxWidth + 0.5 {
                x = 0
                y += rowHeight + lineSpacing
                rowHeight = 0
            }
            x += size.width + spacing
            widest = max(widest, x - spacing)
            rowHeight = max(rowHeight, size.height)
        }

        let width = maxWidth.isFinite ? min(widest, maxWidth) : widest
        return CGSize(width: max(width, 0), height: max(y + rowHeight, 0))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let maxWidth = bounds.width
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0

        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0 && x + size.width > maxWidth + 0.5 {
                x = 0
                y += rowHeight + lineSpacing
                rowHeight = 0
            }
            subview.place(
                at: CGPoint(x: bounds.minX + x, y: bounds.minY + y),
                anchor: .topLeading,
                proposal: ProposedViewSize(size)
            )
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
        }
    }
}

// MARK: - Tools panel

/// "Herramientas": one ledger row per tool with its symbol, calls, success rate and average
/// duration, plus a thin share bar (aqua success, coral failures) over a subdued track.
struct SessionToolsPanel: View {
    let tools: [ToolUsage]
    let totalCalls: Int

    private var callTotal: Int {
        let fromTools = tools.reduce(0) { $0 + max($1.calls, 0) }
        return max(max(totalCalls, 0), fromTools)
    }

    private var subtitle: String? {
        guard !tools.isEmpty else { return nil }
        let types = tools.count == 1 ? "1 tipo" : "\(tools.count) tipos"
        let calls = callTotal == 1 ? "1 llamada" : "\(CauceFormat.int(callTotal)) llamadas"
        return "\(types) · \(calls)"
    }

    private var shares: [String: Double] {
        let fromTools = tools.reduce(0.0) { $0 + Double(max($1.calls, 0)) }
        let denominator = fromTools > 0 ? fromTools : Double(callTotal)
        var result: [String: Double] = [:]
        for tool in tools {
            if tool.share > 0 {
                result[tool.name] = min(tool.share, 1)
            } else if denominator > 0 {
                result[tool.name] = Double(max(tool.calls, 0)) / denominator
            } else {
                result[tool.name] = 0
            }
        }
        return result
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            SessionPanelHeading(title: "Herramientas", detail: subtitle)

            if tools.isEmpty {
                Text("Esta sesión no registró llamadas a herramientas.")
                    .font(.cauceBody(.subheadline))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.vertical, 8)
            } else {
                let shareLookup = shares
                VStack(spacing: 0) {
                    ForEach(SessionIndexed.wrap(tools), id: \.element.id) { item in
                        if item.index > 0 {
                            SessionHairline()
                        }
                        SessionToolRow(
                            tool: item.element,
                            share: shareLookup[item.element.name] ?? 0
                        )
                    }
                }
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }
}

private struct SessionToolRow: View {
    let tool: ToolUsage
    let share: Double

    private var icon: String { SessionToolVisual.systemImage(for: tool.name) }
    private var tint: Color { SessionToolVisual.tint(for: tool.name) }
    private var displayName: String { tool.name.isEmpty ? "herramienta" : tool.name }

    private var callsLabel: String {
        let calls = max(tool.calls, 0)
        return "\(CauceFormat.int(calls)) \(calls == 1 ? "llamada" : "llamadas")"
    }

    private var successText: String {
        "\(CauceFormat.percent(tool.successRate, decimals: 0)) éxito"
    }

    private var successTone: Color {
        if tool.failed <= 0 || tool.successRate >= 0.95 { return .cauceAqua }
        if tool.successRate >= 0.85 { return .cauceAmber }
        return .cauceCoral
    }

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            ZStack {
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .fill(tint.opacity(0.14))
                Image(systemName: icon)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(tint)
            }
            .frame(width: 34, height: 34)
            .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 6) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(displayName)
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(1)
                    Spacer(minLength: 6)
                    Text(callsLabel)
                        .font(.cauceBody(.caption))
                        .foregroundStyle(Color.cauceMuted)
                        .monospacedDigit()
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }

                SessionShareBar(
                    share: share,
                    successRate: max(0, min(tool.successRate, 1)),
                    hasFailures: tool.failed > 0
                )
                .frame(height: 5)

                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text(successText)
                        .font(.cauceBody(.caption, weight: .semibold))
                        .foregroundStyle(successTone)
                        .monospacedDigit()
                        .lineLimit(1)
                    if let avg = tool.avgDurationMs {
                        Text("·")
                            .font(.cauceBody(.caption))
                            .foregroundStyle(Color.cauceMuted)
                        Text("media \(CauceFormat.duration(ms: avg))")
                            .font(.cauceBody(.caption))
                            .foregroundStyle(Color.cauceMuted)
                            .monospacedDigit()
                            .lineLimit(1)
                    }
                    Spacer(minLength: 0)
                }
                .minimumScaleFactor(0.8)
            }
        }
        .padding(.vertical, 11)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText))
    }

    private var accessibilityText: String {
        var parts: [String] = [displayName, callsLabel, successText]
        if tool.failed > 0 {
            parts.append("\(CauceFormat.int(tool.failed)) con error")
        }
        if let avg = tool.avgDurationMs {
            parts.append("duración media \(CauceFormat.duration(ms: avg))")
        }
        parts.append("\(CauceFormat.percent(share, decimals: 1)) de las llamadas")
        return parts.joined(separator: ", ")
    }
}

/// Thin share bar: total width is the tool's share of calls; the aqua portion is successful
/// calls and the coral tip marks failures. Grows in once (instant with Reduce Motion).
private struct SessionShareBar: View {
    let share: Double
    let successRate: Double
    let hasFailures: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var progress: CGFloat = 0

    var body: some View {
        GeometryReader { proxy in
            let width = max(proxy.size.width, 0)
            let totalWidth = width * CGFloat(max(0, min(share, 1))) * progress
            let failedShare = hasFailures ? max(0, 1 - successRate) : 0
            let failedWidth = totalWidth * CGFloat(failedShare)
            let successWidth = max(totalWidth - failedWidth, 0)

            ZStack(alignment: .leading) {
                Capsule(style: .continuous)
                    .fill(Color.cauceInk.opacity(0.08))
                    .frame(width: width, height: 5)

                HStack(spacing: 0) {
                    Capsule(style: .continuous)
                        .fill(Color.cauceAqua)
                        .frame(width: max(successWidth, 0), height: 5)
                    if failedWidth > 0.5 {
                        Rectangle()
                            .fill(Color.clear)
                            .frame(width: 1.5, height: 5)
                        Capsule(style: .continuous)
                            .fill(Color.cauceCoral)
                            .frame(width: max(failedWidth - 1.5, 1), height: 5)
                    }
                }
                .frame(width: max(totalWidth, 0), height: 5, alignment: .leading)
            }
        }
        .onAppear {
            if reduceMotion {
                progress = 1
            } else {
                progress = 0
                withAnimation(.cauceSpring.delay(0.12)) {
                    progress = 1
                }
            }
        }
        .accessibilityHidden(true)
    }
}

// MARK: - Timeline panel

/// "Cronología": every step (capped at `limit`, 48 by default) as a compact ledger row:
/// number, time, finish reason, tokens, tool chips and TTFT / speed. The step selected in the
/// pulse chart is highlighted here too.
struct SessionTimelinePanel: View {
    let steps: [Step]
    let selectedIndex: Int?
    var limit: Int = 48

    private var displayed: [SessionIndexed<Step>] {
        SessionIndexed.wrap(Array(steps.prefix(max(limit, 0))))
    }

    private var subtitleText: String {
        let count = steps.count
        if count <= 0 { return "Sin pasos" }
        if count > limit {
            return "Primeros \(limit) de \(CauceFormat.int(count)) pasos"
        }
        return count == 1 ? "1 paso" : "\(CauceFormat.int(count)) pasos"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                SessionPanelHeading(title: "Cronología")
                Spacer(minLength: 8)
                Text(subtitleText)
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }

            if steps.isEmpty {
                Text("Esta sesión no registró pasos.")
                    .font(.cauceBody(.subheadline))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.vertical, 8)
            } else {
                VStack(spacing: 0) {
                    ForEach(displayed, id: \.element.id) { item in
                        if item.index > 0 {
                            SessionHairline()
                                .padding(.leading, 42)
                        }
                        SessionTimelineRow(
                            step: item.element,
                            number: item.index + 1,
                            isSelected: selectedIndex == item.index
                        )
                    }
                }
            }
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }
}

private struct SessionTimelineRow: View {
    let step: Step
    let number: Int
    let isSelected: Bool

    private var numberText: String {
        String(format: "%02d", number)
    }

    private var visibleTools: [String] {
        Array(step.toolNames.prefix(3))
    }

    private var hiddenTools: Int {
        max(step.toolNames.count - visibleTools.count, 0)
    }

    private var metricText: String? {
        var parts: [String] = []
        if let first = step.firstTokenMs {
            parts.append("TTFT \(CauceFormat.duration(ms: first))")
        }
        if let speed = step.outputSpeed {
            parts.append(CauceFormat.speed(speed))
        }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Text(numberText)
                .font(.cauceRounded(.caption, weight: .bold))
                .monospacedDigit()
                .foregroundStyle(isSelected ? Color.cauceCoral : Color.cauceMuted)
                .frame(width: 24, alignment: .leading)
                .padding(.top, 2)

            VStack(alignment: .leading, spacing: 5) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(CauceFormat.time(step.at))
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .monospacedDigit()
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                    Text(SessionStepVisual.finishLabel(step.finish))
                        .font(.cauceBody(.caption))
                        .foregroundStyle(SessionStepVisual.finishColor(step.finish))
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 6)
                    Text(CauceFormat.tokens(step.totalTokens))
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .monospacedDigit()
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }

                if !visibleTools.isEmpty || metricText != nil {
                    SessionChipFlow(spacing: 6, lineSpacing: 5) {
                        ForEach(SessionIndexed.wrap(visibleTools)) { item in
                            SessionToolChip(name: item.element)
                        }
                        if hiddenTools > 0 {
                            SessionMoreChip(count: hiddenTools)
                        }
                        if let metricText {
                            Text(metricText)
                                .font(.cauceBody(.caption))
                                .foregroundStyle(Color.cauceMuted)
                                .monospacedDigit()
                                .padding(.vertical, 4)
                                .fixedSize(horizontal: true, vertical: false)
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 9)
        .background(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(isSelected ? Color.caucePanelFill : Color.clear)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText))
    }

    private var accessibilityText: String {
        var parts: [String] = [
            "Paso \(number)",
            "hora \(CauceFormat.time(step.at))",
            "\(CauceFormat.tokens(step.totalTokens, compact: false)) tokens",
            SessionStepVisual.finishLabel(step.finish)
        ]
        if let metricText {
            parts.append(metricText)
        }
        if !step.toolNames.isEmpty {
            parts.append("herramientas: \(step.toolNames.joined(separator: ", "))")
        }
        if isSelected {
            parts.append("seleccionado en el pulso")
        }
        return parts.joined(separator: ", ")
    }
}
