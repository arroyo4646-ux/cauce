import Foundation
import SwiftUI

/// Sesiones: native large title + always-visible search + filter chips (scope and top models),
/// sessions grouped by local calendar day relative to the snapshot's `generatedAt`, one glass
/// panel per day and native zoom transitions into `SessionDetailView`.
@MainActor
struct SessionsView: View {
    @Environment(CauceStore.self) private var store
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Namespace private var namespace

    @State private var scope: SessionsScope = .all
    @State private var selectedModelID: String?

    var body: some View {
        @Bindable var store = store

        NavigationStack {
            ZStack {
                OceanBackdrop()

                ScrollView(showsIndicators: false) {
                    content
                        .padding(.horizontal, 20)
                        .padding(.top, 2)
                        .padding(.bottom, 36)
                        .frame(maxWidth: 700)
                        .frame(maxWidth: .infinity)
                }
                .scrollDismissesKeyboard(.immediately)
                .refreshable {
                    await store.load(.all, force: true)
                }
            }
            .navigationTitle("Sesiones")
            .searchable(
                text: $store.searchQuery,
                placement: .navigationBarDrawer(displayMode: .always),
                prompt: "Título, modelo o proyecto"
            )
            .navigationDestination(for: SessionSummary.self) { session in
                if reduceMotion {
                    SessionDetailView(session: session)
                } else {
                    SessionDetailView(session: session)
                        .navigationTransition(.zoom(sourceID: session.id, in: namespace))
                }
            }
        }
        .task {
            await store.load(.all, force: false)
        }
    }

    // MARK: - States

    @ViewBuilder
    private var content: some View {
        if let snapshot = store.snapshotSessions {
            snapshotContent(snapshot)
        } else if let message = loadErrorMessage, !isLoadingInitial {
            CauceErrorPanel(message: message) {
                Task { @MainActor in
                    await store.load(.all, force: true)
                }
            }
        } else {
            skeletonContent
        }
    }

    @ViewBuilder
    private func snapshotContent(_ snapshot: Snapshot) -> some View {
        let filtered = SessionListFilter.filteredSessions(
            in: snapshot.sessions,
            query: store.searchQuery,
            scope: scope,
            modelID: selectedModelID
        )
        let sections = SessionListFilter.sections(from: filtered, generatedAt: snapshot.generatedAt)
        let models = SessionListFilter.visibleModels(in: snapshot, selectedID: selectedModelID)

        VStack(alignment: .leading, spacing: 0) {
            headerMeta(snapshot: snapshot, visibleCount: filtered.count)

            if store.isOfflineWithCache {
                offlineStrip
                    .padding(.top, 10)
            }

            if !snapshot.sessions.isEmpty {
                filterRow(models: models)
                    .padding(.top, 6)
            }

            if snapshot.sessions.isEmpty {
                emptyDataPanel
                    .padding(.top, 12)
            } else if filtered.isEmpty {
                emptyFilteredPanel
                    .padding(.top, 12)
            } else {
                LazyVStack(alignment: .leading, spacing: 22) {
                    ForEach(sections) { section in
                        sessionSection(section)
                    }
                }
                .padding(.top, 12)
            }
        }
        .animation(filterAnimation, value: scope)
        .animation(filterAnimation, value: selectedModelID)
    }

    // MARK: - Subtitle line

