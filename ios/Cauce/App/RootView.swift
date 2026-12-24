import SwiftUI

/// Root of the app: one shared `OceanBackdrop`, then onboarding or the tabbed main UI.
struct RootView: View {
    @Environment(CauceStore.self) private var store
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            // Static fallback so the phase crossfade never reveals the window background.
            CauceMetrics.backdropGradient
                .ignoresSafeArea()

            switch store.phase {
            case .onboarding:
                // Onboarding sits directly on the shared backdrop; the tabbed screens
                // mount their own so navigation destinations keep the same ocean behind them.
                OceanBackdrop()
                OnboardingView()
                    .transition(phaseTransition)
            case .main:
                MainTabView()
                    .transition(phaseTransition)
            }
        }
        .animation(reduceMotion ? Animation.cauceFade : Animation.cauceSpring, value: store.phase)
        .preferredColorScheme(store.appearance.colorScheme)
        .tint(.cauceCoral)
        .task {
            await store.bootstrap()
        }
        .task {
            await store.startPolling()
        }
    }

    private var phaseTransition: AnyTransition {
        if reduceMotion {
            return .opacity
        }
        return .asymmetric(
            insertion: .opacity.combined(with: .scale(scale: 0.97, anchor: .center)),
            removal: .opacity.combined(with: .scale(scale: 0.985, anchor: .center))
        )
    }
}
