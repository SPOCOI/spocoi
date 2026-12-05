import SwiftUI
import StoreKit

struct AccountView: View {
    @Environment(AuthStore.self) private var authStore
    @Environment(SubscriptionStore.self) private var subscriptionStore
    @State private var showPaywall = false
    @State private var showManageSubscriptions = false
    @AppStorage(AppearanceMode.storageKey) private var appearanceModeRaw = AppearanceMode.system.rawValue
    @AppStorage("spocoi.dailyReminderEnabled") private var reminderEnabled = false
    @AppStorage("spocoi.dailyReminderHour") private var reminderHour = 20
    @AppStorage("spocoi.dailyReminderMinute") private var reminderMinute = 0
    @State private var legalScreen: LegalDocument?
    @State private var overview: AccountOverview?
    /// An item sheet, so the numbers shown are the ones loaded at the
    /// moment of the tap rather than whatever the sheet first captured.
    @State private var help: CrisisPresentation?
    @State private var showDeleteConfirmation = false
    @State private var isDeleting = false
    @State private var deleteError: String?
    @Environment(\.openURL) private var openURL

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    SpocoiHeader()

                    banner
                    subscriptionCard
                    helpCard
                    appearanceCard
                    reminderCard
                    privacyCard
                    leavingSection
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 32)
            }
            .spocoiCanvas()
            .navigationBarHidden(true)
            .sheet(item: $legalScreen) { document in
                LegalWebScreen(title: document.title, url: document.url)
            }
            .sheet(isPresented: $showPaywall) {
                PaywallView()
            }
            .sheet(item: $help) { presentation in
                CrisisSheet(resources: presentation.resources)
            }
            .manageSubscriptionsSheet(isPresented: $showManageSubscriptions)
            .task { await reload() }
            .onChange(of: showManageSubscriptions) { _, isShowing in
                if !isShowing { Task { await reload() } }
            }
            .onChange(of: showPaywall) { _, isShowing in
                if !isShowing { Task { await reload() } }
            }
            .alert("Ștergi contul definitiv?", isPresented: $showDeleteConfirmation) {
                Button("Șterge definitiv", role: .destructive) { deleteAccount() }
                Button("Renunță", role: .cancel) {}
            } message: {
                Text(deleteWarning)
            }
            .alert("Contul nu a fost șters", isPresented: Binding(
                get: { deleteError != nil },
                set: { if !$0 { deleteError = nil } }
            )) {
                Button("Bine", role: .cancel) {}
            } message: {
                Text(deleteError ?? "")
            }
        }
    }

    private func reload() async {
        await subscriptionStore.refreshStatus()
        if let fresh: AccountOverview = try? await authStore.authorizedGet("account") {
            withAnimation(.spring(duration: 0.5)) { overview = fresh }
        }
    }

    // MARK: - Banner

    /// The same night as on Home, so the tab reads as yours rather than
    /// as a settings list.
    private var banner: some View {
        NightScene(phase: overview?.moonPhase ?? 0, moonSize: 66, showsLowStars: false)
            .frame(height: 172)
            .overlay(alignment: .topLeading) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Contul tău")
                        .font(.poppins(.light, size: 26))
                        .foregroundStyle(.white)
                    if let identity {
                        Text(identity)
                            .font(.poppins(size: 14))
                            .foregroundStyle(.white.opacity(0.78))
                            .lineLimit(1)
                            .truncationMode(.middle)
                    }
                    if let memberSince {
                        Text(memberSince)
                            .font(.poppins(size: 13))
                            .foregroundStyle(.white.opacity(0.55))
                    }
                }
                .padding(.leading, 22)
                .padding(.top, 20)
                .padding(.trailing, 110)
            }
            .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
            .accessibilityElement(children: .combine)
    }

    /// Sign in with Apple can hide the address behind a relay; that string
    /// means nothing to the person, so name the sign-in method instead.
    private var identity: String? {
        guard let email = overview?.email, !email.isEmpty else { return nil }
        return email.hasSuffix("@privaterelay.appleid.com") ? "Conectat cu Apple" : email
    }

    private var memberSince: String? {
        guard let date = Self.parseDate(overview?.memberSince) else { return nil }
        return "Ești aici din " + date.formatted(
            .dateTime.month(.wide).year().locale(Locale(identifier: "ro_RO"))
        )
    }

    private static func parseDate(_ value: String?) -> Date? {
        guard let value else { return nil }
        let withFraction = ISO8601DateFormatter()
        withFraction.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return withFraction.date(from: value) ?? ISO8601DateFormatter().date(from: value)
    }

    // MARK: - Subscription

    private var subscriptionCard: some View {
        let tier = overview?.tier ?? subscriptionStore.status?.tier
        let source = overview?.source ?? subscriptionStore.status?.source
        let isActive = overview?.hasActiveSubscription ?? (subscriptionStore.status?.isActive == true)
        return cardSection(title: "Abonament") {
            HStack(spacing: 14) {
                MoonPhaseView(phase: planMoon(tier), size: 40)
                VStack(alignment: .leading, spacing: 2) {
                    Text(planName(tier))
                        .font(.poppins(.semibold, size: 17))
                        .foregroundStyle(Color.spocoiInk)
                        .contentTransition(.opacity)
                    if let renewal = renewalLine(source: source, isActive: isActive) {
                        Text(renewal)
                            .font(.poppins(size: 13))
                            .foregroundStyle(Color.spocoiMuted)
                    }
                }
                Spacer()
            }

            if let overview {
                usageMeter(used: overview.messagesToday, cap: overview.dailyCap)
            }

            Divider().overlay(Color.spocoiHairline)
            if source == "apple" && isActive {
                rowButton("Gestionează abonamentul") { showManageSubscriptions = true }
            } else if source == "stripe" && isActive {
                Text("Abonament gestionat pe spocoi.com")
                    .font(.poppins(size: 14))
                    .foregroundStyle(Color.spocoiMuted)
                    .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                rowButton("Vezi planurile") { showPaywall = true }
            }
        }
    }

    private func usageMeter(used: Int, cap: Int) -> some View {
        let fraction = cap > 0 ? min(CGFloat(used) / CGFloat(cap), 1) : 0
        let romanian = Locale(identifier: "ro_RO")
        return VStack(alignment: .leading, spacing: 8) {
            GeometryReader { proxy in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color.spocoiHairline)
                    Capsule()
                        .fill(Color.spocoiBrand)
                        .frame(width: max(proxy.size.width * fraction, used > 0 ? 6 : 0))
                }
            }
            .frame(height: 6)
            Text("\(used.formatted(.number.locale(romanian))) din \(cap.formatted(.number.locale(romanian))) de mesaje azi")
                .font(.poppins(size: 13))
                .foregroundStyle(Color.spocoiMuted)
        }
        .accessibilityElement(children: .combine)
    }

    private func renewalLine(source: String?, isActive: Bool) -> String? {
        guard isActive, let date = Self.parseDate(overview?.expiresAt) else { return nil }
        let day = date.formatted(.dateTime.day().month(.wide).locale(Locale(identifier: "ro_RO")))
        return source == "admin" ? "Valabil până pe \(day)" : "Se reînnoiește pe \(day)"
    }

    /// Same moons as on the plans screen: the moon fills as the plan grows.
    private func planMoon(_ tier: String?) -> Int {
        switch tier {
        case "plus": 3
        case "avansat": 6
        default: 0
        }
    }

    private func planName(_ tier: String?) -> String {
        switch tier {
        case "simplu": "Simplu"
        case "plus": "Plus"
        case "avansat": "Avansat"
        case "free": "Gratuit"
        default: "…"
        }
    }

    private func rowButton(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack {
                Text(title)
                    .font(.poppins(.medium, size: 15))
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color.spocoiMuted)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.spocoiPress)
        .foregroundStyle(Color.spocoiInk)
    }

    // MARK: - Help

    private var helpCard: some View {
        cardSection(title: "Sprijin") {
            rowButton("Ai nevoie de ajutor acum?") { help = CrisisPresentation(resources: overview?.crisis) }
            Divider().overlay(Color.spocoiHairline)
            rowButton("Scrie-ne") {
                if let url = URL(string: "mailto:contact@spocoi.com") { openURL(url) }
            }
        }
    }

    // MARK: - Leaving

    private var leavingSection: some View {
        VStack(spacing: 4) {
            Button("Ieși din cont") { authStore.signOut() }
                .font(.poppins(.medium, size: 15))
                .foregroundStyle(Color.spocoiInk)
                .frame(maxWidth: .infinity, minHeight: 44)

            Button(isDeleting ? "Se șterge…" : "Șterge contul") { showDeleteConfirmation = true }
                .font(.poppins(size: 14))
                .foregroundStyle(.red)
                .frame(maxWidth: .infinity, minHeight: 44)
                .disabled(isDeleting)

            if let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String {
                Text("spocoi \(version)")
                    .font(.poppins(size: 12))
                    .foregroundStyle(Color.spocoiMuted)
                    .padding(.top, 8)
            }
        }
        .padding(.top, 4)
    }

    private var deleteWarning: String {
        var text = "Conversațiile, starea lunii și tot ce ține de contul tău se șterg pentru totdeauna. Nu putem recupera nimic după aceea."
        if overview?.source == "apple" && overview?.hasActiveSubscription == true {
            text += "\n\nAbonamentul din App Store nu se anulează singur. Anulează-l din Setări, la numele tău, Abonamente."
        }
        return text
    }

    private func deleteAccount() {
        isDeleting = true
        Task {
            let result = await authStore.deleteAccount()
            isDeleting = false
            switch result {
            case .deleted:
                reminderEnabled = false
                NotificationScheduler.cancelDailyReminder()
            case .subscriptionBlocked:
                deleteError = "Nu am putut opri abonamentul, așa că nu am șters nimic. Încearcă din nou sau scrie-ne la contact@spocoi.com."
            case .failed:
                deleteError = "Ceva nu a mers. Contul tău e neschimbat. Încearcă din nou peste puțin timp."
            }
        }
    }

    private var appearanceCard: some View {
        cardSection(title: "Aspect") {
            Picker("Temă", selection: $appearanceModeRaw) {
                ForEach(AppearanceMode.allCases) { mode in
                    Text(mode.label).tag(mode.rawValue)
                }
            }
            .pickerStyle(.segmented)
        }
    }

    private var reminderTimeBinding: Binding<Date> {
        Binding(
            get: {
                Calendar.current.date(bySettingHour: reminderHour, minute: reminderMinute, second: 0, of: Date()) ?? Date()
            },
            set: { newValue in
                let components = Calendar.current.dateComponents([.hour, .minute], from: newValue)
                reminderHour = components.hour ?? 20
                reminderMinute = components.minute ?? 0
                if reminderEnabled {
                    NotificationScheduler.scheduleDailyReminder(hour: reminderHour, minute: reminderMinute)
                }
            }
        )
    }

    private var reminderCard: some View {
        cardSection(title: "Amintiri") {
            Toggle("Amintire zilnică", isOn: Binding(
                get: { reminderEnabled },
                set: { newValue in
                    if newValue {
                        Task {
                            let granted = await NotificationScheduler.requestAuthorizationIfNeeded()
                            if granted {
                                reminderEnabled = true
                                NotificationScheduler.scheduleDailyReminder(hour: reminderHour, minute: reminderMinute)
                            } else {
                                reminderEnabled = false
                            }
                        }
                    } else {
                        reminderEnabled = false
                        NotificationScheduler.cancelDailyReminder()
                    }
                }
            ))
            .font(.poppins(size: 15))
            .foregroundStyle(Color.spocoiInk)

            .tint(Color.spocoiBrand)

            if reminderEnabled {
                DatePicker("Ora", selection: reminderTimeBinding, displayedComponents: .hourAndMinute)
                    .font(.poppins(size: 15))
                    .foregroundStyle(Color.spocoiInk)
            }

            Text("Poți opri asta oricând. Nu trimitem niciodată mai mult de o notificare pe zi.")
                .font(.poppins(size: 12))
                .foregroundStyle(Color.spocoiMuted)
        }
    }

    private var privacyCard: some View {
        cardSection(title: "Confidențialitate") {
            rowButton("Termeni și condiții") { legalScreen = .terms }
            Divider().overlay(Color.spocoiHairline)
            rowButton("Politica de confidențialitate") { legalScreen = .privacy }
        }
    }

    @ViewBuilder
    private func cardSection<Content: View>(title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .font(.poppins(.medium, size: 13))
                .foregroundStyle(Color.spocoiMuted)
                .padding(.horizontal, 4)
            VStack(spacing: 14) {
                content()
            }
            .padding(18)
            .spocoiSurface()
        }
    }
}

