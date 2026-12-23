import Foundation
import SwiftUI

// MARK: - Colour ramp

private struct InsightsRGB {
    let r: Double
    let g: Double
    let b: Double
}

// MARK: - Formatting helpers (Insights feature)

enum InsightsFormat {
    static let weekdayLong = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
    static let weekdayShort = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
    static let weekdayNarrow = ["L", "M", "X", "J", "V", "S", "D"]
    static let monthNames = [
        "enero", "febrero", "marzo", "abril", "mayo", "junio",
        "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
    ]
    static let monthShort = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

    static func weekdayName(_ index: Int) -> String {
        guard weekdayLong.indices.contains(index) else { return "—" }
        return weekdayLong[index]
    }

    static func weekdayShortName(_ index: Int) -> String {
        guard weekdayShort.indices.contains(index) else { return "—" }
        return weekdayShort[index]
    }

    static func weekdayNarrowName(_ index: Int) -> String {
        guard weekdayNarrow.indices.contains(index) else { return "—" }
        return weekdayNarrow[index]
    }

    static func monthName(_ month: Int, capitalized: Bool = false) -> String {
        let index = month - 1
        let base = monthNames.indices.contains(index) ? monthNames[index] : "mes"
        guard capitalized else { return base }
        return base.prefix(1).uppercased() + String(base.dropFirst())
    }

    static func hourLabel(_ hour: Int) -> String {
        let normalized = ((hour % 24) + 24) % 24
        return String(format: "%02d:00", normalized)
    }

    /// Calendar pinned to the snapshot's own IANA time zone.
    static func calendar(for snapshot: Snapshot) -> Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: snapshot.range.timezone) ?? TimeZone.current
        return calendar
    }

    /// Deterministic stamp in the snapshot's time zone: "23 dic 2026, 22:40".
    static func demoTimestamp(_ snapshot: Snapshot) -> String {
        let calendar = Self.calendar(for: snapshot)
        let date = Date(timeIntervalSince1970: snapshot.generatedAt / 1000)
        let parts = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: date)
        let day = parts.day ?? 1
        let month = parts.month ?? 1
        let year = parts.year ?? 0
        let hour = parts.hour ?? 0
        let minute = parts.minute ?? 0
        let monthIndex = month - 1
        let monthLabel = monthShort.indices.contains(monthIndex) ? monthShort[monthIndex] : ""
        return "\(day) \(monthLabel) \(year), \(String(format: "%02d:%02d", hour, minute))"
    }

    static func toolSymbol(_ name: String) -> String {
        let lower = name.lowercased()
        if lower.contains("shell") || lower.contains("bash") || lower.contains("terminal") { return "terminal" }
        if lower.contains("websearch") || lower.contains("web_search") || lower.contains("web search") { return "globe" }
        if lower.contains("webfetch") || lower.contains("web_fetch") || lower.contains("fetch") { return "network" }
        if lower.contains("web") { return "globe" }
        if lower.contains("grep") || lower.contains("search") || lower.contains("find") { return "magnifyingglass" }
        if lower.contains("glob") || lower.contains("list") || lower.contains("ls") { return "folder" }
        if lower.contains("read") || lower.contains("view") { return "doc.text" }
        if lower.contains("write") { return "square.and.pencil" }
        if lower.contains("edit") || lower.contains("patch") || lower.contains("apply") { return "pencil" }
        if lower.contains("execute") || lower.contains("code") || lower.contains("lsp") {
            return "chevron.left.forwardslash.chevron.right"
        }
        if lower.contains("subagent") || lower.contains("task") || lower.contains("agent") { return "person.2" }
        if lower.contains("todo") { return "checklist" }
        if lower.contains("sql") || lower.contains("db") { return "cylinder" }
        if lower.contains("image") || lower.contains("screen") || lower.contains("photo") { return "photo" }
        return "wrench.and.screwdriver"
    }

    /// Sequential teal → aqua → amber → coral ramp for the heatmap, tuned per appearance.
    static func heatColor(normalized t: Double, scheme: ColorScheme, alpha: Double) -> Color {
        let clamped = max(0, min(1, t))
        let stops: [(stop: Double, rgb: InsightsRGB)]
        if scheme == .dark {
            stops = [
                (stop: 0.00, rgb: InsightsRGB(r: 0.118, g: 0.549, b: 0.525)),
                (stop: 0.50, rgb: InsightsRGB(r: 0.388, g: 0.902, b: 0.831)),
                (stop: 0.82, rgb: InsightsRGB(r: 0.965, g: 0.773, b: 0.416)),
                (stop: 1.00, rgb: InsightsRGB(r: 1.000, g: 0.420, b: 0.278))
            ]
        } else {
            stops = [
                (stop: 0.00, rgb: InsightsRGB(r: 0.184, g: 0.616, b: 0.584)),
                (stop: 0.50, rgb: InsightsRGB(r: 0.047, g: 0.541, b: 0.502)),
                (stop: 0.82, rgb: InsightsRGB(r: 0.698, g: 0.478, b: 0.086)),
                (stop: 1.00, rgb: InsightsRGB(r: 0.882, g: 0.306, b: 0.173))
            ]
        }
        var lower = stops[0]
        var upper = stops[stops.count - 1]
        if clamped <= stops[0].stop {
            lower = stops[0]
            upper = stops[0]
        } else if clamped >= stops[stops.count - 1].stop {
            lower = stops[stops.count - 1]
            upper = stops[stops.count - 1]
        } else {
            for index in 0..<(stops.count - 1) where clamped >= stops[index].stop && clamped <= stops[index + 1].stop {
                lower = stops[index]
                upper = stops[index + 1]
                break
            }
        }
        let span = upper.stop - lower.stop
        let fraction = span > 0.0001 ? max(0, min(1, (clamped - lower.stop) / span)) : 0
        let r = lower.rgb.r + (upper.rgb.r - lower.rgb.r) * fraction
        let g = lower.rgb.g + (upper.rgb.g - lower.rgb.g) * fraction
        let b = lower.rgb.b + (upper.rgb.b - lower.rgb.b) * fraction
        return Color(red: r, green: g, blue: b).opacity(max(0, min(1, alpha)))
    }
}

