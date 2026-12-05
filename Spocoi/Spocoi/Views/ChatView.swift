import SwiftUI

struct ChatView: View {
    @Environment(AuthStore.self) private var authStore
    @State private var conversationId: String?
    @State private var messages: [ChatMessage] = []
    @State private var draft = ""
    @State private var isSending = false
    @State private var isLoading = true
    @State private var errorMessage: String?
    /// Shown as soon as it's sent, while the reply is on its way.
    @State private var pendingText: String?

    private var canSend: Bool {
        !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !isSending
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                SpocoiHeader()
                    .padding(.horizontal, 20)
                    .padding(.bottom, 8)

                if isLoading {
                    Spacer()
                    ProgressView().tint(Color.spocoiMuted)
                    Spacer()
                } else if messages.isEmpty && pendingText == nil {
                    emptyState
                } else {
                    conversation
                }

                if let errorMessage {
                    Text(errorMessage)
                        .font(.poppins(size: 13))
                        .foregroundStyle(.red)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal, 20)
                        .padding(.bottom, 6)
                        .transition(.opacity)
                }

                composer
            }
            .spocoiCanvas()
            .navigationBarHidden(true)
            .task { await load() }
            .sensoryFeedback(.impact(weight: .light), trigger: messages.count)
        }
    }

    private var conversation: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 10) {
                    ForEach(messages) { message in
                        MessageBubble(text: message.content, isUser: message.role == "user")
                            .id(message.id)
                            // The saved copy of your own message takes the pending
                            // bubble's place without moving; only the reply arrives.
                            .transition(
                                message.role == "user"
                                    ? .identity
                                    : .move(edge: .bottom).combined(with: .opacity)
                            )
                    }
                    if let pendingText {
                        MessageBubble(text: pendingText, isUser: true)
                            .transition(.asymmetric(
                                insertion: .move(edge: .bottom).combined(with: .opacity),
                                removal: .identity
                            ))
                        TypingIndicator()
                            .transition(.asymmetric(insertion: .opacity, removal: .identity))
                    }
                    Color.clear.frame(height: 1).id(Self.bottomId)
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 12)
            }
            .scrollDismissesKeyboard(.interactively)
            .onAppear { proxy.scrollTo(Self.bottomId, anchor: .bottom) }
            .onChange(of: messages) { _, _ in
                withAnimation(.spring(duration: 0.4)) { proxy.scrollTo(Self.bottomId, anchor: .bottom) }
            }
            .onChange(of: pendingText) { _, _ in
                withAnimation(.spring(duration: 0.4)) { proxy.scrollTo(Self.bottomId, anchor: .bottom) }
            }
        }
    }

    private var emptyState: some View {
        VStack(spacing: 18) {
            Spacer()
            Image("BrandMark")
                .resizable()
                .aspectRatio(contentMode: .fit)
                .frame(width: 49, height: 56)
                .shadow(color: Color.spocoiBrand.opacity(0.4), radius: 18)
                .accessibilityHidden(true)
            Text("Spune-mi ce ai pe suflet")
                .font(.poppins(.light, size: 24))
                .foregroundStyle(Color.spocoiInk)
            Text("Poți începe cu orice. Rămâne între noi.")
                .font(.poppins(size: 14))
                .foregroundStyle(Color.spocoiMuted)
            Spacer()
            Spacer()
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 32)
    }

    private var composer: some View {
        HStack(alignment: .bottom, spacing: 10) {
            TextField("Scrie ce simți…", text: $draft, axis: .vertical)
                .font(.poppins(size: 16))
                .foregroundStyle(Color.spocoiInk)
                .lineLimit(1...5)
                .padding(.horizontal, 18)
                .padding(.vertical, 13)
                .spocoiSurface(radius: 24)

            Button {
                Task { await send() }
            } label: {
                Image(systemName: "arrow.up")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(Color.spocoiOnBrand)
                    .frame(width: 48, height: 48)
                    .background(Color.spocoiBrand, in: Circle())
            }
            .buttonStyle(.spocoiPress)
            .opacity(canSend ? 1 : 0.35)
            .scaleEffect(canSend ? 1 : 0.9)
            .animation(.spring(duration: 0.3), value: canSend)
            .disabled(!canSend)
            .accessibilityLabel("Trimite")
        }
        .padding(.horizontal, 16)
        .padding(.top, 8)
        .padding(.bottom, 10)
    }

    private static let bottomId = "chat-bottom"

    private func load() async {
        isLoading = true
        errorMessage = nil
        do {
            let active: ActiveConversationResponse = try await authStore.authorizedGet("conversation/active")
            conversationId = active.conversationId
            let list: MessagesListResponse = try await authStore.authorizedGet("conversation/\(active.conversationId)/messages")
            messages = list.messages
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? "Nu am putut încărca conversația."
        }
        isLoading = false
    }

    private func send() async {
        guard let conversationId else { return }
        let content = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !content.isEmpty else { return }
        draft = ""
        isSending = true
        errorMessage = nil
        withAnimation(.spring(duration: 0.4)) { pendingText = content }

        do {
            let body = SendMessageBody(content: content, locale: AppLanguage.code)
            let response: SendMessageResponse = try await authStore.authorizedPost(
                "conversation/\(conversationId)/messages",
                body: body
            )
            if response.status == "ok", let userMessage = response.userMessage, let assistantMessage = response.assistantMessage {
                withAnimation(.spring(duration: 0.45)) {
                    pendingText = nil
                    messages.append(userMessage)
                    messages.append(assistantMessage)
                }
            } else if response.status == "rate-limited" {
                errorMessage = "Ai atins limita de mesaje pentru moment — încearcă din nou peste puțin timp."
            } else {
                errorMessage = "Mesajul nu a putut fi trimis."
            }
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? "Mesajul nu a putut fi trimis."
        }
        // Nothing was saved, so the text goes back to the field instead of vanishing.
        if pendingText != nil {
            withAnimation(.spring(duration: 0.3)) { pendingText = nil }
            draft = content
        }
        isSending = false
    }
}

