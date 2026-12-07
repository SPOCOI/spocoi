import Foundation
import os

enum APIError: Error, LocalizedError, CustomDebugStringConvertible {
    case network
    case decoding
    /// The server answered with a failure. `detail` is its raw body, kept
    /// for debugging only — it is never shown on screen.
    case server(status: Int, detail: String)
    case unauthorized

    /// What the person reads: no connection, a problem on the server's
    /// side, or something else. Never the server's own text or a status code.
    var errorDescription: String? {
        switch self {
        case .network: return L("Problemă de rețea. Verifică conexiunea.")
        case .decoding: return L("Răspuns neașteptat de la server.")
        case .server(let status, _):
            if status == 429 { return L("Prea multe încercări. Încearcă din nou mai târziu.") }
            return status >= 500 ? L("Răspuns neașteptat de la server.") : L("A apărut o eroare.")
        case .unauthorized: return L("Sesiune expirată.")
        }
    }

    var debugDescription: String {
        switch self {
        case .network: return "APIError.network"
        case .decoding: return "APIError.decoding"
        case .server(let status, let detail): return "APIError.server(\(status)): \(detail)"
        case .unauthorized: return "APIError.unauthorized"
        }
    }
}

private struct EmptyBody: Encodable {}

/// The language the app's own screens are written in. Sent with every
/// request so server-written text (crisis lines, chat replies) matches the
/// screen it lands on, whatever language the phone is set to.
enum AppLanguage {
    static var code: String { LanguageStore.shared.code }
}

/// Talks to src/app/api/ios/** — see that folder for the exact route
/// contracts. No cookie session (native app), so every authenticated call
/// carries `Authorization: Bearer <supabase-access-token>` instead.
final class APIClient {
    static let shared = APIClient()
    #if DEBUG
    // Debug builds hit the local dev server (`npm run dev`, port 3000) —
    // the Simulator shares the host Mac's network stack, so "localhost"
    // reaches it directly. ATS exempts loopback addresses automatically,
    // no Info.plist exception needed.
    private let baseURL = URL(string: "http://localhost:3000/api/ios")!
    #else
    // www, not the apex domain — spocoi.com 308-redirects to www.spocoi.com,
    // and URLSession's default redirect handling drops the Authorization
    // header on a cross-host redirect (standard security behavior), which
    // silently turned every authenticated call into an anonymous one.
    private let baseURL = URL(string: "https://www.spocoi.com/api/ios")!
    #endif
    private init() {}

    private static let log = Logger(subsystem: "com.spocoi.app", category: "api")

    /// For the checks made while the app opens: long enough for a slow
    /// connection, short enough that nobody waits a minute on the logo.
    static let launchTimeout: TimeInterval = 8

    private let decoder: JSONDecoder = {
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return decoder
    }()

    /// `timeout` nil keeps URLSession's default (60 s), which a chat reply
    /// can legitimately need.
    func get<T: Decodable>(_ path: String, token: String, timeout: TimeInterval? = nil) async throws -> T {
        try await send(path, method: "GET", body: Optional<EmptyBody>.none, token: token, timeout: timeout)
    }

    func post<T: Decodable, B: Encodable>(
        _ path: String,
        body: B,
        token: String? = nil,
        timeout: TimeInterval? = nil
    ) async throws -> T {
        try await send(path, method: "POST", body: body, token: token, timeout: timeout)
    }

    private func send<T: Decodable, B: Encodable>(
        _ path: String,
        method: String,
        body: B?,
        token: String?,
        timeout: TimeInterval?
    ) async throws -> T {
        let url = baseURL.appendingPathComponent(path)
        var request = URLRequest(url: url)
        if let timeout { request.timeoutInterval = timeout }
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(AppLanguage.code, forHTTPHeaderField: "Accept-Language")
        if let token {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        if let body {
            request.httpBody = try JSONEncoder().encode(body)
        }

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await URLSession.shared.data(for: request)
        } catch {
            Self.log.error("\(method, privacy: .public) \(path, privacy: .private) failed: \(String(describing: error), privacy: .private)")
            throw APIError.network
        }

        guard let http = response as? HTTPURLResponse else { throw APIError.network }
        if http.statusCode == 401 { throw APIError.unauthorized }
        guard (200..<300).contains(http.statusCode) else {
            let detail = String(data: data, encoding: .utf8) ?? ""
            Self.log.error("\(method, privacy: .public) \(path, privacy: .private) answered \(http.statusCode, privacy: .public): \(detail, privacy: .private)")
            throw APIError.server(status: http.statusCode, detail: detail)
        }

        do {
            return try decoder.decode(T.self, from: data)
        } catch {
            throw APIError.decoding
        }
    }
}