struct CrisisPresentation: Identifiable {
    let id = UUID()
    let resources: CrisisResources?
}

/// Who to call when spocoi is not enough. Numbers come from the server
/// (src/lib/crisis.ts), which only lists verified lines; 112 is shown even
/// if the request never came back.
struct CrisisSheet: View {
    let resources: CrisisResources?
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Button("Închide") { dismiss() }
                    .font(.poppins(.medium, size: 15))
                    .foregroundStyle(Color.spocoiInk)

                Text("Dacă ești în pericol,\nsună acum")
                    .font(.poppins(.light, size: 28))
                    .foregroundStyle(Color.spocoiInk)

                Text("spocoi nu poate interveni într-o urgență și nu ține locul unui om care te poate ajuta pe loc. La \((resources?.lines.isEmpty ?? true) ? "numărul" : "numerele") de mai jos răspunde cineva care poate.")
                    .font(.poppins(size: 15))
                    .foregroundStyle(Color.spocoiMuted)
                    .fixedSize(horizontal: false, vertical: true)

                Button {
                    call(resources?.emergency ?? "112")
                } label: {
                    Text("Sună la \(resources?.emergency ?? "112")")
                }
                .buttonStyle(.spocoiPrimary)

                ForEach(resources?.lines ?? []) { line in
                    Button {
                        call(line.number)
                    } label: {
                        HStack(alignment: .firstTextBaseline, spacing: 12) {
                            Text(line.label)
                                .font(.poppins(size: 15))
                                .multilineTextAlignment(.leading)
                            Spacer()
                            Text(line.number)
                                .font(.poppins(.semibold, size: 16))
                        }
                        .foregroundStyle(Color.spocoiInk)
                        .padding(18)
                        .spocoiSurface()
                    }
                    .buttonStyle(.spocoiPress)
                }