// MARK: - Snapshot metrics derived for the clock

struct InsightsHour: Equatable {
    let tokens: Double
    let steps: Int
}

struct InsightsMetrics {
    let hourly: [InsightsHour]
    let totalFlow: Double
    let peakHour: Int?
    let peakHourTokens: Double
    let peakHourShare: Double
    let peakHourSteps: Int
    let peakWeekdayIndex: Int?
    let peakWeekdayName: String
    let activeBandLabel: String

    init(snapshot: Snapshot) {
        var hours = Array(repeating: InsightsHour(tokens: 0, steps: 0), count: 24)
        for point in snapshot.hourly {
            let hour = point.hour
            guard hour >= 0, hour < 24 else { continue }
            let safeTokens = point.totalTokens.isFinite ? max(0, point.totalTokens) : 0
            hours[hour] = InsightsHour(tokens: safeTokens, steps: max(0, point.steps))
        }
        self.hourly = hours

        let total = hours.reduce(0.0) { $0 + $1.tokens }
        self.totalFlow = total

        var peak: Int?
        if total > 0 {
            if let summaryPeak = snapshot.summary.peakHour,
               summaryPeak >= 0, summaryPeak < 24,
               hours[summaryPeak].tokens > 0 {
                peak = summaryPeak
            } else {
                var best = 0.0
                for (index, entry) in hours.enumerated() where entry.tokens > best {
                    best = entry.tokens
                    peak = index
                }
            }
        }
        self.peakHour = peak
        let peakTokens = peak.map { hours[$0].tokens } ?? 0
        self.peakHourTokens = peakTokens
        self.peakHourShare = total > 0 ? peakTokens / total : 0
        self.peakHourSteps = peak.map { hours[$0].steps } ?? 0

        var weekly = Array(repeating: 0.0, count: 7)
        for point in snapshot.weekly where point.weekday >= 0 && point.weekday < 7 {
            let value = point.totalTokens.isFinite ? max(0, point.totalTokens) : 0
            weekly[point.weekday] += value
        }
        let weekTotal = weekly.reduce(0.0, +)
        var weekday: Int?
        if weekTotal > 0 {
            if let summaryDay = snapshot.summary.peakWeekday,
               summaryDay >= 0, summaryDay < 7,
               weekly[summaryDay] > 0 {
                weekday = summaryDay
            } else {
                var best = 0.0
                for (index, value) in weekly.enumerated() where value > best {
                    best = value
                    weekday = index
                }
            }
        }
        self.peakWeekdayIndex = weekday
        self.peakWeekdayName = weekday.map { InsightsFormat.weekdayName($0) } ?? "—"

        var bandLabel = "—"
        if total > 0 {
            var bestSum = 0.0
            var bestStart = 0
            for start in 0..<24 {
                let sum = hours[start].tokens + hours[(start + 1) % 24].tokens + hours[(start + 2) % 24].tokens
                if sum > bestSum {
                    bestSum = sum
                    bestStart = start
                }
            }
            if bestSum > 0 {
                let end = (bestStart + 3) % 24
                bandLabel = String(format: "%02d–%02d h", bestStart, end)
            }
        }
        self.activeBandLabel = bandLabel
    }
}

// MARK: - Shared panel chrome

struct InsightsPanelHeader: View {
    let title: String
    let subtitle: String?

    init(title: String, subtitle: String? = nil) {
        self.title = title
        self.subtitle = subtitle
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(.cauceRounded(.title3, weight: .bold))
                .foregroundStyle(Color.cauceInk)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
            if let subtitle, !subtitle.isEmpty {
                Text(subtitle)
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Standard glass instrument panel: header + content, 18 pt inset, radius 28.
struct InsightsPanel<Content: View>: View {
    let title: String
    let subtitle: String?
    let content: Content

    init(_ title: String, subtitle: String? = nil, @ViewBuilder content: () -> Content) {
        self.title = title
        self.subtitle = subtitle
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            InsightsPanelHeader(title: title, subtitle: subtitle)
            content
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }
}

struct InsightsHairline: View {
    var body: some View {
        Rectangle()
            .fill(Color.cauceLine)
            .frame(height: 0.75)
            .accessibilityHidden(true)
    }
}

/// Thin 5 pt proportional bar used for projects and other single-share rows.
struct InsightsShareBar: View {
    let fraction: Double
    var color: Color = .cauceAqua
    var height: CGFloat = 5

    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let clamped = max(0, min(1, fraction))
            ZStack(alignment: .leading) {
                Capsule().fill(Color.cauceInk.opacity(0.07))
                if clamped > 0 {
                    Capsule()
                        .fill(color)
                        .frame(width: max(2, width * CGFloat(clamped)))
                }
            }
            .frame(width: width, height: height)
        }
        .frame(height: height)
        .accessibilityHidden(true)
    }
}
