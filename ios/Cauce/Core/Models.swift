import Foundation
import SwiftUI

// MARK: - Ranges & app state enums

/// Time window supported by the bridge (`GET /api/snapshot?range=`).
enum SnapshotRange: String, CaseIterable, Codable, Hashable, Sendable, Identifiable {
    case today
    case sevenDays = "7d"
    case thirtyDays = "30d"
    case all

    var id: String { rawValue }

    /// Full Spanish label used in chips: "Hoy", "7 días", "30 días", "Todo".
    var title: String {
        switch self {
        case .today: return "Hoy"
        case .sevenDays: return "7 días"
        case .thirtyDays: return "30 días"
        case .all: return "Todo"
        }
    }

    /// Compact Spanish label for tight spaces: "Hoy", "7 d", "30 d", "Todo".
    var shortTitle: String {
        switch self {
        case .today: return "Hoy"
        case .sevenDays: return "7 d"
        case .thirtyDays: return "30 d"
        case .all: return "Todo"
        }
    }
}

/// Top-level sections of the tab bar.
enum AppTab: String, CaseIterable, Hashable, Sendable, Identifiable {
    case home
    case sessions
    case insights
    case system
    case settings

    var id: String { rawValue }

    var title: String {
        switch self {
        case .home: return "Ahora"
        case .sessions: return "Sesiones"
        case .insights: return "Análisis"
        case .system: return "Sistema"
        case .settings: return "Ajustes"
        }
    }

    var systemImage: String {
        switch self {
        case .home: return "water.waves"
        case .sessions: return "rectangle.stack"
        case .insights: return "scope"
        case .system: return "server.rack"
        case .settings: return "slider.horizontal.3"
        }
    }
}

/// Appearance preference. "Marea" is the dark estuary palette, "Amanecer" the light one.
enum AppearanceMode: String, CaseIterable, Codable, Hashable, Sendable, Identifiable {
    case system
    case dark
    case light

    var id: String { rawValue }

    var label: String {
        switch self {
        case .system: return "Sistema"
        case .dark: return "Marea"
        case .light: return "Amanecer"
        }
    }

    var colorScheme: ColorScheme? {
        switch self {
        case .system: return nil
        case .dark: return .dark
        case .light: return .light
        }
    }
}

/// Root phase of the app: onboarding (welcome + connect) or the tabbed main UI.
enum AppPhase: Equatable, Sendable {
    case onboarding
    case main
}

/// Connectivity state of the live bridge connection.
enum ConnectionStatus: Equatable, Sendable {
    case unknown
    case checking
    case online(latencyMs: Int)
    case offline(String)
    case demo

    var isOnline: Bool {
        if case .online = self { return true }
        return false
    }

    var isChecking: Bool {
        if case .checking = self { return true }
        return false
    }

    var isDemo: Bool {
        if case .demo = self { return true }
        return false
    }

    var isOffline: Bool {
        if case .offline = self { return true }
        return false
    }

    /// Health-check round trip in milliseconds when online.
    var latencyMs: Int? {
        if case .online(let latencyMs) = self { return latencyMs }
        return nil
    }

    /// Friendly Spanish explanation carried by `.offline`.
    var offlineMessage: String? {
        if case .offline(let message) = self { return message }
        return nil
    }

    /// Primary Spanish label: "En vivo · 32 ms", "Datos de ejemplo", "Sin conexión"…
    var label: String {
        switch self {
        case .unknown: return "Sin comprobar"
        case .checking: return "Comprobando…"
        case .online(let latencyMs): return "En vivo · \(latencyMs) ms"
        case .offline: return "Sin conexión"
        case .demo: return "Datos de ejemplo"
        }
    }

    /// Secondary line shown under `label` in settings, when there is something to add.
    var detail: String? {
        switch self {
        case .unknown:
            return nil
        case .checking:
            return "Contactando con el bridge…"
        case .online:
            return nil
        case .offline(let message):
            return message
        case .demo:
            return "Los datos de ejemplo no necesitan conexión."
        }
    }

    /// Semantic colour for the status dot and text accents.
    var color: Color {
        switch self {
        case .unknown: return .cauceMuted
        case .checking: return .cauceAmber
        case .online: return .caucePositive
        case .offline: return .cauceNegative
        case .demo: return .cauceAmber
        }
    }

    /// Whether `PulseDot` should animate for this state.
    var isPulsing: Bool {
        switch self {
        case .online, .checking: return true
        case .unknown, .offline, .demo: return false
        }
    }
}

