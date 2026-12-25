import Foundation
import SwiftUI

// MARK: - Formatting helpers (Sistema)

/// es-ES presentation helpers for `GET /api/system` values. Keeps bytes in binary units
/// (1 KB = 1024 B) so 16 GiB of RAM reads as "16,0 GB" and matches `free -h` intuition.
enum SystemFormat {
    static func fraction(_ value: Double) -> Double {
        guard value.isFinite else { return 0 }
        return max(0, min(1, value))
    }

    /// 17_179_869_184 → "16,0 GB" · 46_137_344 → "44,0 MB" · 0 → "0 B".
    static func bytes(_ value: Double) -> String {
        guard value.isFinite, value > 0 else { return "0 B" }
        let units = ["B", "KB", "MB", "GB", "TB"]
        var scaled = value
        var unitIndex = 0
        while scaled >= 1024, unitIndex < units.count - 1 {
            scaled /= 1024
            unitIndex += 1
        }
        if unitIndex == 0 {
            return "\(CauceFormat.int(Int(scaled.rounded()))) B"
        }
        let decimals = scaled >= 100 ? 0 : 1
        return CauceFormat.decimal(scaled, decimals: decimals) + " " + units[unitIndex]
    }

    /// 2445 → "2.445 MHz"; nil → "—".
    static func speedMHz(_ value: Double?) -> String {
        guard let value, value.isFinite, value > 0 else { return "—" }
        return CauceFormat.decimal(value, decimals: 0) + " MHz"
    }

    /// 43.5 → "43,5 °C"; nil → "—".
    static func temperature(_ value: Double?) -> String {
        guard let value, value.isFinite else { return "—" }
        return CauceFormat.decimal(value, decimals: 1) + " °C"
    }

    static func percent(_ value: Double, decimals: Int = 1) -> String {
        CauceFormat.percent(fraction(value), decimals: decimals)
    }

    static func uptimeParts(seconds: Double) -> (days: Int, hours: Int, minutes: Int, seconds: Int) {
        let safe = seconds.isFinite ? max(0, seconds) : 0
        let total = Int(min(safe, 99_999_999_999).rounded(.down))
        let days = total / 86_400
        let hours = (total % 86_400) / 3_600
        let minutes = (total % 3_600) / 60
        let secs = total % 60
        return (days, hours, minutes, secs)
    }

    /// Hero headline: "13 días", "7 h" or "42 min".
    static func uptimeHeadline(seconds: Double) -> String {
        let parts = uptimeParts(seconds: seconds)
        if parts.days > 0 {
            return parts.days == 1 ? "1 día" : "\(CauceFormat.int(parts.days)) días"
        }
        if parts.hours > 0 {
            return "\(parts.hours) h"
        }
        return "\(parts.minutes) min"
    }

    /// Hero secondary line: "7 h 42 min" for multi-day uptimes, "42 min" inside the first day.
    static func uptimeSecondary(seconds: Double) -> String {
        let parts = uptimeParts(seconds: seconds)
        if parts.days > 0 {
            if parts.hours > 0 && parts.minutes > 0 { return "\(parts.hours) h \(parts.minutes) min" }
            if parts.hours > 0 { return "\(parts.hours) h" }
            return "\(parts.minutes) min"
        }
        if parts.hours > 0 {
            return parts.minutes > 0 ? "\(parts.minutes) min" : "en marcha"
        }
        return "en marcha"
    }

    /// Bridge process uptime: "5 h 7 min", "2 d 4 h", "18.420 s" → compact.
    static func bridgeUptime(seconds: Double) -> String {
        let parts = uptimeParts(seconds: seconds)
        if parts.days > 0 {
            let dayText = parts.days == 1 ? "1 d" : "\(parts.days) d"
            return parts.hours > 0 ? "\(dayText) \(parts.hours) h" : dayText
        }
        if parts.hours > 0 {
            return parts.minutes > 0 ? "\(parts.hours) h \(parts.minutes) min" : "\(parts.hours) h"
        }
        if parts.minutes > 0 {
            return "\(parts.minutes) min"
        }
        return "\(parts.seconds) s"
    }

