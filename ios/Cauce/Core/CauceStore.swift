import Foundation
import Observation
import SwiftUI

/// Single source of truth for the app: connection, snapshots, live polling, settings and cache.
///
/// Conventions other screens rely on:
/// - `snapshots[range]` holds the freshest decoded snapshot. While a live refresh is failing the
///   previous snapshot (memory or disk cache) is kept, so render data whenever a snapshot exists.
/// - `errors[range]` carries the Spanish failure message of the last attempt. It can be non-nil
///   even when a stale snapshot is still displayed: show the error panel only when the snapshot
///   for that range is `nil`.
/// - `isOfflineWithCache` tells you when to show the persistent "Sin conexión · últimos datos…" strip.
/// - `loadingRanges` tells you when to show skeletons for a range that has no snapshot yet.
@MainActor
@Observable
final class CauceStore {
    // MARK: - Observable state

    var phase: AppPhase = .onboarding
    var connectionStatus: ConnectionStatus = .unknown
    var snapshots: [SnapshotRange: Snapshot] = [:]
    var details: [String: SessionDetail] = [:]
    var loadingRanges: Set<SnapshotRange> = []
    var errors: [SnapshotRange: String] = [:]
    /// Last successful host observability payload (`GET /api/system`), live or demo.
    var systemInfo: SystemInfo?
    /// Friendly Spanish message of the last failed system attempt. May be non-nil while a
    /// previous `systemInfo` is still displayed (refresh failed); show the error panel only
    /// when `systemInfo == nil`.
    var systemError: String?
    var systemLoading: Bool = false
    var systemUpdatedAt: Date?
    var lastSyncAt: Date?
    var insightsRange: SnapshotRange = .sevenDays
    var selectedTab: AppTab = .home
    var monthlyGoalMillions: Int = 600
    var refreshSeconds: Int = 15
    var appearance: AppearanceMode = .system
    var hapticsEnabled: Bool = true
    var searchQuery: String = ""
    var isDemo: Bool = false
    var serverURLString: String = ""

    // MARK: - Private state

    private let settings = SettingsStore()
    private var token: String = ""
    private var didBootstrap = false
    private var authFailedThisCycle = false
    /// Bumped whenever the data source changes (connect, demo, logout). In-flight responses
    /// from an older generation are dropped instead of overwriting the current source.
    private var connectionGeneration = 0

    // MARK: - Computed convenience

    var snapshotToday: Snapshot? { snapshots[.today] }

    /// Best snapshot for session lists: prefers `.all`, then 30 d, then 7 d.
    var snapshotSessions: Snapshot? {
        snapshots[.all] ?? snapshots[.thirtyDays] ?? snapshots[.sevenDays]
    }

    var snapshotInsights: Snapshot? { snapshots[insightsRange] }

    /// True when a live bridge is configured (even if it is momentarily offline and showing cache).
    var isLive: Bool {
        !isDemo && CauceAPI.normalizeBaseURL(serverURLString) != nil
    }

    var hasCompletedOnboarding: Bool { phase == .main }

    var monthlyGoalTokens: Double { Double(monthlyGoalMillions) * 1_000_000 }

    /// True while live mode shows stale data because the bridge cannot be reached.
    var isOfflineWithCache: Bool {
        guard isLive, !snapshots.isEmpty else { return false }
        if case .offline = connectionStatus { return true }
        return false
    }

    /// Normalized bridge URL for the current `serverURLString`, if valid.
    var normalizedServerURL: URL? { CauceAPI.normalizeBaseURL(serverURLString) }

    /// Token for the connection form (prefills the SecureField in edit mode).
    func currentToken() -> String { token }

    private var authToken: String? {
        let trimmed = token.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }

