import SwiftUI

/// Passwordless login: request a 6-digit code by email, then exchange it
/// for a session. Existing users only — see auth/otp/request/route.ts.
struct EmailCodeLoginView: View {
    @Environment(AuthStore.self) private var authStore
    @Environment(\.dismiss) private var dismiss
    @State private var email = ""
    @State private var code = ""
    @State private var codeSent = false

    var body: some View {
        VStack(spacing: 20) {
            Text(L("Intră cu un cod"))
                .font(.poppins(.light, size: 30))
                .foregroundStyle(Color.spocoiInk)
                .frame(maxWidth: .infinity, alignment: .leading)

            TextField("Email", text: $email)
                .textContentType(.emailAddress)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .spocoiField()
                .disabled(codeSent)

            if codeSent {
                TextField(L("Codul din email"), text: $code)
                    .textContentType(.oneTimeCode)
                    .keyboardType(.numberPad)
                    .spocoiField()

                Text(L("Am trimis un cod pe %@. Verifică și emailurile nedorite.", email))
                    .font(.poppins(size: 13))
                    .foregroundStyle(Color.spocoiMuted)
            }

            if let error = authStore.errorMessage {
                Text(error)
                    .font(.poppins(size: 13))
                    .foregroundStyle(.red)
                    .multilineTextAlignment(.center)
            }

            Button {
                Task {
                    if codeSent {
                        await authStore.verifyEmailCode(email: email, code: code)
                    } else {
                        codeSent = await authStore.requestEmailCode(email: email)
                    }
                }
            } label: {
                if authStore.isLoading {
                    ProgressView().tint(Color.spocoiOnBrand)
                } else {
                    Text(codeSent ? L("Confirmă codul") : L("Trimite codul"))
                }
            }
            .buttonStyle(.spocoiPrimary)
            .disabled(
                authStore.isLoading || email.isEmpty || (codeSent && code.isEmpty)
            )

            Spacer()
        }
        .padding(24)
        .spocoiCanvas()
        .onChange(of: authStore.isAuthenticated) { _, isAuthenticated in
            if isAuthenticated { dismiss() }
        }
    }
}

#Preview {
    EmailCodeLoginView().environment(AuthStore())
}
