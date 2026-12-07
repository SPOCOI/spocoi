import SwiftUI

/// Shown in place of the app to an account that hasn't been through the
/// age check: one made with Apple or Google, or before the 18+ rule.
/// Asked once; the server records the answer and enforces it.
struct AdultConfirmationView: View {
    @Environment(AuthStore.self) private var authStore
    @State private var birthDate = Date()
    @State private var birthDateSelected = false
    @State private var birthDateConfirmed = false
    @State private var specialCategoryConsent = false
    @State private var legalScreen: LegalDocument?
    @State private var showDeleteConfirmation = false
    @State private var isDeleting = false
    @State private var deleteError: String?

    var body: some View {
        Group {
            if authStore.ageGateClosed {
                AdultsOnlyNotice()
                    .safeAreaInset(edge: .bottom) { leavingButtons.padding(24) }
            } else {
                form
            }
        }
        // Same confirmation and wording as on the Account screen.
        .alert(L("Ștergi contul definitiv?"), isPresented: $showDeleteConfirmation) {
            Button(L("Șterge definitiv"), role: .destructive) { deleteAccount() }
            Button(L("Renunță"), role: .cancel) {}
        } message: {
            Text(L("Conversațiile, starea lunii și tot ce ține de contul tău se șterg pentru totdeauna. Nu putem recupera nimic după aceea."))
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

    /// The way out for an account that stops here: leaving, or deleting it
    /// without having to pass the age check first.
    private var leavingButtons: some View {
        VStack(spacing: 4) {
            Button(L("Ieși din cont")) { authStore.signOut() }
                .font(.poppins(size: 14))
                .foregroundStyle(Color.spocoiMuted)
                .frame(minHeight: 44)

            Button(isDeleting ? L("Se șterge…") : L("Șterge contul")) { showDeleteConfirmation = true }
                .font(.poppins(size: 14))
                .foregroundStyle(.red)
                .frame(minHeight: 44)
                .disabled(isDeleting)
        }
    }

    private func deleteAccount() {
        isDeleting = true
        Task {
            // On success the session is dropped (and reminders with it),
            // so this screen goes away by itself.
            let result = await authStore.deleteAccount()
            isDeleting = false
            switch result {
            case .deleted:
                break
            case .subscriptionBlocked:
                deleteError = L("Nu am putut opri abonamentul, așa că nu am șters nimic. Încearcă din nou sau scrie-ne la contact@spocoi.com.")
            case .failed:
                deleteError = L("Ceva nu a mers. Contul tău e neschimbat. Încearcă din nou peste puțin timp.")
            }
        }
    }

    private var form: some View {
        ScrollView {
            VStack(spacing: 16) {
                VStack(alignment: .leading, spacing: 8) {
                    Text(L("Încă un pas înainte să continui"))
                        .font(.poppins(.light, size: 30))
                        .foregroundStyle(Color.spocoiInk)
                    Text(L("Contul tău nu are încă data nașterii și acordul de mai jos. Le cerem o singură dată."))
                        .font(.poppins(size: 15))
                        .foregroundStyle(Color.spocoiMuted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                AgeAndConsentFields(
                    birthDate: $birthDate,
                    birthDateSelected: $birthDateSelected,
                    birthDateConfirmed: $birthDateConfirmed,
                    specialCategoryConsent: $specialCategoryConsent
                )

                // Two documents, two links: the person agrees to both, so both
                // must be one tap away.
                HStack(spacing: 20) {
                    Button(L("Termeni")) { legalScreen = .terms }
                    Button(L("Confidențialitate")) { legalScreen = .privacy }
                }
                .font(.poppins(size: 13))
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)

                if let error = authStore.errorMessage {
                    Text(error)
                        .font(.poppins(size: 13))
                        .foregroundStyle(.red)
                }

                Button {
                    Task {
                        await authStore.confirmAdult(
                            birthDate: birthDate,
                            birthDateConfirmed: birthDateConfirmed,
                            specialCategoryConsent: specialCategoryConsent
                        )
                    }
                } label: {
                    if authStore.isLoading {
                        ProgressView().tint(Color.spocoiOnBrand)
                    } else {
                        Text(L("Continuă"))
                    }
                }
                .buttonStyle(.spocoiPrimary)
                .disabled(!birthDateSelected || !birthDateConfirmed || !specialCategoryConsent || authStore.isLoading)

                leavingButtons
            }
            .padding(24)
        }
        .spocoiCanvas()
        .sheet(item: $legalScreen) { document in
            LegalWebScreen(title: document.title, url: document.url)
        }
    }
}
