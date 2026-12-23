import SwiftUI

/// El Cauce: the hero glass instrument. Date caption, today's tokens, delta pill, data legend
/// and the interactive layered streamgraph. Reveals once on first appearance.
struct ElCaucePanel: View {
    let snapshot: Snapshot
    let hapticsEnabled: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var summary: SnapshotSummary { snapshot.summary }

    private var comparisonCaption: String {
        snapshot.range.key == .today ? "vs ayer" : "vs periodo anterior"
    }

    private var legendItems: [ElCauceLegendItem] {
        var items: [ElCauceLegendItem] = [
            ElCauceLegendItem(id: "cache", label: "Caché", color: .cauceTokenCache),
            ElCauceLegendItem(id: "input", label: "Entrada", color: .cauceTokenInput),
            ElCauceLegendItem(id: "output", label: "Salida", color: .cauceTokenOutput),
            ElCauceLegendItem(id: "reasoning", label: "Razonamiento", color: .cauceTokenReasoning)
        ]
        if summary.cacheWriteTokens > 0 {
            items.append(ElCauceLegendItem(id: "cacheWrite", label: "Caché escrita", color: .cauceTokenCacheWrite))
        }
        return items
    }

    private var legendAccessibilityLabel: String {
        "Leyenda: " + legendItems.map(\.label).joined(separator: ", ").lowercased() + "."
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(HomeFormat.dateCaption(snapshot.generatedAt))
                .font(.cauceBody(.footnote, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)

            heroRow
                .padding(.top, 8)

            HomeLegendFlow(spacing: 12, lineSpacing: 6) {
                ForEach(legendItems) { item in
                    legendLabel(item)
                }
            }
            .padding(.top, 14)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(legendAccessibilityLabel))

            ElCauceChart(series: snapshot.series, hapticsEnabled: hapticsEnabled)
                .padding(.top, 4)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    // MARK: - Hero figure

    private var heroRow: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .bottom, spacing: 12) {
                heroFigure
                Spacer(minLength: 0)
                deltaStack
            }

            VStack(alignment: .leading, spacing: 10) {
                heroFigure
                HStack(spacing: 8) {
                    DeltaPill(value: snapshot.deltas.totalTokens)
                    Text(comparisonCaption)
                        .font(.cauceBody(.caption2, weight: .medium))
                        .foregroundStyle(Color.cauceMuted)
                }
            }
        }
    }

    private var heroFigure: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(CauceFormat.tokens(summary.totalTokens))
                .font(.cauceDisplay(46, relativeTo: .largeTitle, weight: .heavy))
                .tracking(-0.8)
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .contentTransition(.numericText(value: summary.totalTokens))
                .lineLimit(1)
                .minimumScaleFactor(0.55)
                .fixedSize(horizontal: false, vertical: true)
            Text("tokens hoy")
                .font(.cauceBody(.subheadline, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
        }
        .animation(reduceMotion ? nil : .cauceSoft, value: summary.totalTokens)
        .accessibilityElement(children: .combine)
    }

    private var deltaStack: some View {
        VStack(alignment: .trailing, spacing: 4) {
            DeltaPill(value: snapshot.deltas.totalTokens)
            Text(comparisonCaption)
                .font(.cauceBody(.caption2, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
        }
        .fixedSize(horizontal: true, vertical: false)
    }

    // MARK: - Legend

    private func legendLabel(_ item: ElCauceLegendItem) -> some View {
        HStack(spacing: 5) {
            Circle()
                .fill(item.color)
                .frame(width: 7, height: 7)
            Text(item.label)
                .font(.cauceBody(.caption, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
        }
    }
}

// MARK: - Supporting types

private struct ElCauceLegendItem: Identifiable {
    let id: String
    let label: String
    let color: Color
}

/// Wrapping flow layout for the legend so it adapts to narrow widths and large Dynamic Type.
private struct HomeLegendFlow: Layout {
    var spacing: CGFloat = 12
    var lineSpacing: CGFloat = 6

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let maxWidth = proposal.width ?? .infinity
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        var widestRow: CGFloat = 0

        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0 && x + size.width > maxWidth {
                x = 0
                y += rowHeight + lineSpacing
                rowHeight = 0
            }
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
            widestRow = max(widestRow, x - spacing)
        }
        let width = maxWidth.isFinite ? min(widestRow, maxWidth) : widestRow
        return CGSize(width: max(width, 0), height: y + rowHeight)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let maxWidth = bounds.width
        var x = bounds.minX
        var y = bounds.minY
        var rowHeight: CGFloat = 0

        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > bounds.minX && x + size.width > bounds.minX + maxWidth {
                x = bounds.minX
                y += rowHeight + lineSpacing
                rowHeight = 0
            }
            subview.place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
        }
    }
}
