import SwiftUI

// MARK: - DeltaPill

/// Arrow + signed percent in a capsule. Semantic colours: rising is good (aqua) unless
/// `invertGood` is set (cost, latency); nil shows a muted "—".
struct DeltaPill: View {
    let value: Double?
    var invertGood: Bool = false
    var compact: Bool = false

    init(value: Double?, invertGood: Bool = false, compact: Bool = false) {
        self.value = value
        self.invertGood = invertGood
        self.compact = compact
    }

    /// Values that would render as "0,0 %" are treated as zero (muted, no arrow direction).
    private var normalizedValue: Double? {
        guard let value, value.isFinite else { return nil }
        return abs(value) < 0.0005 ? 0 : value
    }

    private var symbolName: String {
        guard let v = normalizedValue else { return "minus" }
        if v > 0 { return "arrow.up.right" }
        if v < 0 { return "arrow.down.right" }
        return "minus"
    }

    private var tone: Color {
        guard let v = normalizedValue, v != 0 else { return .cauceMuted }
        let rising = v > 0
        let good = invertGood ? !rising : rising
        return good ? .caucePositive : .cauceNegative
    }

    private var accessibilityText: String {
        guard let v = normalizedValue else { return "Sin comparación" }
        if v == 0 { return "Sin variación" }
        let direction = v > 0 ? "Sube" : "Baja"
        return "\(direction) \(CauceFormat.percent(abs(v)))"
    }

    var body: some View {
        HStack(spacing: 3) {
            Image(systemName: symbolName)
                .font(.system(size: compact ? 8.5 : 10, weight: .bold))
            Text(CauceFormat.signedPercent(normalizedValue))
                .font(compact ? .cauceRounded(.caption2, weight: .semibold) : .cauceRounded(.caption, weight: .semibold))
                .monospacedDigit()
                .lineLimit(1)
        }
        .foregroundStyle(tone)
        .padding(.horizontal, compact ? 7 : 9)
        .padding(.vertical, compact ? 3 : 4.5)
        .background(Capsule(style: .continuous).fill(tone.opacity(0.13)))
        .overlay(Capsule(style: .continuous).strokeBorder(tone.opacity(0.24), lineWidth: 0.75))
        .fixedSize(horizontal: true, vertical: false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText))
    }
}

// MARK: - ModelOrb

/// Deterministic liquid-gradient orb per model family with a soft highlight and subtle ring.
struct ModelOrb: View {
    let providerID: String
    let modelID: String
    var size: CGFloat = 32

    init(providerID: String, modelID: String, size: CGFloat = 32) {
        self.providerID = providerID
        self.modelID = modelID
        self.size = size
    }

    private static let deepTeal = Color(red: 15.0 / 255.0, green: 94.0 / 255.0, blue: 100.0 / 255.0)

    private var palette: (start: Color, end: Color) {
        if matches("deepseek") { return (.cauceAqua, .cauceTeal) }
        if matches("claude") || matches("haiku") || matches("sonnet") || matches("opus") { return (.cauceAmber, .cauceCoral) }
        if matches("gpt") || matches("openai") { return (.cauceSky, .cauceTeal) }
        if matches("qwen") { return (.cauceCoral, .cauceAmber) }
        if matches("muse") { return (.cauceSky, Self.deepTeal) }
        return (.cauceTeal, .cauceSky)
    }

    private func matches(_ needle: String) -> Bool {
        providerID.lowercased().contains(needle) || modelID.lowercased().contains(needle)
    }

