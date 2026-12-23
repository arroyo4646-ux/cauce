import Foundation
import SwiftUI

/// Normalised 7 × 24 matrix (Monday-first, 168 entries) plus its maximum and earliest peak cell.
struct InsightsHeatData {
    let cells: [HeatCell]
    let maxTokens: Double
    let peak: HeatCell?

    init(heatmap: [HeatCell]) {
        var normalized = (0..<168).map { index in
            HeatCell(weekday: index / 24, hour: index % 24, totalTokens: 0, steps: 0)
        }
        for cell in heatmap {
            guard cell.weekday >= 0, cell.weekday < 7, cell.hour >= 0, cell.hour < 24 else { continue }
            let safeTokens = cell.totalTokens.isFinite ? max(0, cell.totalTokens) : 0
            normalized[cell.weekday * 24 + cell.hour] = HeatCell(
                weekday: cell.weekday,
                hour: cell.hour,
                totalTokens: safeTokens,
                steps: max(0, cell.steps)
            )
        }
        var maxValue = 0.0
        var peakCell: HeatCell?
        for cell in normalized where cell.totalTokens > maxValue {
            maxValue = cell.totalTokens
            peakCell = cell
        }
        self.cells = normalized
        self.maxTokens = maxValue
        self.peak = peakCell
    }

    func cell(id: String?) -> HeatCell? {
        guard let id else { return nil }
        return cells.first { $0.id == id }
    }
}

/// "Mapa de calor" glass panel: 7 rows (Lun–Dom) × 24 columns with a drag-to-inspect caption.
struct InsightsHeatmapPanel: View {
    let snapshot: Snapshot
    @Binding var selectedCellID: String?
    let hapticsEnabled: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorScheme) private var colorScheme
    @State private var reveal: Double = 0
    @State private var revealKey: SnapshotRange? = nil

    var body: some View {
        let data = InsightsHeatData(heatmap: snapshot.heatmap)
        let selected = data.cell(id: selectedCellID) ?? data.peak
        VStack(alignment: .leading, spacing: 12) {
            InsightsPanelHeader(title: "Mapa de calor", subtitle: "Tus horas, día a día")
            InsightsHeatGrid(
                cells: data.cells,
                maxTokens: data.maxTokens,
                peakID: data.peak?.id,
                hapticsEnabled: hapticsEnabled,
                scheme: colorScheme,
                reveal: reduceMotion ? 1 : reveal,
                selectedCellID: $selectedCellID
            )
            .frame(maxWidth: 360, alignment: .leading)
            caption(selected: selected, isPeak: selectedCellID == nil)
            legend
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
        .onAppear {
            animateRevealIfNeeded(for: snapshot.range.key)
        }
        .onChange(of: snapshot.range.key) { _, newKey in
            animateRevealIfNeeded(for: newKey)
        }
    }

    // MARK: Caption

    private func caption(selected: HeatCell?, isPeak: Bool) -> some View {
        let text = captionText(selected: selected, isPeak: isPeak)
        return Text(text)
            .font(.cauceRounded(.footnote, weight: .medium))
            .monospacedDigit()
            .foregroundStyle(selected == nil ? Color.cauceMuted : Color.cauceInk)
            .fixedSize(horizontal: false, vertical: true)
            .contentTransition(.numericText(value: selected?.totalTokens ?? 0))
            .animation(.cauceSoft, value: selectedCellID)
            .accessibilityLabel(Text(text))
    }

    private func captionText(selected: HeatCell?, isPeak: Bool) -> String {
        guard let selected else {
            return "Sin actividad por hora en este periodo"
        }
        let prefix = isPeak ? "Pico · " : ""
        let stepsText = selected.steps == 1 ? "1 paso" : "\(selected.steps) pasos"
        return "\(prefix)\(InsightsFormat.weekdayShortName(selected.weekday)) · \(InsightsFormat.hourLabel(selected.hour)) · \(CauceFormat.tokens(selected.totalTokens)) tokens · \(stepsText)"
    }

    // MARK: Legend

    private var legend: some View {
        HStack(spacing: 6) {
            Text("Menos")
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
            HStack(spacing: 3) {
                RoundedRectangle(cornerRadius: 2, style: .continuous)
                    .fill(Color.cauceInk.opacity(0.06))
                    .frame(width: 10, height: 10)
                ForEach([0.12, 0.34, 0.55, 0.78, 0.96], id: \.self) { value in
                    RoundedRectangle(cornerRadius: 2, style: .continuous)
                        .fill(InsightsFormat.heatColor(normalized: value, scheme: colorScheme, alpha: 0.30 + 0.70 * value))
                        .frame(width: 10, height: 10)
                }
            }
            Text("Más")
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
            Spacer(minLength: 0)
        }
        .accessibilityHidden(true)
    }

    // MARK: Sweep animation

    private func animateRevealIfNeeded(for key: SnapshotRange) {
        guard revealKey != key else { return }
        revealKey = key
        if reduceMotion {
            reveal = 1
            return
        }
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            reveal = 0
        }
        withAnimation(.easeOut(duration: 0.7)) {
            reveal = 1
        }
    }
}

