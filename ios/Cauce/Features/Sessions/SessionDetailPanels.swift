import SwiftUI

// MARK: - Panel heading

/// Sentence-case rounded heading used inside glass panels, with an optional muted subtitle.
struct SessionPanelHeading: View {
    let title: String
    var detail: String? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(.cauceRounded(.title3, weight: .bold))
                .foregroundStyle(Color.cauceInk)
                .accessibilityAddTraits(.isHeader)
            if let detail {
                Text(detail)
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
            }
        }
    }
}

// MARK: - Cache pill

/// Small aqua capsule with the cache hit rate: "caché 94 %".
struct SessionCachePill: View {
    let rate: Double

    private var text: String {
        "caché \(CauceFormat.percent(rate, decimals: 0))"
    }

    var body: some View {
        HStack(spacing: 5) {
            Circle()
                .fill(Color.cauceAqua)
                .frame(width: 6, height: 6)
            Text(text)
                .font(.cauceRounded(.caption, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceAqua)
                .lineLimit(1)
        }
        .padding(.horizontal, 9)
        .padding(.vertical, 5)
        .background(Capsule(style: .continuous).fill(Color.cauceAquaSoft))
        .overlay(Capsule(style: .continuous).strokeBorder(Color.cauceAqua.opacity(0.24), lineWidth: 0.75))
        .fixedSize(horizontal: true, vertical: false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Acierto de caché: \(CauceFormat.percent(rate, decimals: 0))"))
    }
}

// MARK: - Header panel

/// Glass header of a session detail: identity (orb, title, project, model, agent, status, date)
/// and the token hero with cost and cache pill. Works with the already-known summary while the
/// full detail loads, and stays readable at large Dynamic Type through `ViewThatFits`.
struct SessionDetailHeaderPanel: View {
    let session: SessionSummary

    private var modelLine: String {
        let name = session.model.name.trimmingCharacters(in: .whitespacesAndNewlines)
        let resolved = name.isEmpty ? session.model.id : name
        if let rawAgent = session.agent {
            let agent = rawAgent.trimmingCharacters(in: .whitespacesAndNewlines)
            if !agent.isEmpty { return "\(resolved) · agente \(agent)" }
        }
        return resolved
    }

    private var dateLine: String {
        CauceFormat.dayAndTime(session.startedAt)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            identity
            statusRow
            hero
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private var identity: some View {
        HStack(alignment: .top, spacing: 12) {
            ModelOrb(
                providerID: session.model.providerID,
                modelID: session.model.id,
                size: 44
            )

            VStack(alignment: .leading, spacing: 5) {
                Text(session.displayTitle)
                    .font(.cauceRounded(.title3, weight: .bold))
                    .foregroundStyle(Color.cauceInk)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.isHeader)

                HStack(spacing: 6) {
                    Text(SessionListFilter.projectLabel(session))
                        .font(.cauceBody(.subheadline, weight: .medium))
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(1)
                    if session.isSubagent {
                        SessionSubagentTag()
                    }
                }

                Text(modelLine)
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var statusRow: some View {
        HStack(spacing: 8) {
            SessionStatusPill(status: session.status)
            Spacer(minLength: 4)
            Text(dateLine)
                .font(.cauceBody(.caption, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .multilineTextAlignment(.trailing)
        }
    }

    private var hero: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .bottom, spacing: 12) {
                tokenHero
                Spacer(minLength: 8)
                heroSide(alignment: .trailing)
            }
            VStack(alignment: .leading, spacing: 10) {
                tokenHero
                heroSide(alignment: .leading)
            }
        }
    }

    private var tokenHero: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(CauceFormat.tokens(session.totalTokens))
                .font(.cauceDisplay(40, relativeTo: .largeTitle, weight: .heavy))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
                .minimumScaleFactor(0.55)
                .contentTransition(.numericText(value: session.totalTokens))
            Text("tokens en la sesión")
                .font(.cauceBody(.footnote))
                .foregroundStyle(Color.cauceMuted)
        }
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(CauceFormat.tokens(session.totalTokens, compact: false)) tokens en la sesión"))
    }

    private func heroSide(alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: 6) {
            Text(CauceFormat.currency(session.cost))
                .font(.cauceRounded(.title3, weight: .bold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .accessibilityLabel(Text("Coste: \(CauceFormat.currency(session.cost))"))
            SessionCachePill(rate: session.cacheHitRate)
        }
        .fixedSize(horizontal: true, vertical: false)
    }
}

// MARK: - Composition panel

private struct SessionCompositionRow: Identifiable {
    let label: String
    let tokens: Double
    let color: Color

    var id: String { label }
}

/// "Composición": one horizontal stacked capsule bar plus a ledger of token kinds with amounts
/// and share of the session total. Zero cache-write is omitted from the ledger and the bar.
struct SessionTokenCompositionPanel: View {
    let session: SessionSummary

    private var rows: [SessionCompositionRow] {
        var result: [SessionCompositionRow] = [
            SessionCompositionRow(label: "Caché leída", tokens: max(session.cacheReadTokens, 0), color: .cauceTokenCache),
            SessionCompositionRow(label: "Entrada", tokens: max(session.inputTokens, 0), color: .cauceTokenInput),
            SessionCompositionRow(label: "Razonamiento", tokens: max(session.reasoningTokens, 0), color: .cauceTokenReasoning),
            SessionCompositionRow(label: "Salida", tokens: max(session.outputTokens, 0), color: .cauceTokenOutput)
        ]
        if session.cacheWriteTokens > 0 {
            result.append(SessionCompositionRow(
                label: "Caché escrita",
                tokens: session.cacheWriteTokens,
                color: .cauceTokenCacheWrite
            ))
        }
        return result
    }

    /// Bar order follows DESIGN.md: cache read (teal), cache write (sky), input (aqua),
    /// reasoning (amber), output (coral).
    private var barSegments: [SessionCompositionRow] {
        var result: [SessionCompositionRow] = [
            SessionCompositionRow(label: "Caché leída", tokens: max(session.cacheReadTokens, 0), color: .cauceTokenCache)
        ]
        if session.cacheWriteTokens > 0 {
            result.append(SessionCompositionRow(
                label: "Caché escrita",
                tokens: session.cacheWriteTokens,
                color: .cauceTokenCacheWrite
            ))
        }
        result.append(SessionCompositionRow(label: "Entrada", tokens: max(session.inputTokens, 0), color: .cauceTokenInput))
        result.append(SessionCompositionRow(label: "Razonamiento", tokens: max(session.reasoningTokens, 0), color: .cauceTokenReasoning))
        result.append(SessionCompositionRow(label: "Salida", tokens: max(session.outputTokens, 0), color: .cauceTokenOutput))
        return result
    }

    private var total: Double {
        barSegments.reduce(0) { $0 + $1.tokens }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            SessionPanelHeading(title: "Composición", detail: "Reparto de los tokens de la sesión")

            SessionCompositionBar(segments: barSegments, total: total)

            VStack(spacing: 0) {
                ForEach(SessionIndexed.wrap(rows), id: \.element.id) { item in
                    if item.index > 0 {
                        SessionHairline()
                    }
                    compositionRow(item.element)
                }
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private func compositionRow(_ row: SessionCompositionRow) -> some View {
        let share = total > 0 ? row.tokens / total : 0
        return HStack(alignment: .center, spacing: 10) {
            Circle()
                .fill(row.color)
                .frame(width: 8, height: 8)
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 1) {
                Text(row.label)
                    .font(.cauceBody(.subheadline))
                    .foregroundStyle(Color.cauceInk)
                    .fixedSize(horizontal: false, vertical: true)
                Text("\(CauceFormat.percent(share, decimals: 1)) del total")
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
                    .monospacedDigit()
            }

            Spacer(minLength: 8)

            Text(CauceFormat.tokens(row.tokens))
                .font(.cauceRounded(.subheadline, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .fixedSize(horizontal: true, vertical: false)
        }
        .padding(.vertical, 9)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(row.label): \(CauceFormat.tokens(row.tokens, compact: false)) tokens, \(CauceFormat.percent(share, decimals: 1)) del total"))
    }
}

/// Horizontal stacked capsule bar (14 pt tall). Positive segments always keep at least 3 pt
/// and the remainder is distributed proportionally; on appear the segments grow in from zero
/// (instant when Reduce Motion is on).
private struct SessionCompositionBar: View {
    let segments: [SessionCompositionRow]
    let total: Double

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var progress: CGFloat = 0

    private var activeSegments: [SessionCompositionRow] {
        segments.filter { $0.tokens > 0 }
    }

    var body: some View {
        let active = activeSegments
        GeometryReader { proxy in
            let width = max(proxy.size.width, 0)
            let gap: CGFloat = 2
            let available = max(width - gap * CGFloat(max(active.count - 1, 0)), 0)
            let widths = Self.widths(tokens: active.map(\.tokens), available: available)

            HStack(alignment: .center, spacing: gap) {
                ForEach(SessionIndexed.wrap(active), id: \.element.id) { item in
                    let segmentWidth = widths.indices.contains(item.index) ? widths[item.index] : 0
                    Capsule(style: .continuous)
                        .fill(item.element.color)
                        .frame(width: max(0, segmentWidth * progress), height: 14)
                }
            }
            .frame(width: width, height: 14, alignment: .leading)
        }
        .frame(height: 14)
        .onAppear {
            if reduceMotion {
                progress = 1
            } else {
                progress = 0
                withAnimation(.cauceSpring.delay(0.08)) {
                    progress = 1
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText))
    }

    static func widths(tokens: [Double], available: CGFloat) -> [CGFloat] {
        let positives = tokens.map { max($0, 0) }
        let sum = positives.reduce(0, +)
        guard sum > 0, available > 0 else { return positives.map { _ in 0 } }
        let minimum: CGFloat = 3
        let count = CGFloat(positives.count)
        guard count > 0 else { return [] }
        if minimum * count >= available {
            let each = available / count
            return positives.map { $0 > 0 ? each : 0 }
        }
        let flexible = available - minimum * count
        return positives.map { value in
            guard value > 0 else { return 0 }
            return minimum + CGFloat(value / sum) * flexible
        }
    }

    private var accessibilityText: String {
        let parts = segments.compactMap { segment -> String? in
            guard segment.tokens > 0 else { return nil }
            let share = total > 0 ? segment.tokens / total : 0
            return "\(segment.label) \(CauceFormat.percent(share, decimals: 1))"
        }
        guard !parts.isEmpty else { return "Composición de tokens sin datos" }
        return "Composición de tokens: \(parts.joined(separator: ", "))"
    }
}

// MARK: - Quick facts

/// Compact glass capsules (horizontal scroll, never an equal-width grid):
/// TTFT, output speed, steps and tools with success rate.
struct SessionQuickFactsStrip: View {
    let session: SessionSummary
    let stepCount: Int

    private var toolCalls: Int { max(session.toolCalls, 0) }

    /// succeeded / (succeeded + failed), 0 when there are no finished calls (API.md).
    private var toolRate: Double {
        let succeeded = max(session.toolSucceeded, 0)
        let failed = max(session.toolFailed, 0)
        let total = succeeded + failed
        guard total > 0 else { return 0 }
        return Double(succeeded) / Double(total)
    }

    private var toolLabel: String {
        guard toolCalls > 0 else { return "Herramientas" }
        return "Herramientas · \(CauceFormat.percent(toolRate, decimals: 0)) éxito"
    }

    private var toolAccessibility: String {
        guard toolCalls > 0 else { return "Sin herramientas" }
        return "\(CauceFormat.int(toolCalls)) llamadas a herramientas, \(CauceFormat.percent(toolRate, decimals: 0)) de éxito"
    }

    private var steps: Int { max(stepCount, 0) }

    private var firstTokenText: String {
        CauceFormat.duration(ms: session.avgFirstTokenMs)
    }

    private var speedText: String {
        CauceFormat.speed(session.outputSpeed)
    }

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 10) {
                SessionFactCapsule(
                    value: firstTokenText,
                    label: "TTFT · 1.er token",
                    accessibilityLabel: "TTFT medio: \(firstTokenText)"
                )
                SessionFactCapsule(
                    value: speedText,
                    label: "Velocidad de salida",
                    accessibilityLabel: "Velocidad de salida: \(speedText)"
                )
                SessionFactCapsule(
                    value: CauceFormat.int(steps),
                    label: "Pasos",
                    accessibilityLabel: "\(CauceFormat.int(steps)) \(steps == 1 ? "paso" : "pasos")"
                )
                SessionFactCapsule(
                    value: CauceFormat.int(toolCalls),
                    label: toolLabel,
                    accessibilityLabel: toolAccessibility
                )
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 2)
        }
        .padding(.horizontal, -20)
    }
}

/// One compact glass capsule: rounded semibold value over a muted caption.
struct SessionFactCapsule: View {
    let value: String
    let label: String
    let accessibilityLabel: String

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(value)
                .font(.cauceRounded(.title3, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Text(label)
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: true, vertical: false)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .frame(minWidth: 118, alignment: .leading)
        .fixedSize(horizontal: true, vertical: false)
        .cauceGlassCapsule(tint: Color.cauceGlassTint, interactive: false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityLabel))
    }
}
