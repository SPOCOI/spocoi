import SwiftUI

struct ContentView: View {
    @Environment(AuthStore.self) private var authStore
    @Environment(SubscriptionStore.self) private var subscriptionStore
    @AppStorage(AppearanceMode.storageKey) private var appearanceModeRaw = AppearanceMode.system.rawValue
    @AppStorage("spocoi.dailyReminderEnabled") private var reminderEnabled = false
    @AppStorage("spocoi.dailyReminderHour") private var reminderHour = 20
    @AppStorage("spocoi.dailyReminderMinute") private var reminderMinute = 0
    @State private var didBootstrap = false

    var body: some View {
        Group {
            if !didBootstrap {
                BrandCover()
                    .transition(.opacity)
            } else if authStore.isAuthenticated, authStore.adultConfirmed == false {
                AdultConfirmationView()
                    .transition(.opacity)
            } else if authStore.isAuthenticated, authStore.adultConfirmed == true {
                MainTabView()
                    .transition(.opacity)
            } else if authStore.isAuthenticated {
                // Signed in, age check not yet known: hold on the canvas
                // for the moment the request takes.
                Color.clear
                    .spocoiCanvas()
            } else {
                LoginView()
                    .transition(.opacity)
            }
        }
        .animation(.easeInOut(duration: 0.45), value: didBootstrap)
        .animation(.easeInOut(duration: 0.45), value: authStore.isAuthenticated)
        .tint(Color.spocoiTint)
        .task(id: authStore.isAuthenticated) { await authStore.loadAdultConfirmation() }
        .task(id: authStore.isAuthenticated) {
            // A purchase made while signed out, or one whose upload failed,
            // is sent as soon as there is an account to attach it to.
            if didBootstrap { await subscriptionStore.sendUnfinished() }
        }
        .task {
            await authStore.bootstrap()
            didBootstrap = true
            subscriptionStore.start()
        }
        .task(id: authStore.isAuthenticated) {
            // Keeps the rolling reminder window topped up at every launch and
            // after signing in; signing out cancels it and keeps the choice.
            if authStore.isAuthenticated, reminderEnabled {
                NotificationScheduler.scheduleDailyReminder(hour: reminderHour, minute: reminderMinute)
            }
        }
        .preferredColorScheme((AppearanceMode(rawValue: appearanceModeRaw) ?? .system).colorScheme)
    }
}

#Preview {
    let authStore = AuthStore()
    ContentView()
        .environment(authStore)
        .environment(SubscriptionStore(authStore: authStore))
}
