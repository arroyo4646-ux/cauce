import Foundation
import SwiftUI

/// Month-to-date budget math derived from the `.all` snapshot's own generatedAt interpreted in
/// the snapshot's time zone (deterministic for demo data anchored to a fixed date).
struct InsightsBudgetMetrics {
    let monthNumber: Int
    let monthTitle: String
    let monthCaption: String
    let day: Int
    let daysInMonth: Int
    let monthToDate: Double
    let goal: Double
    let projection: Double
    let remaining: Double
    let fractionOfGoal: Double
    let percentOfGoal: Double
    let pace: Double
    let isOverGoal: Bool
    let hasActivity: Bool

    init?(snapshot: Snapshot?, goalTokens: Double) {
        guard let snapshot else { return nil }
        let calendar = InsightsFormat.calendar(for: snapshot)
        let generated = Date(timeIntervalSince1970: snapshot.generatedAt / 1000)
        let parts = calendar.dateComponents([.year, .month, .day], from: generated)
        guard let year = parts.year, let month = parts.month, let day = parts.day else { return nil }
        let days = calendar.range(of: .day, in: .month, for: generated)?.count ?? 30

        var total = 0.0
        for point in snapshot.series.points {
            let date = Date(timeIntervalSince1970: point.t / 1000)
            let pointParts = calendar.dateComponents([.year, .month], from: date)
            if pointParts.year == year && pointParts.month == month {
                let value = point.totalTokens.isFinite ? max(0, point.totalTokens) : 0
                total += value
            }
        }

        let safeGoal = goalTokens.isFinite ? max(0, goalTokens) : 0
        let elapsedDays = Double(max(1, day))
        let projected = total / elapsedDays * Double(days)
        let paceValue = safeGoal > 0 ? (projected - safeGoal) / safeGoal : 0

        self.monthNumber = month
        self.monthTitle = "Marea de \(InsightsFormat.monthName(month))"
        self.monthCaption = "\(InsightsFormat.monthName(month, capitalized: true)) · \(day) de \(days) días"
        self.day = day
        self.daysInMonth = days
        self.monthToDate = total
        self.goal = safeGoal
        self.projection = projected
        self.remaining = max(0, safeGoal - total)
        self.fractionOfGoal = safeGoal > 0 ? min(max(total / safeGoal, 0), 1) : 0
        self.percentOfGoal = safeGoal > 0 ? total / safeGoal : 0
        self.pace = paceValue
        self.isOverGoal = safeGoal > 0 && total > safeGoal
        self.hasActivity = total > 0
    }
}

/// "Marea del mes" glass panel: month-to-date vs monthly goal as a liquid tube that fills from
/// the left with a slow vertical wave front, percent, projected pace and a link to Ajustes.
struct InsightsBudgetPanel: View {
    let allSnapshot: Snapshot?
    let errorMessage: String?
    let goalTokens: Double
    let onRetry: () -> Void
    let onAdjustGoal: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var liquidFill: Double = 0
    @State private var fillAnimatedKey: String? = nil

    private var metrics: InsightsBudgetMetrics? {
        InsightsBudgetMetrics(snapshot: allSnapshot, goalTokens: goalTokens)
    }

