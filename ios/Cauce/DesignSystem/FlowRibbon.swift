import SwiftUI

/// Luminous current lines with a coral bead: the brand's "living flow".
///
/// Fills the proposed size, so give it an explicit frame such as
/// `.frame(width: 240, height: 150)`. Purely decorative (hidden from VoiceOver, no hits);
/// freezes into a static current when Reduce Motion is on or `animated` is false.
struct FlowRibbon: View {
    var lines: Int = 4
    var showsBead: Bool = true
    var intensity: Double = 1.0
    var animated: Bool = true

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(lines: Int = 4, showsBead: Bool = true, intensity: Double = 1.0, animated: Bool = true) {
        self.lines = lines
        self.showsBead = showsBead
        self.intensity = intensity
        self.animated = animated
    }

    private var isMoving: Bool { animated && !reduceMotion }
    private var strength: Double { max(0, min(intensity, 1.5)) }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: !isMoving)) { timeline in
            let time = isMoving ? timeline.date.timeIntervalSinceReferenceDate : 0
            Canvas { context, size in
                draw(in: &context, size: size, time: time)
            }
        }
        .accessibilityHidden(true)
        .allowsHitTesting(false)
    }

    // MARK: - Drawing

    private func draw(in context: inout GraphicsContext, size: CGSize, time: Double) {
        let width = Double(size.width)
        let height = Double(size.height)
        guard width > 8, height > 8 else { return }
        let globalStrength = strength
        guard globalStrength > 0.01 else { return }

        let t = time.truncatingRemainder(dividingBy: 1_000)
        let lineCount = max(lines, 1)
        let gradientStart = CGPoint(x: 0, y: height * 0.5)
        let gradientEnd = CGPoint(x: width, y: height * 0.5)
        let base = min(width, height)

        // Soft under-glow of the leading current.
        let leading = currentPath(index: 0, count: lineCount, width: width, height: height, time: t)
        let glowColors: [Color] = [
            Color.cauceAqua.opacity(0),
            Color.cauceAqua.opacity(0.20 * globalStrength),
            Color.cauceTeal.opacity(0.15 * globalStrength),
            Color.cauceCoral.opacity(0.18 * globalStrength)
        ]
        context.stroke(
            leading,
            with: .linearGradient(
                Gradient(colors: glowColors),
                startPoint: gradientStart,
                endPoint: gradientEnd
            ),
            style: StrokeStyle(lineWidth: base * 0.09, lineCap: .round, lineJoin: .round)
        )

        // Supporting currents, painted back to front, each a little quieter.
        if lineCount > 1 {
            for index in stride(from: lineCount - 1, through: 1, by: -1) {
                let path = currentPath(index: index, count: lineCount, width: width, height: height, time: t)
                let fade = max(0.14, 0.58 - 0.11 * Double(min(index - 1, 3)))
                let thickness = max(1.2, base * 0.014)
                let colors: [Color] = [
                    Color.cauceAqua.opacity(0),
                    Color.cauceAqua.opacity(fade * globalStrength),
                    Color.cauceTeal.opacity(fade * globalStrength),
                    Color.cauceCoral.opacity(0.30 * globalStrength)
                ]
                context.stroke(
                    path,
                    with: .linearGradient(
                        Gradient(colors: colors),
                        startPoint: gradientStart,
                        endPoint: gradientEnd
                    ),
                    style: StrokeStyle(lineWidth: thickness, lineCap: .round, lineJoin: .round)
                )
            }
        }

        // Leading current with a bright core.
        let leadWidth = max(1.8, base * 0.024)
        let leadColors: [Color] = [
            Color.cauceAqua.opacity(0),
            Color.cauceAqua.opacity(0.95 * globalStrength),
            Color.cauceAqua.opacity(0.95 * globalStrength),
            Color.cauceCoral.opacity(0.90 * globalStrength)
        ]
        let leadShading = GraphicsContext.Shading.linearGradient(
            Gradient(colors: leadColors),
            startPoint: gradientStart,
            endPoint: gradientEnd
        )
        context.stroke(
            leading,
            with: leadShading,
            style: StrokeStyle(lineWidth: leadWidth, lineCap: .round, lineJoin: .round)
        )
        context.stroke(
            leading,
            with: .color(Color.white.opacity(0.40 * min(globalStrength, 1.0))),
            style: StrokeStyle(lineWidth: max(0.7, leadWidth * 0.34), lineCap: .round, lineJoin: .round)
        )

        if showsBead {
            drawBead(in: &context, width: width, height: height, time: t, strength: globalStrength, count: lineCount)
        }
    }

    private func drawBead(in context: inout GraphicsContext, width: Double, height: Double, time: Double, strength: Double, count: Int) {
        let drift = sin(time * 0.45) * 0.035
        let u = max(0.08, min(0.92, 0.80 + drift))
        let cx = u * width
        let cy = curveY(index: 0, count: count, u: u, height: height, time: time) + sin(time * 0.9) * height * 0.012
        let radius = max(3.5, min(7.5, min(width, height) * 0.047))
        let alpha = min(1.0, strength)

        // Halo
        let halo = radius * 3.4
        context.fill(
            Path(ellipseIn: CGRect(x: cx - halo, y: cy - halo, width: halo * 2, height: halo * 2)),
            with: .radialGradient(
                Gradient(colors: [
                    Color.cauceCoral.opacity(0.40 * alpha),
                    Color.cauceCoral.opacity(0.15 * alpha),
                    Color.cauceCoral.opacity(0)
                ]),
                center: CGPoint(x: cx, y: cy),
                startRadius: 0,
                endRadius: halo
            )
        )

        // Bead body
        context.fill(
            Path(ellipseIn: CGRect(x: cx - radius, y: cy - radius, width: radius * 2, height: radius * 2)),
            with: .radialGradient(
                Gradient(colors: [
                    Color(red: 1.0, green: 0.89, blue: 0.81),
                    Color(red: 1.0, green: 0.64, blue: 0.48),
                    Color(red: 1.0, green: 0.42, blue: 0.28),
                    Color(red: 0.83, green: 0.24, blue: 0.13)
                ]),
                center: CGPoint(x: cx - radius * 0.28, y: cy - radius * 0.30),
                startRadius: 0,
                endRadius: radius * 1.5
            )
        )

        // Specular highlight
        context.fill(
            Path(ellipseIn: CGRect(
                x: cx - radius * 0.52,
                y: cy - radius * 0.58,
                width: radius * 0.62,
                height: radius * 0.42
            )),
            with: .color(Color.white.opacity(0.55 * alpha))
        )
    }

    // MARK: - Geometry

    private func currentPath(index: Int, count: Int, width: Double, height: Double, time: Double) -> Path {
        let samples = 28
        var points: [CGPoint] = []
        points.reserveCapacity(samples + 1)
        for step in 0...samples {
            let u = Double(step) / Double(samples)
            let y = curveY(index: index, count: count, u: u, height: height, time: time)
            points.append(CGPoint(x: u * width, y: y))
        }
        return smoothPath(points)
    }

    /// Vertical position of a current line at horizontal fraction `u` (0…1).
    private func curveY(index: Int, count: Int, u: Double, height: Double, time: Double) -> Double {
        let fraction = count <= 1 ? 0.5 : Double(index) / Double(count - 1)
        let base = height * (0.30 + 0.42 * fraction)
        let envelope = max(0.55, 1.0 - 0.60 * abs(fraction - 0.42))
        let amplitude = height * 0.105 * envelope
        let cycles = 1.02 + Double(index % 3) * 0.20
        let speed = 0.52 + Double(index % 3) * 0.14
        let phase = time * speed + Double(index) * 1.17
        let primary = sin(u * Double.pi * 2 * cycles + phase)
        let secondary = sin(u * Double.pi * 2 * cycles * 1.85 - phase * 0.62 + Double(index) * 0.7) * 0.30
        return base + amplitude * (primary + secondary)
    }

    /// Quadratic smoothing through the sample points (start point → midpoints → end point).
    private func smoothPath(_ points: [CGPoint]) -> Path {
        var path = Path()
        guard let first = points.first else { return path }
        path.move(to: first)
        guard points.count > 2 else {
            for point in points.dropFirst() {
                path.addLine(to: point)
            }
            return path
        }
        for index in 1..<(points.count - 1) {
            let current = points[index]
            let next = points[index + 1]
            let midpoint = CGPoint(x: (current.x + next.x) / 2, y: (current.y + next.y) / 2)
            path.addQuadCurve(to: midpoint, control: current)
        }
        if let last = points.last {
            path.addLine(to: last)
        }
        return path
    }
}
