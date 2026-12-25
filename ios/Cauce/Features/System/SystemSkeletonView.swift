import SwiftUI

/// First-load skeleton for Sistema: glass panels shaped like the hero, CPU, memory, storage,
/// network, services, processes and bridge sections with `CauceSkeleton` placeholders.
struct SystemSkeletonView: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            heroPanel
            cpuPanel
            memoryPanel
            networkPanel
            listPanel(titleWidth: 108, subtitleWidth: 124, rows: 3)
            listPanel(titleWidth: 96, subtitleWidth: 156, rows: 5)
            bridgePanel
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Cargando estado del sistema"))
    }

    // MARK: - Building blocks

    private func titleBlock(_ titleWidth: CGFloat, subtitleWidth: CGFloat? = nil) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Circle()
                .fill(Color.caucePanelFill)
                .frame(width: 28, height: 28)
            VStack(alignment: .leading, spacing: 6) {
                CauceSkeleton(height: 18, cornerRadius: 7, width: titleWidth)
                if let subtitleWidth {
                    CauceSkeleton(height: 11, cornerRadius: 5.5, width: subtitleWidth)
                }
            }
        }
    }

    private func shell<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            content()
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    // MARK: - Hero

    private var heroPanel: some View {
        shell {
            HStack(spacing: 8) {
                Circle()
                    .fill(Color.caucePanelFill)
                    .frame(width: 8, height: 8)
                CauceSkeleton(height: 12, cornerRadius: 6, width: 116)
            }
            HStack(alignment: .lastTextBaseline, spacing: 10) {
                CauceSkeleton(height: 46, cornerRadius: 14, width: 168)
                CauceSkeleton(height: 20, cornerRadius: 8, width: 96)
            }
            CauceSkeleton(height: 12, cornerRadius: 6, width: 198)
            Rectangle()
                .fill(Color.cauceLine)
                .frame(height: 0.75)
            HStack(alignment: .top, spacing: 10) {
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .fill(Color.caucePanelFill)
                    .frame(width: 34, height: 34)
                VStack(alignment: .leading, spacing: 6) {
                    CauceSkeleton(height: 16, cornerRadius: 7, width: 120)
                    CauceSkeleton(height: 11, cornerRadius: 5.5, width: 172)
                }
            }
            VStack(alignment: .leading, spacing: 8) {
                CauceSkeleton(height: 11, cornerRadius: 5.5, width: 164)
                CauceSkeleton(height: 11, cornerRadius: 5.5, width: 208)
                CauceSkeleton(height: 11, cornerRadius: 5.5, width: 128)
            }
        }
    }

    // MARK: - CPU

    private var cpuPanel: some View {
        shell {
            titleBlock(64, subtitleWidth: 190)
            HStack(alignment: .lastTextBaseline, spacing: 8) {
                CauceSkeleton(height: 34, cornerRadius: 11, width: 98)
                CauceSkeleton(height: 11, cornerRadius: 5.5, width: 90)
            }
            CauceSkeleton(height: 8, cornerRadius: 4)
            HStack(alignment: .bottom, spacing: 10) {
                ForEach(0..<4, id: \.self) { _ in
                    VStack(spacing: 6) {
                        CauceSkeleton(height: 52, cornerRadius: 12)
                        CauceSkeleton(height: 9, cornerRadius: 4.5, width: 22)
                        CauceSkeleton(height: 9, cornerRadius: 4.5, width: 32)
                    }
                }
            }
            HStack(spacing: 8) {
                ForEach(0..<3, id: \.self) { _ in
                    CauceSkeleton(height: 50, cornerRadius: 14)
                }
            }
        }
    }

    // MARK: - Memory

    private var memoryPanel: some View {
        shell {
            titleBlock(88, subtitleWidth: 142)
            HStack(alignment: .lastTextBaseline, spacing: 8) {
                CauceSkeleton(height: 34, cornerRadius: 11, width: 98)
                CauceSkeleton(height: 11, cornerRadius: 5.5, width: 62)
            }
            CauceSkeleton(height: 10, cornerRadius: 5)
            CauceSkeleton(height: 11, cornerRadius: 5.5, width: 216)
            HStack(spacing: 8) {
                CauceSkeleton(height: 62, cornerRadius: 16)
                CauceSkeleton(height: 62, cornerRadius: 16)
            }
            HStack(spacing: 8) {
                CauceSkeleton(height: 62, cornerRadius: 16)
                CauceSkeleton(height: 62, cornerRadius: 16)
            }
            Rectangle()
                .fill(Color.cauceLine)
                .frame(height: 0.75)
            CauceSkeleton(height: 14, cornerRadius: 6, width: 60)
            CauceSkeleton(height: 6, cornerRadius: 3)
        }
    }

    // MARK: - Network

    private var networkPanel: some View {
        shell {
            titleBlock(58, subtitleWidth: 186)
            ForEach(0..<2, id: \.self) { index in
                if index > 0 {
                    Rectangle()
                        .fill(Color.cauceLine)
                        .frame(height: 0.75)
                }
                VStack(alignment: .leading, spacing: 7) {
                    HStack {
                        CauceSkeleton(height: 15, cornerRadius: 6, width: index == 0 ? 86 : 116)
                        Spacer(minLength: 8)
                        CauceSkeleton(height: 11, cornerRadius: 5.5, width: 58)
                    }
                    CauceSkeleton(height: 12, cornerRadius: 6, width: index == 0 ? 142 : 168)
                    HStack(spacing: 14) {
                        CauceSkeleton(height: 12, cornerRadius: 6, width: 96)
                        CauceSkeleton(height: 12, cornerRadius: 6, width: 96)
                    }
                }
            }
            Rectangle()
                .fill(Color.cauceLine)
                .frame(height: 0.75)
            HStack(spacing: 6) {
                ForEach(0..<3, id: \.self) { _ in
                    CauceSkeleton(height: 28, cornerRadius: 14, width: 52)
                }
            }
        }
    }

    // MARK: - List panels (services / processes)

    private func listPanel(titleWidth: CGFloat, subtitleWidth: CGFloat, rows: Int) -> some View {
        shell {
            titleBlock(titleWidth, subtitleWidth: subtitleWidth)
            ForEach(0..<rows, id: \.self) { index in
                if index > 0 {
                    Rectangle()
                        .fill(Color.cauceLine)
                        .frame(height: 0.75)
                }
                HStack(spacing: 10) {
                    VStack(alignment: .leading, spacing: 5) {
                        CauceSkeleton(height: 13, cornerRadius: 6, width: index % 2 == 0 ? 164 : 142)
                        CauceSkeleton(height: 10, cornerRadius: 5, width: index % 2 == 0 ? 108 : 86)
                    }
                    Spacer(minLength: 8)
                    CauceSkeleton(height: 14, cornerRadius: 6, width: 62)
                }
            }
        }
    }

    // MARK: - Bridge

    private var bridgePanel: some View {
        shell {
            titleBlock(68, subtitleWidth: 152)
            HStack {
                CauceSkeleton(height: 16, cornerRadius: 7, width: 102)
                Spacer(minLength: 8)
                CauceSkeleton(height: 26, cornerRadius: 13, width: 112)
            }
            HStack(spacing: 8) {
                CauceSkeleton(height: 62, cornerRadius: 16)
                CauceSkeleton(height: 62, cornerRadius: 16)
            }
            HStack(spacing: 8) {
                CauceSkeleton(height: 62, cornerRadius: 16)
                CauceSkeleton(height: 62, cornerRadius: 16)
            }
            CauceSkeleton(height: 10, cornerRadius: 5, width: 238)
        }
    }
}
