import SwiftUI

@main
struct SpocoiApp: App {
    @State private var authStore: AuthStore
    @State private var subscriptionStore: SubscriptionStore
    @Environment(\.scenePhase) private var scenePhase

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
                // Back from the confirmation email: sign in without asking again.
                .onChange(of: scenePhase) { _, phase in
                    // Cover first: the app switcher takes its picture as
                    // soon as the app leaves the front.
                    PrivacyCover.setVisible(phase != .active)
                    if phase == .active { Task { await authStore.signInAfterConfirmation() } }
                }
        }
    }
}
