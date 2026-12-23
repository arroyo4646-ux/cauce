import SwiftUI

/// Session detail pushed from Sesiones (and Ahora).
///
/// Native inline title, back chevron and edge-swipe stay intact; the tab bar hides while the
/// session is open for immersion. The header renders immediately from the known summary while
/// `store.loadDetail(id:)` fills in steps and tools; a failed load shows the header plus an
/// inline error panel with retry. No `NavigationStack` is created here.
@MainActor
struct SessionDetailView: View {
    let session: SessionSummary

    @Environment(CauceStore.self) private var store
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var detail: SessionDetail?
    @State private var loadError: String?
    @State private var isLoading = true
    @State private var selectedStepIndex: Int?
    @State private var hasAppeared = false

    private let detailErrorMessage = "No se pudo cargar el detalle de la sesión."

    var body: some View {
        ZStack {
            OceanBackdrop()

            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 18) {
                    content
                }
                .padding(.horizontal, 20)
                .padding(.top, 8)
                .padding(.bottom, 36)
                .frame(maxWidth: 700)
                .frame(maxWidth: .infinity)
                .opacity(hasAppeared ? 1 : 0)
                .offset(y: hasAppeared || reduceMotion ? 0 : 10)
            }
        }
        .navigationTitle("Sesión")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .onAppear {
            hydrateFromCacheIfNeeded()
            guard !hasAppeared else { return }
            if reduceMotion {
                hasAppeared = true
            } else {
                withAnimation(.cauceSpring) {
                    hasAppeared = true
                }
            }
        }
        .task(id: session.id) {
            await load()
        }
    }

    // MARK: - Content

    @ViewBuilder
    private var content: some View {
        let currentSession = resolvedDetail?.session ?? session

        SessionDetailHeaderPanel(session: currentSession)

        if let detail = resolvedDetail {
            SessionTokenCompositionPanel(session: detail.session)
            SessionPulsePanel(
                steps: detail.steps,
                selectedIndex: $selectedStepIndex,
                hapticsEnabled: store.hapticsEnabled
            )
            SessionQuickFactsStrip(
                session: detail.session,
                stepCount: detail.steps.isEmpty ? detail.session.steps : detail.steps.count
            )
            SessionToolsPanel(tools: detail.tools, totalCalls: detail.session.toolCalls)
            SessionTimelinePanel(
                steps: detail.steps,
                selectedIndex: selectedStepIndex,
                limit: 48
            )
        } else if let loadError, !isLoading {
            CauceErrorPanel(message: loadError) {
                Task { @MainActor in
                    await load()
                }
            }
        } else {
            loadingSkeletons
        }
    }

    /// Header is already on screen; the rest gets neutral glass-free skeletons while loading.
    private var loadingSkeletons: some View {
        VStack(alignment: .leading, spacing: 18) {
            CauceSkeleton(height: 172, cornerRadius: 28)
            CauceSkeleton(height: 190, cornerRadius: 28)
            HStack(spacing: 10) {
                CauceSkeleton(height: 70, cornerRadius: 35, width: 126)
                CauceSkeleton(height: 70, cornerRadius: 35, width: 126)
            }
            CauceSkeleton(height: 232, cornerRadius: 28)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Cargando el detalle de la sesión"))
    }

    // MARK: - Loading

    /// Detail for `session`, ignoring a value left over from another identity.
    private var resolvedDetail: SessionDetail? {
        guard let detail, detail.session.id == session.id else { return nil }
        return detail
    }

    /// Cached detail for this session: the in-memory render value or the store's cache.
    private var cachedDetail: SessionDetail? {
        resolvedDetail ?? store.details[session.id]
    }

    /// Synchronous cache read on appear so cached details do not flash skeletons.
    private func hydrateFromCacheIfNeeded() {
        guard resolvedDetail == nil, let cached = store.details[session.id] else { return }
        apply(cached)
    }

    private func load() async {
        if let cached = cachedDetail {
            apply(cached)
            return
        }

        isLoading = true
        loadError = nil

        let loaded = await store.loadDetail(id: session.id)
        guard !Task.isCancelled else { return }

        if let loaded {
            apply(loaded)
        } else if let cached = store.details[session.id] {
            apply(cached)
        } else {
            isLoading = false
            loadError = detailErrorMessage
        }
    }

    private func apply(_ loaded: SessionDetail) {
        if detail?.session.id != loaded.session.id {
            selectedStepIndex = nil
        }
        detail = loaded
        loadError = nil
        isLoading = false
        syncSelection(with: loaded.steps)
    }

    /// Keeps the selected step valid and defaults to the tallest bar, so the callout always
    /// has something useful to show as soon as the detail arrives.
    private func syncSelection(with steps: [Step]) {
        guard !steps.isEmpty else {
            selectedStepIndex = nil
            return
        }
        if let current = selectedStepIndex, steps.indices.contains(current) { return }

        var bestIndex = 0
        var bestTokens = steps[0].totalTokens
        for (index, step) in steps.enumerated() where step.totalTokens > bestTokens {
            bestIndex = index
            bestTokens = step.totalTokens
        }
        selectedStepIndex = bestIndex
    }
}