    private var fillKey: String {
        "\(allSnapshot?.generatedAt ?? -1)-\(goalTokens)"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            header
            if let metrics {
                if metrics.goal <= 0 {
                    goalPrompt
                } else {
                    budgetBody(metrics)
                }
            } else if let errorMessage {
                errorBody(errorMessage)
            } else {
                loadingBody
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
        .onAppear {
            animateFillIfNeeded(for: fillKey)
        }
        .onChange(of: fillKey) { _, newKey in
            animateFillIfNeeded(for: newKey)
        }
        .onChange(of: reduceMotion) { _, reduced in
            if reduced {
                liquidFill = metrics?.fractionOfGoal ?? 0
            }
        }
    }

    // MARK: Header

    private var header: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("Marea del mes")
                .font(.cauceRounded(.title3, weight: .bold))
                .foregroundStyle(Color.cauceInk)
                .accessibilityAddTraits(.isHeader)
            Text(headerCaption)
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var headerCaption: String {
        if let metrics {
            return metrics.monthCaption
        }
        return "Objetivo mensual"
    }

    // MARK: Budget body

    private func budgetBody(_ m: InsightsBudgetMetrics) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(CauceFormat.percent(m.percentOfGoal, decimals: 0))
                    .font(.cauceRounded(.largeTitle, weight: .heavy))
                    .monospacedDigit()
                    .foregroundStyle(m.isOverGoal ? Color.cauceCoral : Color.cauceInk)
                    .contentTransition(.numericText(value: m.percentOfGoal))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .layoutPriority(1)
                VStack(alignment: .leading, spacing: 2) {
                    Text("\(CauceFormat.tokens(m.monthToDate)) de \(CauceFormat.tokens(m.goal)) tokens")
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .monospacedDigit()
                        .foregroundStyle(Color.cauceInk)
                        .contentTransition(.numericText(value: m.monthToDate))
                        .fixedSize(horizontal: false, vertical: true)
                    if m.hasActivity {
                        Text(remainingText(m))
                            .font(.cauceBody(.caption))
                            .monospacedDigit()
                            .foregroundStyle(Color.cauceMuted)
                            .contentTransition(.numericText(value: m.remaining))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                Spacer(minLength: 0)
            }
            .animation(.cauceSoft, value: m.monthToDate)

            liquidTube(m)
            paceFooter(m)

            HStack {
                Spacer(minLength: 0)
                adjustGoalButton
            }
        }
    }

    private func remainingText(_ m: InsightsBudgetMetrics) -> String {
        if m.remaining > 0 {
            return "Te quedan \(CauceFormat.tokens(m.remaining)) tokens"
        }
        let over = max(0, m.monthToDate - m.goal)
        if over > 0 {
            return "Superas el objetivo en \(CauceFormat.tokens(over)) tokens"
        }
        return "Objetivo del mes alcanzado"
    }

    private func liquidTube(_ m: InsightsBudgetMetrics) -> some View {
        ZStack {
            Capsule(style: .continuous)
                .fill(Color.cauceInk.opacity(0.07))
            InsightsLiquidTube(
                fill: reduceMotion ? m.fractionOfGoal : liquidFill,
                isOver: m.isOverGoal,
                isMoving: !reduceMotion && m.hasActivity
            )
        }
        .frame(height: 58)
        .clipShape(Capsule(style: .continuous))
        .overlay(
            Capsule(style: .continuous)
                .strokeBorder(Color.cauceLine, lineWidth: 0.75)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(m.monthTitle))
        .accessibilityValue(Text("\(CauceFormat.percent(m.percentOfGoal, decimals: 0)) del objetivo. \(CauceFormat.tokens(m.monthToDate)) de \(CauceFormat.tokens(m.goal)) tokens."))
    }

