import SwiftUI
import AuthenticationServices

struct LoginView: View {
    @Environment(AuthStore.self) private var authStore
    @State private var email = ""
    @State private var password = ""
    @State private var showSignup = false
    @State private var showEmailCode = false
    @State private var currentNonce = ""
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 14) {
                    NightScene(phase: 2)
                        .frame(height: 250)
                        .overlay(alignment: .topLeading) {
                            VStack(alignment: .leading, spacing: 10) {
                                HStack(spacing: 8) {
                                    Image("BrandMark")
                                        .resizable()
                                        .aspectRatio(contentMode: .fit)
                                        .frame(width: 21, height: 24)
                                    Text("spocoi")
                                        .font(.poppins(.bold, size: 22))
                                        .foregroundStyle(.white)
                                }
                                Text(L("Un loc liniștit\nîn care să vorbești."))
                                    .font(.poppins(.light, size: 22))
                                    .lineSpacing(2)
                                    .foregroundStyle(.white.opacity(0.92))
                            }
                            .padding(24)
                        }
                        .clipShape(RoundedRectangle(cornerRadius: 32, style: .continuous))
                        .accessibilityElement(children: .combine)
                        .padding(.top, 12)
                        .padding(.bottom, 14)

                    TextField("Email", text: $email)
                        .textContentType(.emailAddress)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .spocoiField()

                    SecureField(L("Parolă"), text: $password)
                        .textContentType(.password)
                        .spocoiField()

                    if let error = authStore.errorMessage {
                        Text(error)
                            .font(.poppins(size: 13))
                            .foregroundStyle(.red)
                            .multilineTextAlignment(.center)
                    }

                    Button {
                        Task { await authStore.signIn(email: email, password: password) }
                    } label: {
                        if authStore.isLoading {
                            ProgressView().tint(Color.spocoiOnBrand)
                        } else {
                            Text(L("Intră în cont"))
                        }
                    }
                    .buttonStyle(.spocoiPrimary)
                    .disabled(email.isEmpty || password.isEmpty || authStore.isLoading)
                    .padding(.top, 4)

                    HStack(spacing: 12) {
                        Rectangle().fill(Color.spocoiHairline).frame(height: 1)
                        Text(L("sau"))
                            .font(.poppins(size: 13))
                            .foregroundStyle(Color.spocoiMuted)
                        Rectangle().fill(Color.spocoiHairline).frame(height: 1)
                    }
                    .padding(.vertical, 6)

                    SignInWithAppleButton(.signIn) { request in
                        currentNonce = AppleSignInHelper.randomNonce()
                        request.requestedScopes = [.email]
                        request.nonce = AppleSignInHelper.sha256(currentNonce)
                    } onCompletion: { result in
                        guard case .success(let authorization) = result,
                              let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                              let tokenData = credential.identityToken,
                              let identityToken = String(data: tokenData, encoding: .utf8)
                        else { return }
                        Task { await authStore.signInWithApple(identityToken: identityToken, nonce: currentNonce) }
                    }
                    .signInWithAppleButtonStyle(colorScheme == .dark ? .white : .black)
                    // The system button only reads its style when created.
                    .id(colorScheme)
                    .frame(height: 54)
                    .clipShape(Capsule())

                    Button(L("Continuă cu Google")) {
                        Task { await authStore.signInWithGoogle() }
                    }
                    .buttonStyle(.spocoiQuiet)
                    .disabled(authStore.isLoading)

                    VStack(spacing: 16) {
                        Button(L("Intră cu un cod primit pe email")) {
                            showEmailCode = true
                        }
                        Button(L("Nu ai cont? Creează unul")) {
                            showSignup = true
                        }
                    }
                    .font(.poppins(.medium, size: 14))
                    .foregroundStyle(Color.spocoiInk)
                    .padding(.top, 18)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 32)
            }
            .scrollDismissesKeyboard(.interactively)
            .spocoiCanvas()
            .navigationDestination(isPresented: $showSignup) {
                SignupView()
            }
            .navigationDestination(isPresented: $showEmailCode) {
                EmailCodeLoginView()
            }
        }
    }
}

#Preview {
    LoginView().environment(AuthStore())
}
