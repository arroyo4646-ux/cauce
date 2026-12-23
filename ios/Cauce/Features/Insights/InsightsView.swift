import Foundation
import SwiftUI

/// Análisis: multi-range observatory of rhythm (tide clock, heatmap), efficiency and activity
/// ledgers, the monthly goal as a liquid tide, and portfolios of models, tools and projects.
struct InsightsView: View {
    @Environment(CauceStore.self) private var store
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var selectedHour: Int? = nil
    @State private var selectedHeatID: String? = nil
    @State private var clockProgress: Double = 0
    @State private var clockAnimatedKey: SnapshotRange? = nil

    var body: some View {
        NavigationStack {
            ZStack {
                OceanBackdrop()
                ScrollView(showsIndicators: false) {
                    VStack(alignment: .leading, spacing: 18) {
                        rangePicker
                        if store.isOfflineWithCache {
                            offlineStrip
                        }
                        content
                    }
                    .padding(.horizontal, 20)
                    .padding(.top, 4)
                    .padding(.bottom, 44)
                    .frame(maxWidth: 680)
                    .frame(maxWidth: .infinity)
                }
                .refreshable {
                    await store.load(store.insightsRange, force: true)
                    await store.load(.all, force: true)
                }
            }
            .navigationTitle("Análisis")
            .task(id: store.insightsRange) {
                await store.load(store.insightsRange)
            }
            .task {
                await store.load(.all, force: false)
            }
            .onChange(of: store.insightsRange) { _, _ in
                selectedHour = nil
                selectedHeatID = nil
            }
            .onChange(of: store.snapshotInsights?.range.key) { _, _ in
                selectedHour = nil
                selectedHeatID = nil
            }
        }
    }

    // MARK: - Range chips

    private var rangePicker: some View {
        CauceRangeChips(
            ranges: SnapshotRange.allCases,
            selection: Binding(
                get: { store.insightsRange },
                set: { newValue in
                    guard newValue != store.insightsRange else { return }
                    Task { @MainActor in
                        await store.setInsightsRange(newValue)
                    }
                }
            )
        )
    }

    // MARK: - Offline strip

    private var offlineStrip: some View {
        let nowMs = Date().timeIntervalSince1970 * 1000
        let stamp: Double
        if let snapshot = store.snapshotInsights {
            stamp = snapshot.generatedAt
        } else if let last = store.lastSyncAt {
            stamp = last.timeIntervalSince1970 * 1000
        } else {
            stamp = nowMs
        }
        let relative = CauceFormat.relative(stamp, now: nowMs)
        let text: String
        if relative == "ahora" {
            text = "Sin conexión · últimos datos de ahora mismo"
        } else {
            text = "Sin conexión · últimos datos de \(relative)"
        }
        return HStack(spacing: 8) {
            Image(systemName: "wifi.slash")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(Color.cauceAmber)
                .accessibilityHidden(true)
            Text(text)
                .font(.cauceBody(.footnote, weight: .medium))
                .foregroundStyle(Color.cauceInk)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.cauceAmberSoft)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color.cauceLine, lineWidth: 0.75)
        )
        .accessibilityElement(children: .combine)
    }

    // MARK: - State branches

    @ViewBuilder
    private var content: some View {
        let range = store.insightsRange
        if let snapshot = store.snapshotInsights {
            if snapshot.summary.totalTokens <= 0 {
                VStack(alignment: .leading, spacing: 18) {
                    emptyPanel
                    budgetSection
                }
            } else {
                snapshotContent(snapshot)
            }
        } else if let message = store.errors[range] {
            CauceErrorPanel(message: message) {
                Task { @MainActor in
                    await store.load(range, force: true)
                }
            }
        } else {
            InsightsSkeletonView()
        }
    }

    private var emptyPanel: some View {
        CauceEmptyState(
            title: "Sin actividad en este periodo",
            message: "Prueba con otro rango o vuelve cuando OpenCode registre consumo."
        )
        .frame(maxWidth: .infinity)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private func snapshotContent(_ snapshot: Snapshot) -> some View {
        let metrics = InsightsMetrics(snapshot: snapshot)
        return VStack(alignment: .leading, spacing: 18) {
            InsightsTideClockPanel(
                snapshot: snapshot,
                metrics: metrics,
                selectedHour: $selectedHour,
                progress: clockProgress,
                hapticsEnabled: store.hapticsEnabled
            )
            .onAppear {
                animateClockIfNeeded(for: snapshot.range.key)
            }
            .onChange(of: snapshot.range.key) { _, newKey in
                animateClockIfNeeded(for: newKey)
            }

            if !snapshot.insights.isEmpty {
                InsightsReadingsPanel(insights: snapshot.insights)
            }

            InsightsHeatmapPanel(
                snapshot: snapshot,
                selectedCellID: $selectedHeatID,
                hapticsEnabled: store.hapticsEnabled
            )

            InsightsEfficiencyPanel(snapshot: snapshot)
            InsightsActivityPanel(snapshot: snapshot)
            budgetSection

            if !snapshot.models.isEmpty {
                InsightsModelsPanel(models: snapshot.models)
            }
            if !snapshot.tools.isEmpty {
                InsightsToolsPanel(tools: snapshot.tools)
            }
            if !snapshot.projects.isEmpty {
                InsightsProjectsPanel(projects: snapshot.projects, generatedAt: snapshot.generatedAt)
            }

            footer(snapshot)
        }
    }

    private var budgetSection: some View {
        let allSnapshot = store.snapshots[.all]
        return InsightsBudgetPanel(
            allSnapshot: allSnapshot,
            errorMessage: allSnapshot == nil ? store.errors[.all] : nil,
            goalTokens: store.monthlyGoalTokens,
            onRetry: {
                Task { @MainActor in
                    await store.load(.all, force: true)
                }
            },
            onAdjustGoal: {
                store.selectedTab = .settings
            }
        )
    }

    private func footer(_ snapshot: Snapshot) -> some View {
        let text: String
        if snapshot.source.kind == "demo" {
            text = "Datos de ejemplo sintéticos · \(InsightsFormat.demoTimestamp(snapshot))"
        } else {
            let nowMs = Date().timeIntervalSince1970 * 1000
            text = "Actualizado \(CauceFormat.relative(snapshot.generatedAt, now: nowMs))"
        }
        return Text(text)
            .font(.cauceBody(.caption))
            .foregroundStyle(Color.cauceMuted)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, alignment: .center)
            .padding(.top, 2)
            .accessibilityLabel(Text(text))
    }

    // MARK: - Clock entrance (range changes morph the spokes from the inner ring)

    private func animateClockIfNeeded(for key: SnapshotRange) {
        guard clockAnimatedKey != key else { return }
        clockAnimatedKey = key
        if reduceMotion {
            clockProgress = 1
            return
        }
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            clockProgress = 0
        }
        withAnimation(.easeOut(duration: 0.55)) {
            clockProgress = 1
        }
    }
}
