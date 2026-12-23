import SwiftUI

/// Ahora: the home observatory. Native large title over the ocean, then El Cauce streamgraph,
/// vital signs, the live session, model currents, recent sessions and a freshness footer.
struct HomeView: View {
    @Environment(CauceStore.self) private var store

    private var isRefreshing: Bool {
        store.loadingRanges.contains(.today)
    }

    private var todayError: String? {
        store.errors[.today]
    }

    var body: some View {
        NavigationStack {
            ZStack {
                OceanBackdrop()
                content
            }
            .navigationTitle("Ahora")
            .navigationDestination(for: SessionSummary.self) { session in
                SessionDetailView(session: session)
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        refreshToday()
                    } label: {
                        HomeRefreshIcon(isSpinning: isRefreshing)
                    }
                    .accessibilityLabel(Text(isRefreshing ? "Actualizando datos" : "Actualizar datos"))
                }
            }
            .task {
                await store.load(.today, force: false)
            }
        }
    }

    // MARK: - Scroll content

    private var content: some View {
        ScrollView(showsIndicators: false) {
            VStack(spacing: 0) {
                contentBranch
            }
            .padding(.bottom, 28)
            .frame(maxWidth: 640)
            .frame(maxWidth: .infinity)
        }
        .refreshable {
            await store.load(.today, force: true)
        }
    }

    @ViewBuilder
    private var contentBranch: some View {
        if let snapshot = store.snapshotToday {
            loadedContent(snapshot)
        } else if isRefreshing {
            HomeSkeletonView()
        } else if let message = todayError {
            CauceErrorPanel(message: message) {
                refreshToday()
            }
            .padding(.horizontal, 20)
            .padding(.top, 8)
        } else {
            HomeSkeletonView()
        }
    }

    // MARK: - Loaded layout

    private func loadedContent(_ snapshot: Snapshot) -> some View {
        VStack(alignment: .leading, spacing: 18) {
            if store.isOfflineWithCache {
                HomeOfflineStrip(lastSyncAt: store.lastSyncAt)
                    .padding(.horizontal, 20)
            }

            ElCaucePanel(snapshot: snapshot, hapticsEnabled: store.hapticsEnabled)
                .padding(.horizontal, 20)

            HomeVitalsStrip(summary: snapshot.summary)

            HomeNowPanel(snapshot: snapshot)
                .padding(.horizontal, 20)

            HomeCurrentsPanel(snapshot: snapshot)
                .padding(.horizontal, 20)

            VStack(alignment: .leading, spacing: 6) {
                SectionTitle(title: "Últimas sesiones", actionTitle: "Ver todas") {
                    showAllSessions()
                }
                .padding(.trailing, -10)

                HomeRecentSessionsPanel(snapshot: snapshot)
            }
            .padding(.horizontal, 20)
            .padding(.top, 4)

            HomeFooterLine(
                isDemo: store.isDemo,
                refreshSeconds: store.refreshSeconds,
                lastSyncAt: store.lastSyncAt
            )
            .padding(.horizontal, 20)
            .padding(.top, 2)
        }
        .padding(.top, 6)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    // MARK: - Actions

    private func refreshToday() {
        Task {
            await store.load(.today, force: true)
        }
    }

    private func showAllSessions() {
        CauceHaptics.selection(enabled: store.hapticsEnabled)
        store.selectedTab = .sessions
    }
}