private struct MessageBubble: View {
    let text: String
    let isUser: Bool

    /// The corner nearest the speaker is tighter, so each bubble leans
    /// toward whoever said it.
    private var shape: UnevenRoundedRectangle {
        UnevenRoundedRectangle(
            topLeadingRadius: 22,
            bottomLeadingRadius: isUser ? 22 : 6,
            bottomTrailingRadius: isUser ? 6 : 22,
            topTrailingRadius: 22,
            style: .continuous
        )
    }

    var body: some View {
        Text(text)
            .font(.poppins(size: 15))
            .lineSpacing(4)
            .foregroundStyle(isUser ? Color.spocoiOnBrand : Color.spocoiInk)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .background(isUser ? Color.spocoiBrand : Color.spocoiSurface, in: shape)
            .overlay(shape.strokeBorder(isUser ? Color.clear : Color.spocoiHairline))
            .frame(maxWidth: .infinity, alignment: isUser ? .trailing : .leading)
            .padding(isUser ? .leading : .trailing, 44)
    }
}

private struct TypingIndicator: View {
    @State private var isAnimating = false

    var body: some View {
        HStack(spacing: 5) {
            ForEach(0..<3, id: \.self) { index in
                Circle()
                    .fill(Color.spocoiMuted)
                    .frame(width: 7, height: 7)
                    .opacity(isAnimating ? 1 : 0.25)
                    .animation(
                        .easeInOut(duration: 0.6).repeatForever().delay(Double(index) * 0.2),
                        value: isAnimating
                    )
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 15)
        .spocoiSurface(radius: 22)
        .onAppear { isAnimating = true }
        .accessibilityLabel("spocoi scrie")
    }
}

#Preview {
    ChatView().environment(AuthStore())
}