    /// Sum of `.all` series points whose timestamp falls in the current calendar month (local time).
    /// Returns nil when the `.all` snapshot has not been loaded yet.
    var monthlyTokensThisMonth: Double? {
        guard let snapshot = snapshots[.all] else { return nil }
        let calendar = Calendar.current
        let now = Date()
        let current = calendar.dateComponents([.year, .month], from: now)
        var total: Double = 0
        for point in snapshot.series.points {
            let date = Date(timeIntervalSince1970: point.t / 1000)
            let parts = calendar.dateComponents([.year, .month], from: date)
            if parts.year == current.year && parts.month == current.month {
                total += point.totalTokens
            }
        }
        return total
    }

    /// Linear projection to the end of the current month from month-to-date tokens and elapsed days.
    /// Nil when `.all` is unavailable or the elapsed fraction of the month is zero.
    var monthlyProjection: Double? {
        guard let monthToDate = monthlyTokensThisMonth else { return nil }
        let calendar = Calendar.current
        let now = Date()
        let day = calendar.component(.day, from: now)
        guard day >= 1 else { return nil }
        let daysInMonth = calendar.range(of: .day, in: .month, for: now)?.count ?? 30
        let startOfDay = calendar.startOfDay(for: now)
        let fraction = max(0, min(now.timeIntervalSince(startOfDay) / 86_400, 1))
        let elapsedDays = Double(day - 1) + fraction
        guard elapsedDays > 0, daysInMonth > 0 else { return nil }
        return monthToDate / elapsedDays * Double(daysInMonth)
    }

    /// Sum of `.all` series points from the last 30 days. Useful as a clearly-labelled fallback
    /// when the current calendar month has no data (for example demo data anchored elsewhere).
    var monthlyTokensLast30Days: Double? {
        guard let snapshot = snapshots[.all] else { return nil }
        let cutoff = Date().timeIntervalSince1970 * 1000 - 30 * 86_400 * 1000
        return snapshot.series.points
            .filter { $0.t >= cutoff }
            .reduce(0) { $0 + $1.totalTokens }
    }

    // MARK: - Lifecycle

    /// Loads persisted preferences and restores the last mode. Runs once; safe to call from `.task`.
    func bootstrap() async {
        guard !didBootstrap else { return }
        didBootstrap = true

        serverURLString = settings.serverURL
        token = settings.token
        insightsRange = settings.insightsRange
        monthlyGoalMillions = settings.monthlyGoalMillions
        refreshSeconds = settings.refreshSeconds
        appearance = settings.appearance
        hapticsEnabled = settings.hapticsEnabled
        isDemo = settings.isDemo

        guard settings.hasCompletedOnboarding else {
            phase = .onboarding
            return
        }

        if isDemo {
            phase = .main
            await enterDemo()
            return
        }

        if normalizedServerURL != nil {
            phase = .main
            connectionStatus = .checking
            preloadCachedSnapshots()
            await refreshAll(force: true)
        } else {
            // Onboarding was finished without a usable bridge or demo mode: start over cleanly.
            phase = .onboarding
            settings.hasCompletedOnboarding = false
        }
    }

    /// Enters demo mode: reloads the four bundled snapshots and shows the main UI.
    func enterDemo() async {
        connectionGeneration += 1
        loadingRanges.removeAll()
        isDemo = true
        settings.isDemo = true
        settings.hasCompletedOnboarding = true
        phase = .main
        details.removeAll()
        errors.removeAll()
        resetSystemState()
        await loadDemoSnapshots(force: true)
    }

    /// Alias used by the settings toggle.
    func switchToDemoFromSettings() async {
        await enterDemo()
    }

    // MARK: - Connect (live)

