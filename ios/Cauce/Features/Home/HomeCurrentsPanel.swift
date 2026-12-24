import Foundation
import SwiftUI

/// Corrientes: top models as stacked strands (cache, input, reasoning, output) with share and cost.
struct HomeCurrentsPanel: View {
    let snapshot: Snapshot

    private var topModels: [ModelUsage] {
        Array(snapshot.models.prefix(4))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Corrientes")
                    .font(.cauceRounded(.title3, weight: .bold))
                    .foregroundStyle(Color.cauceInk)
                    .accessibilityAddTraits(.isHeader)
                Text("Reparto por modelo")
                    .font(.cauceBody(.caption, weight: .medium))
                    .foregroundStyle(Color.cauceMuted)
            }

            if topModels.isEmpty {
                CauceEmptyState(
                    title: "Sin corrientes todavía",
                    message: "Cuando fluyan tokens, verás aquí qué modelos los consumen."
                )
            } else {
                let models = topModels
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(models.indices, id: \.self) { index in
                        if index > 0 {
                            HomeHairline()
                                .padding(.vertical, 12)
                        }
                        HomeModelStrandRow(model: models[index], index: index)
                    }
                }
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }
}

// MARK: - Model row

private struct HomeModelStrandRow: View {
    let model: ModelUsage
    let index: Int

    private var providerLine: String {
        if let variant = model.variant?.trimmingCharacters(in: .whitespacesAndNewlines), !variant.isEmpty {
            return "\(model.providerID) · \(variant)"
        }
        return model.providerID
    }

    private var shareText: String {
        CauceFormat.percent(model.share, decimals: 0)
    }

    private var volumeText: String {
        "\(CauceFormat.tokens(model.totalTokens)) tokens · \(CauceFormat.currency(model.cost))"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 10) {
                ModelOrb(providerID: model.providerID, modelID: model.id, size: 30)
                VStack(alignment: .leading, spacing: 1) {
                    Text(model.name)
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(1)
                    Text(providerLine)
                        .font(.cauceBody(.caption2, weight: .medium))
                        .foregroundStyle(Color.cauceMuted)
                        .lineLimit(1)
                }
                Spacer(minLength: 8)
                Text(shareText)
                    .font(.cauceRounded(.subheadline, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
            }

            HomeStrandBar(model: model, delay: Double(index) * 0.07)

            Text(volumeText)
                .font(.cauceBody(.caption, weight: .medium))
                .monospacedDigit()
                .foregroundStyle(Color.cauceMuted)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(model.name), \(providerLine). \(shareText) del total. \(CauceFormat.tokens(model.totalTokens)) tokens, \(CauceFormat.currency(model.cost))."))
    }
}

// MARK: - Stacked strand bar

/// Thick capsule bar stacked with cache (teal), input (aqua), reasoning (amber) and output (coral).
/// Grows from zero on first appearance; static with Reduce Motion.
private struct HomeStrandBar: View {
    let model: ModelUsage
    let delay: Double

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var revealed = false

    private struct Segment: Identifiable {
        let id: String
        let color: Color
        let share: Double
    }

    private var segments: [Segment] {
        let total = model.totalTokens
        guard total.isFinite, total > 0 else { return [] }
        let raw: [Segment] = [
            Segment(id: "cache", color: .cauceTokenCache, share: model.cacheReadTokens / total),
            Segment(id: "cacheWrite", color: .cauceTokenCacheWrite, share: model.cacheWriteTokens / total),
            Segment(id: "input", color: .cauceTokenInput, share: model.inputTokens / total),
            Segment(id: "reasoning", color: .cauceTokenReasoning, share: model.reasoningTokens / total),
            Segment(id: "output", color: .cauceTokenOutput, share: model.outputTokens / total)
        ]
        return raw.compactMap { segment in
            guard segment.share.isFinite, segment.share > 0 else { return nil }
            return Segment(id: segment.id, color: segment.color, share: min(max(segment.share, 0), 1))
        }
    }

    var body: some View {
        GeometryReader { proxy in
            let width = max(proxy.size.width, 1)
            let progress: CGFloat = revealed ? 1 : 0
            ZStack(alignment: .leading) {
                Capsule(style: .continuous)
                    .fill(Color.caucePanelFill)
                HStack(spacing: 0) {
                    ForEach(segments) { segment in
                        let rawWidth = width * CGFloat(segment.share)
                        let minWidth: CGFloat = rawWidth > 0 ? 2.5 : 0
                        let segmentWidth = min(width, max(minWidth, rawWidth) * progress)
                        Rectangle()
                            .fill(segment.color)
                            .frame(width: segmentWidth)
                    }
                }
            }
            .clipShape(Capsule(style: .continuous))
        }
        .frame(height: 10)
        .onAppear {
            guard !revealed else { return }
            if reduceMotion {
                revealed = true
            } else {
                withAnimation(.easeOut(duration: 0.75).delay(delay)) {
                    revealed = true
                }
            }
        }
        .accessibilityHidden(true)
    }
}