// MARK: - Snapshot

struct Snapshot: Codable, Hashable, Sendable {
    var schemaVersion: Int
    var generatedAt: Double
    var range: SnapshotRangeInfo
    var source: SourceInfo
    var summary: SnapshotSummary
    var deltas: SnapshotDeltas
    var series: Series
    var hourly: [HourlyPoint]
    var weekly: [WeeklyPoint]
    var heatmap: [HeatCell]
    var models: [ModelUsage]
    var projects: [ProjectUsage]
    var tools: [ToolUsage]
    var sessions: [SessionSummary]
    var sessionTotal: Int
    var active: [SessionSummary]
    var insights: [Insight]
}

struct SnapshotRangeInfo: Codable, Hashable, Sendable {
    /// `today` | `7d` | `30d` | `all` (decoded as `SnapshotRange`).
    var key: SnapshotRange
    var from: Double
    var to: Double
    var timezone: String
}

struct SourceInfo: Codable, Hashable, Sendable {
    var kind: String
    var label: String
    var privacy: String
}

struct SnapshotSummary: Codable, Hashable, Sendable {
    var totalTokens: Double
    var billableTokens: Double
    var inputTokens: Double
    var outputTokens: Double
    var reasoningTokens: Double
    var cacheReadTokens: Double
    var cacheWriteTokens: Double
    var cost: Double
    var currency: String
    var sessions: Int
    var subagentSessions: Int
    var prompts: Int
    var steps: Int
    var toolCalls: Int
    var toolSucceeded: Int
    var toolFailed: Int
    var toolSuccessRate: Double
    var activeDays: Int
    var streakDays: Int
    var cacheHitRate: Double
    var cacheLeverage: Double
    var reasoningShare: Double
    var tokensPerStep: Double
    var tokensPerPrompt: Double
    var medianFirstTokenMs: Double?
    var medianStepDurationMs: Double?
    var medianOutputSpeed: Double?
    var avgSessionTokens: Double
    var maxSessionTokens: Double
    var peakHour: Int?
    var peakWeekday: Int?
    var busyMinutes: Double
    var tokensPerBusyMinute: Double
    var estimatedCacheSavings: Double?
}

struct SnapshotDeltas: Codable, Hashable, Sendable {
    var totalTokens: Double?
    var cost: Double?
    var sessions: Double?
    var prompts: Double?
    var outputTokens: Double?
    var cacheHitRate: Double?
    var reasoningShare: Double?
    var medianFirstTokenMs: Double?
    var tokensPerPrompt: Double?
}

struct Series: Codable, Hashable, Sendable {
    /// "hour" for `today`, "day" otherwise.
    var bucket: String
    var points: [SeriesPoint]

    var isHourly: Bool { bucket == "hour" }
}

struct SeriesPoint: Codable, Hashable, Sendable, Identifiable {
    var t: Double
    var label: String
    var totalTokens: Double
    var inputTokens: Double
    var outputTokens: Double
    var reasoningTokens: Double
    var cacheReadTokens: Double
    var cacheWriteTokens: Double
    var cost: Double
    var sessions: Int
    var prompts: Int
    var steps: Int
    var toolCalls: Int
    var avgFirstTokenMs: Double?

    var id: Double { t }
}

struct HourlyPoint: Codable, Hashable, Sendable, Identifiable {
    var hour: Int
    var totalTokens: Double
    var inputTokens: Double
    var outputTokens: Double
    var reasoningTokens: Double
    var cacheReadTokens: Double
    var cacheWriteTokens: Double
    var steps: Int
    var prompts: Int

    var id: Int { hour }
}

struct WeeklyPoint: Codable, Hashable, Sendable, Identifiable {
    /// 0 = Monday … 6 = Sunday.
    var weekday: Int
    var totalTokens: Double
    var steps: Int

    var id: Int { weekday }
}

struct HeatCell: Codable, Hashable, Sendable, Identifiable {
    /// 0 = Monday … 6 = Sunday, hour 0…23.
    var weekday: Int
    var hour: Int
    var totalTokens: Double
    var steps: Int

    var id: String { "\(weekday)-\(hour)" }
}

