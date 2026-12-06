import Foundation

struct ChatMessage: Codable, Identifiable, Equatable {
    let id: String
    let role: String // "user" | "assistant"
    let modality: String
    let content: String
    let createdAt: String
}

struct EmptyResponse: Codable {
    let status: String
}

struct AuthResponse: Codable {
    let status: String
    let accessToken: String?
    let refreshToken: String?
    let message: String?
}

struct ActiveConversationResponse: Codable {
    let conversationId: String
}

struct MessagesListResponse: Codable {
    let messages: [ChatMessage]
}

struct SendMessageResponse: Codable {
    let status: String
    let userMessage: ChatMessage?
    let assistantMessage: ChatMessage?
    let reason: String?
}

// Request bodies — field names match src/app/api/ios/**/route.ts exactly
// (those routes use camelCase for their own fields, unlike the snake_case
// Supabase session fields in the responses above).
struct SignupBody: Encodable {
    let email: String
    let password: String
    let birthDate: String // "yyyy-MM-dd"
    let birthDateConfirmed: Bool
    let specialCategoryConsent: Bool
    /// "feminine", "masculine", or left out when the person skipped it.
    var addressForm: String? = nil
}

/// Sets how the person wants to be addressed; nil clears the choice, and
/// has to reach the server as an explicit null.
struct AddressFormBody: Encodable {
    let addressForm: String?

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(addressForm, forKey: .addressForm)
    }

    private enum CodingKeys: String, CodingKey { case addressForm }
}

struct StatusResponse: Decodable {
    let status: String
}

struct AdultConfirmBody: Encodable {
    let birthDate: String // "yyyy-MM-dd"
    let birthDateConfirmed: Bool
    let specialCategoryConsent: Bool
}

struct AdultConfirmedResponse: Codable {
    let confirmed: Bool
}

struct SigninBody: Encodable {
    let email: String
    let password: String
}

struct OtpRequestBody: Encodable {
    let email: String
}

struct OtpVerifyBody: Encodable {
    let email: String
    let token: String
}

struct AppleSigninBody: Encodable {
    let identityToken: String
    let nonce: String
}

struct EmptyEncodable: Encodable {}

struct OAuthStartResponse: Codable {
    let status: String
    let url: String?
}

struct RefreshBody: Encodable {
    let refreshToken: String

    enum CodingKeys: String, CodingKey {
        case refreshToken = "refresh_token"
    }
}

struct SendMessageBody: Encodable {
    let content: String
    let locale: String
    /// Made up by the app and sent again on a retry, so a message that did
    /// reach the server the first time isn't saved twice.
    let clientMessageId: String
}

struct MoodState: Codable {
    let phase: Int
    let checkedInToday: Bool
    let trend: String? // "worse" | "same" | "better"
}

struct MoodCheckinBody: Encodable {
    let value: String
}

struct DailyRecap: Codable, Identifiable, Equatable {
    let id: String
    let topic: String
    let summary: String
}

struct RecapResponse: Codable {
    let recap: DailyRecap?
}

struct DismissRecapBody: Encodable {
    let id: String
}

struct SubscriptionStatus: Codable, Equatable {
    let tier: String // "free" | "simplu" | "plus" | "avansat"
    let source: String? // "stripe" | "admin" | "apple"
    let status: String?
    let expiresAt: String?

    var isActive: Bool { status != nil && status != "canceled" }
}

struct AppleTransactionBody: Encodable {
    let signedTransaction: String
}

struct CrisisLine: Codable, Equatable, Identifiable {
    let label: String
    let number: String

    var id: String { number }
}

struct CrisisResources: Codable, Equatable {
    let emergency: String
    let lines: [CrisisLine]
    /// Shown where there is no verified support line, or the emergency
    /// number may differ (outside Europe).
    let note: String?
}

/// GET /api/ios/account — everything the Account tab shows.
struct AccountOverview: Codable, Equatable {
    let email: String?
    let memberSince: String?
    let moonPhase: Int
    let tier: String
    let source: String?
    let status: String?
    let expiresAt: String?
    let messagesToday: Int
    let dailyCap: Int
    let crisis: CrisisResources
    /// "feminine", "masculine" or nil when the person has not chosen.
    var addressForm: String? = nil

    var hasActiveSubscription: Bool { status != nil && status != "canceled" }
}

struct DeleteAccountResponse: Codable {
    let status: String
    let reason: String?
}

/// One entry in the list of conversations a person can go back to.
struct ConversationSummary: Codable, Identifiable, Equatable {
    let id: String
    /// When the first message in it was written.
    let startedAt: String
    /// The beginning of that first message.
    let preview: String
    let isOpen: Bool
}

struct ConversationsResponse: Codable {
    let conversations: [ConversationSummary]
}

struct SwitchConversationResponse: Codable {
    let status: String
    let conversationId: String?
}

enum ServerDate {
    /// Supabase timestamps, with or without fractional seconds.
    static func parse(_ value: String?) -> Date? {
        guard let value else { return nil }
        let withFraction = ISO8601DateFormatter()
        withFraction.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return withFraction.date(from: value) ?? ISO8601DateFormatter().date(from: value)
    }

    /// "Azi", "Ieri", or the day and month.
    static func dayLabel(_ date: Date) -> String {
        let calendar = Calendar.current
        if calendar.isDateInToday(date) { return L("Azi") }
        if calendar.isDateInYesterday(date) { return L("Ieri") }
        let sameYear = calendar.isDate(date, equalTo: Date(), toGranularity: .year)
        let style: Date.FormatStyle = sameYear ? .dateTime.day().month(.wide) : .dateTime.day().month(.wide).year()
        return date.formatted(style.locale(LanguageStore.shared.locale))
    }
}
