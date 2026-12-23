import SwiftUI

@main
struct CauceApp: App {
    @State private var store = CauceStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
        }
    }
}
