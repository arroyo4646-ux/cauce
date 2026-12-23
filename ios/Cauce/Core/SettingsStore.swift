import Foundation

/// Persists non-secret preferences in `UserDefaults` and proxies the bridge token to the Keychain.
///
/// Keys are namespaced with `cauce.` so they never collide with system or third-party defaults.
struct SettingsStore {
    enum Keys {
        static let serverURL = "cauce.serverURL"
        static let hasCompletedOnboarding = "cauce.hasCompletedOnboarding"
        static let isDemo = "cauce.isDemo"
        static let insightsRange = "cauce.insightsRange"
        static let monthlyGoalMillions = "cauce.monthlyGoalMillions"
        static let refreshSeconds = "cauce.refreshSeconds"
        static let appearance = "cauce.appearance"
        static let hapticsEnabled = "cauce.hapticsEnabled"
    }

    /// Auto-refresh presets offered in Ajustes: 5 s, 15 s, 30 s and Manual (0).
    static let allowedRefreshSeconds = [0, 5, 15, 30]
    static let monthlyGoalRange = 100...3000

    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    // MARK: - Server & mode

    var serverURL: String {
        get { defaults.string(forKey: Keys.serverURL) ?? "" }
        nonmutating set { defaults.set(newValue, forKey: Keys.serverURL) }
    }

    var hasCompletedOnboarding: Bool {
        get { defaults.bool(forKey: Keys.hasCompletedOnboarding) }
        nonmutating set { defaults.set(newValue, forKey: Keys.hasCompletedOnboarding) }
    }

    var isDemo: Bool {
        get { defaults.bool(forKey: Keys.isDemo) }
        nonmutating set { defaults.set(newValue, forKey: Keys.isDemo) }
    }

    // MARK: - Insights & goal

    var insightsRange: SnapshotRange {
        get {
            guard let raw = defaults.string(forKey: Keys.insightsRange),
                  let range = SnapshotRange(rawValue: raw) else { return .sevenDays }
            return range
        }
        nonmutating set { defaults.set(newValue.rawValue, forKey: Keys.insightsRange) }
    }

    var monthlyGoalMillions: Int {
        get {
            guard defaults.object(forKey: Keys.monthlyGoalMillions) != nil else { return 600 }
            let value = defaults.integer(forKey: Keys.monthlyGoalMillions)
            return min(max(value, SettingsStore.monthlyGoalRange.lowerBound), SettingsStore.monthlyGoalRange.upperBound)
        }
        nonmutating set {
            let clamped = min(max(newValue, SettingsStore.monthlyGoalRange.lowerBound), SettingsStore.monthlyGoalRange.upperBound)
            defaults.set(clamped, forKey: Keys.monthlyGoalMillions)
        }
    }

    // MARK: - Refresh

    var refreshSeconds: Int {
        get {
            guard defaults.object(forKey: Keys.refreshSeconds) != nil else { return 15 }
            let value = defaults.integer(forKey: Keys.refreshSeconds)
            return SettingsStore.allowedRefreshSeconds.contains(value) ? value : 15
        }
        nonmutating set {
            let value = SettingsStore.allowedRefreshSeconds.contains(newValue) ? newValue : 15
            defaults.set(value, forKey: Keys.refreshSeconds)
        }
    }

    // MARK: - Appearance & haptics

    var appearance: AppearanceMode {
        get {
            guard let raw = defaults.string(forKey: Keys.appearance),
                  let mode = AppearanceMode(rawValue: raw) else { return .system }
            return mode
        }
        nonmutating set { defaults.set(newValue.rawValue, forKey: Keys.appearance) }
    }

    var hapticsEnabled: Bool {
        get {
            guard defaults.object(forKey: Keys.hapticsEnabled) != nil else { return true }
            return defaults.bool(forKey: Keys.hapticsEnabled)
        }
        nonmutating set { defaults.set(newValue, forKey: Keys.hapticsEnabled) }
    }

    // MARK: - Secret (Keychain)

    /// Bearer token. Stored in the Keychain, never in `UserDefaults`.
    var token: String {
        get { KeychainStore.read() ?? "" }
        nonmutating set { KeychainStore.save(newValue) }
    }
}