    /// Validates URL + token against the bridge, persists the configuration and enters the app.
    /// Returns nil on success, or a friendly Spanish message on failure (state is left untouched).
    func connect(serverURL: String, token rawToken: String) async -> String? {
        guard let baseURL = CauceAPI.normalizeBaseURL(serverURL) else {
            return CauceAPIError.invalidURL.errorDescription ?? "La dirección del bridge no es válida."
        }
        let trimmedToken = rawToken.trimmingCharacters(in: .whitespacesAndNewlines)
        let auth: String? = trimmedToken.isEmpty ? nil : trimmedToken

        let healthStart = Date()
        do {
            _ = try await CauceAPI.health(baseURL: baseURL, token: auth)
            let latency = Int(max(0, Date().timeIntervalSince(healthStart) * 1000))
            // Verify data access (token) before committing anything.
            let today = try await CauceAPI.snapshot(
                baseURL: baseURL,
                token: auth,
                range: .today,
                timezone: TimeZone.current.identifier
            )

            // Commit the live configuration. Bumping the generation invalidates any
            // in-flight request from the previous source before state is replaced.
            connectionGeneration += 1
            clearCache()
            snapshots.removeAll()
            details.removeAll()
            errors.removeAll()
            loadingRanges.removeAll()
            resetSystemState()
            authFailedThisCycle = false
            serverURLString = baseURL.absoluteString
            token = trimmedToken
            isDemo = false
            settings.serverURL = serverURLString
            settings.token = trimmedToken
            settings.isDemo = false
            settings.hasCompletedOnboarding = true
            snapshots[.today] = today
            writeCache(today, for: .today)
            lastSyncAt = Date()
            connectionStatus = .online(latencyMs: latency)
            phase = .main
            CauceHaptics.success(enabled: hapticsEnabled)

            // The connection is validated and persisted: return immediately so the sheet can
            // dismiss. Secondary ranges and the health confirmation load in the background
            // under this generation and are ignored if the source changes again.
            let generation = connectionGeneration
            let range = insightsRange
            Task { @MainActor in
                if range != .today {
                    await self.load(range, force: true)
                }
            }
            Task { @MainActor in
                await self.load(.all, force: true)
            }
            Task { @MainActor in
                await self.loadSystemInfo(force: true)
            }
            Task { @MainActor in
                let status = await self.healthStatus(baseURL: baseURL)
                guard self.phase == .main, !self.isDemo,
                      generation == self.connectionGeneration, !Task.isCancelled else { return }
                self.applyCycleStatus(status)
            }
            return nil
        } catch is CancellationError {
            return "La conexión se canceló antes de terminar."
        } catch {
            let message = Self.friendlyMessage(for: error)
            CauceHaptics.error(enabled: hapticsEnabled)
            return message
        }
    }

    // MARK: - Loading snapshots

    /// Loads one range. Skips when fresh data or an in-flight request already exists (unless `force`).
    /// Never throws: failures keep the previous snapshot and are reported through `errors[range]`.
    func load(_ range: SnapshotRange, force: Bool = false) async {
        if loadingRanges.contains(range) { return }
        if !force, snapshots[range] != nil { return }

        let generation = connectionGeneration
        loadingRanges.insert(range)
        defer {
            // Only clear our own marker: if the source changed, `loadingRanges` was
            // already reset and may now belong to a newer request for the same range.
            if generation == connectionGeneration {
                loadingRanges.remove(range)
            }
        }

        if isDemo {
            do {
                let snapshot = try DemoData.snapshot(for: range)
                guard isDemo, generation == connectionGeneration else { return }
                snapshots[range] = snapshot
                errors[range] = nil
                lastSyncAt = Date()
                connectionStatus = .demo
            } catch {
                guard isDemo, generation == connectionGeneration else { return }
                errors[range] = Self.friendlyMessage(for: error)
            }
            return
        }

        guard let baseURL = normalizedServerURL else {
            errors[range] = "Configura la dirección del bridge para ver tus datos."
            return
        }

        do {
            let snapshot = try await CauceAPI.snapshot(
                baseURL: baseURL,
                token: authToken,
                range: range,
                timezone: TimeZone.current.identifier
            )
            // Drop late responses from a previous source or after returning to onboarding.
            guard phase == .main, !isDemo, generation == connectionGeneration else { return }
            snapshots[range] = snapshot
            errors[range] = nil
            lastSyncAt = Date()
            writeCache(snapshot, for: range)
        } catch is CancellationError {
            return
        } catch {
            guard phase == .main, !isDemo, generation == connectionGeneration else { return }
            if let apiError = error as? CauceAPIError, case .unauthorized = apiError {
                authFailedThisCycle = true
            }
            errors[range] = Self.friendlyMessage(for: error)
            // Offline fallback: if nothing is in memory, use the cached snapshot for this range.
            if snapshots[range] == nil, let cached = readCache(for: range) {
                snapshots[range] = cached
            }
        }
    }