    private func headerMeta(snapshot: Snapshot, visibleCount: Int) -> some View {
        let total = max(snapshot.sessionTotal, 0)
        let rangeText = SessionListFilter.rangeLabel(snapshot.range.key)
        let countText: String
        if visibleCount == total {
            countText = "\(SessionListFilter.countLabel(total)) · \(rangeText)"
        } else {
            countText = "\(CauceFormat.int(visibleCount)) de \(SessionListFilter.countLabel(total)) · \(rangeText)"
        }

        return HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text(countText)
                .font(.cauceBody(.footnote))
                .foregroundStyle(Color.cauceMuted)
                .monospacedDigit()
                .fixedSize(horizontal: false, vertical: true)

            Spacer(minLength: 4)

            if isDemo(snapshot) {
                HStack(spacing: 5) {
                    Circle()
                        .fill(Color.cauceAmber)
                        .frame(width: 5, height: 5)
                    Text("Datos de ejemplo")
                        .font(.cauceBody(.caption, weight: .medium))
                        .foregroundStyle(Color.cauceMuted)
                        .lineLimit(1)
                }
                .fixedSize(horizontal: true, vertical: false)
                .accessibilityElement(children: .combine)
            }
        }
        .padding(.horizontal, 6)
    }

    // MARK: - Offline strip

    /// Matches the inline strip used in Ahora so offline reads the same on both tabs.
    private var offlineStrip: some View {
        HStack(spacing: 8) {
            Image(systemName: "wifi.slash")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(Color.cauceCoral)
                .accessibilityHidden(true)
            Text(Self.offlineText(lastSyncAt: store.lastSyncAt))
                .font(.cauceBody(.footnote, weight: .medium))
                .foregroundStyle(Color.cauceInk)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.cauceAmberSoft)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color.cauceAmber.opacity(0.32), lineWidth: 0.75)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(Self.offlineAccessibilityText(lastSyncAt: store.lastSyncAt)))
    }

    static func offlineText(lastSyncAt: Date?) -> String {
        guard let lastSyncAt else { return "Sin conexión · últimos datos guardados" }
        let now = Date()
        let elapsed = now.timeIntervalSince(lastSyncAt)
        if elapsed < 45 { return "Sin conexión · últimos datos de hace un momento" }
        let rel = CauceFormat.relative(
            lastSyncAt.timeIntervalSince1970 * 1000,
            now: now.timeIntervalSince1970 * 1000
        )
        return "Sin conexión · últimos datos de \(rel)"
    }

    static func offlineAccessibilityText(lastSyncAt: Date?) -> String {
        guard let lastSyncAt else { return "Sin conexión. Mostrando los últimos datos guardados." }
        let now = Date()
        let elapsed = now.timeIntervalSince(lastSyncAt)
        if elapsed < 45 { return "Sin conexión. Mostrando los últimos datos disponibles, actualizados hace un momento." }
        let rel = CauceFormat.relative(
            lastSyncAt.timeIntervalSince1970 * 1000,
            now: now.timeIntervalSince1970 * 1000
        )
        return "Sin conexión. Mostrando los últimos datos disponibles, actualizados \(rel)."
    }

    // MARK: - Filters

    private func filterRow(models: [ModelUsage]) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(SessionsScope.allCases) { option in
                    CauceChip(title: option.title, isSelected: scope == option) {
                        selectScope(option)
                    }
                }

                if !models.isEmpty {
                    Rectangle()
                        .fill(Color.cauceLine)
                        .frame(width: 1, height: 20)
                        .padding(.horizontal, 2)
                        .accessibilityHidden(true)

                    ForEach(models) { model in
                        CauceChip(
                            title: SessionListFilter.modelChipTitle(model),
                            isSelected: selectedModelID == model.id
                        ) {
                            toggleModel(model.id)
                        }
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 2)
        }
        .padding(.horizontal, -20)
        .accessibilityElement(children: .contain)
    }

    private func selectScope(_ option: SessionsScope) {
        guard scope != option else { return }
        scope = option
        CauceHaptics.selection(enabled: store.hapticsEnabled)
    }

    private func toggleModel(_ id: String) {
        selectedModelID = (selectedModelID == id) ? nil : id
        CauceHaptics.selection(enabled: store.hapticsEnabled)
    }

    private func clearFilters() {
        let hadChanges = !store.searchQuery.isEmpty || scope != .all || selectedModelID != nil
        store.searchQuery = ""
        scope = .all
        selectedModelID = nil
        if hadChanges {
            CauceHaptics.selection(enabled: store.hapticsEnabled)
        }
    }

    // MARK: - Grouped list

    private func sessionSection(_ section: SessionSection) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(section.group.title)
                    .font(.cauceRounded(.headline, weight: .bold))
                    .foregroundStyle(Color.cauceInk)
                Text(SessionListFilter.countLabel(section.sessions.count))
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
                    .monospacedDigit()
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 6)
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isHeader)

            VStack(spacing: 0) {
                ForEach(SessionIndexed.wrap(section.sessions), id: \.element.id) { item in
                    if item.index > 0 {
                        SessionHairline()
                            .padding(.leading, 62)
                    }
                    if reduceMotion {
                        NavigationLink(value: item.element) {
                            SessionRow(session: item.element)
                        }
                        .buttonStyle(.plain)
                    } else {
                        NavigationLink(value: item.element) {
                            SessionRow(session: item.element)
                        }
                        .buttonStyle(.plain)
                        .matchedTransitionSource(id: item.element.id, in: namespace)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .cauceGlassPanel(cornerRadius: 26)
        }
    }

    // MARK: - Empty states

    private var emptyFilteredPanel: some View {
        VStack(spacing: 2) {
            CauceEmptyState(
                title: "Ninguna sesión coincide",
                message: "Prueba con otro término o quita algún filtro."
            )

            Button {
                clearFilters()
            } label: {
                HStack(spacing: 6) {
                    Image(systemName: "arrow.counterclockwise")
                        .font(.system(size: 13, weight: .semibold))
                    Text("Limpiar filtros")
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                }
                .foregroundStyle(Color.cauceInk)
                .padding(.horizontal, 18)
                .frame(minHeight: 44)
                .contentShape(Capsule())
            }
            .buttonStyle(.glass)
            .accessibilityLabel(Text("Limpiar filtros"))
            .accessibilityHint(Text("Borra la búsqueda y vuelve a mostrar todas las sesiones"))
            .padding(.bottom, 12)
        }
        .frame(maxWidth: .infinity)
        .cauceGlassPanel(cornerRadius: 28)
    }

    private var emptyDataPanel: some View {
        CauceEmptyState(
            title: "Sin sesiones todavía",
            message: "Cuando OpenCode registre actividad aparecerá aquí."
        )
        .frame(maxWidth: .infinity)
        .cauceGlassPanel(cornerRadius: 28)
    }

    // MARK: - Loading skeleton

    private var skeletonContent: some View {
        VStack(alignment: .leading, spacing: 0) {
            CauceSkeleton(height: 14, cornerRadius: 7, width: 188)
                .padding(.horizontal, 6)

            HStack(spacing: 8) {
                CauceSkeleton(height: 36, cornerRadius: 18, width: 76)
                CauceSkeleton(height: 36, cornerRadius: 18, width: 104)
                CauceSkeleton(height: 36, cornerRadius: 18, width: 104)
            }
            .padding(.top, 14)

            VStack(alignment: .leading, spacing: 22) {
                skeletonGroup(rows: 3)
                skeletonGroup(rows: 2)
                skeletonGroup(rows: 3)
            }
            .padding(.top, 16)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Cargando sesiones"))
    }

    private func skeletonGroup(rows: Int) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            CauceSkeleton(height: 18, cornerRadius: 9, width: 92)
                .padding(.horizontal, 6)
            CauceSkeleton(height: CGFloat(rows) * 70, cornerRadius: 26)
        }
    }

    // MARK: - Helpers

    private var loadErrorMessage: String? {
        store.errors[.all] ?? store.errors[.thirtyDays] ?? store.errors[.sevenDays]
    }

    private var isLoadingInitial: Bool {
        store.loadingRanges.contains(.all)
            || store.loadingRanges.contains(.thirtyDays)
            || store.loadingRanges.contains(.sevenDays)
    }

    private var filterAnimation: Animation {
        reduceMotion ? .cauceFade : .cauceSoft
    }

    private func isDemo(_ snapshot: Snapshot) -> Bool {
        store.isDemo || snapshot.source.kind.lowercased() == "demo"
    }
}