    @ViewBuilder
    private func paceFooter(_ m: InsightsBudgetMetrics) -> some View {
        if !m.hasActivity {
            Text("Sin consumo registrado este mes.")
                .font(.cauceBody(.footnote))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        } else {
            VStack(alignment: .leading, spacing: 5) {
                HStack(spacing: 6) {
                    Image(systemName: paceSymbol(m.pace))
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(paceTone(m.pace))
                        .accessibilityHidden(true)
                    Text(paceText(m.pace))
                        .font(.cauceRounded(.footnote, weight: .semibold))
                        .foregroundStyle(paceTone(m.pace))
                        .fixedSize(horizontal: false, vertical: true)
                }
                Text("Proyección a fin de mes: \(CauceFormat.tokens(m.projection)) tokens")
                    .font(.cauceBody(.caption))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceMuted)
                    .contentTransition(.numericText(value: m.projection))
                    .fixedSize(horizontal: false, vertical: true)
            }
            .animation(.cauceSoft, value: m.projection)
        }
    }

    private func paceTone(_ pace: Double) -> Color {
        if pace > 0.02 { return .cauceCoral }
        if pace < -0.02 { return .cauceAqua }
        return .cauceMuted
    }

    private func paceSymbol(_ pace: Double) -> String {
        if pace > 0.02 { return "arrow.up.right" }
        if pace < -0.02 { return "arrow.down.right" }
        return "equal"
    }

    private func paceText(_ pace: Double) -> String {
        let percent = CauceFormat.decimal(abs(pace) * 100, decimals: 1) + " %"
        if pace > 0.02 { return "Vas un \(percent) por encima del ritmo" }
        if pace < -0.02 { return "Vas un \(percent) por debajo del ritmo" }
        return "Vas al ritmo del mes"
    }

    private var adjustGoalButton: some View {
        Button(action: onAdjustGoal) {
            HStack(spacing: 6) {
                Image(systemName: "slider.horizontal.3")
                    .font(.system(size: 12, weight: .semibold))
                Text("Ajustar objetivo")
                    .font(.cauceRounded(.subheadline, weight: .semibold))
            }
            .foregroundStyle(Color.cauceInk)
            .padding(.horizontal, 16)
            .frame(minHeight: 44)
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .cauceGlassCapsule(tint: Color.cauceGlassTint, interactive: true)
        .accessibilityLabel(Text("Ajustar objetivo"))
        .accessibilityHint(Text("Abre Ajustes para cambiar el objetivo mensual"))
    }

    // MARK: Goal prompt / error / loading

    private var goalPrompt: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Define un objetivo mensual en Ajustes para seguir tu marea.")
                .font(.cauceBody(.footnote))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
            HStack {
                Spacer(minLength: 0)
                adjustGoalButton
            }
        }
    }

    private func errorBody(_ message: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("No se pudo cargar la marea del mes")
                .font(.cauceRounded(.subheadline, weight: .semibold))
                .foregroundStyle(Color.cauceInk)
                .fixedSize(horizontal: false, vertical: true)
            Text(message)
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
            Button(action: onRetry) {
                HStack(spacing: 6) {
                    Image(systemName: "arrow.clockwise")
                        .font(.system(size: 12, weight: .semibold))
                    Text("Reintentar")
                        .font(.cauceRounded(.footnote, weight: .semibold))
                }
                .foregroundStyle(Color.cauceInk)
                .padding(.horizontal, 14)
                .frame(minHeight: 44)
                .contentShape(Capsule())
            }
            .buttonStyle(.plain)
            .cauceGlassCapsule(tint: Color.cauceGlassTint, interactive: true)
            .accessibilityLabel(Text("Reintentar carga de la marea del mes"))
        }
    }

    private var loadingBody: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center, spacing: 12) {
                CauceSkeleton(height: 34, cornerRadius: 12, width: 92)
                CauceSkeleton(height: 14, cornerRadius: 7, width: 168)
            }
            CauceSkeleton(height: 58, cornerRadius: 29)
            CauceSkeleton(height: 13, cornerRadius: 6, width: 220)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Cargando la marea del mes"))
    }

    // MARK: Fill animation

    private func animateFillIfNeeded(for key: String) {
        guard fillAnimatedKey != key else { return }
        fillAnimatedKey = key
        let target = metrics?.fractionOfGoal ?? 0
        if reduceMotion {
            liquidFill = target
            return
        }
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            liquidFill = 0
        }
        withAnimation(.easeOut(duration: 0.85)) {
            liquidFill = target
        }
    }
}

// MARK: - Liquid tube

/// Horizontal capsule fill with a slowly waving vertical front and a few drifting bubbles.
/// Animatable on `fill` so the 0 → target fill glides, while TimelineView drives the wave.
private struct InsightsLiquidTube: View, Animatable {
    var fill: Double
    let isOver: Bool
    let isMoving: Bool