struct ModelUsage: Codable, Hashable, Sendable, Identifiable {
    var id: String
    var providerID: String
    var variant: String?
    var name: String
    var shortName: String
    var isFree: Bool
    var steps: Int
    var sessions: Int
    var share: Double
    var totalTokens: Double
    var inputTokens: Double
    var outputTokens: Double
    var reasoningTokens: Double
    var cacheReadTokens: Double
    var cacheWriteTokens: Double
    var cost: Double
    var cacheHitRate: Double
    var reasoningShare: Double
    var tokensPerStep: Double
    var avgFirstTokenMs: Double?
    var toolCalls: Int
    var toolSuccessRate: Double
}

struct ProjectUsage: Codable, Hashable, Sendable, Identifiable {
    var id: String
    var name: String
    var sessions: Int
    var totalTokens: Double
    var cost: Double
    var share: Double
    var lastActiveAt: Double
}

struct ToolUsage: Codable, Hashable, Sendable, Identifiable {
    var name: String
    var calls: Int
    var succeeded: Int
    var failed: Int
    var successRate: Double
    var share: Double
    var avgDurationMs: Double?

    var id: String { name }
}

// MARK: - Sessions

/// Lifecycle of a session as reported by the bridge.
enum SessionStatus: String, Codable, Hashable, Sendable, CaseIterable {
    case active
    case completed
    case failed
    case interrupted

    /// Unknown future values degrade to `completed` instead of failing the whole snapshot decode.
    init(from decoder: Decoder) throws {
        let raw = try decoder.singleValueContainer().decode(String.self)
        self = SessionStatus(rawValue: raw) ?? .completed
    }

    var label: String {
        switch self {
        case .active: return "En curso"
        case .completed: return "Completada"
        case .failed: return "Fallida"
        case .interrupted: return "Interrumpida"
        }
    }
}

/// Model reference embedded in session summaries, steps and session details (`ModelRef` in API.md).
struct SessionModelRef: Codable, Hashable, Sendable {
    var id: String
    var providerID: String
    var variant: String?
    var name: String
    var shortName: String
}

struct SessionProjectRef: Codable, Hashable, Sendable {
    var id: String
    var name: String
}

struct SessionSummary: Codable, Hashable, Sendable, Identifiable {
    var id: String
    var title: String
    var agent: String?
    var model: SessionModelRef
    var project: SessionProjectRef
    var startedAt: Double
    var updatedAt: Double
    var durationMs: Double
    var busyMs: Double
    var prompts: Int
    var steps: Int
    var toolCalls: Int
    var toolSucceeded: Int
    var toolFailed: Int
    var totalTokens: Double
    var inputTokens: Double
    var outputTokens: Double
    var reasoningTokens: Double
    var cacheReadTokens: Double
    var cacheWriteTokens: Double
    var cost: Double
    var cacheHitRate: Double
    var reasoningShare: Double
    var avgFirstTokenMs: Double?
    var outputSpeed: Double?
    var status: SessionStatus
    var parentID: String?
    var isSubagent: Bool

    var isActive: Bool { status == .active }

    /// Title fallback so rows never render an empty headline.
    var displayTitle: String {
        let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? "Sesión sin título" : trimmed
    }
}

enum InsightTone: String, Codable, Hashable, Sendable {
    case positive
    case neutral
    case warning

    init(from decoder: Decoder) throws {
        let raw = try decoder.singleValueContainer().decode(String.self)
        self = InsightTone(rawValue: raw) ?? .neutral
    }

    var label: String {
        switch self {
        case .positive: return "Positivo"
        case .neutral: return "Neutral"
        case .warning: return "Atención"
        }
    }

    var color: Color {
        switch self {
        case .positive: return .caucePositive
        case .neutral: return .cauceMuted
        case .warning: return .cauceCoral
        }
    }
}

struct Insight: Codable, Hashable, Sendable, Identifiable {
    var id: String
    var tone: InsightTone
    var title: String
    var detail: String
    /// Short figure shown large; the contract allows an empty string.
    var value: String
}

// MARK: - Session detail

struct SessionDetail: Codable, Hashable, Sendable {
    var schemaVersion: Int
    var generatedAt: Double
    var source: SourceInfo
    var session: SessionSummary
    var prompts: [PromptTick]
    var steps: [Step]
    var tools: [ToolUsage]
}

/// User-message timestamp. Prompt text is never sent by the bridge.
struct PromptTick: Codable, Hashable, Sendable {
    var at: Double
}

