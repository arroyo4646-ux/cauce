import SwiftUI

/// Loading state for Análisis: glass panels shaped like the real sections (clock, readings,
/// heatmap, ledgers, monthly tide) with `CauceSkeleton` shimmering blocks instead of a spinner.
struct InsightsSkeletonView: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            clockPanel
            readingsPanel
            heatmapPanel
            ledgerPanel(rows: 4)
            ledgerPanel(rows: 3)
            budgetPanel
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Cargando análisis"))
    }

    private func titleBlock(_ width: CGFloat, subtitleWidth: CGFloat? = nil) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            CauceSkeleton(height: 18, cornerRadius: 7, width: width)
            if let subtitleWidth {
                CauceSkeleton(height: 12, cornerRadius: 6, width: subtitleWidth)
            }
        }
    }

    private var clockPanel: some View {
        VStack(alignment: .leading, spacing: 14) {
            titleBlock(140, subtitleWidth: 168)
            CauceSkeleton(height: 224, cornerRadius: 112, width: 224)
                .frame(maxWidth: .infinity)
            HStack(spacing: 8) {
                CauceSkeleton(height: 46, cornerRadius: 14)
                CauceSkeleton(height: 46, cornerRadius: 14)
                CauceSkeleton(height: 46, cornerRadius: 14)
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private var readingsPanel: some View {
        VStack(alignment: .leading, spacing: 12) {
            titleBlock(112)
            VStack(alignment: .leading, spacing: 14) {
                ForEach(0..<3, id: \.self) { index in
                    HStack(alignment: .top, spacing: 10) {
                        CauceSkeleton(height: 10, cornerRadius: 5, width: 10)
                            .padding(.top, 3)
                        VStack(alignment: .leading, spacing: 6) {
                            CauceSkeleton(height: 14, cornerRadius: 6, width: index == 1 ? 220 : 240)
                            CauceSkeleton(height: 12, cornerRadius: 6)
                        }
                        CauceSkeleton(height: 24, cornerRadius: 8, width: 52)
                    }
                }
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private var heatmapPanel: some View {
        VStack(alignment: .leading, spacing: 12) {
            titleBlock(136, subtitleWidth: 128)
            CauceSkeleton(height: 96, cornerRadius: 14)
            CauceSkeleton(height: 13, cornerRadius: 6, width: 200)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private func ledgerPanel(rows: Int) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            titleBlock(104, subtitleWidth: 156)
            VStack(alignment: .leading, spacing: 14) {
                ForEach(0..<rows, id: \.self) { index in
                    HStack(alignment: .center, spacing: 12) {
                        VStack(alignment: .leading, spacing: 6) {
                            CauceSkeleton(height: 14, cornerRadius: 6, width: index % 2 == 0 ? 150 : 128)
                            CauceSkeleton(height: 11, cornerRadius: 6, width: index % 2 == 0 ? 196 : 172)
                        }
                        Spacer(minLength: 8)
                        CauceSkeleton(height: 22, cornerRadius: 8, width: 66)
                    }
                }
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private var budgetPanel: some View {
        VStack(alignment: .leading, spacing: 12) {
            titleBlock(138, subtitleWidth: 150)
            HStack(alignment: .center, spacing: 12) {
                CauceSkeleton(height: 34, cornerRadius: 12, width: 92)
                CauceSkeleton(height: 14, cornerRadius: 7, width: 164)
            }
            CauceSkeleton(height: 58, cornerRadius: 29)
            CauceSkeleton(height: 13, cornerRadius: 6, width: 214)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }
}