    var body: some View {
        ZStack {
            Circle()
                .fill(
                    LinearGradient(
                        colors: [palette.start, palette.end],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
            Circle()
                .fill(
                    RadialGradient(
                        colors: [Color.white.opacity(0.55), Color.white.opacity(0)],
                        center: UnitPoint(x: 0.32, y: 0.28),
                        startRadius: 0,
                        endRadius: size * 0.62
                    )
                )
            Circle()
                .strokeBorder(Color.white.opacity(0.30), lineWidth: max(0.75, size * 0.045))
                .padding(max(0.5, size * 0.035))
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .accessibilityHidden(true)
    }
}

// MARK: - PulseDot

/// 8 pt live dot with an expanding ring. Static and dimmed when inactive or with Reduce Motion.
/// Keeps the layout footprint equal to `size × size`; the ring overflows visually.
struct PulseDot: View {
    var color: Color = .cauceCoral
    var active: Bool = true
    var size: CGFloat = 8

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(color: Color = .cauceCoral, active: Bool = true, size: CGFloat = 8) {
        self.color = color
        self.active = active
        self.size = size
    }

    private var isAnimating: Bool { active && !reduceMotion }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 24.0, paused: !isAnimating)) { timeline in
            let cycle = isAnimating
                ? timeline.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 2.2) / 2.2
                : 0
            let phase = CGFloat(max(0, min(cycle, 1)))
            ZStack {
                Circle()
                    .fill(color.opacity(isAnimating ? 0.45 * (1 - Double(phase)) : 0))
                    .frame(width: size, height: size)
                    .scaleEffect(isAnimating ? 1 + 2.3 * phase : 1)
                Circle()
                    .fill(color.opacity(active ? 1 : 0.45))
                    .frame(width: size, height: size)
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

// MARK: - CauceSkeleton

/// Subdued rounded placeholder with a slow shimmer sweep (static fill with Reduce Motion).
struct CauceSkeleton: View {
    var height: CGFloat
    var cornerRadius: CGFloat = 28
    var width: CGFloat? = nil

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(height: CGFloat, cornerRadius: CGFloat = 28, width: CGFloat? = nil) {
        self.height = height
        self.cornerRadius = cornerRadius
        self.width = width
    }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { timeline in
            let time = reduceMotion ? 0 : timeline.date.timeIntervalSinceReferenceDate
            let cycle = time.truncatingRemainder(dividingBy: 1.9) / 1.9
            GeometryReader { proxy in
                let w = max(proxy.size.width, 1)
                let h = max(proxy.size.height, 1)
                let shape = RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                shape
                    .fill(Color.caucePanelFill)
                    .overlay {
                        if !reduceMotion {
                            LinearGradient(
                                colors: [
                                    Color.cauceInk.opacity(0),
                                    Color.cauceInk.opacity(0.08),
                                    Color.cauceInk.opacity(0)
                                ],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                            .frame(width: w * 0.55, height: h)
                            .offset(x: -w * 0.55 + CGFloat(cycle) * (w * 1.55))
                        }
                    }
                    .clipShape(shape)
                    .overlay {
                        shape.strokeBorder(Color.cauceLine, lineWidth: 0.75)
                    }
            }
        }
        .frame(width: width, height: height)
        .accessibilityHidden(true)
    }
}

// MARK: - SectionTitle

/// Rounded bold section heading with an optional trailing coral text action (44 pt hit area).
struct SectionTitle: View {
    let title: String
    var actionTitle: String? = nil
    var action: (() -> Void)? = nil

    init(title: String, actionTitle: String? = nil, action: (() -> Void)? = nil) {
        self.title = title
        self.actionTitle = actionTitle
        self.action = action
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(title)
                .font(.cauceRounded(.title3, weight: .bold))
                .foregroundStyle(Color.cauceInk)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 8)
            if let actionTitle, let action {
                Button(action: action) {
                    Text(actionTitle)
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .foregroundStyle(Color.cauceCoral)
                        .padding(.horizontal, 10)
                        .frame(minHeight: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
    }
}

// MARK: - Error & empty states

/// Self-contained glass error panel with a retry action. Includes its own glass background.
struct CauceErrorPanel: View {
    let message: String
    var retry: () -> Void

    init(message: String, retry: @escaping () -> Void) {
        self.message = message
        self.retry = retry
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "exclamationmark.triangle.fill")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(Color.cauceCoral)
                Text("No se pudieron cargar los datos")
                    .font(.cauceRounded(.headline, weight: .bold))
                    .foregroundStyle(Color.cauceInk)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Text(message)
                .font(.cauceBody(.subheadline))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
            Button(action: retry) {
                HStack(spacing: 6) {
                    Image(systemName: "arrow.clockwise")
                        .font(.system(size: 13, weight: .semibold))
                    Text("Reintentar")
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                }
                .foregroundStyle(Color.cauceInk)
                .padding(.horizontal, 18)
                .frame(minHeight: 44)
            }
            .buttonStyle(.glass)
            .accessibilityLabel(Text("Reintentar"))
        }
        .padding(20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
        .accessibilityElement(children: .contain)
    }
}

/// Calm empty state: a small `FlowRibbon`, a title and one teaching sentence.
/// Content only — wrap it in `.cauceGlassPanel()` when it is not already inside a panel.
struct CauceEmptyState: View {
    let title: String
    let message: String

    init(title: String, message: String) {
        self.title = title
        self.message = message
    }

    var body: some View {
        VStack(spacing: 12) {
            FlowRibbon(lines: 3, showsBead: true, intensity: 0.75, animated: true)
                .frame(width: 168, height: 84)
            Text(title)
                .font(.cauceRounded(.headline, weight: .bold))
                .foregroundStyle(Color.cauceInk)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
            Text(message)
                .font(.cauceBody(.subheadline))
                .foregroundStyle(Color.cauceMuted)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, 24)
        .padding(.vertical, 22)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - BrandMark

/// Vector monogram: a luminous current forming a "C" with a coral bead on a deep estuary
/// tile, traced from `assets/icon.svg`. Always dark (the icon is the same in both themes).
struct BrandMark: View {
    var size: CGFloat = 44

    init(size: CGFloat = 44) {
        self.size = size
    }

    var body: some View {
        Canvas { context, canvasSize in
            let s = Double(min(canvasSize.width, canvasSize.height))
            guard s > 4 else { return }

            func unit(_ value: Double) -> Double { value / 1024.0 * s }
            func point(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: unit(x), y: unit(y)) }
            func square(centerX: Double, centerY: Double, radius: Double) -> CGRect {
                CGRect(x: unit(centerX) - radius, y: unit(centerY) - radius, width: radius * 2, height: radius * 2)
            }

            let tile = CGRect(x: 0, y: 0, width: s, height: s)
            let tilePath = Path(roundedRect: tile, cornerRadius: s * 0.235, style: .continuous)
            context.clip(to: tilePath)

            // Ground gradient.
            context.fill(
                tilePath,
                with: .linearGradient(
                    Gradient(colors: [
                        Color(red: 0.047, green: 0.275, blue: 0.318),
                        Color(red: 0.024, green: 0.169, blue: 0.204),
                        Color(red: 0.012, green: 0.082, blue: 0.102)
                    ]),
                    startPoint: point(80, 40),
                    endPoint: point(960, 1000)
                )
            )

            // Teal glow, upper left of centre.
            let glowRadius = unit(700)
            context.fill(
                Path(ellipseIn: square(centerX: 360, centerY: 340, radius: glowRadius)),
                with: .radialGradient(
                    Gradient(colors: [
                        Color(red: 0.10, green: 0.49, blue: 0.53).opacity(0.62),
                        Color(red: 0.04, green: 0.24, blue: 0.29).opacity(0.20),
                        Color(red: 0.01, green: 0.08, blue: 0.10).opacity(0)
                    ]),
                    center: point(360, 340),
                    startRadius: 0,
                    endRadius: glowRadius
                )
            )

            // Faint coral warmth behind the bead.
            let warmRadius = unit(430)
            context.fill(
                Path(ellipseIn: square(centerX: 760, centerY: 648, radius: warmRadius)),
                with: .radialGradient(
                    Gradient(colors: [
                        Color(red: 1.0, green: 0.42, blue: 0.28).opacity(0.24),
                        Color(red: 1.0, green: 0.42, blue: 0.28).opacity(0)
                    ]),
                    center: point(760, 648),
                    startRadius: 0,
                    endRadius: warmRadius
                )
            )

            // Main current: a "C" that behaves like a wave (path from assets/icon.svg).
            var current = Path()
            current.move(to: point(752, 286))
            current.addCurve(to: point(296, 268), control1: point(646, 174), control2: point(426, 148))
            current.addCurve(to: point(336, 726), control1: point(150, 402), control2: point(160, 634))
            current.addCurve(to: point(760, 648), control1: point(486, 804), control2: point(664, 760))

            let strokeWidth = unit(132)
            context.stroke(
                current,
                with: .linearGradient(
                    Gradient(colors: [
                        Color(red: 0.72, green: 1.0, blue: 0.95),
                        Color(red: 0.39, green: 0.90, blue: 0.83),
                        Color(red: 0.14, green: 0.66, blue: 0.62),
                        Color(red: 0.06, green: 0.37, blue: 0.39)
                    ]),
                    startPoint: point(200, 120),
                    endPoint: point(820, 760)
                ),
                style: StrokeStyle(lineWidth: strokeWidth, lineCap: .round, lineJoin: .round)
            )

            // Inner luminous core.
            context.stroke(
                current,
                with: .linearGradient(
                    Gradient(colors: [
                        Color.white.opacity(0.88),
                        Color(red: 0.79, green: 1.0, blue: 0.96).opacity(0.50),
                        Color(red: 0.39, green: 0.90, blue: 0.83).opacity(0.08)
                    ]),
                    startPoint: point(700, 200),
                    endPoint: point(260, 700)
                ),
                style: StrokeStyle(lineWidth: strokeWidth * 0.28, lineCap: .round, lineJoin: .round)
            )

            // Coral bead: the living signal.
            let beadGlow = unit(150)
            context.fill(
                Path(ellipseIn: square(centerX: 760, centerY: 648, radius: beadGlow)),
                with: .radialGradient(
                    Gradient(colors: [
                        Color(red: 1.0, green: 0.42, blue: 0.28).opacity(0.38),
                        Color(red: 1.0, green: 0.42, blue: 0.28).opacity(0)
                    ]),
                    center: point(760, 648),
                    startRadius: 0,
                    endRadius: beadGlow
                )
            )
            let beadRadius = unit(66)
            context.fill(
                Path(ellipseIn: square(centerX: 760, centerY: 648, radius: beadRadius)),
                with: .radialGradient(
                    Gradient(colors: [
                        Color(red: 1.0, green: 0.89, blue: 0.81),
                        Color(red: 1.0, green: 0.64, blue: 0.48),
                        Color(red: 1.0, green: 0.42, blue: 0.28),
                        Color(red: 0.83, green: 0.24, blue: 0.13)
                    ]),
                    center: point(712, 610),
                    startRadius: 0,
                    endRadius: beadRadius * 1.6
                )
            )
            context.fill(
                Path(ellipseIn: CGRect(
                    x: unit(716) - unit(22),
                    y: unit(608) - unit(13),
                    width: unit(44),
                    height: unit(26)
                )),
                with: .color(Color.white.opacity(0.50))
            )
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: size * 0.235, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: size * 0.235, style: .continuous)
                .strokeBorder(Color.white.opacity(0.12), lineWidth: 0.75)
        )
        .accessibilityHidden(true)
    }
}
