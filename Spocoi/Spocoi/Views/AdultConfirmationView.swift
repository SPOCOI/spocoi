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

    var body: some View {
        if authStore.ageGateClosed {
            AdultsOnlyNotice()
                .safeAreaInset(edge: .bottom) { signOutButton.padding(24) }
        } else {
            form
        }
    }

    private var signOutButton: some View {
        Button(L("Ieși din cont")) { authStore.signOut() }
            .font(.poppins(size: 14))
            .foregroundStyle(Color.spocoiMuted)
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

                signOutButton
            }
            .padding(24)
        }
        .spocoiCanvas()
        .sheet(item: $legalScreen) { document in
            LegalWebScreen(title: document.title, url: document.url)
        }
    }
}