    /// Reloads `.today`, the selected insights range, `.all` and `/api/system` concurrently, and
    /// refreshes the connection status with a silent health check. Fast enough for `.refreshable`.
    func refreshAll(force: Bool = true) async {
        if isDemo {
            await loadDemoSnapshots(force: force)
            return
        }
        guard let baseURL = normalizedServerURL else { return }

        let range = insightsRange
        let generation = connectionGeneration
        authFailedThisCycle = false
        let todayTask = Task { () -> Void in
            await self.load(.today, force: force)
        }
        let rangeTask = Task { () -> Void in
            if range != .today {
                await self.load(range, force: force)
            }
        }
        let allTask = Task { () -> Void in
            await self.load(.all, force: force)
        }
        let systemTask = Task { () -> Void in
            await self.loadSystemInfo(force: force)
        }
        let healthTask = Task { await self.healthStatus(baseURL: baseURL) }
        _ = await todayTask.value
        _ = await rangeTask.value
        _ = await allTask.value
        _ = await systemTask.value
        let status = await healthTask.value
        guard !Task.isCancelled, phase == .main, !isDemo, generation == connectionGeneration else { return }
        applyCycleStatus(status)
    }

    // MARK: - System observability

    /// Loads `GET /api/system` (or the bundled demo fixture). Never throws: failures keep the
    /// previous payload and are reported through `systemError`. Triggers: `connect`, `refreshAll`,
    /// the periodic poll, entering the Sistema tab (`.task`) and pull-to-refresh.
    func loadSystemInfo(force: Bool = false) async {
        guard phase == .main else { return }
        if systemLoading { return }
        if !force, systemInfo != nil { return }

        let generation = connectionGeneration
        systemLoading = true
        defer {
            // Only clear our own marker: if the source changed, a newer request owns this flag.
            if generation == connectionGeneration {
                systemLoading = false
            }
        }

        if isDemo {
            guard phase == .main, isDemo, generation == connectionGeneration else { return }
            applyDemoSystemInfo()
            return
        }

        guard let baseURL = normalizedServerURL else {
            guard phase == .main, !isDemo, generation == connectionGeneration else { return }
            systemError = "Configura la dirección del bridge para ver el estado del servidor."
            return
        }

        do {
            let info = try await CauceAPI.fetchSystemInfo(baseURL: baseURL, token: authToken)
            // Drop late responses from a previous source or after returning to onboarding.
            guard phase == .main, !isDemo, generation == connectionGeneration else { return }
            systemInfo = info
            systemError = nil
            systemUpdatedAt = Date()
        } catch is CancellationError {
            return
        } catch {
            guard phase == .main, !isDemo, generation == connectionGeneration else { return }
            systemError = Self.friendlyMessage(for: error)
        }
    }

    private func resetSystemState() {
        systemInfo = nil
        systemError = nil
        systemLoading = false
        systemUpdatedAt = nil
    }

    private func applyDemoSystemInfo() {
        systemInfo = DemoData.demoSystemInfo
        systemError = nil
        systemLoading = false
        systemUpdatedAt = Date()
    }

    // MARK: - Session detail

    /// Returns the cached detail, otherwise fetches it (demo bundle or live API) and caches it.
    /// Returns nil on failure so the detail screen can show its own error state with retry.
    func loadDetail(id: String) async -> SessionDetail? {
        if let cached = details[id] { return cached }

        if isDemo {
            if let detail = try? DemoData.sessionDetail(id: id) {
                details[id] = detail
                return detail
            }
            return nil
        }

        guard let baseURL = normalizedServerURL else { return nil }
        do {
            let detail = try await CauceAPI.sessionDetail(baseURL: baseURL, token: authToken, id: id)
            details[id] = detail
            return detail
        } catch is CancellationError {
            return nil
        } catch {
            return details[id]
        }
    }