// MARK: - Grid

/// 7 × 24 grid drawn in a Canvas with a one-shot diagonal reveal sweep and drag inspection.
private struct InsightsHeatGrid: View, Animatable {
    let cells: [HeatCell]
    let maxTokens: Double
    let peakID: String?
    let hapticsEnabled: Bool
    let scheme: ColorScheme
    var reveal: Double
    @Binding var selectedCellID: String?

    var animatableData: Double {
        get { reveal }
        set { reveal = newValue }
    }

    var body: some View {
        GeometryReader { proxy in
            let gridWidth = InsideGrid.width(for: proxy.size.width)
            let cell = gridWidth / 28.6
            let gap = cell * 0.2
            let gridHeight = cell * 8.2
            let labelWidth: CGFloat = 26
            let labelGap: CGFloat = 6
            let pitch = cell + gap
            VStack(alignment: .leading, spacing: 4) {
                hourLabels(gridWidth: gridWidth, cell: cell, gap: gap)
                    .padding(.leading, labelWidth + labelGap)
                HStack(alignment: .top, spacing: labelGap) {
                    ZStack(alignment: .topLeading) {
                        ForEach(0..<7, id: \.self) { row in
                            Text(InsightsFormat.weekdayNarrowName(row))
                                .font(.system(size: 11, weight: .semibold, design: .rounded))
                                .foregroundStyle(Color.cauceMuted)
                                .fixedSize()
                                .position(x: labelWidth / 2, y: CGFloat(row) * pitch + cell / 2)
                        }
                    }
                    .frame(width: labelWidth, height: gridHeight)
                    .accessibilityHidden(true)

                    Canvas { context, size in
                        drawGrid(
                            in: &context,
                            size: size,
                            cell: cell,
                            gap: gap,
                            progress: max(0, min(1, reveal))
                        )
                    }
                    .frame(width: gridWidth, height: gridHeight)
                    .contentShape(Rectangle())
                    .gesture(
                        DragGesture(minimumDistance: 0)
                            .onChanged { value in
                                inspect(at: value.location, cell: cell, gap: gap)
                            }
                    )
                }
            }
        }
        .frame(height: 118)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityLabel))
        .accessibilityValue(Text(accessibilityValue))
        .accessibilityHint(Text("Arrastra sobre la cuadrícula para inspeccionar una hora. Con gestos de ajuste cambias de hora; acciones con nombre cambian de día."))
        .accessibilityAdjustableAction { direction in
            adjustHour(direction)
        }
        .accessibilityAction(named: Text("Día siguiente")) {
            shiftDay(1)
        }
        .accessibilityAction(named: Text("Día anterior")) {
            shiftDay(-1)
        }
    }

    private func hourLabels(gridWidth: CGFloat, cell: CGFloat, gap: CGFloat) -> some View {
        let pitch = cell + gap
        return ZStack(alignment: .topLeading) {
            ForEach([0, 6, 12, 18], id: \.self) { hour in
                let centerX = CGFloat(hour) * pitch + cell / 2
                let x = min(max(centerX, 11), max(11, gridWidth - 11))
                Text(String(format: "%02d", hour))
                    .font(.system(size: 11, weight: .medium, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize()
                    .position(x: x, y: 8)
            }
        }
        .frame(width: gridWidth, height: 16)
        .accessibilityHidden(true)
    }

    // MARK: Drawing

    private func drawGrid(
        in context: inout GraphicsContext,
        size: CGSize,
        cell: CGFloat,
        gap: CGFloat,
        progress: Double
    ) {
        let pitch = cell + gap
        let radius = min(3, cell * 0.3)
        for row in 0..<7 {
            for col in 0..<24 {
                let index = row * 24 + col
                guard index < cells.count else { continue }
                let entry = cells[index]
                let tokens = max(0, entry.totalTokens)
                let diagonal = (Double(col) / 24.0) * 0.82 + (Double(row) / 7.0) * 0.18
                let local = max(0, min(1, (progress * 1.22 - diagonal) / 0.22))
                if local <= 0.001 { continue }
                let baseRect = CGRect(
                    x: CGFloat(col) * pitch,
                    y: CGFloat(row) * pitch,
                    width: cell,
                    height: cell
                )
                let scale = CGFloat(0.55 + 0.45 * local)
                let rect = baseRect.insetBy(dx: cell * (1 - scale) / 2, dy: cell * (1 - scale) / 2)
                let path = Path(roundedRect: rect, cornerRadius: radius, style: .continuous)
                if tokens <= 0 || maxTokens <= 0 {
                    context.fill(path, with: .color(Color.cauceInk.opacity(0.06 * local)))
                } else {
                    let raw = min(1, tokens / maxTokens)
                    let shaped = min(1, pow(raw, 0.6))
                    let alpha = (0.30 + 0.70 * shaped) * local
                    let color = InsightsFormat.heatColor(normalized: shaped, scheme: scheme, alpha: alpha)
                    context.fill(path, with: .color(color))
                }
            }
        }
        guard progress >= 0.995, let current = currentCell, let index = cells.firstIndex(where: { $0.id == current.id }) else {
            return
        }
        let row = index / 24
        let col = index % 24
        let rect = CGRect(
            x: CGFloat(col) * pitch,
            y: CGFloat(row) * pitch,
            width: cell,
            height: cell
        ).insetBy(dx: 0.9, dy: 0.9)
        let ring = Path(roundedRect: rect, cornerRadius: max(1.5, radius - 0.6), style: .continuous)
        context.stroke(
            ring,
            with: .color(Color.cauceInk.opacity(0.9)),
            style: StrokeStyle(lineWidth: 1.5, lineJoin: .round)
        )
    }

    // MARK: Selection

    private var currentID: String? { selectedCellID ?? peakID }

    private var currentCell: HeatCell? {
        guard let id = currentID else { return nil }
        return cells.first { $0.id == id }
    }

    private func inspect(at location: CGPoint, cell: CGFloat, gap: CGFloat) {
        let pitch = cell + gap
        guard pitch > 0 else { return }
        let col = max(0, min(23, Int((location.x / pitch).rounded(.down))))
        let row = max(0, min(6, Int((location.y / pitch).rounded(.down))))
        select(weekday: row, hour: col)
    }

    private func select(weekday: Int, hour: Int) {
        let id = "\(weekday)-\(hour)"
        guard id != currentID else { return }
        selectedCellID = id
        CauceHaptics.selection(enabled: hapticsEnabled)
    }

    private func adjustHour(_ direction: AccessibilityAdjustmentDirection) {
        guard let base = currentCell else { return }
        let delta: Int
        switch direction {
        case .increment:
            delta = 1
        case .decrement:
            delta = -1
        default:
            delta = 1
        }
        let hour = ((base.hour + delta) % 24 + 24) % 24
        select(weekday: base.weekday, hour: hour)
    }

    private func shiftDay(_ delta: Int) {
        guard let base = currentCell else { return }
        let day = ((base.weekday + delta) % 7 + 7) % 7
        select(weekday: day, hour: base.hour)
    }

    // MARK: Accessibility copy

    private var accessibilityLabel: String {
        guard let peak = cells.first(where: { $0.id == peakID }) else {
            return "Mapa de calor semanal, sin actividad por hora en este periodo."
        }
        let stepsText = peak.steps == 1 ? "1 paso" : "\(peak.steps) pasos"
        return "Mapa de calor semanal, 7 días por 24 horas. Pico: \(InsightsFormat.weekdayShortName(peak.weekday)), \(InsightsFormat.hourLabel(peak.hour)), \(CauceFormat.tokens(peak.totalTokens)) tokens, \(stepsText)."
    }

    private var accessibilityValue: String {
        guard let cell = currentCell else { return "Sin datos" }
        let prefix = selectedCellID == nil ? "Hora pico" : "Seleccionado"
        let stepsText = cell.steps == 1 ? "1 paso" : "\(cell.steps) pasos"
        return "\(prefix): \(InsightsFormat.weekdayShortName(cell.weekday)), \(InsightsFormat.hourLabel(cell.hour)), \(CauceFormat.tokens(cell.totalTokens)) tokens, \(stepsText)."
    }
}

/// Small namespace for the heat grid width rule (keeps the GeometryReader body readable).
private enum InsideGrid {
    static func width(for available: CGFloat) -> CGFloat {
        let clamped = max(140, min(available, 360))
        return max(40, clamped - 32)
    }
}
