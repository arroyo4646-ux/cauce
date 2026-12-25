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

    /// Synthetic host payload matching `GET /api/system` (schemaVersion 1) for demo mode:
    /// VM with 13 days of uptime, 4 cores, 16 GB RAM, one disk, two interfaces and systemd.
    static let demoSystemInfo: SystemInfo = {
        let generatedAt: Double = 1_798_200_000_000
        let uptimeSeconds: Double = 13 * 86_400 + 7 * 3_600 + 42 * 60
        return SystemInfo(
            schemaVersion: 1,
            generatedAt: generatedAt,
            source: SourceInfo(kind: "system", label: "VM local", privacy: "local"),
            host: SystemHostInfo(
                hostname: "t3-vm-demo",
                platform: "linux",
                distro: "Ubuntu 24.04.1 LTS",
                kernel: "6.8.0-45-generic",
                arch: "x64",
                hardwareVendor: "QEMU",
                hardwareModel: "Standard PC (Q35 + ICH9, 2009)",
                timezone: "Europe/Madrid",
                rebootRequired: false
            ),
            uptime: SystemUptime(
                seconds: uptimeSeconds,
                bootedAt: generatedAt - uptimeSeconds * 1000
            ),
            cpu: SystemCpuInfo(
                available: true,
                model: "AMD EPYC 7763 64-Core Processor",
                cores: 4,
                speedMHz: 2445,
                usage: 0.186,
                perCore: [0.12, 0.21, 0.16, 0.25],
                loadAverage: [0.42, 0.38, 0.31],
                temperatureC: 43.5
            ),
            memory: SystemMemoryInfo(
                available: true,
                totalBytes: 17_179_869_184,
                usedBytes: 6_871_947_674,
                availableBytes: 10_307_921_510,
                freeBytes: 3_221_225_472,
                buffersBytes: 134_217_728,
                cachedBytes: 5_368_709_120,
                swapTotalBytes: 2_147_483_648,
                swapUsedBytes: 0,
                usedPct: 0.40,
                swapUsedPct: 0
            ),
            storage: SystemStorageInfo(
                available: true,
                items: [
                    SystemStorageItem(
                        mount: "/",
                        device: "/dev/sda1",
                        filesystem: "ext4",
                        totalBytes: 68_719_476_736,
                        usedBytes: 27_105_837_056,
                        availableBytes: 38_405_406_720,
                        usedPct: 0.39
                    )
                ]
            ),
            network: SystemNetworkInfo(
                available: true,
                interfaces: [
                    SystemNetworkInterface(
                        name: "eth0",
                        addresses: ["2.28.38.64"],
                        state: "up",
                        rxBytes: 1_204_889_331,
                        txBytes: 3_482_119_204
                    ),
                    SystemNetworkInterface(
                        name: "tailscale0",
                        addresses: ["100.103.195.33"],
                        state: "unknown",
                        rxBytes: 512_004_119,
                        txBytes: 483_212_442
                    )
                ],
                listeningPorts: [22, 443, 8787]
            ),
            services: SystemServicesInfo(
                available: true,
                running: 9,
                failed: 0,
                items: [
                    SystemServiceItem(name: "cauce-bridge.service", active: "active", sub: "running"),
                    SystemServiceItem(name: "cron.service", active: "active", sub: "running"),
                    SystemServiceItem(name: "ssh.service", active: "active", sub: "running"),
                    SystemServiceItem(name: "systemd-journald.service", active: "active", sub: "running"),
                    SystemServiceItem(name: "tailscaled.service", active: "active", sub: "running")
                ]
            ),
            processes: SystemProcessesInfo(
                available: true,
                total: 142,
                top: [
                    SystemProcessItem(pid: 4821, name: "node", rssBytes: 46_137_344),
                    SystemProcessItem(pid: 1024, name: "tailscaled", rssBytes: 31_457_280),
                    SystemProcessItem(pid: 892, name: "systemd-journald", rssBytes: 24_117_248),
                    SystemProcessItem(pid: 640, name: "sshd", rssBytes: 12_582_912),
                    SystemProcessItem(pid: 318, name: "systemd", rssBytes: 10_485_760)
                ]
            ),
            bridge: SystemBridgeInfo(
                pid: 4821,
                version: "1.0.0",
                nodeVersion: "v22.24.0",
                uptimeSeconds: 18_420,
                rssBytes: 46_137_344,
                tokenProtected: true
            )
        )
    }()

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
