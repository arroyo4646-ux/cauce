import Foundation
import SwiftUI

/// "Reloj de marea" panel: 24 radial spokes (00 at top, clockwise) sized by hourly tokens,
/// coloured teal → aqua → amber → coral by magnitude. Drag or tap around the clock to inspect
/// an hour; below, three compact stats: peak hour, peak weekday and the busiest 3-hour band.
struct InsightsTideClockPanel: View {
    let snapshot: Snapshot
    let metrics: InsightsMetrics
    @Binding var selectedHour: Int?
    let progress: Double
    let hapticsEnabled: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            header
            clockArea
            statsRow
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }

    // MARK: Header

    private var header: some View {
        HStack(alignment: .center, spacing: 8) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Reloj de marea")
                    .font(.cauceRounded(.title3, weight: .bold))
                    .foregroundStyle(Color.cauceInk)
                    .accessibilityAddTraits(.isHeader)
                Text("Flujo por hora · \(snapshot.range.key.title)")
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
            }
            Spacer(minLength: 8)
            if selectedHour != nil {
                Button {
                    resetToPeak()
                } label: {
                    Text("Ver pico")
                        .font(.cauceRounded(.footnote, weight: .semibold))
                        .foregroundStyle(Color.cauceCoral)
                        .padding(.horizontal, 8)
                        .frame(minHeight: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text("Ver la hora pico"))
            }
        }
        .frame(minHeight: 44)
    }

    // MARK: Clock

    private var clockArea: some View {
        GeometryReader { proxy in
            let side = max(180, min(proxy.size.width, 330))
            let center = CGPoint(x: proxy.size.width / 2, y: proxy.size.height / 2)
            let outerRadius = side / 2 - 22
            let innerRadius = outerRadius * 0.43
            ZStack {
                InsightsTideRingsCanvas(outerRadius: outerRadius)
                InsightsTideSpokesCanvas(
                    tokens: metrics.hourly.map { $0.tokens },
                    selectedHour: selectedHour,
                    progress: progress,
                    outerRadius: outerRadius,
                    innerRadius: innerRadius
                )
                centerReadout(innerRadius: innerRadius)
                    .position(x: center.x, y: center.y)
                    .allowsHitTesting(false)
                cardinalLabel("00")
                    .position(x: center.x, y: center.y - outerRadius - 11)
                cardinalLabel("06")
                    .position(x: center.x + outerRadius + 11, y: center.y)
                cardinalLabel("12")
                    .position(x: center.x, y: center.y + outerRadius + 11)
                cardinalLabel("18")
                    .position(x: center.x - outerRadius - 11, y: center.y)
            }
            .frame(width: proxy.size.width, height: proxy.size.height)
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { value in
                        updateSelection(at: value.location, center: center)
                    }
            )
        }
        .frame(height: 330)
        .frame(maxWidth: 340)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityLabel))
        .accessibilityValue(Text(accessibilityValue))
        .accessibilityHint(Text("Desliza alrededor del reloj para inspeccionar una hora. Con gestos de ajuste cambias de hora."))
        .accessibilityAdjustableAction { direction in
            adjustSelection(direction)
        }
        .accessibilityAction(named: Text("Ver la hora pico")) {
            resetToPeak()
        }
    }

    private func cardinalLabel(_ text: String) -> some View {
        Text(text)
            .font(.system(size: 12, weight: .semibold, design: .rounded))
            .monospacedDigit()
            .foregroundStyle(Color.cauceMuted)
            .fixedSize()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }

    // MARK: Center readout

    private var displayHour: Int? { selectedHour ?? metrics.peakHour }

    private func tokens(for hour: Int) -> Double {
        guard hour >= 0, hour < metrics.hourly.count else { return 0 }
        return metrics.hourly[hour].tokens
    }

    private func steps(for hour: Int) -> Int {
        guard hour >= 0, hour < metrics.hourly.count else { return 0 }
        return metrics.hourly[hour].steps
    }

    @ViewBuilder
    private func centerReadout(innerRadius: CGFloat) -> some View {
        VStack(spacing: 1) {
            if let hour = displayHour {
                let hourTokens = tokens(for: hour)
                let share = metrics.totalFlow > 0 ? hourTokens / metrics.totalFlow : 0
                let hourSteps = steps(for: hour)
                Text(selectedHour == nil ? "Tu hora pico" : "Hora elegida")
                    .font(.cauceBody(.caption, weight: .semibold))
                    .foregroundStyle(Color.cauceMuted)
                Text(InsightsFormat.hourLabel(hour))
                    .font(.cauceRounded(.largeTitle, weight: .heavy))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
                    .minimumScaleFactor(0.55)
                    .contentTransition(.numericText(value: Double(hour)))
                if hourTokens > 0 {
                    Text("\(CauceFormat.percent(share)) del flujo")
                        .font(.cauceBody(.caption, weight: .semibold))
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(1)
                        .minimumScaleFactor(0.65)
                    Text("\(CauceFormat.tokens(hourTokens)) tokens")
                        .font(.cauceBody(.caption))
                        .foregroundStyle(Color.cauceMuted)
                        .lineLimit(1)
                        .minimumScaleFactor(0.65)
                    if selectedHour != nil, let peak = metrics.peakHour {
                        Text(hintText(steps: hourSteps, peak: peak))
                            .font(.cauceBody(.caption))
                            .foregroundStyle(Color.cauceMuted)
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                    }
                } else {
                    Text("Sin tokens en esta hora")
                        .font(.cauceBody(.caption))
                        .foregroundStyle(Color.cauceMuted)
                        .lineLimit(1)
                        .minimumScaleFactor(0.65)
                }
            } else {
                Text("Reloj de marea")
                    .font(.cauceBody(.caption, weight: .semibold))
                    .foregroundStyle(Color.cauceMuted)
                Text("—")
                    .font(.cauceRounded(.largeTitle, weight: .heavy))
                    .foregroundStyle(Color.cauceInk)
                Text("Sin consumo en este periodo")
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
                    .minimumScaleFactor(0.65)
            }
        }
        .multilineTextAlignment(.center)
        .frame(width: max(72, innerRadius * 1.86))
        .animation(.cauceSoft, value: selectedHour)
    }

    private func hintText(steps: Int, peak: Int) -> String {
        let stepsText = steps == 1 ? "1 paso" : "\(steps) pasos"
        return "\(stepsText) · Pico \(InsightsFormat.hourLabel(peak))"
    }

    // MARK: Stats row

    private var statsRow: some View {
        HStack(spacing: 0) {
            statColumn(label: "Hora pico", value: metrics.peakHour.map { InsightsFormat.hourLabel($0) } ?? "—")
            statSeparator
            statColumn(label: "Día pico", value: metrics.peakWeekdayName)
            statSeparator
            statColumn(label: "Franja activa", value: metrics.activeBandLabel)
        }
        .padding(.vertical, 10)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.caucePanelFill)
        )
    }

    private func statColumn(label: String, value: String) -> some View {
        VStack(spacing: 2) {
            Text(label)
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
            Text(value)
                .font(.cauceRounded(.headline, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .contentTransition(.numericText())
        }
        .padding(.horizontal, 6)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(label): \(value)"))
    }

    private var statSeparator: some View {
        Rectangle()
            .fill(Color.cauceLine)
            .frame(width: 0.75, height: 32)
            .accessibilityHidden(true)
    }

    // MARK: Interaction

    private func updateSelection(at point: CGPoint, center: CGPoint) {
        let dx = Double(point.x - center.x)
        let dy = Double(point.y - center.y)
        guard (dx * dx + dy * dy).squareRoot() > 8 else { return }
        // 0° at the top (-90° in screen coordinates), increasing clockwise.
        let degrees = atan2(dx, -dy) * 180.0 / Double.pi
        let normalized = (degrees + 360.0).truncatingRemainder(dividingBy: 360.0)
        let hour = ((Int((normalized / 15.0).rounded()) % 24) + 24) % 24
        guard hour != selectedHour else { return }
        selectedHour = hour
        CauceHaptics.selection(enabled: hapticsEnabled)
    }

    private func adjustSelection(_ direction: AccessibilityAdjustmentDirection) {
        let delta: Int
        switch direction {
        case .increment:
            delta = 1
        case .decrement:
            delta = -1
        default:
            delta = 1
        }
        let base = selectedHour ?? metrics.peakHour ?? 0
        let next = ((base + delta) % 24 + 24) % 24
        guard next != selectedHour else { return }
        selectedHour = next
        CauceHaptics.selection(enabled: hapticsEnabled)
    }

    private func resetToPeak() {
        if reduceMotion {
            selectedHour = nil
        } else {
            withAnimation(.cauceSoft) {
                selectedHour = nil
            }
        }
        CauceHaptics.selection(enabled: hapticsEnabled)
    }

    // MARK: Accessibility copy

    private var accessibilityLabel: String {
        let rangeTitle = snapshot.range.key.title
        guard let peak = metrics.peakHour else {
            return "Reloj de marea, \(rangeTitle). Sin consumo en este periodo."
        }
        return "Reloj de marea, \(rangeTitle). Hora pico \(InsightsFormat.hourLabel(peak)), \(CauceFormat.percent(metrics.peakHourShare)) del flujo, \(CauceFormat.tokens(metrics.peakHourTokens)) tokens. Día pico \(metrics.peakWeekdayName)."
    }

    private var accessibilityValue: String {
        if let hour = selectedHour {
            let hourTokens = tokens(for: hour)
            let share = metrics.totalFlow > 0 ? hourTokens / metrics.totalFlow : 0
            let hourSteps = steps(for: hour)
            let stepsText = hourSteps == 1 ? "1 paso" : "\(hourSteps) pasos"
            return "Hora seleccionada \(InsightsFormat.hourLabel(hour)), \(CauceFormat.tokens(hourTokens)) tokens, \(CauceFormat.percent(share)) del flujo, \(stepsText)."
        }
        if let peak = metrics.peakHour {
            return "Mostrando la hora pico \(InsightsFormat.hourLabel(peak)), \(CauceFormat.tokens(metrics.peakHourTokens)) tokens."
        }
        return "Sin datos"
    }
}

// MARK: - Dotted guide rings

private struct InsightsTideRingsCanvas: View {
    let outerRadius: CGFloat

    var body: some View {
        Canvas { context, size in
            let center = CGPoint(x: size.width / 2, y: size.height / 2)
            let factors: [CGFloat] = [0.55, 0.75, 1.0]
            for factor in factors {
                let radius = outerRadius * factor
                let rect = CGRect(
                    x: center.x - radius,
                    y: center.y - radius,
                    width: radius * 2,
                    height: radius * 2
                )
                let opacity: Double = factor >= 0.99 ? 0.20 : 0.14
                context.stroke(
                    Path(ellipseIn: rect),
                    with: .color(Color.cauceInk.opacity(opacity)),
                    style: StrokeStyle(lineWidth: 0.8, lineCap: .round, dash: [1.0, 4.0])
                )
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

// MARK: - Animated spokes

/// Animatable so the spokes grow out from the inner ring when `progress` runs 0 → 1.
private struct InsightsTideSpokesCanvas: View, Animatable {
    let tokens: [Double]
    let selectedHour: Int?
    var progress: Double
    let outerRadius: CGFloat
    let innerRadius: CGFloat

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var animatableData: Double {
        get { progress }
        set { progress = newValue }
    }

    var body: some View {
        let effectiveProgress = reduceMotion ? 1.0 : progress
        Canvas { context, size in
            draw(in: &context, size: size, progress: max(0, min(1, effectiveProgress)))
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private static func tone(for normalized: Double) -> Color {
        if normalized < 0.35 { return .cauceTeal }
        if normalized < 0.65 { return .cauceAqua }
        if normalized < 0.88 { return .cauceAmber }
        return .cauceCoral
    }

    private func draw(in context: inout GraphicsContext, size: CGSize, progress: Double) {
        let center = CGPoint(x: size.width / 2, y: size.height / 2)
        let maxTokens = tokens.max() ?? 0
        let available = max(4, outerRadius - innerRadius)
        let thickness = max(5, min(8.5, outerRadius * 0.06))
        let p = CGFloat(progress)
        guard p > 0.001 else { return }

        for hour in 0..<24 {
            if selectedHour == hour { continue }
            let value = hour < tokens.count ? tokens[hour] : 0
            let radians = (-90.0 + Double(hour) * 15.0) * Double.pi / 180.0
            let dx = CGFloat(cos(radians))
            let dy = CGFloat(sin(radians))
            let start = CGPoint(x: center.x + dx * innerRadius, y: center.y + dy * innerRadius)
            if value <= 0 || maxTokens <= 0 {
                let length = 4 * p
                let end = CGPoint(x: start.x + dx * length, y: start.y + dy * length)
                var ghost = Path()
                ghost.move(to: start)
                ghost.addLine(to: end)
                context.stroke(
                    ghost,
                    with: .color(Color.cauceInk.opacity(0.22)),
                    style: StrokeStyle(lineWidth: 3.5, lineCap: .round)
                )
                continue
            }
            let normValue = max(0, min(1, value / maxTokens))
            let norm = CGFloat(normValue)
            let fullLength = 4 + norm * (available - 4)
            let length = fullLength * p
            guard length > 0.5 else { continue }
            let end = CGPoint(x: start.x + dx * length, y: start.y + dy * length)
            var path = Path()
            path.move(to: start)
            path.addLine(to: end)
            let color = Self.tone(for: normValue)
            let alpha: Double = selectedHour == nil ? 0.92 : 0.55
            context.stroke(
                path,
                with: .color(color.opacity(alpha)),
                style: StrokeStyle(lineWidth: thickness, lineCap: .round)
            )
        }

        // Selected hour drawn last at full strength, with a soft halo and tip ring.
        if let selected = selectedHour, selected >= 0, selected < 24, p > 0.01 {
            let value = selected < tokens.count ? tokens[selected] : 0
            let radians = (-90.0 + Double(selected) * 15.0) * Double.pi / 180.0
            let dx = CGFloat(cos(radians))
            let dy = CGFloat(sin(radians))
            let start = CGPoint(x: center.x + dx * innerRadius, y: center.y + dy * innerRadius)
            let normValue = (value > 0 && maxTokens > 0) ? max(0, min(1, value / maxTokens)) : 0
            let norm = CGFloat(normValue)
            let fullLength: CGFloat = value > 0 ? 4 + norm * (available - 4) : 4
            let length = fullLength * p
            let tip = CGPoint(x: start.x + dx * length, y: start.y + dy * length)
            let color = value > 0 ? Self.tone(for: normValue) : Color.cauceMuted

            let haloRadius = thickness * 1.5 + 2
            let haloRect = CGRect(
                x: tip.x - haloRadius,
                y: tip.y - haloRadius,
                width: haloRadius * 2,
                height: haloRadius * 2
            )
            context.fill(Path(ellipseIn: haloRect), with: .color(color.opacity(0.22)))

            var path = Path()
            path.move(to: start)
            path.addLine(to: tip)
            context.stroke(
                path,
                with: .color(color),
                style: StrokeStyle(lineWidth: thickness, lineCap: .round)
            )

            let ringRadius = thickness * 0.5 + 3.6
            let ringRect = CGRect(
                x: tip.x - ringRadius,
                y: tip.y - ringRadius,
                width: ringRadius * 2,
                height: ringRadius * 2
            )
            context.stroke(
                Path(ellipseIn: ringRect),
                with: .color(color.opacity(0.9)),
                style: StrokeStyle(lineWidth: 1.3)
            )

            let dotRadius: CGFloat = 3.1
            let dotRect = CGRect(
                x: tip.x - dotRadius,
                y: tip.y - dotRadius,
                width: dotRadius * 2,
                height: dotRadius * 2
            )
            context.fill(Path(ellipseIn: dotRect), with: .color(Color.cauceInk))
        }
    }
}
