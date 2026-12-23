import Foundation
import SwiftUI

// MARK: - El Cauce chart

/// Layered hourly streamgraph for today's tokens.
///
/// Stack order (bottom → top): cache read (teal), cache write (sky), input (aqua),
/// reasoning (amber), output (coral). Draws itself left → right once on first appearance,
/// then undulates subtly. Drag to scrub hours; the callout flips sides to stay in bounds.
struct ElCauceChart: View {
    let series: Series
    let hapticsEnabled: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric(relativeTo: .body) private var chartHeightMetric: CGFloat = 210
    @ScaledMetric(relativeTo: .caption) private var axisFontSize: CGFloat = 10
    @ScaledMetric(relativeTo: .footnote) private var calloutBaseWidth: CGFloat = 148

    @State private var selectedIndex: Int?
    @State private var revealStart: Date?
    @State private var isVisible: Bool = true
    @State private var deselectTask: Task<Void, Never>?

    private var effectiveHeight: CGFloat {
        min(max(chartHeightMetric, 190), 300)
    }

    private var axisTextSize: CGFloat {
        min(max(axisFontSize, 9), 16)
    }

    private var points: [SeriesPoint] { series.points }

    private var hasData: Bool {
        points.contains { chartTotal(for: $0) > 0 }
    }

    // MARK: - Body

    var body: some View {
        if hasData {
            chartView
        } else {
            emptyState
        }
    }

