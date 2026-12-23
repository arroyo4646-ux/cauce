import SwiftUI

/// Per-step stacked bar chart for "Pulso de la sesión".
///
/// - Bars stack cache read (teal, base), input (aqua), reasoning (amber), output (coral)
///   and cache write (sky, top). Bar heights are proportional to each step's total tokens.
/// - 1–4 steps render as a centered cluster (bars max 26 pt wide); more steps fill the width
///   in equal slots and thin out automatically for long sessions.
/// - Tap or drag to select the nearest step; the selected bar keeps full colour and gets a
///   column scrim + ink outline while the rest dim. Haptics follow the user's preference.
/// - VoiceOver reads a summary and exposes an adjustable action to step through the steps.
/// - Bars grow in once on appear; with Reduce Motion they are drawn in their final state.
@MainActor
struct StepPulseChart: View {
    let steps: [Step]
    @Binding var selectedIndex: Int?
    var hapticsEnabled: Bool = true

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var progress: Double = 0

    private static let chartHeight: CGFloat = 176

    var body: some View {
        GeometryReader { proxy in
            let size = CGSize(width: max(proxy.size.width, 1), height: max(proxy.size.height, 1))
            let layout = StepPulseLayout(count: steps.count, size: size)

            StepPulseCanvas(
                steps: steps,
                selectedIndex: validatedSelection,
                layout: layout,
                progress: reduceMotion ? 1 : progress
            )
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { value in
                        handleDrag(atX: value.location.x, layout: layout)
                    }
            )
        }
        .frame(height: Self.chartHeight)
        .onAppear {
            if reduceMotion {
                progress = 1
            } else {
                progress = 0
                withAnimation(.cauceSpring.delay(0.12)) {
                    progress = 1
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityLabelText))
        .accessibilityValue(Text(accessibilityValueText))
        .accessibilityHint(Text("Desliza hacia arriba o hacia abajo para cambiar de paso"))
        .accessibilityAdjustableAction { direction in
            adjust(direction)
        }
    }

    // MARK: - Selection

    private var validatedSelection: Int? {
        guard let selectedIndex, steps.indices.contains(selectedIndex) else { return nil }
        return selectedIndex
    }

    private var tallestIndex: Int? {
        guard !steps.isEmpty else { return nil }
        var best = 0
        var bestTokens = steps[0].totalTokens
        for (index, step) in steps.enumerated() where step.totalTokens > bestTokens {
            best = index
            bestTokens = step.totalTokens
        }
        return best
    }

    private func handleDrag(atX x: CGFloat, layout: StepPulseLayout) {
        guard let index = layout.index(atX: x), steps.indices.contains(index) else { return }
        guard selectedIndex != index else { return }
        selectedIndex = index
        CauceHaptics.selection(enabled: hapticsEnabled)
    }

    private func adjust(_ direction: AccessibilityAdjustmentDirection) {
        guard !steps.isEmpty else { return }
        let current = validatedSelection ?? tallestIndex ?? 0
        let next: Int
        switch direction {
        case .increment:
            next = min(current + 1, steps.count - 1)
        case .decrement:
            next = max(current - 1, 0)
        default:
            next = current
        }
        if next != current || selectedIndex != next {
            selectedIndex = next
            CauceHaptics.selection(enabled: hapticsEnabled)
        }
    }

    // MARK: - Accessibility

    private var accessibilityLabelText: String {
        guard !steps.isEmpty else { return "Pulso de la sesión: sin pasos" }
        let count = steps.count
        let noun = count == 1 ? "paso" : "pasos"
        if let tallestIndex {
            let tokens = CauceFormat.tokens(steps[tallestIndex].totalTokens)
            return "Pulso de la sesión: \(count) \(noun). El paso con más tokens es el \(tallestIndex + 1), con \(tokens) tokens."
        }
        return "Pulso de la sesión: \(count) \(noun)."
    }

