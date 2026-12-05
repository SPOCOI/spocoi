import SwiftUI

struct SignupView: View {
    @Environment(AuthStore.self) private var authStore
    @Environment(\.dismiss) private var dismiss
    @State private var email = ""
    @State private var password = ""
    @State private var confirmPassword = ""
    @State private var birthDate = Date()
    @State private var birthDateSelected = false
    @State private var birthDateConfirmed = false
    @State private var specialCategoryConsent = false
    @State private var legalScreen: LegalDocument?

    private var passwordsMatch: Bool { !password.isEmpty && password == confirmPassword }

    var body: some View {
        if authStore.ageGateClosed {
            AdultsOnlyNotice()
        } else {
            form
        }
    }

    private var form: some View {
        ScrollView {
            VStack(spacing: 16) {
                Text(L("Creează cont"))
                    .font(.poppins(.light, size: 30))
                    .foregroundStyle(Color.spocoiInk)
                    .frame(maxWidth: .infinity, alignment: .leading)

                TextField("Email", text: $email)
                    .textContentType(.emailAddress)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .spocoiField()

                SecureField(L("Parolă (minim 8 caractere)"), text: $password)
                    .textContentType(.newPassword)
                    .spocoiField()

                SecureField(L("Confirmă parola"), text: $confirmPassword)
                    .textContentType(.newPassword)
                    .spocoiField()

                if !confirmPassword.isEmpty && !passwordsMatch {
                    Text(L("Parolele nu coincid."))
                        .font(.poppins(size: 13))
                        .foregroundStyle(.red)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }

                AgeAndConsentFields(
                    birthDate: $birthDate,
                    birthDateSelected: $birthDateSelected,
                    birthDateConfirmed: $birthDateConfirmed,
                    specialCategoryConsent: $specialCategoryConsent
                )

                Button(L("Vezi Termenii și Politica de Confidențialitate")) {
                    legalScreen = .terms
                }
                .font(.poppins(size: 13))
                .frame(maxWidth: .infinity, alignment: .leading)

                if let error = authStore.errorMessage {
                    Text(error)
                        .font(.poppins(size: 13))
                        .foregroundStyle(.red)
                }

                Button {
                    Task {
                        await authStore.signUp(
                            email: email,
                            password: password,
                            birthDate: birthDate,
                            birthDateConfirmed: birthDateConfirmed,
                            specialCategoryConsent: specialCategoryConsent
                        )
                    }
                } label: {
                    if authStore.isLoading {
                        ProgressView().tint(Color.spocoiOnBrand)
                    } else {
                        Text(L("Creează cont"))
                    }
                }
                .buttonStyle(.spocoiPrimary)
                .disabled(
                    email.isEmpty || password.count < 8 || !passwordsMatch
                        || !birthDateSelected || !birthDateConfirmed || !specialCategoryConsent
                        || authStore.isLoading
                )
            }
            .padding(24)
        }
        .scrollDismissesKeyboard(.interactively)
        .spocoiCanvas()
        .onChange(of: authStore.isAuthenticated) { _, isAuthenticated in
            if isAuthenticated { dismiss() }
        }
        .sheet(item: $legalScreen) { document in
            LegalWebScreen(title: document.title, url: document.url)
        }
    }
}

#Preview {
    SignupView().environment(AuthStore())
}
