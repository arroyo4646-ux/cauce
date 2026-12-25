import SwiftUI

/// Sistema: host observability from `GET /api/system` (uptime, identity, CPU, memory, storage,
/// network, systemd services, processes and bridge) on the shared ocean backdrop.
@MainActor
struct SystemView: View {
    @Environment(CauceStore.self) private var store

    var body: some View {
        NavigationStack {
            ZStack {
                OceanBackdrop()

                ScrollView(showsIndicators: false) {
                    VStack(alignment: .leading, spacing: 18) {
                        content
                    }
                    .padding(.horizontal, 20)
                    .padding(.top, 4)
                    .padding(.bottom, 44)
                    .frame(maxWidth: 680)
                    .frame(maxWidth: .infinity)
                }
                .refreshable {
                    await store.loadSystemInfo(force: true)
                }
            }
            .navigationTitle("Sistema")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        Task { @MainActor in
                            await store.loadSystemInfo(force: true)
                        }
                    } label: {
                        HomeRefreshIcon(isSpinning: store.systemLoading)
                    }
                    .disabled(store.systemLoading)
                    .accessibilityLabel(Text(
                        store.systemLoading
                            ? "Actualizando estado del sistema"
                            : "Actualizar estado del sistema"
                    ))
                }
            }
            .task {
                await store.loadSystemInfo(force: false)
            }
        }
    }

    // MARK: - Content states

    @ViewBuilder
    private var content: some View {
        if let info = store.systemInfo {
            statusStrip(for: info)
            SystemHeroPanel(info: info, isDemo: isDemo(info), isStale: isStale)
            SystemCpuPanel(cpu: info.cpu)
            SystemMemoryPanel(memory: info.memory)
            SystemStoragePanel(storage: info.storage)
            SystemNetworkPanel(network: info.network)
            SystemServicesPanel(services: info.services)
            SystemProcessesPanel(processes: info.processes)
            SystemBridgePanel(bridge: info.bridge, source: info.source)
            footer(info)
        } else if let message = store.systemError {
            CauceErrorPanel(message: message) {
                Task { @MainActor in
                    await store.loadSystemInfo(force: true)
                }
            }
        } else {
            SystemSkeletonView()
        }
    }

    private func isDemo(_ info: SystemInfo) -> Bool {
        store.isDemo || info.source.kind.lowercased() == "demo"
    }

    private var isStale: Bool {
        store.systemError != nil || store.connectionStatus.isOffline
    }

    // MARK: - Offline / stale strip

    @ViewBuilder
    private func statusStrip(for info: SystemInfo) -> some View {
        if let message = store.systemError {
            SystemUpdateErrorStrip(message: message) {
                Task { @MainActor in
                    await store.loadSystemInfo(force: true)
                }
            }
        } else if store.connectionStatus.isOffline {
            HomeOfflineStrip(
                lastSyncAt: store.systemUpdatedAt
                    ?? Date(timeIntervalSince1970: info.generatedAt / 1000)
            )
        }
    }

    // MARK: - Footer

    private func footer(_ info: SystemInfo) -> some View {
        let text: String
        if isDemo(info) {
            text = "Datos de ejemplo sintéticos · \(SystemFormat.dateTime(info.generatedAt, timezone: info.host.timezone))"
        } else {
            let nowMs = Date().timeIntervalSince1970 * 1000
            let relative = CauceFormat.relative(info.generatedAt, now: nowMs)
            if store.refreshSeconds > 0 {
                text = "Actualizado \(relative) · cada \(store.refreshSeconds) s"
            } else {
                text = "Actualizado \(relative) · manual"
            }
        }
        return Text(text)
            .font(.cauceBody(.caption))
            .foregroundStyle(Color.cauceMuted)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .center)
            .padding(.top, 2)
            .accessibilityLabel(Text(text))
    }
}