    private var accessibilityValueText: String {
        guard let index = validatedSelection, steps.indices.contains(index) else {
            return "Sin paso seleccionado"
        }
        let step = steps[index]
        return "Paso \(index + 1) de \(steps.count), \(CauceFormat.time(step.at)), \(CauceFormat.tokens(step.totalTokens)) tokens, \(SessionStepVisual.finishLabel(step.finish))"
    }
}

// MARK: - Bar geometry

private struct StepPulseLayout {
    let count: Int
    let plot: CGRect
    let barWidth: CGFloat
    let spacing: CGFloat
    let centered: Bool

    init(count: Int, size: CGSize) {
        let safeCount = max(count, 0)
        self.count = safeCount

        let top: CGFloat = 14
        let bottom: CGFloat = 24
        let side: CGFloat = 2
        let plotWidth = max(size.width - side * 2, 1)
        let plotHeight = max(size.height - top - bottom, 12)
        let plot = CGRect(x: side, y: top, width: plotWidth, height: plotHeight)
        self.plot = plot

        if safeCount <= 0 {
            self.barWidth = 0
            self.spacing = 0
            self.centered = false
        } else if safeCount <= 4 {
            // Centered cluster: bars up to 26 pt wide with a comfortable gap.
            let width = min(26, max(10, plotWidth / CGFloat(safeCount * 2)))
            let availableGap = safeCount > 1
                ? (plotWidth - CGFloat(safeCount) * width) / CGFloat(safeCount - 1)
                : 0
            let gap = safeCount > 1 ? max(6, min(14, availableGap)) : 0
            self.barWidth = width
            self.spacing = width + gap
            self.centered = true
        } else {
            // Slot per step; bars thin out as the session grows (even at 200 steps).
            let slot = plotWidth / CGFloat(safeCount)
            let minimumWidth = min(2, slot * 0.8)
            let width = min(max(slot * 0.62, minimumWidth), 22)
            self.barWidth = width
            self.spacing = slot
            self.centered = false
        }
    }

    func centerX(at index: Int) -> CGFloat {
        guard count > 0 else { return plot.midX }
        if centered {
            let start = plot.midX - spacing * CGFloat(count - 1) / 2
            return start + spacing * CGFloat(index)
        }
        let slot = plot.width / CGFloat(count)
        return plot.minX + slot * (CGFloat(index) + 0.5)
    }

    func index(atX x: CGFloat) -> Int? {
        guard count > 0, x.isFinite else { return nil }
        if centered {
            let start = plot.midX - spacing * CGFloat(count - 1) / 2
            guard spacing > 0 else { return 0 }
            let raw = ((x - start) / spacing).rounded()
            let index = Int(max(min(raw, CGFloat(count - 1)), 0))
            return index
        }
        let normalized = (x - plot.minX) / max(plot.width, 1)
        let raw = Int((normalized * CGFloat(count)).rounded(.down))
        return min(max(raw, 0), count - 1)
    }
}

// MARK: - Canvas

/// Animatable Canvas: only `progress` interpolates, so bars grow from the baseline once.
private struct StepPulseCanvas: View, Animatable {
    let steps: [Step]
    let selectedIndex: Int?
    let layout: StepPulseLayout
    var progress: Double

    var animatableData: Double {
        get { progress }
        set { progress = newValue }
    }

    var body: some View {
        Canvas { context, size in
            draw(context: &context, size: size)
        }
    }