struct Step: Codable, Hashable, Sendable, Identifiable {
    var id: String
    var at: Double
    var completedAt: Double
    var agent: String?
    var model: SessionModelRef
    var inputTokens: Double
    var outputTokens: Double
    var reasoningTokens: Double
    var cacheReadTokens: Double
    var cacheWriteTokens: Double
    var totalTokens: Double
    var cost: Double
    /// "tool-calls", "stop", "error", "unknown"…
    var finish: String
    var firstTokenMs: Double?
    var durationMs: Double?
    var outputSpeed: Double?
    var toolCalls: Int
    var toolNames: [String]
}

// MARK: - Health

struct HealthResponse: Codable, Hashable, Sendable {
    var ok: Bool
    var name: String
    var version: String
    var time: Double
    var opencode: HealthOpenCode
    var error: String?
}

struct HealthOpenCode: Codable, Hashable, Sendable {
    var connected: Bool
    var dbPath: String?
    var version: String?
}

// MARK: - System (`GET /api/system`)

/// Host observability payload from `GET /api/system` (schemaVersion 1).
struct SystemInfo: Codable, Hashable, Sendable {
    var schemaVersion: Int
    var generatedAt: Double
    var source: SourceInfo
    var host: SystemHostInfo
    var uptime: SystemUptime
    var cpu: SystemCpuInfo
    var memory: SystemMemoryInfo
    var storage: SystemStorageInfo
    var network: SystemNetworkInfo
    var services: SystemServicesInfo
    var processes: SystemProcessesInfo
    var bridge: SystemBridgeInfo
}

struct SystemHostInfo: Codable, Hashable, Sendable {
    var hostname: String
    var platform: String
    var distro: String?
    var kernel: String
    var arch: String
    var hardwareVendor: String?
    var hardwareModel: String?
    var timezone: String
    var rebootRequired: Bool
}

struct SystemUptime: Codable, Hashable, Sendable {
    /// Seconds since boot (`os.uptime()`, rounded down by the bridge).
    var seconds: Double
    /// Unix timestamp in milliseconds (`generatedAt - seconds * 1000`).
    var bootedAt: Double
}

struct SystemCpuInfo: Codable, Hashable, Sendable {
    var available: Bool
    var model: String?
    var cores: Int
    var speedMHz: Double?
    var usage: Double?
    var perCore: [Double]
    /// `[1m, 5m, 15m]`; the UI requires at least three values before rendering them.
    var loadAverage: [Double]
    var temperatureC: Double?
}

struct SystemMemoryInfo: Codable, Hashable, Sendable {
    var available: Bool
    var totalBytes: Double
    var usedBytes: Double
    var availableBytes: Double
    var freeBytes: Double
    var buffersBytes: Double
    var cachedBytes: Double
    var swapTotalBytes: Double
    var swapUsedBytes: Double
    var usedPct: Double
    var swapUsedPct: Double
}

struct SystemStorageItem: Codable, Hashable, Sendable, Identifiable {
    var mount: String
    var device: String?
    var filesystem: String?
    var totalBytes: Double
    var usedBytes: Double
    var availableBytes: Double
    var usedPct: Double

    var id: String { mount }
}

struct SystemStorageInfo: Codable, Hashable, Sendable {
    var available: Bool
    var items: [SystemStorageItem]
}

struct SystemNetworkInterface: Codable, Hashable, Sendable, Identifiable {
    var name: String
    var addresses: [String]
    var state: String
    var rxBytes: Double
    var txBytes: Double

    var id: String { name }
}

struct SystemNetworkInfo: Codable, Hashable, Sendable {
    var available: Bool
    var interfaces: [SystemNetworkInterface]
    var listeningPorts: [Int]
}

struct SystemServiceItem: Codable, Hashable, Sendable, Identifiable {
    var name: String
    var active: String
    var sub: String

    var id: String { name }
}

struct SystemServicesInfo: Codable, Hashable, Sendable {
    var available: Bool
    var running: Int
    var failed: Int
    var items: [SystemServiceItem]
}

struct SystemProcessItem: Codable, Hashable, Sendable, Identifiable {
    var pid: Int
    var name: String
    var rssBytes: Double

    var id: Int { pid }
}

struct SystemProcessesInfo: Codable, Hashable, Sendable {
    var available: Bool
    var total: Int
    var top: [SystemProcessItem]
}

struct SystemBridgeInfo: Codable, Hashable, Sendable {
    var pid: Int
    var version: String
    var nodeVersion: String
    var uptimeSeconds: Double
    var rssBytes: Double
    var tokenProtected: Bool
}