    // MARK: - Connection status

    /// Checks the live bridge now, exposing `.checking` while the request runs.
    /// In demo mode it simply stays in `.demo`.
    func pingLive() async {
        if isDemo {
            connectionStatus = .demo
            return
        }
        guard let baseURL = normalizedServerURL else {
            connectionStatus = .offline("Configura la dirección del bridge para comprobar la conexión.")
            return
        }
        let previous = connectionStatus
        connectionStatus = .checking
        let start = Date()
        do {
            _ = try await CauceAPI.health(baseURL: baseURL, token: authToken)
            let latency = Int(max(0, Date().timeIntervalSince(start) * 1000))
            connectionStatus = .online(latencyMs: latency)
        } catch is CancellationError {
            connectionStatus = previous
        } catch {
            connectionStatus = .offline(Self.friendlyMessage(for: error))
        }
    }

    private func healthStatus(baseURL: URL) async -> ConnectionStatus {
        let start = Date()
        do {
            _ = try await CauceAPI.health(baseURL: baseURL, token: authToken)
            let latency = Int(max(0, Date().timeIntervalSince(start) * 1000))
            return .online(latencyMs: latency)
        } catch is CancellationError {
            return connectionStatus
        } catch {
            return .offline(Self.friendlyMessage(for: error))
        }
    }

    private func applyCycleStatus(_ health: ConnectionStatus) {
        if authFailedThisCycle {
            connectionStatus = .offline(CauceAPIError.unauthorized.errorDescription ?? "El token de acceso no es válido.")
        } else {
            connectionStatus = health
        }
    }

    // MARK: - Settings

    /// Selects the insights range, persists it and loads it if needed.
    func setInsightsRange(_ range: SnapshotRange) async {
        insightsRange = range
        settings.insightsRange = range
        await load(range)
    }

    func setAppearance(_ mode: AppearanceMode) {
        appearance = mode
        settings.appearance = mode
    }

    func setMonthlyGoal(_ millions: Int) {
        let clamped = min(max(millions, SettingsStore.monthlyGoalRange.lowerBound), SettingsStore.monthlyGoalRange.upperBound)
        monthlyGoalMillions = clamped
        settings.monthlyGoalMillions = clamped
    }

    /// Allowed values: 5, 15, 30 or 0 (manual). Anything else falls back to 15.
    func setRefreshSeconds(_ seconds: Int) {
        let value = SettingsStore.allowedRefreshSeconds.contains(seconds) ? seconds : 15
        refreshSeconds = value
        settings.refreshSeconds = value
    }

    func setHapticsEnabled(_ enabled: Bool) {
        hapticsEnabled = enabled
        settings.hapticsEnabled = enabled
    }

    /// Returns to onboarding and clears in-memory data. Server URL and token are kept so the
    /// connection sheet can be prefilled next time.
    func logoutToOnboarding() {
        connectionGeneration += 1
        phase = .onboarding
        settings.hasCompletedOnboarding = false
        isDemo = false
        settings.isDemo = false
        snapshots.removeAll()
        details.removeAll()
        errors.removeAll()
        loadingRanges.removeAll()
        lastSyncAt = nil
        resetSystemState()
        connectionStatus = .unknown
        selectedTab = .home
        searchQuery = ""
    }

    // MARK: - Polling

    /// Cancellable auto-refresh loop. Wakes every `refreshSeconds` (or 60 s when manual) and
    /// refreshes `.today`, the insights range and system status only while live in the main UI.
    func startPolling() async {
        while !Task.isCancelled {
            let seconds = refreshSeconds > 0 ? refreshSeconds : 60
            do {
                try await Task<Never, Never>.sleep(nanoseconds: UInt64(seconds) * 1_000_000_000)
            } catch {
                break
            }
            guard !Task.isCancelled else { break }
            guard phase == .main, isLive, refreshSeconds > 0, let baseURL = normalizedServerURL else {
                continue
            }
            await pollOnce(baseURL: baseURL)
        }
    }