    var animatableData: Double {
        get { fill }
        set { fill = newValue }
    }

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

    private func draw(in context: inout GraphicsContext, size: CGSize, time: Double) {
        let width = size.width
        let height = size.height
        guard width > 2, height > 2 else { return }
        let fraction = max(0, min(1, fill))
        guard fraction > 0.002 else { return }
        let baseX = width * CGFloat(fraction)
        let t = time.truncatingRemainder(dividingBy: 1_000)
        let amplitude: CGFloat = fraction >= 0.995 ? 0 : 3.2
        let steps = 18

        let fillPath: Path
        if amplitude > 0 {
            var path = Path()
            path.move(to: CGPoint(x: 0, y: 0))
            path.addLine(to: CGPoint(x: baseX, y: 0))
            for step in 1...steps {
                let u = Double(step) / Double(steps)
                let y = CGFloat(u) * height
                let wave = frontWave(u: u, time: t) * Double(amplitude)
                let x = min(width, max(0, baseX + CGFloat(wave)))
                path.addLine(to: CGPoint(x: x, y: y))
            }
            path.addLine(to: CGPoint(x: 0, y: height))
            path.closeSubpath()
            fillPath = path
        } else {
            fillPath = Path(CGRect(x: 0, y: 0, width: baseX, height: height))
        }

        let colors: [Color]
        if isOver {
            colors = [Color.cauceCoral.opacity(0.82), Color.cauceCoral, Color.cauceAmber.opacity(0.88)]
        } else {
            colors = [Color.cauceTeal, Color.cauceAqua]
        }
        context.fill(
            fillPath,
            with: .linearGradient(
                Gradient(colors: colors),
                startPoint: CGPoint(x: 0, y: 0),
                endPoint: CGPoint(x: width, y: 0)
            )
        )

        if amplitude > 0 {
            var front = Path()
            for step in 0...steps {
                let u = Double(step) / Double(steps)
                let y = CGFloat(u) * height
                let wave = frontWave(u: u, time: t) * Double(amplitude)
                let x = min(width, max(0, baseX + CGFloat(wave)))
                if step == 0 {
                    front.move(to: CGPoint(x: x, y: y))
                } else {
                    front.addLine(to: CGPoint(x: x, y: y))
                }
            }
            context.stroke(
                front,
                with: .color(Color.white.opacity(0.45)),
                style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round)
            )
        } else {
            var gloss = Path()
            gloss.move(to: CGPoint(x: 6, y: 9))
            gloss.addLine(to: CGPoint(x: max(6, width - 6), y: 9))
            context.stroke(
                gloss,
                with: .color(Color.white.opacity(0.28)),
                style: StrokeStyle(lineWidth: 1.2, lineCap: .round)
            )
        }

        if fraction > 0.08 {
            for index in 0..<5 {
                let seed = Double(index) * 1.618 + 0.37
                let speed = 0.06 + 0.015 * Double(index)
                let drift = (t * speed + seed).truncatingRemainder(dividingBy: 1)
                let x = CGFloat(drift) * baseX * 0.9 + 4
                let y = height * CGFloat(0.26 + 0.48 * abs(sin(seed * 2.3 + t * 0.35)))
                let radius = CGFloat(1.2 + 0.9 * abs(sin(seed * 3.1)))
                if x + radius < baseX - 2, x - radius > 1, y > 6, y < height - 6 {
                    let rect = CGRect(
                        x: x - radius,
                        y: y - radius,
                        width: radius * 2,
                        height: radius * 2
                    )
                    context.fill(Path(ellipseIn: rect), with: .color(Color.white.opacity(0.16)))
                }
            }
        }
    }

    /// Two summed sines forming the liquid's vertical front; returns a value in roughly -1…1.
    private func frontWave(u: Double, time: Double) -> Double {
        let first = sin(u * Double.pi * 4.0 + time * 2.2)
        let second = sin(u * Double.pi * 7.0 - time * 1.4)
        return first + second * 0.35
    }
}
