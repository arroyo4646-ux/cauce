import Foundation

/// es-ES formatting helpers shared by every screen.
///
/// Rules of the house:
/// - Decimal comma, "." for thousands, no grouping in compact/unit figures.
/// - A single proper minus sign ("−", U+2212) for signed deltas.
/// - An em dash ("—") whenever a value cannot be computed.
enum CauceFormat {
    static let locale = Locale(identifier: "es_ES")

    // MARK: - Internal helpers

    /// Fixed-decimal string with a comma decimal separator and no grouping.
    private static func fixed(_ value: Double, decimals: Int) -> String {
        let places = max(0, min(decimals, 6))
        guard value.isFinite else { return places > 0 ? fixed(0, decimals: places) : "0" }
        let raw = String(format: "%.\(places)f", value)
        if places == 0 {
            return raw == "-0" ? "0" : raw
        }
        var text = raw.replacingOccurrences(of: ".", with: ",")
        if text.hasPrefix("-0,") {
            let fraction = text.dropFirst(3)
            if fraction.allSatisfy({ $0 == "0" }) {
                text.removeFirst()
            }
        }
        return text
    }

    /// Inserts "." every three digits (es-ES grouping) into an unsigned digit string.
    private static func groupDigits(_ digits: String) -> String {
        guard digits.count > 3, digits.allSatisfy({ $0.isNumber }) else { return digits }
        var result = ""
        let characters = Array(digits)
        let count = characters.count
        for (index, character) in characters.enumerated() {
            if index > 0 && (count - index) % 3 == 0 {
                result.append(".")
            }
            result.append(character)
        }
        return result
    }

    /// Rounds to a full integer and applies es-ES thousands grouping.
    private static func groupedInteger(_ value: Double) -> String {
        let safe = value.isFinite ? abs(value) : 0
        let digits = String(format: "%.0f", safe.rounded())
        return groupDigits(digits)
    }

    /// Turns values that would print as zero into a clean zero so "-0,0" never appears.
    private static func normalized(_ value: Double, decimals: Int) -> Double {
        guard value.isFinite else { return 0 }
        let threshold = 0.5 * pow(10.0, Double(-max(0, min(decimals, 6))))
        return abs(value) < threshold ? 0 : value
    }

    // MARK: - Tokens

    /// Compact token figure: 25,8 M · 1,24 B · 842.391 (under 1 M) · 0.
    /// Non-compact shows the full grouped integer: 25.834.120.
    static func tokens(_ value: Double, compact: Bool = true) -> String {
        guard value.isFinite else { return "0" }
        let sign = value < 0 ? "-" : ""
        let magnitude = abs(value)

        guard compact else {
            if magnitude < 0.5 { return "0" }
            return sign + groupedInteger(magnitude)
        }

        if magnitude >= 1_000_000_000 {
            return sign + scaledUnit(magnitude / 1_000_000_000, unit: "B")
        }
        if magnitude >= 1_000_000 {
            let millions = magnitude / 1_000_000
            if millions >= 999.95 {
                return sign + scaledUnit(magnitude / 1_000_000_000, unit: "B")
            }
            return sign + scaledUnit(millions, unit: "M")
        }
        if magnitude < 0.5 { return "0" }
        return sign + groupedInteger(magnitude)
    }

    private static func scaledUnit(_ scaled: Double, unit: String) -> String {
        let decimals: Int
        if scaled < 10 {
            decimals = 2
        } else if scaled < 100 {
            decimals = 1
        } else {
            decimals = unit == "B" ? 0 : 1
        }
        return fixed(scaled, decimals: decimals) + " " + unit
    }

    /// Grouped integer: 1831 → "1.831".
    static func int(_ value: Int) -> String {
        let text = String(value)
        if text.hasPrefix("-") {
            return "-" + groupDigits(String(text.dropFirst()))
        }
        return groupDigits(text)
    }

    // MARK: - Ratios, money, decimals

    /// Fraction → percentage with a space before the sign: 0.956 → "95,6 %".
    static func percent(_ value: Double, decimals: Int = 1) -> String {
        let places = max(0, min(decimals, 6))
        let safe = normalized(value * 100, decimals: places)
        let sign = safe < 0 ? "-" : ""
        return sign + fixed(abs(safe), decimals: places) + " %"
    }

