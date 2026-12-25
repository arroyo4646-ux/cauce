import SwiftUI

/// Native Liquid Glass tab bar: Ahora · Sesiones · Análisis · Sistema · Ajustes.
/// Minimises on scroll down and keeps the system glass material untouched.
struct MainTabView: View {
    @Environment(CauceStore.self) private var store

    var body: some View {
        @Bindable var store = store

        TabView(selection: $store.selectedTab) {
            Tab("Ahora", systemImage: "water.waves", value: AppTab.home) {
                HomeView()
            }
            Tab("Sesiones", systemImage: "rectangle.stack", value: AppTab.sessions) {
                SessionsView()
            }
            Tab("Análisis", systemImage: "scope", value: AppTab.insights) {
                InsightsView()
            }
            Tab("Sistema", systemImage: "server.rack", value: AppTab.system) {
                SystemView()
            }
            Tab("Ajustes", systemImage: "slider.horizontal.3", value: AppTab.settings) {
                SettingsView()
            }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
        .tint(.cauceCoral)
    }
}
