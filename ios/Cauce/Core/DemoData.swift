import Foundation

enum DemoDataError: LocalizedError, Equatable {
    case missing(String)
    case decoding(String)

    var errorDescription: String? {
        switch self {
        case .missing:
            return "No se encontraron los datos de ejemplo incluidos en la app."
        case .decoding:
            return "Los datos de ejemplo incluidos en la app no se pudieron leer."
        }
    }
}

/// Loads the synthetic demo datasets bundled under `Resources/Demo/`.
///
/// Resource lookup tries the `Demo` subdirectory first (folder reference), then the bundle
/// root (synchronized groups copy JSON files flat), then `Resources/Demo` for good measure.
/// Decoded values are cached because demo JSON is immutable.
enum DemoData {
    private static let detailsResourceName = "demo-session-details"

    private static var snapshotCache: [SnapshotRange: Snapshot] = [:]
    private static var detailsCache: [String: SessionDetail]?

    /// Base file name (without extension) for each range.
    static func resourceName(for range: SnapshotRange) -> String {
        switch range {
        case .today: return "demo-today"
        case .sevenDays: return "demo-7d"
        case .thirtyDays: return "demo-30d"
        case .all: return "demo-all"
        }
    }

    /// Full demo snapshot for a range (`demo-today.json`, `demo-7d.json`, `demo-30d.json`, `demo-all.json`).
    static func snapshot(for range: SnapshotRange) throws -> Snapshot {
        if let cached = snapshotCache[range] {
            return cached
        }
        let name = resourceName(for: range)
        guard let data = resourceData(named: name) else {
            throw DemoDataError.missing(name)
        }
        do {
            let snapshot = try JSONDecoder().decode(Snapshot.self, from: data)
            snapshotCache[range] = snapshot
            return snapshot
        } catch {
            throw DemoDataError.decoding(name)
        }
    }

    /// Every bundled session detail keyed by session id. Decoded once, then cached.
    static func allDetails() throws -> [String: SessionDetail] {
        if let cached = detailsCache {
            return cached
        }
        guard let data = resourceData(named: detailsResourceName) else {
            throw DemoDataError.missing(detailsResourceName)
        }
        do {
            let decoded = try JSONDecoder().decode([String: SessionDetail].self, from: data)
            detailsCache = decoded
            return decoded
        } catch {
            throw DemoDataError.decoding(detailsResourceName)
        }
    }

    /// Detail for a single demo session, or nil when the id is not present in the bundle.
    static func sessionDetail(id: String) throws -> SessionDetail? {
        let all = try allDetails()
        return all[id]
    }

    /// True when all four snapshot files can be located in the bundle.
    static func hasBundledSnapshots() -> Bool {
        SnapshotRange.allCases.allSatisfy { resourceData(named: resourceName(for: $0)) != nil }
    }

    /// Drops cached decodes (useful after reinstalling or in tests).
    static func resetCache() {
        snapshotCache.removeAll()
        detailsCache = nil
    }

    // MARK: - Bundle lookup

    private static func resourceData(named name: String) -> Data? {
        let directories: [String?] = ["Demo", nil, "Resources/Demo"]
        for directory in directories {
            if let url = Bundle.main.url(forResource: name, withExtension: "json", subdirectory: directory),
               let data = try? Data(contentsOf: url) {
                return data
            }
        }
        return nil
    }
}