    /// "25 dic 2026 · 12:00" in the host's IANA time zone (falls back to the device zone).
    static func dateTime(_ ms: Double, timezone: String) -> String {
        guard ms.isFinite, ms > 0 else { return "—" }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "es_ES")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = TimeZone(identifier: timezone) ?? TimeZone.current
        formatter.dateFormat = "d MMM yyyy · HH:mm"
        return formatter.string(from: Date(timeIntervalSince1970: ms / 1000))
    }

    /// Requires at least three finite values (`[1m, 5m, 15m]`); returns nil otherwise.
    static func loadAverages(_ values: [Double]) -> [Double]? {
        guard values.count >= 3 else { return nil }
        let firstThree = Array(values.prefix(3))
        guard firstThree.allSatisfy({ $0.isFinite }) else { return nil }
        return firstThree
    }

    /// Trims an optional string, treating empty/whitespace as nil.
    static func trimmed(_ value: String?) -> String? {
        guard let value else { return nil }
        let text = value.trimmingCharacters(in: .whitespacesAndNewlines)
        return text.isEmpty ? nil : text
    }

    /// "QEMU · Standard PC (Q35 + ICH9, 2009)" when either field is available.
    static func hardwareSummary(vendor: String?, model: String?) -> String? {
        let parts = [trimmed(vendor), trimmed(model)].compactMap { $0 }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    static func isServiceFailed(_ item: SystemServiceItem) -> Bool {
        item.active.lowercased() == "failed" || item.sub.lowercased() == "failed"
    }

    static func isServiceRunning(_ item: SystemServiceItem) -> Bool {
        item.active.lowercased() == "active" && item.sub.lowercased() == "running"
    }
}

/// Semantic colour ramp for load meters: calm aqua, amber past 75 %, coral past 90 %.
enum SystemTone {
    static func loadColor(_ fraction: Double) -> Color {
        let clamped = SystemFormat.fraction(fraction)
        if clamped >= 0.90 { return .cauceCoral }
        if clamped >= 0.75 { return .cauceAmber }
        return .cauceAqua
    }

    static func temperatureColor(_ celsius: Double?) -> Color {
        guard let celsius, celsius.isFinite else { return .cauceInk }
        if celsius >= 85 { return .cauceCoral }
        if celsius >= 70 { return .cauceAmber }
        return .cauceInk
    }
}

// MARK: - Shared building blocks

/// Panel title row: tinted symbol disc, rounded bold title and optional caption.
struct SystemPanelHeader: View {
    let title: String
    let subtitle: String?
    let symbol: String
    let tint: Color

    init(title: String, subtitle: String? = nil, symbol: String, tint: Color = .cauceAqua) {
        self.title = title
        self.subtitle = subtitle
        self.symbol = symbol
        self.tint = tint
    }

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            ZStack {
                Circle()
                    .fill(tint.opacity(0.16))
                    .frame(width: 28, height: 28)
                Image(systemName: symbol)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(tint)
            }
            .accessibilityHidden(true)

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
            Spacer(minLength: 0)
        }
    }
}

/// Glass instrument panel used by every Sistema section (18 pt inset, radius 28).
struct SystemPanel<Content: View>: View {
    let title: String
    let subtitle: String?
    let symbol: String
    let tint: Color
    let content: Content

    init(
        _ title: String,
        subtitle: String? = nil,
        symbol: String,
        tint: Color = .cauceAqua,
        @ViewBuilder content: () -> Content
    ) {
        self.title = title
        self.subtitle = subtitle
        self.symbol = symbol
        self.tint = tint
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            SystemPanelHeader(title: title, subtitle: subtitle, symbol: symbol, tint: tint)
            content
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28)
    }
}

struct SystemHairline: View {
    var body: some View {
        Rectangle()
            .fill(Color.cauceLine)
            .frame(height: 0.75)
            .accessibilityHidden(true)
    }
}

/// Thin proportional meter with a calm animated fill (instant with Reduce Motion).
struct SystemMeterBar: View {
    let fraction: Double
    var color: Color = .cauceAqua
    var height: CGFloat = 8

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let clamped = SystemFormat.fraction(fraction)
        GeometryReader { proxy in
            let width = max(proxy.size.width, 0)
            ZStack(alignment: .leading) {
                Capsule().fill(Color.cauceInk.opacity(0.08))
                if clamped > 0, width > 0 {
                    Capsule()
                        .fill(color)
                        .frame(width: max(min(height, width), width * CGFloat(clamped)))
                }
            }
            .frame(width: width, height: height)
        }
        .frame(height: height)
        .animation(reduceMotion ? nil : .cauceSoft, value: clamped)
        .accessibilityHidden(true)
    }
}

/// Inset tile for compact labelled values.
struct SystemStatTile: View {
    let label: String
    let value: String
    var caption: String? = nil
    var valueColor: Color = .cauceInk

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(label)
                .font(.cauceBody(.caption, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
            Text(value)
                .font(.cauceRounded(.headline, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(valueColor)
                .lineLimit(2)
                .minimumScaleFactor(0.75)
                .fixedSize(horizontal: false, vertical: true)
            if let caption, !caption.isEmpty {
                Text(caption)
                    .font(.cauceBody(.caption2))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity, minHeight: 62, alignment: .topLeading)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.caucePanelFill)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText))
    }

    private var accessibilityText: String {
        if let caption, !caption.isEmpty {
            return "\(label): \(value), \(caption)"
        }
        return "\(label): \(value)"
    }
}

