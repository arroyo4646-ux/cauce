import Foundation
import SwiftUI

// MARK: - Formatting helpers specific to Ahora

enum HomeFormat {
    private static let dateFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "es_ES")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.dateFormat = "EEEE, d MMM"
        return formatter
    }()

    /// "Hoy · miércoles, 23 dic" when the snapshot was generated today, otherwise "Miércoles, 23 dic".
    static func dateCaption(_ ms: Double) -> String {
        guard ms.isFinite else { return "Hoy" }
        let date = Date(timeIntervalSince1970: ms / 1000)
        let formatted = dateFormatter.string(from: date)
        guard !formatted.isEmpty else { return "Hoy" }
        if Calendar.current.isDateInToday(date) {
            return "Hoy · \(formatted)"
        }
        return String(formatted.prefix(1)).uppercased() + String(formatted.dropFirst())
    }
}

// MARK: - Hairline

/// Hairline separator used between rows inside glass panels (never glass-on-glass).
struct HomeHairline: View {
    var body: some View {
        Rectangle()
            .fill(Color.cauceLine)
            .frame(height: 0.75)
            .accessibilityHidden(true)
    }
}

// MARK: - Offline strip

/// Persistent inline strip shown when live mode is displaying cached data while offline.
struct HomeOfflineStrip: View {
    let lastSyncAt: Date?

    private var relativeText: String {
        guard let lastSyncAt else { return "hace un momento" }
        let ms = lastSyncAt.timeIntervalSince1970 * 1000
        return CauceFormat.relative(ms)
    }

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "wifi.slash")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(Color.cauceCoral)
                .accessibilityHidden(true)
            Text("Sin conexión · últimos datos de \(relativeText)")
                .font(.cauceBody(.footnote, weight: .medium))
                .foregroundStyle(Color.cauceInk)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.cauceAmberSoft)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color.cauceAmber.opacity(0.32), lineWidth: 0.75)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Sin conexión. Mostrando los últimos datos disponibles, actualizados \(relativeText)."))
    }
}

// MARK: - Footer

/// Freshness footer: demo note or live refresh cadence.
struct HomeFooterLine: View {
    let isDemo: Bool
    let refreshSeconds: Int
    let lastSyncAt: Date?

    private var relativeText: String {
        guard let lastSyncAt else { return "recientemente" }
        let nowMs = Date().timeIntervalSince1970 * 1000
        let syncMs = lastSyncAt.timeIntervalSince1970 * 1000
        return CauceFormat.relative(syncMs, now: nowMs)
    }

    private var line: String {
        if isDemo {
            return "Datos de ejemplo · actualizado \(relativeText)"
        }
        if refreshSeconds > 0 {
            return "Actualizado \(relativeText) · cada \(refreshSeconds) s"
        }
        return "Actualizado \(relativeText) · manual"
    }

    var body: some View {
        Text(line)
            .font(.cauceBody(.caption, weight: .medium))
            .foregroundStyle(Color.cauceMuted)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .center)
            .accessibilityLabel(Text(line))
    }
}

// MARK: - Refresh toolbar icon

/// Native toolbar glyph that rotates only while a refresh is in flight. Static with Reduce Motion.
struct HomeRefreshIcon: View {
    let isSpinning: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var spinStart: Date = Date()

    private var isRotating: Bool { isSpinning && !reduceMotion }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: !isRotating)) { timeline in
            let angle: Double = {
                guard isRotating else { return 0 }
                let elapsed = max(0, timeline.date.timeIntervalSince(spinStart))
                let period = 0.9
                return (elapsed.truncatingRemainder(dividingBy: period) / period) * 360
            }()
            Image(systemName: "arrow.clockwise")
                .font(.system(size: 16, weight: .semibold))
                .rotationEffect(.degrees(angle))
        }
        .onChange(of: isSpinning) { _, spinning in
            if spinning { spinStart = Date() }
        }
    }
}
