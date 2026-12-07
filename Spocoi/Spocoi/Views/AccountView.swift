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
    @AppStorage(ChatBackdrop.storageKey) private var chatBackdropRaw = ChatBackdrop.plain.rawValue
    @State private var backdropExpanded = false
    @State private var legalScreen: LegalDocument?
    @State private var overview: AccountOverview?
    @State private var addressForm: String?
    @State private var addressSaveFailed = false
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
                    backdropCard
                    languageCard
                    addressCard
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
            .alert(L("Ștergi contul definitiv?"), isPresented: $showDeleteConfirmation) {
                Button(L("Șterge definitiv"), role: .destructive) { deleteAccount() }
                Button(L("Renunță"), role: .cancel) {}
            } message: {
                Text(deleteWarning)
            }
            .alert(L("Contul nu a fost șters"), isPresented: Binding(
                get: { deleteError != nil },
                set: { if !$0 { deleteError = nil } }
            )) {
                Button(L("Bine"), role: .cancel) {}
            } message: {
                Text(deleteError ?? "")
            }
        }
    }

    private func reload() async {
        await subscriptionStore.refreshStatus()
        if let fresh: AccountOverview = try? await authStore.authorizedGet("account") {
            addressForm = fresh.addressForm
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
                    Text(L("Contul tău"))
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
        return email.hasSuffix("@privaterelay.appleid.com") ? L("Conectat cu Apple") : email
    }

    private var memberSince: String? {
        guard let date = Self.parseDate(overview?.memberSince) else { return nil }
        return L("Ești aici din %@", date.formatted(.dateTime.month(.wide).year().locale(LanguageStore.shared.locale)))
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
        return cardSection(title: L("Abonament")) {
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
                rowButton(L("Gestionează abonamentul")) { showManageSubscriptions = true }
            } else if source == "stripe" && isActive {
                Text(L("Abonament gestionat pe spocoi.com"))
                    .font(.poppins(size: 14))
                    .foregroundStyle(Color.spocoiMuted)
                    .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                rowButton(L("Vezi planurile")) { showPaywall = true }
            }
        }
    }

    private func usageMeter(used: Int, cap: Int) -> some View {
        let fraction = cap > 0 ? min(CGFloat(used) / CGFloat(cap), 1) : 0
        let locale = LanguageStore.shared.locale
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
            Text(L("%@ din %@ de mesaje azi", used.formatted(.number.locale(locale)), cap.formatted(.number.locale(locale))))
                .font(.poppins(size: 13))
                .foregroundStyle(Color.spocoiMuted)
        }
        .accessibilityElement(children: .combine)
    }

    private func renewalLine(source: String?, isActive: Bool) -> String? {
        guard isActive, let date = Self.parseDate(overview?.expiresAt) else { return nil }
        let day = date.formatted(.dateTime.day().month(.wide).locale(LanguageStore.shared.locale))
        return source == "admin" ? L("Valabil până pe %@", day) : L("Se reînnoiește pe %@", day)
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
        case "free": L("Gratuit")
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
        cardSection(title: L("Sprijin")) {
            rowButton(L("Ai nevoie de ajutor acum?")) { help = CrisisPresentation(resources: overview?.crisis) }
            Divider().overlay(Color.spocoiHairline)
            rowButton(L("Scrie-ne")) {
                if let url = URL(string: "mailto:contact@spocoi.com") { openURL(url) }
            }
        }
    }

    // MARK: - Leaving

    private var leavingSection: some View {
        VStack(spacing: 4) {
            Button(L("Ieși din cont")) { authStore.signOut() }
                .font(.poppins(.medium, size: 15))
                .foregroundStyle(Color.spocoiInk)
                .frame(maxWidth: .infinity, minHeight: 44)

            Button(isDeleting ? L("Se șterge…") : L("Șterge contul")) { showDeleteConfirmation = true }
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
        var text = L("Conversațiile, starea lunii și tot ce ține de contul tău se șterg pentru totdeauna. Nu putem recupera nimic după aceea.")
        if overview?.source == "apple" && overview?.hasActiveSubscription == true {
            text += "\n\n" + L("Abonamentul din App Store nu se anulează singur. Anulează-l din Setări, la numele tău, Abonamente.")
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
                deleteError = L("Nu am putut opri abonamentul, așa că nu am șters nimic. Încearcă din nou sau scrie-ne la contact@spocoi.com.")
            case .failed:
                deleteError = L("Ceva nu a mers. Contul tău e neschimbat. Încearcă din nou peste puțin timp.")
            }
        }
    }

    private var appearanceCard: some View {
        cardSection(title: L("Aspect")) {
            Picker(L("Temă"), selection: $appearanceModeRaw) {
                ForEach(AppearanceMode.allCases) { mode in
                    Text(mode.label).tag(mode.rawValue)
                }
            }
            .pickerStyle(.segmented)
        }
    }

    private var backdropCard: some View {
        let current = ChatBackdrop(rawValue: chatBackdropRaw) ?? .plain
        // Closed by default: twelve tiles and a photo row are a lot to scroll
        // past for something most people set once.
        return cardSection(title: L("Fundalul conversației")) {
            Button {
                withAnimation(.spring(duration: 0.35)) { backdropExpanded.toggle() }
            } label: {
                HStack(spacing: 12) {
                    ChatBackdropView(backdrop: current, animated: false)
                        .frame(width: 34, height: 44)
                        .clipShape(RoundedRectangle(cornerRadius: 9, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 9, style: .continuous)
                                .strokeBorder(Color.spocoiHairline)
                        )
                    Text(current.label)
                        .font(.poppins(size: 15))
                        .foregroundStyle(Color.spocoiInk)
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.down")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(Color.spocoiMuted)
                        .rotationEffect(.degrees(backdropExpanded ? 180 : 0))
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.spocoiPress)
            .accessibilityHint(backdropExpanded ? L("Ascunde fundalurile") : L("Arată fundalurile"))

            if backdropExpanded {
                ChatBackdropPicker(selection: $chatBackdropRaw)
                    .padding(.top, 4)
                    .transition(.opacity)
            }
        }
    }

    private var languageCard: some View {
        cardSection(title: L("Limbă")) {
            Picker(L("Limbă"), selection: Binding(
                get: { LanguageStore.shared.code },
                set: { newCode in
                    LanguageStore.shared.select(newCode)
                    // Reminders already queued were written in the old language.
                    if reminderEnabled {
                        NotificationScheduler.scheduleDailyReminder(hour: reminderHour, minute: reminderMinute)
                    }
                    Task { await reload() }
                }
            )) {
                ForEach(LanguageStore.supported, id: \.self) { code in
                    Text(LanguageStore.name(of: code)).tag(code)
                }
            }
            // Five names do not fit side by side on a phone.
            .pickerStyle(.menu)
            .tint(Color.spocoiInk)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var addressCard: some View {
        cardSection(title: L("Cum să ți se adreseze spocoi")) {
            AddressFormPicker(selection: Binding(
                get: { addressForm },
                set: { choice in
                    let previous = addressForm
                    addressForm = choice
                    addressSaveFailed = false
                    Task {
                        let response: StatusResponse? = try? await authStore.authorizedPost(
                            "account/address-form",
                            body: AddressFormBody(addressForm: choice)
                        )
                        if response?.status != "ok" {
                            addressForm = previous
                            addressSaveFailed = true
                        }
                    }
                }
            ))
            Text(addressSaveFailed
                ? L("Nu s-a putut salva. Încearcă din nou.")
                : L("Opțional. Ajută doar la gramatică: „obosită” sau „obosit”."))
                .font(.poppins(size: 12))
                .foregroundStyle(Color.spocoiInk.opacity(0.6))
                .frame(maxWidth: .infinity, alignment: .leading)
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
        cardSection(title: L("Amintiri")) {
            Toggle(L("Amintire zilnică"), isOn: Binding(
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
                DatePicker(L("Ora"), selection: reminderTimeBinding, displayedComponents: .hourAndMinute)
                    .font(.poppins(size: 15))
                    .foregroundStyle(Color.spocoiInk)
            }

            Text(L("Poți opri asta oricând. Nu trimitem niciodată mai mult de o notificare pe zi."))
                .font(.poppins(size: 12))
                .foregroundStyle(Color.spocoiMuted)
        }
    }

    private var privacyCard: some View {
        cardSection(title: L("Confidențialitate")) {
            rowButton(L("Termeni și condiții")) { legalScreen = .terms }
            Divider().overlay(Color.spocoiHairline)
            rowButton(L("Politica de confidențialitate")) { legalScreen = .privacy }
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
                Button(L("Închide")) { dismiss() }
                    .font(.poppins(.medium, size: 15))
                    .foregroundStyle(Color.spocoiInk)

                Text(L("Dacă ești în pericol,\nsună acum"))
                    .font(.poppins(.light, size: 28))
                    .foregroundStyle(Color.spocoiInk)

                Text((resources?.lines.isEmpty ?? true)
                    ? L("spocoi nu poate interveni într-o urgență și nu ține locul unui om care te poate ajuta pe loc. La numărul de mai jos răspunde cineva care poate.")
                    : L("spocoi nu poate interveni într-o urgență și nu ține locul unui om care te poate ajuta pe loc. La numerele de mai jos răspunde cineva care poate."))
                    .font(.poppins(size: 15))
                    .foregroundStyle(Color.spocoiMuted)
                    .fixedSize(horizontal: false, vertical: true)

                Button {
                    call(resources?.emergency ?? "112")
                } label: {
                    Text(L("Sună la %@", resources?.emergency ?? "112"))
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

                Text(L("Dacă nu poți vorbi la telefon, mergi la cea mai apropiată unitate de primiri urgențe sau cere cuiva de lângă tine să sune."))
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
        case .terms: L("Termeni și condiții")
        case .privacy: L("Confidențialitate")
        }
    }

    var url: URL { Self.inAppURL(page: rawValue) }

    private static let host = "www.spocoi.com"
    private static let pages = ["terms", "privacy", "ai-disclaimer"]

    /// The legal pages are written in Romanian and English only; every
    /// other language reads the English ones. Romanian has no prefix.
    private static func inAppURL(page: String) -> URL {
        let prefix = LanguageStore.shared.code == "ro" ? "" : "/en"
        return URL(string: "https://\(host)\(prefix)/app/legal/\(page)")!
    }

    /// Whether an address is one of the menu-free legal pages.
    static func isInAppPage(_ url: URL) -> Bool {
        guard url.scheme == "https", url.host == host else { return false }
        return pages.contains { url.path == "/app/legal/\($0)" || url.path == "/en/app/legal/\($0)" }
    }

    /// The menu-free copy of a legal page on the website, if it is one.
    static func inAppCopy(of url: URL) -> URL? {
        guard url.host == host else { return nil }
        guard let page = pages.first(where: { url.path.hasSuffix("/legal/\($0)") }) else { return nil }
        return inAppURL(page: page)
    }
}

#Preview {
    let authStore = AuthStore()
    AccountView()
        .environment(authStore)
        .environment(SubscriptionStore(authStore: authStore))
}