    private func draw(context: inout GraphicsContext, size: CGSize) {
        let plot = layout.plot
        let count = steps.count
        guard count > 0 else { return }
        let clampedProgress = max(0.0, min(progress, 1.0))

        // Baseline.
        var baseline = Path()
        baseline.move(to: CGPoint(x: plot.minX, y: plot.maxY))
        baseline.addLine(to: CGPoint(x: plot.maxX, y: plot.maxY))
        context.stroke(baseline, with: .color(Color.cauceLine), lineWidth: 0.75)

        // Selection scrim behind the selected bar (kept within the slot for dense sessions).
        let selected = selectedIndex.flatMap { steps.indices.contains($0) ? $0 : nil }
        let gutter = layout.centered ? 14 : min(5, max(layout.spacing - layout.barWidth, 0))
        let columnWidth = layout.barWidth + gutter
        if let selected {
            let cx = layout.centerX(at: selected)
            let column = CGRect(
                x: cx - columnWidth / 2,
                y: plot.minY - 4,
                width: columnWidth,
                height: plot.height + 8
            )
            let columnPath = Path(roundedRect: column, cornerRadius: min(columnWidth / 2, 7))
            context.fill(columnPath, with: .color(Color.cauceInk.opacity(0.07)))
        }

        // Bars.
        let maxTokens = steps.reduce(0.0) { max($0, max($1.totalTokens, 0)) }
        let scale = maxTokens > 0 ? plot.height / CGFloat(maxTokens) : 0
        let radius = min(layout.barWidth / 2, 5)

        for (index, step) in steps.enumerated() {
            let total = max(step.totalTokens, 0)
            guard total > 0, scale > 0 else { continue }
            let barHeight = max(
                CGFloat(total) * scale * CGFloat(clampedProgress),
                1.5 * CGFloat(clampedProgress)
            )
            guard barHeight > 0.05 else { continue }
            let cx = layout.centerX(at: index)
            let barRect = CGRect(
                x: cx - layout.barWidth / 2,
                y: plot.maxY - barHeight,
                width: layout.barWidth,
                height: barHeight
            )
            let barPath = Path(roundedRect: barRect, cornerRadius: radius)
            let dimmed = selected != nil && selected != index
            let opacity: Double = dimmed ? 0.42 : 1.0

            context.drawLayer { layer in
                layer.clip(to: barPath)
                var cursorY = barRect.maxY
                let segments: [(tokens: Double, color: Color)] = [
                    (step.cacheReadTokens, .cauceTokenCache),
                    (step.inputTokens, .cauceTokenInput),
                    (step.reasoningTokens, .cauceTokenReasoning),
                    (step.outputTokens, .cauceTokenOutput),
                    (step.cacheWriteTokens, .cauceTokenCacheWrite)
                ]
                for segment in segments {
                    let tokens = max(segment.tokens, 0)
                    guard tokens > 0 else { continue }
                    let segmentHeight = barHeight * CGFloat(tokens / total)
                    let rect = CGRect(
                        x: barRect.minX,
                        y: cursorY - segmentHeight,
                        width: barRect.width,
                        height: segmentHeight + 0.35
                    )
                    layer.fill(Path(rect), with: .color(segment.color.opacity(opacity)))
                    cursorY -= segmentHeight
                }
            }

            if selected == index {
                context.stroke(barPath, with: .color(Color.cauceInk.opacity(0.62)), lineWidth: 1.2)
            }
        }

        // Time labels under the plot.
        let labelFont = Font.system(size: 11, weight: .medium, design: .rounded)
        let labelColor = Color.cauceMuted
        if count <= 4 {
            for (index, step) in steps.enumerated() {
                let label = Text(CauceFormat.time(step.at))
                    .font(labelFont)
                    .foregroundStyle(labelColor)
                context.draw(
                    label,
                    at: CGPoint(x: layout.centerX(at: index), y: plot.maxY + 6),
                    anchor: .top
                )
            }
        } else if let first = steps.first, let last = steps.last {
            let firstLabel = Text(CauceFormat.time(first.at))
                .font(labelFont)
                .foregroundStyle(labelColor)
            let lastLabel = Text(CauceFormat.time(last.at))
                .font(labelFont)
                .foregroundStyle(labelColor)
            context.draw(
                firstLabel,
                at: CGPoint(x: plot.minX + 2, y: plot.maxY + 6),
                anchor: .topLeading
            )
            context.draw(
                lastLabel,
                at: CGPoint(x: plot.maxX - 2, y: plot.maxY + 6),
                anchor: .topTrailing
            )
        }
    }
}