    private func pollOnce(baseURL: URL) async {
        let range = insightsRange
        let generation = connectionGeneration
        authFailedThisCycle = false
        let todayTask = Task { () -> Void in
            await self.load(.today, force: true)
        }
        let rangeTask = Task { () -> Void in
            if range != .today {
                await self.load(range, force: true)
            }
        }
        let systemTask = Task { () -> Void in
            await self.loadSystemInfo(force: true)
        }
        let healthTask = Task { await self.healthStatus(baseURL: baseURL) }
        _ = await todayTask.value
        _ = await rangeTask.value
        _ = await systemTask.value
        let status = await healthTask.value
        guard !Task.isCancelled, phase == .main, !isDemo, generation == connectionGeneration else { return }
        applyCycleStatus(status)
    }

    // MARK: - Demo loading

    private func loadDemoSnapshots(force: Bool) async {
        for range in SnapshotRange.allCases {
            if !force, snapshots[range] != nil { continue }
            loadingRanges.insert(range)
            do {
                let snapshot = try DemoData.snapshot(for: range)
                snapshots[range] = snapshot
                errors[range] = nil
            } catch {
                errors[range] = Self.friendlyMessage(for: error)
            }
            loadingRanges.remove(range)
        }
        connectionStatus = .demo
        lastSyncAt = Date()
        applyDemoSystemInfo()
    }

    // MARK: - Live cache (Application Support/Cauce/cache)

    private var cacheDirectory: URL? {
        let fileManager = FileManager.default
        guard let base = try? fileManager.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        ) else { return nil }
        let directory = base
            .appendingPathComponent("Cauce", isDirectory: true)
            .appendingPathComponent("cache", isDirectory: true)
        if !fileManager.fileExists(atPath: directory.path) {
            try? fileManager.createDirectory(at: directory, withIntermediateDirectories: true, attributes: nil)
        }
        return directory
    }

    private func cacheURL(for range: SnapshotRange) -> URL? {
        cacheDirectory?.appendingPathComponent("snapshot-\(range.rawValue).json")
    }

    private func writeCache(_ snapshot: Snapshot, for range: SnapshotRange) {
        guard !isDemo, let url = cacheURL(for: range), let data = try? JSONEncoder().encode(snapshot) else { return }
        try? data.write(to: url, options: .atomic)
    }

    private func readCache(for range: SnapshotRange) -> Snapshot? {
        guard let url = cacheURL(for: range),
              let data = try? Data(contentsOf: url),
              let snapshot = try? JSONDecoder().decode(Snapshot.self, from: data) else { return nil }
        if let attributes = try? FileManager.default.attributesOfItem(atPath: url.path),
           let modified = attributes[.modificationDate] as? Date {
            if lastSyncAt == nil || (lastSyncAt ?? .distantPast) < modified {
                lastSyncAt = modified
            }
        }
        return snapshot
    }

    private func preloadCachedSnapshots() {
        let wanted: [SnapshotRange] = [.today, insightsRange, .all]
        for range in wanted where snapshots[range] == nil {
            if let cached = readCache(for: range) {
                snapshots[range] = cached
            }
        }
    }

    private func clearCache() {
        guard let directory = cacheDirectory else { return }
        try? FileManager.default.removeItem(at: directory)
    }

    // MARK: - Helpers

    private static func friendlyMessage(for error: Error) -> String {
        if let apiError = error as? CauceAPIError {
            return apiError.errorDescription ?? "No se pudo conectar con el bridge. Comprueba que esté encendido y en la misma red."
        }
        if let demoError = error as? DemoDataError {
            return demoError.errorDescription ?? "No se pudieron cargar los datos de ejemplo."
        }
        if let localized = (error as? LocalizedError)?.errorDescription, !localized.isEmpty {
            return localized
        }
        return "No se pudo conectar con el bridge. Comprueba que esté encendido y en la misma red."
    }
}