    private var chartView: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let metrics = ElCauceChartGeometry(size: size, axisFontSize: axisTextSize)
            ZStack(alignment: .topLeading) {
                TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion || !isVisible)) { timeline in
                    let reference = timeline.date.timeIntervalSinceReferenceDate
                    let elapsed: Double = revealStart.map { max(0, reference - $0.timeIntervalSinceReferenceDate) } ?? 0
                    let raw: Double = reduceMotion ? 1 : max(0, min(1, elapsed / 0.95))
                    let reveal: CGFloat = reduceMotion ? CGFloat(1) : softSpring(raw)
                    let time: Double = (reduceMotion || !isVisible) ? 0 : reference
                    Canvas { context, canvasSize in
                        draw(
                            in: &context,
                            size: canvasSize,
                            time: time,
                            reveal: reveal,
                            selected: selectedIndex
                        )
                    }
                }
                .allowsHitTesting(false)

                if let selected = selectedIndex, selected >= 0, selected < points.count {
                    callout(for: points[selected], index: selected, metrics: metrics, totalWidth: size.width)
                        .transition(.opacity)
                        .accessibilityHidden(true)
                }
            }
            .contentShape(Rectangle())
            .gesture(dragGesture(metrics: metrics))
        }
        .frame(height: effectiveHeight)
        .onAppear {
            isVisible = true
            if revealStart == nil {
                revealStart = Date()
            }
        }
        .onDisappear {
            isVisible = false
            deselectTask?.cancel()
        }
        .onScrollVisibilityChange(threshold: 0.1) { visible in
            isVisible = visible
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("El Cauce, consumo de tokens por hora"))
        .accessibilityValue(Text(accessibilityValueText))
        .accessibilityHint(Text("Desliza sobre la gráfica para explorar cada hora. Con VoiceOver, desliza arriba o abajo para cambiar la hora seleccionada."))
        .accessibilityAdjustableAction { direction in
            adjustSelection(direction)
        }
    }

    // MARK: - Empty state

    private var emptyState: some View {
        VStack(spacing: 6) {
            FlowRibbon(lines: 3, showsBead: false, intensity: 0.55, animated: false)
                .frame(maxWidth: .infinity)
                .frame(height: 88)
            Text("Aún no hay consumo hoy")
                .font(.cauceRounded(.headline, weight: .semibold))
                .foregroundStyle(Color.cauceInk)
                .multilineTextAlignment(.center)
            Text("Cuando empiece a fluir, cada hora aparecerá aquí.")
                .font(.cauceBody(.caption, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, 20)
        .frame(maxWidth: .infinity)
        .frame(height: effectiveHeight)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Aún no hay consumo hoy. Cuando empiece a fluir, cada hora aparecerá aquí."))
    }

    // MARK: - Gestures

    private func dragGesture(metrics: ElCauceChartGeometry) -> some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { value in
                guard hasData, !points.isEmpty else { return }
                deselectTask?.cancel()
                let index = metrics.nearestIndex(atX: value.location.x, count: points.count)
                if selectedIndex != index {
                    selectedIndex = index
                    CauceHaptics.selection(enabled: hapticsEnabled)
                }
            }
            .onEnded { _ in
                scheduleDeselect()
            }
    }

    private func scheduleDeselect() {
        deselectTask?.cancel()
        deselectTask = Task { @MainActor in
            try? await Task<Never, Never>.sleep(nanoseconds: 1_800_000_000)
            guard !Task.isCancelled else { return }
            if reduceMotion {
                selectedIndex = nil
            } else {
                withAnimation(.easeOut(duration: 0.2)) {
                    selectedIndex = nil
                }
            }
        }
    }

    private func adjustSelection(_ direction: AccessibilityAdjustmentDirection) {
        guard hasData, !points.isEmpty else { return }
        deselectTask?.cancel()
        let count = points.count
        let next: Int
        if let current = selectedIndex {
            switch direction {
            case .increment:
                next = min(current + 1, count - 1)
            case .decrement:
                next = max(current - 1, 0)
            default:
                return
            }
        } else {
            next = latestNonZeroIndex()
        }
        if next != selectedIndex {
            selectedIndex = next
            CauceHaptics.selection(enabled: hapticsEnabled)
        }
    }

    // MARK: - Callout

    private func callout(for point: SeriesPoint, index: Int, metrics: ElCauceChartGeometry, totalWidth: CGFloat) -> some View {
        let width = min(max(calloutBaseWidth, 132), max(totalWidth - 4, 100))
        let selectedX = metrics.x(for: index, count: points.count)
        let onRightHalf = selectedX > metrics.plot.midX
        let xOffset: CGFloat = onRightHalf ? 2 : max(2, totalWidth - width - 2)

        return VStack(alignment: .leading, spacing: 5) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(hourLabel(for: point))
                    .font(.cauceRounded(.caption, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
                Spacer(minLength: 4)
                Text(CauceFormat.tokens(point.totalTokens))
                    .font(.cauceRounded(.subheadline, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
            }

            HomeHairline()

            VStack(alignment: .leading, spacing: 2) {
                ForEach(breakdownRows(for: point)) { row in
                    HStack(spacing: 5) {
                        Circle()
                            .fill(row.color)
                            .frame(width: 6, height: 6)
                        Text(row.label)
                            .font(.cauceBody(.caption2, weight: .medium))
                            .foregroundStyle(Color.cauceMuted)
                            .lineLimit(1)
                        Spacer(minLength: 3)
                        Text(CauceFormat.tokens(row.value))
                            .font(.cauceRounded(.caption2, weight: .semibold))
                            .monospacedDigit()
                            .foregroundStyle(Color.cauceInk)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    }
                }
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 8)
        .frame(width: width, alignment: .leading)
        .modifier(ElCauceCalloutGlass())
        .offset(x: xOffset, y: 2)
    }

    private func breakdownRows(for point: SeriesPoint) -> [ElCauceCalloutRow] {
        [
            ElCauceCalloutRow(id: "cache", label: "Caché", value: point.cacheReadTokens, color: .cauceTokenCache),
            ElCauceCalloutRow(id: "input", label: "Entrada", value: point.inputTokens, color: .cauceTokenInput),
            ElCauceCalloutRow(id: "output", label: "Salida", value: point.outputTokens, color: .cauceTokenOutput),
            ElCauceCalloutRow(id: "reasoning", label: "Razonamiento", value: point.reasoningTokens, color: .cauceTokenReasoning)
        ]
    }

    // MARK: - Accessibility text

    private var accessibilityValueText: String {
        guard hasData else { return "Sin consumo hoy." }
        if let selected = selectedIndex, selected >= 0, selected < points.count {
            let point = points[selected]
            return "\(hourLabel(for: point)): \(CauceFormat.tokens(point.totalTokens)) tokens. Caché \(CauceFormat.tokens(point.cacheReadTokens)), entrada \(CauceFormat.tokens(point.inputTokens)), salida \(CauceFormat.tokens(point.outputTokens)), razonamiento \(CauceFormat.tokens(point.reasoningTokens))."
        }

        let totals = points.map { chartTotal(for: $0) }
        var peakIndex = 0
        var peakValue: CGFloat = -1
        for (index, value) in totals.enumerated() where value > peakValue {
            peakValue = value
            peakIndex = index
        }
        let sum = totals.reduce(CGFloat(0), +)
        let cacheSum = points.reduce(CGFloat(0)) { partial, point in
            let value = point.cacheReadTokens
            return partial + ((value.isFinite && value > 0) ? CGFloat(value) : 0)
        }
        let cacheShare = sum > 0 ? Double(cacheSum / sum) : 0
        let peakPoint = points[peakIndex]
        return "Hoy: \(CauceFormat.tokens(Double(sum))) tokens. Hora pico \(hourLabel(for: peakPoint)) con \(CauceFormat.tokens(peakPoint.totalTokens)). \(CauceFormat.percent(cacheShare, decimals: 0)) en caché."
    }

    // MARK: - Canvas drawing

    private func draw(
        in context: inout GraphicsContext,
        size: CGSize,
        time: Double,
        reveal: CGFloat,
        selected: Int?
    ) {
        let metrics = ElCauceChartGeometry(size: size, axisFontSize: axisTextSize)
        let count = points.count
        guard count > 0, size.width > 1, size.height > 1 else { return }
        let plot = metrics.plot
        let kinds = ElCauceLayerKind.allCases

        // Collect layer values and cumulative boundaries.
        var layerValues = [[CGFloat]](repeating: [CGFloat](repeating: 0, count: count), count: kinds.count)
        var totals = [CGFloat](repeating: 0, count: count)
        for (layerIndex, kind) in kinds.enumerated() {
            for index in 0..<count {
                let raw = kind.value(in: points[index])
                let safe = (raw.isFinite && raw > 0) ? CGFloat(raw) : 0
                layerValues[layerIndex][index] = safe
                totals[index] += safe
            }
        }
        let maxTotal = totals.max() ?? 0
        guard maxTotal > 0 else { return }

        drawAxes(in: &context, metrics: metrics, maxValue: maxTotal)

        // Gentle undulation: scale every cumulative boundary at a given x by the same factor
        // so layer order and thickness remain valid.
        let timeValue = time.truncatingRemainder(dividingBy: 1_000)
        let amplitude: CGFloat = reduceMotion ? 0 : 0.012
        func undulation(at index: Double) -> CGFloat {
            guard amplitude > 0, count > 1 else { return 1 }
            let progress = index / Double(count - 1)
            let phase = progress * 2 * Double.pi * 1.15 - timeValue * 0.55 + 0.6
            return 1 + amplitude * CGFloat(sin(phase))
        }

        var cumulativeValues: [[CGFloat]] = [[CGFloat](repeating: 0, count: count)]
        var running = [CGFloat](repeating: 0, count: count)
        for layerIndex in 0..<kinds.count {
            var row = [CGFloat](repeating: 0, count: count)
            for index in 0..<count {
                running[index] += layerValues[layerIndex][index]
                row[index] = running[index]
            }
            cumulativeValues.append(row)
        }

        var boundaries: [[CGPoint]] = []
        boundaries.reserveCapacity(kinds.count + 1)
        for boundaryIndex in 0...kinds.count {
            var boundaryPoints: [CGPoint] = []
            boundaryPoints.reserveCapacity(count)
            for index in 0..<count {
                let x = metrics.x(for: index, count: count)
                let value = cumulativeValues[boundaryIndex][index] * undulation(at: Double(index))
                let ratio = max(0, min(1, value / maxTotal))
                let y = plot.maxY - ratio * plot.height
                boundaryPoints.append(CGPoint(x: x, y: y))
            }
            boundaries.append(boundaryPoints)
        }

        // Data layers are clipped to the reveal front.
        let revealFraction: CGFloat = max(0, min(1, reveal))
        let clipWidth: CGFloat = revealFraction <= 0 ? 0 : plot.minX + plot.width * revealFraction + 1
        if clipWidth > 0 {
            let clipRect = CGRect(x: 0, y: 0, width: clipWidth, height: size.height)
            context.drawLayer { layer in
                layer.clip(to: Path(clipRect))

                // Fills first, then bright boundary strokes on top so thin upper layers read.
                for (layerIndex, kind) in kinds.enumerated() {
                    let hasLayer = layerValues[layerIndex].contains { $0 > 0 }
                    guard hasLayer else { continue }
                    let area = stackedAreaPath(lower: boundaries[layerIndex], upper: boundaries[layerIndex + 1])
                    let color = kind.color
                    layer.fill(
                        area,
                        with: .linearGradient(
                            Gradient(colors: [color.opacity(0.92), color.opacity(0.58)]),
                            startPoint: CGPoint(x: plot.minX, y: plot.minY),
                            endPoint: CGPoint(x: plot.minX, y: plot.maxY)
                        )
                    )
                }
                for (layerIndex, kind) in kinds.enumerated() {
                    let hasLayer = layerValues[layerIndex].contains { $0 > 0 }
                    guard hasLayer else { continue }
                    let topLine = linePath(points: boundaries[layerIndex + 1])
                    layer.stroke(
                        topLine,
                        with: .color(kind.color.opacity(0.95)),
                        style: StrokeStyle(lineWidth: 1.7, lineCap: .round, lineJoin: .round)
                    )
                }
            }
        }

        // "Ahora" bead travels to the latest non-zero hour as the chart reveals, then rests.
        let latestIndex = latestNonZeroIndex()
        if reveal > 0.01 {
            let beadIndex = CGFloat(latestIndex) * min(1, max(0, reveal))
            let fraction = count > 1 ? beadIndex / CGFloat(count - 1) : 0
            let beadX = metrics.x(forFraction: fraction)
            let topBoundary = boundaries[kinds.count]
            let beadY = max(plot.minY - 2, monotoneValue(at: beadIndex, points: topBoundary))

            // Vertical hairline through "ahora".
            var hairline = Path()
            hairline.move(to: CGPoint(x: beadX, y: beadY))
            hairline.addLine(to: CGPoint(x: beadX, y: plot.maxY))
            context.stroke(
                hairline,
                with: .color(Color.cauceCoral.opacity(0.30)),
                style: StrokeStyle(lineWidth: 1, lineCap: .round)
            )

            // Breathing halo, static when Reduce Motion is on.
            let breath = reduceMotion ? 0.5 : (0.5 + 0.5 * sin(timeValue * 2.4))
            let haloRadius: CGFloat = 11 + 5 * CGFloat(breath)
            let haloRect = CGRect(
                x: beadX - haloRadius,
                y: beadY - haloRadius,
                width: haloRadius * 2,
                height: haloRadius * 2
            )
            context.fill(
                Path(ellipseIn: haloRect),
                with: .radialGradient(
                    Gradient(colors: [
                        Color.cauceCoral.opacity(0.46),
                        Color.cauceCoral.opacity(0.16),
                        Color.cauceCoral.opacity(0)
                    ]),
                    center: CGPoint(x: beadX, y: beadY),
                    startRadius: 0,
                    endRadius: haloRadius
                )
            )

            // Bead body with a contrasting rim.
            let beadRadius: CGFloat = 4.6
            let rimRect = CGRect(
                x: beadX - beadRadius - 1.2,
                y: beadY - beadRadius - 1.2,
                width: (beadRadius + 1.2) * 2,
                height: (beadRadius + 1.2) * 2
            )
            context.stroke(
                Path(ellipseIn: rimRect),
                with: .color(Color.cauceInk.opacity(0.35)),
                style: StrokeStyle(lineWidth: 1.1)
            )
            let beadRect = CGRect(
                x: beadX - beadRadius,
                y: beadY - beadRadius,
                width: beadRadius * 2,
                height: beadRadius * 2
            )
            context.fill(
                Path(ellipseIn: beadRect),
                with: .radialGradient(
                    Gradient(colors: [
                        Color(red: 1.0, green: 0.89, blue: 0.81),
                        Color(red: 1.0, green: 0.64, blue: 0.48),
                        Color.cauceCoral,
                        Color(red: 0.83, green: 0.24, blue: 0.13)
                    ]),
                    center: CGPoint(x: beadX - beadRadius * 0.28, y: beadY - beadRadius * 0.30),
                    startRadius: 0,
                    endRadius: beadRadius * 1.5
                )
            )
            let glintRect = CGRect(
                x: beadX - beadRadius * 0.5,
                y: beadY - beadRadius * 0.56,
                width: beadRadius * 0.58,
                height: beadRadius * 0.4
            )
            context.fill(Path(ellipseIn: glintRect), with: .color(Color.white.opacity(0.6)))

            // Tiny "ahora" label fades in above the bead once the reveal is underway.
            if reveal > 0.55 {
                let alpha: Double = min(1, max(0, Double(reveal - 0.55) / 0.35))
                let labelSize = max(9, axisTextSize - 1)
                let labelX = min(max(beadX, plot.minX + 18), plot.maxX - 18)
                let labelY = max(2, beadY - labelSize - 8)
                drawLabel(
                    "ahora",
                    at: CGPoint(x: labelX, y: labelY),
                    anchor: .top,
                    font: .system(size: labelSize, weight: .semibold, design: .rounded),
                    color: Color.cauceCoral.opacity(0.95 * alpha),
                    in: &context
                )
            }
        }

        // Scrubbed hour: bright hairline and emphasized dots on every non-empty layer.
        if let selected, selected >= 0, selected < count {
            let selectedX = metrics.x(for: selected, count: count)
            var selectionLine = Path()
            selectionLine.move(to: CGPoint(x: selectedX, y: plot.minY))
            selectionLine.addLine(to: CGPoint(x: selectedX, y: plot.maxY))
            context.stroke(
                selectionLine,
                with: .color(Color.cauceInk.opacity(0.55)),
                style: StrokeStyle(lineWidth: 1.25, lineCap: .round)
            )
            for (layerIndex, kind) in kinds.enumerated() where layerValues[layerIndex][selected] > 0 {
                let y = boundaries[layerIndex + 1][selected].y
                let radius: CGFloat = 4.2
                let dotRect = CGRect(
                    x: selectedX - radius,
                    y: y - radius,
                    width: radius * 2,
                    height: radius * 2
                )
                let dotPath = Path(ellipseIn: dotRect)
                context.fill(dotPath, with: .color(kind.color))
                context.stroke(
                    dotPath,
                    with: .color(Color.cauceInk.opacity(0.8)),
                    style: StrokeStyle(lineWidth: 1.2)
                )
            }
        }
    }

    private func drawAxes(in context: inout GraphicsContext, metrics: ElCauceChartGeometry, maxValue: CGFloat) {
        let plot = metrics.plot
        let labelFont = Font.system(size: axisTextSize, weight: .medium, design: .rounded)
        let labelColor = Color.cauceMuted

        // Horizontal gridlines + y labels: 0, mid, max.
        let rows: [(fraction: CGFloat, text: String)] = [
            (fraction: 0, text: "0"),
            (fraction: 0.5, text: CauceFormat.tokens(Double(maxValue / 2))),
            (fraction: 1, text: CauceFormat.tokens(Double(maxValue)))
        ]
        for row in rows {
            let y = plot.maxY - plot.height * row.fraction
            var line = Path()
            line.move(to: CGPoint(x: plot.minX, y: y))
            line.addLine(to: CGPoint(x: plot.maxX, y: y))
            let style: StrokeStyle
            if row.fraction == 0.5 {
                style = StrokeStyle(lineWidth: 0.75, dash: [3, 3])
            } else {
                style = StrokeStyle(lineWidth: row.fraction == 0 ? 1 : 0.75)
            }
            context.stroke(line, with: .color(Color.cauceLine), style: style)
            drawLabel(
                row.text,
                at: CGPoint(x: plot.minX - 6, y: y),
                anchor: .trailing,
                font: labelFont,
                color: labelColor,
                in: &context
            )
        }

        // X labels: 00, 06, 12, 18 and the closing 24 for hourly series.
        let count = points.count
        let labelY = plot.maxY + 7
        if count == 1 {
            drawLabel(
                axisLabel(for: 0),
                at: CGPoint(x: plot.midX, y: labelY),
                anchor: .top,
                font: labelFont,
                color: labelColor,
                in: &context
            )
            return
        }
        if series.isHourly && count == 24 {
            for hour in [0, 6, 12, 18] {
                let x = metrics.x(for: hour, count: count)
                let anchor: UnitPoint = hour == 0 ? .topLeading : .top
                drawLabel(
                    String(format: "%02d", hour),
                    at: CGPoint(x: x, y: labelY),
                    anchor: anchor,
                    font: labelFont,
                    color: labelColor,
                    in: &context
                )
            }
            drawLabel(
                "24",
                at: CGPoint(x: plot.maxX, y: labelY),
                anchor: .topTrailing,
                font: labelFont,
                color: labelColor,
                in: &context
            )
        } else {
            drawLabel(
                axisLabel(for: 0),
                at: CGPoint(x: plot.minX, y: labelY),
                anchor: .topLeading,
                font: labelFont,
                color: labelColor,
                in: &context
            )
            drawLabel(
                axisLabel(for: count - 1),
                at: CGPoint(x: plot.maxX, y: labelY),
                anchor: .topTrailing,
                font: labelFont,
                color: labelColor,
                in: &context
            )
        }
    }

    private func drawLabel(
        _ text: String,
        at point: CGPoint,
        anchor: UnitPoint,
        font: Font,
        color: Color,
        in context: inout GraphicsContext
    ) {
        let resolved = context.resolve(
            Text(text)
                .font(font)
                .foregroundStyle(color)
        )
        context.draw(resolved, at: point, anchor: anchor)
    }

    // MARK: - Data helpers

    private func chartTotal(for point: SeriesPoint) -> CGFloat {
        let values = [
            point.cacheReadTokens,
            point.cacheWriteTokens,
            point.inputTokens,
            point.reasoningTokens,
            point.outputTokens
        ]
        var sum: CGFloat = 0
        for value in values where value.isFinite && value > 0 {
            sum += CGFloat(value)
        }
        return sum
    }

    private func latestNonZeroIndex() -> Int {
        var result = 0
        for (index, point) in points.enumerated() where chartTotal(for: point) > 0 {
            result = index
        }
        return points.isEmpty ? 0 : min(result, points.count - 1)
    }

    private func hourLabel(for point: SeriesPoint) -> String {
        let trimmed = point.label.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty { return trimmed }
        if series.isHourly { return CauceFormat.time(point.t) }
        return CauceFormat.shortDate(point.t)
    }

    private func axisLabel(for index: Int) -> String {
        guard index >= 0, index < points.count else { return "" }
        let point = points[index]
        if series.isHourly {
            let trimmed = point.label.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.count >= 2 { return String(trimmed.prefix(2)) }
            return String(format: "%02d", index)
        }
        let trimmed = point.label.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? CauceFormat.shortDate(point.t) : trimmed
    }

    // MARK: - Curve math (monotone cubic, uniform x spacing)

    private func softSpring(_ progress: Double) -> CGFloat {
        let p = max(0, min(1, progress))
        if p <= 0 { return 0 }
        if p >= 1 { return 1 }
        let value = 1 - exp(-8 * p) * cos(3 * p)
        return CGFloat(value)
    }

    /// Per-step tangents (dy per uniform index step) that keep the cubic interpolation monotone.
    private func monotoneTangents(for points: [CGPoint]) -> [CGFloat] {
        let count = points.count
        guard count > 1 else { return count == 1 ? [0] : [] }
        var deltas = [CGFloat](repeating: 0, count: count - 1)
        for index in 0..<(count - 1) {
            deltas[index] = points[index + 1].y - points[index].y
        }
        var tangents = [CGFloat](repeating: 0, count: count)
        tangents[0] = deltas[0]
        tangents[count - 1] = deltas[count - 2]
        if count > 2 {
            for index in 1..<(count - 1) {
                let previous = deltas[index - 1]
                let next = deltas[index]
                if previous * next <= 0 {
                    tangents[index] = 0
                } else {
                    tangents[index] = (previous + next) / 2
                }
            }
        }
        // Fritsch–Carlson limiter.
        for index in 0..<(count - 1) {
            let delta = deltas[index]
            if delta == 0 {
                tangents[index] = 0
                tangents[index + 1] = 0
            } else {
                let alpha = tangents[index] / delta
                let beta = tangents[index + 1] / delta
                let sumSquares = alpha * alpha + beta * beta
                if sumSquares > 9 {
                    let tau = 3 / sumSquares.squareRoot()
                    tangents[index] = tau * alpha * delta
                    tangents[index + 1] = tau * beta * delta
                }
            }
        }
        return tangents
    }

    /// Appends a monotone cubic curve through the points, starting at the path's current point.
    private func appendMonotoneCurve(points: [CGPoint], to path: inout Path) {
        let count = points.count
        guard count > 1 else { return }
        let tangents = monotoneTangents(for: points)
        let step = (points[count - 1].x - points[0].x) / CGFloat(count - 1)
        for index in 0..<(count - 1) {
            let start = points[index]
            let end = points[index + 1]
            let control1 = CGPoint(x: start.x + step / 3, y: start.y + tangents[index] / 3)
            let control2 = CGPoint(x: end.x - step / 3, y: end.y - tangents[index + 1] / 3)
            path.addCurve(to: end, control1: control1, control2: control2)
        }
    }

    private func linePath(points: [CGPoint]) -> Path {
        var path = Path()
        guard let first = points.first else { return path }
        path.move(to: first)
        appendMonotoneCurve(points: points, to: &path)
        return path
    }

    private func stackedAreaPath(lower: [CGPoint], upper: [CGPoint]) -> Path {
        var path = Path()
        guard let start = upper.first, let lowerEnd = lower.last else { return path }
        path.move(to: start)
        appendMonotoneCurve(points: upper, to: &path)
        path.addLine(to: lowerEnd)
        appendMonotoneCurve(points: Array(lower.reversed()), to: &path)
        path.closeSubpath()
        return path
    }

    /// Evaluates the monotone cubic at a fractional index.
    private func monotoneValue(at position: CGFloat, points: [CGPoint]) -> CGFloat {
        let count = points.count
        guard count > 0 else { return 0 }
        guard count > 1 else { return points[0].y }
        let clamped = max(0, min(CGFloat(count - 1), position))
        let lowerIndex = min(Int(floor(clamped)), count - 2)
        let local = clamped - CGFloat(lowerIndex)
        let tangents = monotoneTangents(for: points)
        let y0 = points[lowerIndex].y
        let y1 = points[lowerIndex + 1].y
        let m0 = tangents[lowerIndex]
        let m1 = tangents[lowerIndex + 1]
        let t2 = local * local
        let t3 = t2 * local
        let h00 = 2 * t3 - 3 * t2 + 1
        let h10 = t3 - 2 * t2 + local
        let h01 = -2 * t3 + 3 * t2
        let h11 = t3 - t2
        return h00 * y0 + h10 * m0 + h01 * y1 + h11 * m1
    }
}

// MARK: - Geometry

private struct ElCauceChartGeometry {
    let size: CGSize
    let axisFontSize: CGFloat

    var leftGutter: CGFloat { max(40, axisFontSize * 4.1) }
    var rightGutter: CGFloat { 10 }
    var topGutter: CGFloat { max(24, axisFontSize * 2.1) }
    var bottomGutter: CGFloat { max(22, axisFontSize * 2.0) }

    var plot: CGRect {
        let width = max(size.width - leftGutter - rightGutter, 1)
        let height = max(size.height - topGutter - bottomGutter, 1)
        return CGRect(x: leftGutter, y: topGutter, width: width, height: height)
    }

    func x(for index: Int, count: Int) -> CGFloat {
        let plot = self.plot
        guard count > 1 else { return plot.midX }
        let clamped = max(0, min(index, count - 1))
        return plot.minX + CGFloat(clamped) / CGFloat(count - 1) * plot.width
    }

    func x(forFraction fraction: CGFloat) -> CGFloat {
        let plot = self.plot
        return plot.minX + max(0, min(fraction, 1)) * plot.width
    }

    func nearestIndex(atX x: CGFloat, count: Int) -> Int {
        guard count > 1 else { return 0 }
        let plot = self.plot
        let fraction = (x - plot.minX) / plot.width
        let raw = Int((fraction * CGFloat(count - 1)).rounded())
        return max(0, min(raw, count - 1))
    }
}

// MARK: - Layers

private enum ElCauceLayerKind: Int, CaseIterable, Identifiable {
    case cacheRead
    case cacheWrite
    case input
    case reasoning
    case output

    var id: Int { rawValue }

    var color: Color {
        switch self {
        case .cacheRead: return .cauceTokenCache
        case .cacheWrite: return .cauceTokenCacheWrite
        case .input: return .cauceTokenInput
        case .reasoning: return .cauceTokenReasoning
        case .output: return .cauceTokenOutput
        }
    }

    func value(in point: SeriesPoint) -> Double {
        switch self {
        case .cacheRead: return point.cacheReadTokens
        case .cacheWrite: return point.cacheWriteTokens
        case .input: return point.inputTokens
        case .reasoning: return point.reasoningTokens
        case .output: return point.outputTokens
        }
    }
}

// MARK: - Callout supporting types

private struct ElCauceCalloutRow: Identifiable {
    let id: String
    let label: String
    let value: Double
    let color: Color
}

private struct ElCauceCalloutGlass: ViewModifier {
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    @ViewBuilder
    func body(content: Content) -> some View {
        if reduceTransparency {
            content
                .background(
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .fill(Color.cauceGlassFill)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .strokeBorder(Color.cauceLine, lineWidth: 0.75)
                )
                .shadow(color: Color.black.opacity(0.22), radius: 16, x: 0, y: 8)
        } else {
            content
                .glassEffect(.regular.tint(Color.cauceGlassTint), in: .rect(cornerRadius: 16))
                .shadow(color: Color.black.opacity(0.22), radius: 16, x: 0, y: 8)
        }
    }
}
