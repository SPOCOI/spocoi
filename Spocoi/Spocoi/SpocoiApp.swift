import SwiftUI

@main
struct SpocoiApp: App {
    @State private var authStore: AuthStore
    @State private var subscriptionStore: SubscriptionStore

    init() {
        PoppinsFont.registerAll()
        let authStore = AuthStore()
        _authStore = State(initialValue: authStore)
        _subscriptionStore = State(initialValue: SubscriptionStore(authStore: authStore))
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(\.locale, LanguageStore.shared.locale)
                .environment(authStore)
                .environment(subscriptionStore)
        }
    }
}
