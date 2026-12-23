import UIKit

/// Thin UIKit feedback wrappers. Every call takes the user's `hapticsEnabled` preference
/// so no view has to remember the guard.
@MainActor
enum CauceHaptics {
    /// Chip selection, range change, scrub tick.
    static func selection(enabled: Bool) {
        guard enabled else { return }
        let generator = UISelectionFeedbackGenerator()
        generator.selectionChanged()
    }

    /// Light physical tap. Defaults to `.light` intensity 1.
    static func impact(
        enabled: Bool,
        style: UIImpactFeedbackGenerator.FeedbackStyle = .light,
        intensity: CGFloat = 1.0
    ) {
        guard enabled else { return }
        let generator = UIImpactFeedbackGenerator(style: style)
        generator.prepare()
        generator.impactOccurred(intensity: intensity)
    }

    /// Successful connection, refresh finished.
    static func success(enabled: Bool) {
        guard enabled else { return }
        let generator = UINotificationFeedbackGenerator()
        generator.notificationOccurred(.success)
    }

    /// Soft warning (connection failed).
    static func warning(enabled: Bool) {
        guard enabled else { return }
        let generator = UINotificationFeedbackGenerator()
        generator.notificationOccurred(.warning)
    }

    /// Error (connection attempt failed).
    static func error(enabled: Bool) {
        guard enabled else { return }
        let generator = UINotificationFeedbackGenerator()
        generator.notificationOccurred(.error)
    }
}
