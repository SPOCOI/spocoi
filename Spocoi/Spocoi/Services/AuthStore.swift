import Foundation
import Observation
import AuthenticationServices

@Observable
final class AuthStore {
    private(set) var accessToken: String?
    private var refreshToken: String?
    var errorMessage: String?
    var isLoading = false

    var isAuthenticated: Bool { accessToken != nil }

    /// spocoi is for adults only. Once an under-18 birth date has been
    /// entered on this device, signup stays closed, so the date can't
    /// simply be picked again. Self-reported, not ID-verified.
    /// Whether this account has been through the age check. `nil` while
    /// not yet known; accounts made with Apple or Google start as `false`
    /// and see `AdultConfirmationView` before anything else.
    private(set) var adultConfirmed: Bool?

    private(set) var ageGateClosed = UserDefaults.standard.bool(forKey: "spocoi.ageGateClosed")

    /// The Supabase user id (the JWT's `sub` claim) — attached to StoreKit
    /// purchases as `appAccountToken`, so the server can tie an App Store
    /// subscription to this account.
    var userId: UUID? {
        guard let payload = accessToken?.split(separator: ".").dropFirst().first else { return nil }
        var base64 = payload.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while base64.count % 4 != 0 { base64 += "=" }
        guard let data = Data(base64Encoded: base64),
              let claims = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let sub = claims["sub"] as? String
        else { return nil }
        return UUID(uuidString: sub)
    }

    private let accessTokenKey = "spocoi.accessToken"
    private let refreshTokenKey = "spocoi.refreshToken"

    init() {
        KeychainStore.clearIfFreshInstall()
        accessToken = KeychainStore.get(accessTokenKey)
        refreshToken = KeychainStore.get(refreshTokenKey)
    }

    /// Called once at app launch — the stored access token may already be
    /// expired (Supabase access tokens last ~1h), so get a fresh one right
    /// away rather than waiting for the first API call to fail with 401.
    ///
    /// Short timeout: offline or on a slow network the app opens anyway
    /// with the stored session, and each screen reports its own failure.
    func bootstrap() async {
        guard accessToken != nil else { return }
        _ = await refreshSession(timeout: APIClient.launchTimeout)
    }

