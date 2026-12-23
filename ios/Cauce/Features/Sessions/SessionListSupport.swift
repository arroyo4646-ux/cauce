import Foundation

/// Filter scopes for the session list: every session, top-level sessions only, or subagents only.
enum SessionsScope: String, CaseIterable, Identifiable {
    case all
    case main
    case subagents

    var id: String { rawValue }

    var title: String {
        switch self {
        case .all: return "Todas"
        case .main: return "Principales"
        case .subagents: return "Subagentes"
        }
    }

    func matches(_ session: SessionSummary) -> Bool {
        switch self {
        case .all: return true
        case .main: return !session.isSubagent
        case .subagents: return session.isSubagent
        }
    }
}

/// Calendar-day buckets used to group sessions, ordered newest to oldest.
enum SessionDayGroup: String, CaseIterable, Identifiable {
    case today
    case yesterday
    case thisWeek
    case earlier

    var id: String { rawValue }

    var title: String {
        switch self {
        case .today: return "Hoy"
        case .yesterday: return "Ayer"
        case .thisWeek: return "Esta semana"
        case .earlier: return "Anteriores"
        }
    }
}

/// Position-indexed element used by `ForEach` when the row's identity is its order
/// (keeps view builders free of tuple key paths and tuple destructuring).
struct SessionIndexed<Element>: Identifiable {
    let index: Int
    let element: Element

    var id: Int { index }

    static func wrap(_ elements: [Element]) -> [SessionIndexed<Element>] {
        elements.enumerated().map { SessionIndexed(index: $0.offset, element: $0.element) }
    }
}

struct SessionSection: Identifiable {
    let group: SessionDayGroup
    let sessions: [SessionSummary]

    var id: String { group.rawValue }
}

/// Pure filtering, grouping and presentation helpers for the session list.
/// Everything is deterministic against `snapshot.generatedAt` (never `Date.now`) so demo
/// data groups the same way whenever it is viewed.
enum SessionListFilter {
    private static let locale = Locale(identifier: "es_ES")

    // MARK: - Labels

    static func projectLabel(_ session: SessionSummary) -> String {
        let name = session.project.name.trimmingCharacters(in: .whitespacesAndNewlines)
        return name.isEmpty ? "Sin proyecto" : name
    }

    static func modelLabel(_ model: SessionModelRef) -> String {
        let short = model.shortName.trimmingCharacters(in: .whitespacesAndNewlines)
        if !short.isEmpty { return short }
        let full = model.name.trimmingCharacters(in: .whitespacesAndNewlines)
        return full.isEmpty ? model.id : full
    }

    static func modelChipTitle(_ model: ModelUsage) -> String {
        let short = model.shortName.trimmingCharacters(in: .whitespacesAndNewlines)
        if !short.isEmpty { return short }
        let full = model.name.trimmingCharacters(in: .whitespacesAndNewlines)
        return full.isEmpty ? model.id : full
    }

    static func rangeLabel(_ range: SnapshotRange) -> String {
        switch range {
        case .today: return "Hoy"
        case .sevenDays: return "7 días"
        case .thirtyDays: return "30 días"
        case .all: return "Todo el historial"
        }
    }

    static func countLabel(_ count: Int) -> String {
        "\(CauceFormat.int(max(count, 0))) \(count == 1 ? "sesión" : "sesiones")"
    }

    // MARK: - Search (diacritic- and case-insensitive, all terms must match)

    static func fold(_ text: String) -> String {
        text.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: locale)
    }

    static func matchesQuery(_ session: SessionSummary, query: String) -> Bool {
        let needle = fold(query).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !needle.isEmpty else { return true }
        let terms = needle.split(whereSeparator: { $0.isWhitespace }).map(String.init)
        guard !terms.isEmpty else { return true }

        var parts: [String] = [
            session.displayTitle,
            session.project.name,
            session.model.name,
            session.model.shortName,
            session.model.id,
            session.model.providerID
        ]
        if let agent = session.agent { parts.append(agent) }
        let haystack = fold(parts.joined(separator: " "))
        return terms.allSatisfy { haystack.contains($0) }
    }

    // MARK: - Filtering

    static func filteredSessions(
        in sessions: [SessionSummary],
        query: String,
        scope: SessionsScope,
        modelID: String?
    ) -> [SessionSummary] {
        sessions.filter { session in
            guard scope.matches(session) else { return false }
            if let modelID, session.model.id != modelID { return false }
            return matchesQuery(session, query: query)
        }
    }

    /// Top models present in the snapshot, keeping the selected one visible even when it
    /// falls outside the top `limit` after a refresh.
    static func visibleModels(in snapshot: Snapshot, selectedID: String?, limit: Int = 5) -> [ModelUsage] {
        var result = Array(snapshot.models.prefix(max(limit, 0)))
        if let selectedID,
           !result.contains(where: { $0.id == selectedID }),
           let extra = snapshot.models.first(where: { $0.id == selectedID }) {
            result.append(extra)
        }
        return result
    }

    // MARK: - Grouping by local calendar day

    static func dayGroup(
        for timestamp: Double,
        relativeTo reference: Double,
        calendar: Calendar = .current
    ) -> SessionDayGroup {
        guard timestamp.isFinite, reference.isFinite else { return .earlier }
        let day = calendar.startOfDay(for: Date(timeIntervalSince1970: timestamp / 1000))
        let today = calendar.startOfDay(for: Date(timeIntervalSince1970: reference / 1000))
        let delta = calendar.dateComponents([.day], from: day, to: today).day ?? 0
        if delta <= 0 { return .today }
        if delta == 1 { return .yesterday }
        if delta <= 6 { return .thisWeek }
        return .earlier
    }

    static func sections(
        from sessions: [SessionSummary],
        generatedAt: Double,
        calendar: Calendar = .current
    ) -> [SessionSection] {
        var buckets: [SessionDayGroup: [SessionSummary]] = [:]
        for session in sessions {
            let group = dayGroup(for: session.updatedAt, relativeTo: generatedAt, calendar: calendar)
            buckets[group, default: []].append(session)
        }
        return SessionDayGroup.allCases.compactMap { group in
            guard let items = buckets[group], !items.isEmpty else { return nil }
            let sorted = items.sorted { lhs, rhs in
                if lhs.updatedAt != rhs.updatedAt { return lhs.updatedAt > rhs.updatedAt }
                return lhs.id < rhs.id
            }
            return SessionSection(group: group, sessions: sorted)
        }
    }
}
