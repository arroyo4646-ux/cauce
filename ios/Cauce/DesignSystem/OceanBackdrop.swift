import SwiftUI

/// Living estuary ground: a slowly drifting 3×3 mesh gradient with faint caustic contour
/// lines and two soft glows.
///
/// Purely decorative: ignores hits, hidden from VoiceOver, and becomes a static (still
/// authored) gradient when Reduce Motion is on. It fills the whole screen and ignores the
/// safe area by itself, so use it as a background:
///
///     ZStack { OceanBackdrop(); content }
///     content.background { OceanBackdrop() }
struct OceanBackdrop: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private static let meshColors: [Color] = [
        Color.cauceBackdropTop, Color.cauceBackdropMid, Color.cauceBackdropTop,
        Color.cauceBackdropMid, Color.cauceBackdropGlow, Color.cauceBackdropMid,
        Color.cauceBackdropBottom, Color.cauceBackdropMid, Color.cauceBackdropBottom
    ]

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 24.0, paused: reduceMotion)) { timeline in
            let time = reduceMotion ? 0 : timeline.date.timeIntervalSinceReferenceDate
            GeometryReader { proxy in
                let size = proxy.size
                ZStack {
                    mesh(time: time)
                    glows(size: size, time: time)
                    Canvas { context, canvasSize in
                        drawContours(context: &context, size: canvasSize, time: time)
                    }
                }
                .frame(width: size.width, height: size.height)
                .clipped()
            }
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    // MARK: - Mesh

    private func mesh(time: Double) -> some View {
        let t = time.truncatingRemainder(dividingBy: 1_000)
        let driftX = Float(sin(t * 0.17)) * 0.036
        let driftY = Float(cos(t * 0.13)) * 0.036
        let driftC = Float(sin(t * 0.11 + 1.3)) * 0.040
        let points: [SIMD2<Float>] = [
            SIMD2<Float>(0, 0),
            SIMD2<Float>(0.5 + driftX, 0),
            SIMD2<Float>(1, 0),
            SIMD2<Float>(0, 0.5 + driftY),
            SIMD2<Float>(0.5 + driftX * 0.6, 0.5 + driftC),
            SIMD2<Float>(1, 0.5 - driftY * 0.5),
            SIMD2<Float>(0, 1),
            SIMD2<Float>(0.5 - driftX, 1),
            SIMD2<Float>(1, 1)
        ]
        return MeshGradient(width: 3, height: 3, points: points, colors: Self.meshColors)
    }

    // MARK: - Glows

    private func glows(size: CGSize, time: Double) -> some View {
        let t = time.truncatingRemainder(dividingBy: 1_000)
        let width = max(Double(size.width), 1)
        let height = max(Double(size.height), 1)
        let radius = max(width, height)
        let coolCenter = CGPoint(
            x: width * (0.24 + 0.03 * sin(t * 0.07)),
            y: height * (0.28 + 0.03 * cos(t * 0.05))
        )
        let warmCenter = CGPoint(
            x: width * (0.84 + 0.03 * cos(t * 0.06)),
            y: height * (0.74 + 0.03 * sin(t * 0.08))
        )
        return ZStack {
            RadialGradient(
                colors: [Color.cauceAqua.opacity(0.20), Color.cauceAqua.opacity(0.06), Color.cauceAqua.opacity(0)],
                center: .center,
                startRadius: 0,
                endRadius: radius * 0.52
            )
            .frame(width: radius * 1.1, height: radius * 1.1)
            .position(coolCenter)

            RadialGradient(
                colors: [Color.cauceCoral.opacity(0.14), Color.cauceCoral.opacity(0.04), Color.cauceCoral.opacity(0)],
                center: .center,
                startRadius: 0,
                endRadius: radius * 0.48
            )
            .frame(width: radius * 1.0, height: radius * 1.0)
            .position(warmCenter)
        }
    }

    // MARK: - Caustic contours

    private func drawContours(context: inout GraphicsContext, size: CGSize, time: Double) {
        let width = Double(size.width)
        let height = Double(size.height)
        guard width > 1, height > 1 else { return }
        let t = time.truncatingRemainder(dividingBy: 1_000)
        let lineCount = 5
        let samples = 44

        for index in 0..<lineCount {
            let progress = Double(index) / Double(lineCount - 1)
            let baseY = height * (0.14 + 0.72 * progress)
            let amplitude = height * (0.024 + 0.016 * abs(sin(Double(index) * 1.3 + 0.6)))
            let cycles = 1.15 + Double(index % 3) * 0.28
            let speed = 0.10 + Double(index % 3) * 0.035
            let phase = t * speed + Double(index) * 0.85
            var path = Path()

            for step in 0...samples {
                let u = Double(step) / Double(samples)
                let wave = sin(u * Double.pi * 2 * cycles + phase) * amplitude
                let ripple = sin(u * Double.pi * 2 * cycles * 2.1 - phase * 0.6 + Double(index) * 0.8) * amplitude * 0.32
                let sag = sin(u * Double.pi + Double(index) * 0.9) * height * 0.018
                let point = CGPoint(x: u * width, y: baseY + wave + ripple + sag)
                if step == 0 {
                    path.move(to: point)
                } else {
                    path.addLine(to: point)
                }
            }

            let opacity = index % 2 == 0 ? 0.09 : 0.065
            let stroke = index % 2 == 0 ? Color.cauceAqua.opacity(opacity) : Color.cauceInk.opacity(opacity)
            context.stroke(
                path,
                with: .color(stroke),
                style: StrokeStyle(lineWidth: 1.15, lineCap: .round, lineJoin: .round)
            )
        }
    }
}