    private static let birthDateFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = TimeZone(identifier: "UTC")
        return formatter
    }()

    /// Someone who just signed up and still has to confirm their address.
    /// Kept in memory only, so that coming back from the email signs them
    /// in without typing everything again.
    private var awaitingConfirmation: (email: String, password: String)?

    /// Called when the app comes back to the front. Quiet: a refusal just
    /// means the link was not opened yet.
    func signInAfterConfirmation() async {
        guard let pending = awaitingConfirmation, !isAuthenticated, !isLoading else { return }
        let body = SigninBody(email: pending.email, password: pending.password)
        guard let response: AuthResponse = try? await APIClient.shared.post("auth/signin", body: body),
              response.status == "ok", response.accessToken != nil, response.refreshToken != nil
        else { return }
        awaitingConfirmation = nil
        errorMessage = nil
        handle(response)
    }

    func signUp(
        email: String,
        password: String,
        birthDate: Date,
        birthDateConfirmed: Bool,
        specialCategoryConsent: Bool,
        addressForm: String? = nil
    ) async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let body = SignupBody(
                email: email,
                password: password,
                birthDate: Self.birthDateFormatter.string(from: birthDate),
                birthDateConfirmed: birthDateConfirmed,
                specialCategoryConsent: specialCategoryConsent,
                addressForm: addressForm
            )
            let response: AuthResponse = try await APIClient.shared.post("auth/signup", body: body)
            awaitingConfirmation = response.status == "confirm-email" ? (email, password) : nil
            handle(response)
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("A apărut o eroare.")
        }
    }

    /// Asks the server whether this account still owes the age check. If
    /// the answer can't be fetched the app carries on: the server refuses
    /// messages from an unconfirmed account anyway.
    func loadAdultConfirmation() async {
        guard isAuthenticated else {
            adultConfirmed = nil
            return
        }
        let response: AdultConfirmedResponse? = try? await authorizedGet(
            "account/confirm-adult",
            timeout: APIClient.launchTimeout
        )
        adultConfirmed = response?.confirmed ?? true
    }

    func confirmAdult(birthDate: Date, birthDateConfirmed: Bool, specialCategoryConsent: Bool) async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let body = AdultConfirmBody(
                birthDate: Self.birthDateFormatter.string(from: birthDate),
                birthDateConfirmed: birthDateConfirmed,
                specialCategoryConsent: specialCategoryConsent
            )
            let response: EmptyResponse = try await authorizedPost("account/confirm-adult", body: body)
            switch response.status {
            case "ok":
                adultConfirmed = true
            case "adults-only":
                closeAgeGate()
            case "consent-required":
                errorMessage = L("Trebuie să confirmi vârsta și consimțământul.")
            default:
                errorMessage = L("A apărut o eroare.")
            }
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("A apărut o eroare.")
        }
    }

    private func closeAgeGate() {
        ageGateClosed = true
        UserDefaults.standard.set(true, forKey: "spocoi.ageGateClosed")
    }

    func signIn(email: String, password: String) async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let body = SigninBody(email: email, password: password)
            let response: AuthResponse = try await APIClient.shared.post("auth/signin", body: body)
            handle(response)
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("A apărut o eroare.")
        }
    }

    /// Passwordless login, step 1: ask Supabase to email a 6-digit code to
    /// an *existing* user (the backend passes shouldCreateUser: false).
    func requestEmailCode(email: String) async -> Bool {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let _: EmptyResponse = try await APIClient.shared.post("auth/otp/request", body: OtpRequestBody(email: email))
            return true
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("A apărut o eroare.")
            return false
        }
    }

    /// Passwordless login, step 2: exchange the emailed code for a session.
    func verifyEmailCode(email: String, code: String) async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let response: AuthResponse = try await APIClient.shared.post(
                "auth/otp/verify",
                body: OtpVerifyBody(email: email, token: code)
            )
            handle(response)
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("A apărut o eroare.")
        }
    }

    func signInWithApple(identityToken: String, nonce: String) async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let response: AuthResponse = try await APIClient.shared.post(
                "auth/apple",
                body: AppleSigninBody(identityToken: identityToken, nonce: nonce)
            )
            handle(response)
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("A apărut o eroare.")
        }
    }

    /// Implicit-flow OAuth: the callback URL carries the finished Supabase
    /// session directly in its fragment, so there's no separate token
    /// exchange call — see the comment on auth/oauth/google/start/route.ts.
    func signInWithGoogle() async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let start: OAuthStartResponse = try await APIClient.shared.post("auth/oauth/google/start", body: EmptyEncodable())
            guard start.status == "ok", let urlString = start.url, let url = URL(string: urlString) else {
                errorMessage = L("Nu am putut porni conectarea cu Google.")
                return
            }

            let callbackURL = try await OAuthWebSession.authenticate(url: url, callbackScheme: "spocoi")

            guard let fragment = callbackURL.fragment else {
                errorMessage = L("Răspuns invalid de la Google.")
                return
            }
            var params: [String: String] = [:]
            for pair in fragment.split(separator: "&") {
                let parts = pair.split(separator: "=", maxSplits: 1).map(String.init)
                guard parts.count == 2 else { continue }
                params[parts[0]] = parts[1].removingPercentEncoding ?? parts[1]
            }

            guard let access = params["access_token"], let refresh = params["refresh_token"] else {
                errorMessage = params["error_description"]?.replacingOccurrences(of: "+", with: " ")
                    ?? L("Nu am primit un token valid de la Google.")
                return
            }

            accessToken = access
            refreshToken = refresh
            KeychainStore.set(access, for: accessTokenKey)
            KeychainStore.set(refresh, for: refreshTokenKey)
        } catch is CancellationError {
            // User dismissed the browser sheet — not an error.
        } catch {
            let nsError = error as NSError
            if nsError.domain == ASWebAuthenticationSessionErrorDomain,
               nsError.code == ASWebAuthenticationSessionError.canceledLogin.rawValue {
                return
            }
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("A apărut o eroare.")
        }
    }

    func signOut() {
        accessToken = nil
        adultConfirmed = nil
        refreshToken = nil
        KeychainStore.remove(accessTokenKey)
        KeychainStore.remove(refreshTokenKey)
        // The next person to sign in on this phone shouldn't find it.
        ChatBackdropPhoto.shared.remove()
        // No reminders while signed out. The choice itself is kept (a session
        // can also expire by itself); ContentView schedules again on sign-in.
        NotificationScheduler.cancelDailyReminder()
    }

    enum DeleteAccountResult {
        case deleted, subscriptionBlocked, failed
    }

    /// Permanently deletes the account on the server, then drops the
    /// local session. Nothing is removed locally unless the server agrees.
    func deleteAccount() async -> DeleteAccountResult {
        do {
            let response: DeleteAccountResponse = try await authorizedPost("account/delete", body: EmptyEncodable())
            guard response.status == "ok" else {
                return response.reason == "subscription" ? .subscriptionBlocked : .failed
            }
            signOut()
            return .deleted
        } catch {
            return .failed
        }
    }

    /// True if a fresh access token was obtained. False (and signed out)
    /// means the refresh token is also no longer valid — the user has to
    /// log in again.
    @discardableResult
    private func refreshSession(timeout: TimeInterval? = nil) async -> Bool {
        guard let refreshToken else { return false }
        do {
            let response: AuthResponse = try await APIClient.shared.post(
                "auth/refresh",
                body: RefreshBody(refreshToken: refreshToken),
                timeout: timeout
            )
            guard response.status == "ok", let access = response.accessToken, let refresh = response.refreshToken else {
                signOut()
                return false
            }
            accessToken = access
            self.refreshToken = refresh
            KeychainStore.set(access, for: accessTokenKey)
            KeychainStore.set(refresh, for: refreshTokenKey)
            return true
        } catch APIError.unauthorized {
            signOut()
            return false
        } catch {
            // Offline or a server hiccup says nothing about the session —
            // keep the tokens so the next attempt can still succeed.
            return false
        }
    }

    private func handle(_ response: AuthResponse) {
        switch response.status {
        case "ok":
            guard let access = response.accessToken, let refresh = response.refreshToken else {
                errorMessage = L("Răspuns invalid de la server.")
                return
            }
            accessToken = access
            refreshToken = refresh
            KeychainStore.set(access, for: accessTokenKey)
            KeychainStore.set(refresh, for: refreshTokenKey)
        case "confirm-email":
            errorMessage = L("Verifică-ți emailul pentru a confirma contul.")
        case "adults-only":
            closeAgeGate()
        case "consent-required":
            errorMessage = L("Trebuie să confirmi vârsta și consimțământul.")
        case "rate-limited":
            errorMessage = L("Prea multe încercări. Încearcă din nou mai târziu.")
        default:
            errorMessage = response.message ?? L("A apărut o eroare.")
        }
    }

    // MARK: - Authenticated requests (auto-refresh once on 401)

    func authorizedGet<T: Decodable>(_ path: String, timeout: TimeInterval? = nil) async throws -> T {
        guard let token = accessToken else { throw APIError.unauthorized }
        do {
            return try await APIClient.shared.get(path, token: token, timeout: timeout)
        } catch APIError.unauthorized {
            guard await refreshSession(timeout: timeout), let newToken = accessToken else {
                throw APIError.unauthorized
            }
            return try await APIClient.shared.get(path, token: newToken, timeout: timeout)
        }
    }

    func authorizedPost<T: Decodable, B: Encodable>(_ path: String, body: B) async throws -> T {
        guard let token = accessToken else { throw APIError.unauthorized }
        do {
            return try await APIClient.shared.post(path, body: body, token: token)
        } catch APIError.unauthorized {
            guard await refreshSession(), let newToken = accessToken else {
                throw APIError.unauthorized
            }
            return try await APIClient.shared.post(path, body: body, token: newToken)
        }
    }
}
