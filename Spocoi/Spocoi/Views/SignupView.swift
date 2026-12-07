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
    @State private var addressForm: String?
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

                VStack(alignment: .leading, spacing: 8) {
                    Text(L("Cum să ți se adreseze spocoi"))
                        .font(.poppins(size: 13))
                        .foregroundStyle(Color.spocoiInk.opacity(0.7))
                    AddressFormPicker(selection: $addressForm)
                    Text(L("Opțional. Ajută doar la gramatică și se poate schimba oricând din Cont."))
                        .font(.poppins(size: 12))
                        .foregroundStyle(Color.spocoiInk.opacity(0.6))
                }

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
                        await authStore.signUp(
                            email: email,
                            password: password,
                            birthDate: birthDate,
                            birthDateConfirmed: birthDateConfirmed,
                            specialCategoryConsent: specialCategoryConsent,
                            addressForm: addressForm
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