/// Adaptive two-column grid for `SystemStatTile`s; collapses to one column on narrow screens.
struct SystemStatGrid<Content: View>: View {
    let content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        LazyVGrid(
            columns: [GridItem(.adaptive(minimum: 118), spacing: 8, alignment: .top)],
            alignment: .leading,
            spacing: 8
        ) {
            content
        }
    }
}

/// Wrapping layout for short chips (ports, tags) that adapts to width and Dynamic Type.
struct SystemFlowLayout: Layout {
    var spacing: CGFloat = 6
    var lineSpacing: CGFloat = 6

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let maxWidth = proposal.width ?? .infinity
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        var widestRow: CGFloat = 0

        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0 && x + size.width > maxWidth + 0.5 {
                x = 0
                y += rowHeight + lineSpacing
                rowHeight = 0
            }
            x += size.width + spacing
            widestRow = max(widestRow, x - spacing)
            rowHeight = max(rowHeight, size.height)
        }
        let width = maxWidth.isFinite ? min(widestRow, maxWidth) : widestRow
        return CGSize(width: max(width, 0), height: max(y + rowHeight, 0))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let maxWidth = bounds.width
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0

        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0 && x + size.width > maxWidth + 0.5 {
                x = 0
                y += rowHeight + lineSpacing
                rowHeight = 0
            }
            subview.place(
                at: CGPoint(x: bounds.minX + x, y: bounds.minY + y),
                anchor: .topLeading,
                proposal: ProposedViewSize(size)
            )
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
        }
    }
}

/// Listening-port chip in a subdued inset capsule.
struct SystemPortChip: View {
    let port: Int

    var body: some View {
        Text(String(port))
            .font(.cauceRounded(.footnote, weight: .semibold))
            .monospacedDigit()
            .foregroundStyle(Color.cauceInk)
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .background(Capsule(style: .continuous).fill(Color.caucePanelFill))
            .overlay(
                Capsule(style: .continuous)
                    .strokeBorder(Color.cauceLine, lineWidth: 0.75)
            )
            .accessibilityLabel(Text("Puerto \(port)"))
    }
}

/// Small amber pill shown on demo data, matching the "Datos de ejemplo" cue used elsewhere.
struct SystemDemoPill: View {
    var body: some View {
        HStack(spacing: 5) {
            Circle()
                .fill(Color.cauceAmber)
                .frame(width: 5, height: 5)
            Text("Datos de ejemplo")
                .font(.cauceBody(.caption, weight: .semibold))
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
        }
        .padding(.horizontal, 9)
        .padding(.vertical, 4)
        .background(Capsule(style: .continuous).fill(Color.cauceAmberSoft))
        .overlay(
            Capsule(style: .continuous)
                .strokeBorder(Color.cauceAmber.opacity(0.28), lineWidth: 0.75)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Datos de ejemplo"))
    }
}

/// Calm inline note for sections the bridge could not read on this host.
struct SystemUnavailableNote: View {
    let text: String

    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            Image(systemName: "minus.circle")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
                .accessibilityHidden(true)
            Text(text)
                .font(.cauceBody(.footnote))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// Amber notice inside the hero when the host reports a pending reboot.
struct SystemRebootBanner: View {
    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(Color.cauceAmber)
                .padding(.top, 1)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text("Reinicio pendiente")
                    .font(.cauceRounded(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                Text("Hay actualizaciones del sistema que requieren reiniciar la máquina.")
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.cauceAmberSoft)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color.cauceAmber.opacity(0.32), lineWidth: 0.75)
        )
        .accessibilityElement(children: .combine)
    }
}

/// Shown above stale data when a live system refresh fails while the bridge is still reachable.
struct SystemUpdateErrorStrip: View {
    let message: String
    let onRetry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .top, spacing: 8) {
                Image(systemName: "exclamationmark.triangle.fill")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color.cauceAmber)
                    .padding(.top, 1)
                    .accessibilityHidden(true)
                Text("No se pudo actualizar el estado del sistema")
                    .font(.cauceBody(.footnote, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
            }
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
            }
            .buttonStyle(.glass)
            .accessibilityLabel(Text("Reintentar carga del estado del sistema"))
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.cauceAmberSoft)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color.cauceLine, lineWidth: 0.75)
        )
    }
}

/// Oversized figure with a small caption and numeric text transition (disabled with Reduce Motion).
struct SystemBigFigure: View {
    let value: String
    let caption: String
    let numericValue: Double?
    var color: Color = .cauceInk

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(alignment: .lastTextBaseline, spacing: 8) {
            Text(value)
                .font(.cauceDisplay(34, relativeTo: .title, weight: .heavy))
                .tracking(-0.5)
                .monospacedDigit()
                .foregroundStyle(color)
                .contentTransition(.numericText(value: numericValue ?? 0))
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            Text(caption)
                .font(.cauceBody(.caption, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .animation(reduceMotion ? nil : .cauceSoft, value: numericValue)
    }
}
