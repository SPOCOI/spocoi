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
    let specialCategoryConsent: Bool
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

    var hasActiveSubscription: Bool { status != nil && status != "canceled" }
}

struct DeleteAccountResponse: Codable {
    let status: String
    let reason: String?
}