    /// USD amount with es-ES separators: 3.84 → "$3,84"; 1234.5 → "$1.234,50".
    static func currency(_ value: Double) -> String {
        let safe = value.isFinite ? value : 0
        let rounded = (abs(safe) * 100).rounded() / 100
        let sign = safe < 0 && rounded >= 0.005 ? "-" : ""
        let raw = String(format: "%.2f", rounded)
        let parts = raw.split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false)
        let whole = groupDigits(parts.first.map(String.init) ?? "0")
        let fraction = parts.count > 1 ? String(parts[1]) : "00"
        return sign + "$" + whole + "," + fraction
    }

    /// Signed fractional change → "+18,0 %" / "−4,2 %" / "—" (nil or non-finite).
    static func signedPercent(_ value: Double?) -> String {
        guard let value, value.isFinite else { return "—" }
        let places = 1
        let safe = normalized(value * 100, decimals: places)
        if safe == 0 {
            return fixed(0, decimals: places) + " %"
        }
        let sign = safe > 0 ? "+" : "−"
        return sign + fixed(abs(safe), decimals: places) + " %"
    }

    /// Decimal number with comma and es-ES grouping: 19.8 → "19,8"; 62699.8 → "62.699,8".
    static func decimal(_ value: Double, decimals: Int = 1) -> String {
        let places = max(0, min(decimals, 6))
        let safe = normalized(value, decimals: places)
        let sign = safe < 0 ? "-" : ""
        let raw = String(format: "%.\(places)f", abs(safe))
        if places == 0 {
            return sign + groupDigits(raw)
        }
        let parts = raw.split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false)
        let whole = groupDigits(parts.first.map(String.init) ?? "0")
        let fraction = parts.count > 1 ? String(parts[1]) : String(repeating: "0", count: places)
        return sign + whole + "," + fraction
    }

    // MARK: - Durations & speeds

    /// 320 ms · 1,8 s · 2 min 14 s · 3 h 12 min · "—" for nil.
    static func duration(ms: Double?) -> String {
        guard let ms, ms.isFinite else { return "—" }
        let clamped = max(0, min(ms, 1_000_000_000_000))
        let roundedMs = clamped.rounded()
        if roundedMs < 1000 {
            return "\(Int(roundedMs)) ms"
        }
        if clamped < 59_950 {
            return fixed(clamped / 1000, decimals: 1) + " s"
        }
        let totalSeconds = Int((clamped / 1000).rounded())
        let minutes = totalSeconds / 60
        let seconds = totalSeconds % 60
        if minutes < 60 {
            return seconds == 0 ? "\(minutes) min" : "\(minutes) min \(seconds) s"
        }
        let hours = minutes / 60
        let remainingMinutes = minutes % 60
        return remainingMinutes == 0 ? "\(hours) h" : "\(hours) h \(remainingMinutes) min"
    }

    /// Output speed: 38.6 → "38,6 tok/s"; nil → "—".
    static func speed(_ value: Double?) -> String {
        guard let value, value.isFinite else { return "—" }
        let safe = normalized(value, decimals: 1)
        let sign = safe < 0 ? "-" : ""
        return sign + fixed(abs(safe), decimals: 1) + " tok/s"
    }

    /// Minutes as a human duration: 48.2 → "48 min"; 125 → "2 h 5 min"; 120 → "2 h".
    static func minutes(_ value: Double) -> String {
        guard value.isFinite else { return "—" }
        let total = Int(max(0, min(value, 1_000_000_000)).rounded())
        if total < 60 { return "\(total) min" }
        let hours = total / 60
        let rest = total % 60
        return rest == 0 ? "\(hours) h" : "\(hours) h \(rest) min"
    }

    // MARK: - Clocks & dates (local time zone)

    /// Local 24-hour clock: "22:14".
    static func time(_ ms: Double) -> String {
        guard ms.isFinite else { return "—" }
        let date = Date(timeIntervalSince1970: ms / 1000)
        let components = Calendar.current.dateComponents([.hour, .minute], from: date)
        let hour = components.hour ?? 0
        let minute = components.minute ?? 0
        return String(format: "%02d:%02d", hour, minute)
    }

    private static let shortDateFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "es_ES")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.dateFormat = "d MMM"
        return formatter
    }()

    /// Short es-ES day and month: "23 dic".
    static func shortDate(_ ms: Double) -> String {
        guard ms.isFinite else { return "—" }
        return shortDateFormatter.string(from: Date(timeIntervalSince1970: ms / 1000))
    }

    /// "Hoy · 22:14" · "Ayer · 18:02" · "21 dic · 09:30".
    static func dayAndTime(_ ms: Double) -> String {
        guard ms.isFinite else { return "—" }
        let date = Date(timeIntervalSince1970: ms / 1000)
        let calendar = Calendar.current
        let clock = time(ms)
        if calendar.isDateInToday(date) { return "Hoy · \(clock)" }
        if calendar.isDateInYesterday(date) { return "Ayer · \(clock)" }
        return "\(shortDate(ms)) · \(clock)"
    }

    /// Freshness in plain Spanish: ahora · hace 4 min · hace 2 h · ayer · hace 3 d.
    static func relative(_ ms: Double, now: Double = Date().timeIntervalSince1970 * 1000) -> String {
        guard ms.isFinite, now.isFinite else { return "—" }
        let seconds = max(0, now - ms) / 1000
        if seconds < 45 { return "ahora" }
        if seconds < 3600 {
            return "hace \(max(1, Int(seconds / 60))) min"
        }
        if seconds < 86_400 {
            return "hace \(Int(seconds / 3600)) h"
        }
        if seconds < 172_800 { return "ayer" }
        return "hace \(Int(seconds / 86_400)) d"
    }
}