                if let note = resources?.note, !note.isEmpty {
                    Text(note)
                        .font(.poppins(size: 14))
                        .foregroundStyle(Color.spocoiInk)
                        .fixedSize(horizontal: false, vertical: true)
                }

                Text("Dacă nu poți vorbi la telefon, mergi la cea mai apropiată unitate de primiri urgențe sau cere cuiva de lângă tine să sune.")
                    .font(.poppins(size: 13))
                    .foregroundStyle(Color.spocoiMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.horizontal, 20)
            .padding(.top, 20)
            .padding(.bottom, 32)
        }
        .spocoiCanvas()
    }

    private func call(_ number: String) {
        let digits = number.filter { $0.isNumber || $0 == "+" }
        if let url = URL(string: "tel://\(digits)") { openURL(url) }
    }
}

enum LegalDocument: String, Identifiable {
    case terms, privacy

    var id: String { rawValue }

    var title: String {
        switch self {
        case .terms: "Termeni și condiții"
        case .privacy: "Confidențialitate"
        }
    }

    var url: URL {
        switch self {
        case .terms: URL(string: "https://www.spocoi.com/ro/legal/terms")!
        case .privacy: URL(string: "https://www.spocoi.com/ro/legal/privacy")!
        }
    }
}

#Preview {
    let authStore = AuthStore()
    AccountView()
        .environment(authStore)
        .environment(SubscriptionStore(authStore: authStore))
}
