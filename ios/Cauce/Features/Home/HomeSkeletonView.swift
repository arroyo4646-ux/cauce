import SwiftUI

/// First-load skeleton for Ahora: glass panels with shimmering placeholders in the same order
/// and rhythm as the real content (hero, vitals, live session, currents, recent sessions).
struct HomeSkeletonView: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            heroPanel
                .padding(.horizontal, 20)

            vitalsStrip

            nowPanel
                .padding(.horizontal, 20)

            currentsPanel
                .padding(.horizontal, 20)

            VStack(alignment: .leading, spacing: 10) {
                CauceSkeleton(height: 20, cornerRadius: 8, width: 172)
                    .padding(.leading, 2)
                sessionsPanel
            }
            .padding(.horizontal, 20)
            .padding(.top, 4)
        }
        .padding(.top, 6)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Cargando datos de hoy"))
    }

    // MARK: - Hero

    private var heroPanel: some View {
        VStack(alignment: .leading, spacing: 12) {
            CauceSkeleton(height: 12, cornerRadius: 6, width: 148)
            HStack(alignment: .bottom, spacing: 12) {
                CauceSkeleton(height: 42, cornerRadius: 14, width: 168)
                Spacer(minLength: 8)
                CauceSkeleton(height: 24, cornerRadius: 12, width: 64)
            }
            CauceSkeleton(height: 11, cornerRadius: 5.5, width: 78)
            HStack(spacing: 12) {
                ForEach(0..<4, id: \.self) { _ in
                    HStack(spacing: 5) {
                        Circle()
                            .fill(Color.caucePanelFill)
                            .frame(width: 7, height: 7)
                        CauceSkeleton(height: 9, cornerRadius: 4.5, width: 34)
                    }
                }
            }
            CauceSkeleton(height: 210, cornerRadius: 16)
                .padding(.top, 4)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    // MARK: - Vitals

    private var vitalsStrip: some View {
        VStack(alignment: .leading, spacing: 8) {
            CauceSkeleton(height: 18, cornerRadius: 7, width: 118)
                .padding(.horizontal, 20)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(alignment: .top, spacing: 10) {
                    vitalCard(width: 142, valueWidth: 72, captionWidth: 92)
                    vitalCard(width: 158, valueWidth: 92, captionWidth: 96)
                    vitalCard(width: 132, valueWidth: 60, captionWidth: 70)
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 2)
            }
            .scrollDisabled(true)
        }
    }

    private func vitalCard(width: CGFloat, valueWidth: CGFloat, captionWidth: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            CauceSkeleton(height: 12, cornerRadius: 6, width: 56)
            CauceSkeleton(height: 22, cornerRadius: 8, width: valueWidth)
            CauceSkeleton(height: 10, cornerRadius: 5, width: captionWidth)
        }
        .padding(14)
        .frame(width: width, alignment: .leading)
        .frame(minHeight: 78, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 22)
    }

    // MARK: - Ahora mismo

    private var nowPanel: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 8) {
                Circle()
                    .fill(Color.caucePanelFill)
                    .frame(width: 8, height: 8)
                CauceSkeleton(height: 16, cornerRadius: 7, width: 112)
            }
            HStack(alignment: .top, spacing: 12) {
                CauceSkeleton(height: 36, cornerRadius: 18, width: 36)
                VStack(alignment: .leading, spacing: 7) {
                    CauceSkeleton(height: 14, cornerRadius: 6, width: 176)
                    CauceSkeleton(height: 10, cornerRadius: 5, width: 118)
                }
            }
            HStack(alignment: .bottom, spacing: 12) {
                CauceSkeleton(height: 26, cornerRadius: 10, width: 86)
                Spacer(minLength: 8)
                CauceSkeleton(height: 10, cornerRadius: 5, width: 128)
            }
            CauceSkeleton(height: 40, cornerRadius: 14)
            HStack {
                CauceSkeleton(height: 10, cornerRadius: 5, width: 76)
                Spacer(minLength: 8)
                CauceSkeleton(height: 12, cornerRadius: 6, width: 54)
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    // MARK: - Corrientes

    private var currentsPanel: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 5) {
                CauceSkeleton(height: 18, cornerRadius: 7, width: 98)
                CauceSkeleton(height: 10, cornerRadius: 5, width: 104)
            }
            VStack(alignment: .leading, spacing: 0) {
                strandRow
                HomeHairline().padding(.vertical, 12)
                strandRow
                HomeHairline().padding(.vertical, 12)
                strandRow
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private var strandRow: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 10) {
                CauceSkeleton(height: 30, cornerRadius: 15, width: 30)
                CauceSkeleton(height: 12, cornerRadius: 6, width: 118)
                Spacer(minLength: 8)
                CauceSkeleton(height: 12, cornerRadius: 6, width: 36)
            }
            CauceSkeleton(height: 10, cornerRadius: 5)
            CauceSkeleton(height: 10, cornerRadius: 5, width: 108)
        }
    }

    // MARK: - Últimas sesiones

    private var sessionsPanel: some View {
        VStack(spacing: 0) {
            sessionRowSkeleton
            HomeHairline()
            sessionRowSkeleton
            HomeHairline()
            sessionRowSkeleton
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private var sessionRowSkeleton: some View {
        HStack(alignment: .center, spacing: 12) {
            CauceSkeleton(height: 30, cornerRadius: 15, width: 30)
            VStack(alignment: .leading, spacing: 6) {
                CauceSkeleton(height: 13, cornerRadius: 6, width: 152)
                CauceSkeleton(height: 10, cornerRadius: 5, width: 108)
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 5) {
                CauceSkeleton(height: 12, cornerRadius: 6, width: 42)
                CauceSkeleton(height: 9, cornerRadius: 4.5, width: 56)
            }
        }
        .padding(.vertical, 13)
    }
}
