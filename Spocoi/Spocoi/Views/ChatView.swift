import SwiftUI

/// Why a message could not be sent just now. The text stays in the field.
private enum ChatLimit: Equatable {
    case daily, burst, busy

    var title: String {
        switch self {
        case .daily: L("Ai ajuns la limita de mesaje de azi")
        case .burst: L("Puțin mai încet")
        case .busy: L("spocoi e foarte solicitat acum")
        }
    }

    var detail: String {
        switch self {
        case .daily: L("Limita se reia peste noapte. Ce ai scris a rămas mai jos, nu s-a pierdut. Dacă ești în pericol, sună la 112.")
        case .burst: L("Ai trimis multe mesaje la rând. Mai încearcă într-un minut. Dacă ești în pericol, sună la 112.")
        case .busy: L("Încearcă din nou puțin mai târziu. Ce ai scris a rămas mai jos. Dacă ești în pericol, sună la 112.")
        }
    }
}

struct ChatView: View {
    @Environment(AuthStore.self) private var authStore
    @Environment(SubscriptionStore.self) private var subscriptionStore
    @State private var conversationId: String?
    @State private var messages: [ChatMessage] = []
    @State private var draft = ""
    @State private var isSending = false
    @State private var isLoading = true
    @State private var errorMessage: String?
    /// Shown as soon as it's sent, while the reply is on its way.
    @State private var pendingText: String?
    @State private var lastAttempt: (text: String, id: String)?
    @State private var limit: ChatLimit?
    @State private var showHistory = false
    @State private var showPaywall = false
    /// The message whose time is showing (tap a message to see it).
    @State private var timeShownFor: String?
    @FocusState private var composerFocused: Bool
    /// Where "new conversation" was pressed from, so it can be undone.
    @State private var previousConversationId: String?
    @AppStorage(ChatBackdrop.storageKey) private var backdropRaw = ChatBackdrop.plain.rawValue

    private var canSend: Bool {
        !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !isSending
    }

    private var isEmpty: Bool { messages.isEmpty && pendingText == nil }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                header

                if isLoading {
                    Spacer()
                    ProgressView().tint(Color.spocoiMuted)
                    Spacer()
                } else if isEmpty {
                    emptyState
                } else {
                    conversation
                }

                if let limit {
                    limitNotice(limit)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }

                if let errorMessage {
                    Text(errorMessage)
                        .font(.poppins(size: 13))
                        .foregroundStyle(.red)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal, 24)
                        .padding(.bottom, 6)
                        .transition(.opacity)
                }

                composer
            }
            .background(
                ChatBackdropView(backdrop: ChatBackdrop(rawValue: backdropRaw) ?? .plain)
                    .ignoresSafeArea()
            )
            .navigationBarHidden(true)
            .task { await load() }
            .sensoryFeedback(.impact(weight: .light), trigger: messages.count)
            .sheet(isPresented: $showHistory) {
                ConversationHistoryView(
                    currentId: conversationId,
                    onPick: { id in Task { await resume(id) } },
                    onDeleted: { id in
                        if id == conversationId { Task { await load() } }
                    }
                )
            }
            .sheet(isPresented: $showPaywall) {
                PaywallView()
            }
        }
    }

    // MARK: - Header

    private var header: some View {
        ZStack(alignment: .trailing) {
            SpocoiHeader()
            HStack(spacing: 2) {
                headerButton("clock.arrow.circlepath", label: L("Conversațiile tale")) {
                    showHistory = true
                }
                if isEmpty, let previousConversationId {
                    // A fresh page was opened by mistake, or on second thought.
                    headerButton("xmark", label: L("Înapoi la conversație")) {
                        Task { await resume(previousConversationId) }
                    }
                } else {
                    headerButton("square.and.pencil", label: L("Conversație nouă")) {
                        Task { await startNew() }
                    }
                    .disabled(isEmpty || isSending)
                    .opacity(isEmpty ? 0.3 : 1)
                }
            }
            .padding(.top, 8)
        }
        .padding(.leading, 20)
        .padding(.trailing, 10)
        .padding(.bottom, 4)
    }

    private func headerButton(_ symbol: String, label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 18, weight: .regular))
                .foregroundStyle(Color.spocoiInk)
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.spocoiPress)
        .accessibilityLabel(label)
    }

    // MARK: - Conversation

    /// Messages with the day they belong to and whether they open a run
    /// of replies (the first reply in a run carries the moon mark).
    private struct Row: Identifiable {
        let message: ChatMessage
        let date: Date?
        let dayLabel: String?
        let opensRun: Bool
        var id: String { message.id }
    }

    private var rows: [Row] {
        var result: [Row] = []
        var previousDate: Date?
        var previousRole: String?
        for message in messages {
            let date = ServerDate.parse(message.createdAt)
            var label: String?
            if let date {
                if previousDate.map({ !Calendar.current.isDate($0, inSameDayAs: date) }) ?? true {
                    label = ServerDate.dayLabel(date)
                }
                previousDate = date
            }
            result.append(Row(
                message: message,
                date: date,
                dayLabel: label,
                opensRun: label != nil || previousRole != message.role
            ))
            previousRole = message.role
        }
        return result
    }

    private var conversation: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 0) {
                    ForEach(rows) { row in
                        VStack(alignment: .leading, spacing: 0) {
                            if let dayLabel = row.dayLabel {
                                Text(dayLabel)
                                    .font(.poppins(size: 12))
                                    .foregroundStyle(Color.spocoiMuted)
                                    .frame(maxWidth: .infinity)
                                    .padding(.top, 18)
                                    .padding(.bottom, 6)
                            }
                            messageView(row)
                                .padding(.top, row.opensRun ? 18 : 6)
                        }
                        .id(row.id)
                        // The saved copy of your own message takes the pending
                        // bubble's place without moving; only the reply arrives.
                        .transition(
                            row.message.role == "user"
                                ? .identity
                                : .opacity.combined(with: .offset(y: 12))
                        )
                    }
                    if let pendingText {
                        UserBubble(text: pendingText)
                            .padding(.top, 18)
                            .transition(.asymmetric(
                                insertion: .move(edge: .bottom).combined(with: .opacity),
                                removal: .identity
                            ))
                        ThinkingMoon()
                            .padding(.top, 18)
                            .transition(.asymmetric(insertion: .opacity, removal: .identity))
                    }
                    Color.clear.frame(height: 1).id(Self.bottomId)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 14)
            }
            .defaultScrollAnchor(.bottom)
            .scrollDismissesKeyboard(.interactively)
            .simultaneousGesture(TapGesture().onEnded { composerFocused = false })
            .onChange(of: messages) { _, _ in
                withAnimation(.spring(duration: 0.4)) { proxy.scrollTo(Self.bottomId, anchor: .bottom) }
            }
            .onChange(of: pendingText) { _, _ in
                withAnimation(.spring(duration: 0.4)) { proxy.scrollTo(Self.bottomId, anchor: .bottom) }
            }
            .onChange(of: composerFocused) { _, focused in
                guard focused else { return }
                withAnimation(.spring(duration: 0.4)) { proxy.scrollTo(Self.bottomId, anchor: .bottom) }
            }
        }
    }

    @ViewBuilder
    private func messageView(_ row: Row) -> some View {
        let isUser = row.message.role == "user"
        VStack(alignment: isUser ? .trailing : .leading, spacing: 4) {
            Group {
                if isUser {
                    UserBubble(text: row.message.content)
                } else {
                    SpocoiReply(text: row.message.content, showsMark: row.opensRun)
                }
            }
            .contentShape(Rectangle())
            .onTapGesture {
                withAnimation(.spring(duration: 0.3)) {
                    timeShownFor = timeShownFor == row.id ? nil : row.id
                }
            }
            .contextMenu {
                Button {
                    UIPasteboard.general.string = row.message.content
                } label: {
                    Label(L("Copiază"), systemImage: "doc.on.doc")
                }
            }

            if timeShownFor == row.id, let date = row.date {
                Text(date.formatted(.dateTime.hour().minute().locale(LanguageStore.shared.locale)))
                    .font(.poppins(size: 11))
                    .foregroundStyle(Color.spocoiMuted)
                    .padding(.leading, isUser ? 0 : SpocoiReply.textInset)
                    .transition(.opacity)
            }
        }
        .frame(maxWidth: .infinity, alignment: isUser ? .trailing : .leading)
    }

    // MARK: - Empty state

    /// Things a person might say first. Late at night, sleep comes first.
    private var openers: [String] {
        let hour = Calendar.current.component(.hour, from: Date())
        let night = L("E târziu și nu pot să dorm.")
        var lines = [
            L("Am avut o zi grea."),
            L("Mă apasă ceva și nu știu de unde să încep."),
            L("Vreau doar să vorbesc cu cineva."),
        ]
        if hour >= 22 || hour < 5 {
            lines.insert(night, at: 0)
        } else {
            lines.append(night)
        }
        return lines
    }

    private var emptyState: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text(L("Spune-mi\nce ai pe suflet"))
                    .font(.poppins(.light, size: 32))
                    .lineSpacing(2)
                    .foregroundStyle(Color.spocoiInk)

                Text(L("Poți începe cu orice. Rămâne între noi."))
                    .font(.poppins(size: 15))
                    .foregroundStyle(Color.spocoiMuted)
                    .padding(.top, 10)

                Text(L("Sau pornește de la una dintre astea"))
                    .font(.poppins(size: 13))
                    .foregroundStyle(Color.spocoiMuted)
                    .padding(.top, 40)
                    .padding(.bottom, 4)

                ForEach(Array(openers.enumerated()), id: \.offset) { index, line in
                    Button {
                        draft = line
                        composerFocused = true
                    } label: {
                        HStack(alignment: .firstTextBaseline, spacing: 12) {
                            Text(line)
                                .font(.poppins(size: 16))
                                .foregroundStyle(Color.spocoiInk)
                                .multilineTextAlignment(.leading)
                            Spacer(minLength: 8)
                            Image(systemName: "arrow.down.left")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(Color.spocoiMuted)
                        }
                        .padding(.vertical, 15)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.spocoiPress)
                    if index < openers.count - 1 {
                        Rectangle().fill(Color.spocoiHairline).frame(height: 1)
                    }
                }
            }
            .padding(.horizontal, 28)
            .padding(.top, 44)
            .padding(.bottom, 20)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollDismissesKeyboard(.interactively)
        .scrollBounceBehavior(.basedOnSize)
        .contentShape(Rectangle())
        .onTapGesture { composerFocused = false }
    }

    // MARK: - Limit

    private func limitNotice(_ limit: ChatLimit) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(limit.title)
                .font(.poppins(.medium, size: 15))
                .foregroundStyle(Color.spocoiInk)
            Text(limit.detail)
                .font(.poppins(size: 13))
                .lineSpacing(3)
                .foregroundStyle(Color.spocoiMuted)
            if limit == .daily, subscriptionStore.status?.tier != "avansat" {
                Button {
                    showPaywall = true
                } label: {
                    Text(L("Vezi planurile cu mai multe mesaje"))
                        .font(.poppins(.medium, size: 14))
                        .foregroundStyle(Color.spocoiInk)
                        .underline()
                }
                .buttonStyle(.spocoiPress)
                .padding(.top, 4)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18)
        .spocoiSurface(radius: 20)
        .padding(.horizontal, 16)
        .padding(.bottom, 8)
    }

    // MARK: - Composer

    private var composer: some View {
        HStack(alignment: .bottom, spacing: 6) {
            TextField(L("Scrie ce simți…"), text: $draft, axis: .vertical)
                // Same ceiling as the server (MAX_MESSAGE_LENGTH in rate-limit.ts).
                .onChange(of: draft) { _, text in
                    if text.count > 4000 { draft = String(text.prefix(4000)) }
                }
                .font(.poppins(size: 16))
                .foregroundStyle(Color.spocoiInk)
                .lineLimit(1...5)
                .focused($composerFocused)
                .padding(.leading, 20)
                .padding(.vertical, 15)

            Button {
                Task { await send() }
            } label: {
                Image(systemName: "arrow.up")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(Color.spocoiOnBrand)
                    .frame(width: 40, height: 40)
                    .background(Color.spocoiBrand, in: Circle())
            }
            .buttonStyle(.spocoiPress)
            .opacity(canSend ? 1 : 0.3)
            .scaleEffect(canSend ? 1 : 0.86)
            .animation(.spring(duration: 0.3), value: canSend)
            .disabled(!canSend)
            .accessibilityLabel(L("Trimite"))
            .padding(.trailing, 7)
            .padding(.bottom, 7)
        }
        .spocoiSurface(radius: 27)
        .padding(.horizontal, 16)
        .padding(.top, 6)
        .padding(.bottom, 10)
    }

    private static let bottomId = "chat-bottom"

    // MARK: - Loading and switching

    private func load() async {
        isLoading = true
        errorMessage = nil
        do {
            let active: ActiveConversationResponse = try await authStore.authorizedGet("conversation/active")
            try await show(active.conversationId)
            // On a blank page, the way back is the last conversation that
            // has something in it — also after the app was closed.
            if messages.isEmpty {
                let earlier: ConversationsResponse? = try? await authStore.authorizedGet("conversations")
                previousConversationId = earlier?.conversations.first { $0.id != active.conversationId }?.id
            }
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("Nu am putut încărca conversația.")
        }
        isLoading = false
    }

    private func show(_ id: String) async throws {
        let list: MessagesListResponse = try await authStore.authorizedGet("conversation/\(id)/messages")
        withAnimation(.easeInOut(duration: 0.35)) {
            conversationId = id
            previousConversationId = nil
            timeShownFor = nil
            limit = nil
            messages = list.messages
        }
    }

    private func startNew() async {
        errorMessage = nil
        do {
            let response: SwitchConversationResponse = try await authStore.authorizedPost("conversations", body: EmptyEncodable())
            guard response.status == "ok", let id = response.conversationId else {
                errorMessage = L("Nu am putut începe o conversație nouă.")
                return
            }
            let cameFrom = conversationId
            withAnimation(.easeInOut(duration: 0.35)) {
                previousConversationId = cameFrom
                conversationId = id
                messages = []
                limit = nil
                timeShownFor = nil
            }
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("Nu am putut începe o conversație nouă.")
        }
    }

    private func resume(_ id: String) async {
        guard id != conversationId else { return }
        errorMessage = nil
        do {
            let response: SwitchConversationResponse = try await authStore.authorizedPost(
                "conversation/\(id)/resume",
                body: EmptyEncodable()
            )
            guard response.status == "ok" else {
                errorMessage = L("Nu am putut încărca conversația.")
                return
            }
            try await show(id)
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("Nu am putut încărca conversația.")
        }
    }

    private func send() async {
        let content = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !content.isEmpty else { return }
        // The conversation didn't load (no signal when the chat opened):
        // sending tries again first, so the button is never a dead end.
        if conversationId == nil { await load() }
        guard let conversationId else { return }
        draft = ""
        isSending = true
        errorMessage = nil
        withAnimation(.spring(duration: 0.4)) {
            pendingText = content
            limit = nil
        }

        do {
            // The same text sent again after a failure keeps its id.
            let attempt = lastAttempt?.text == content ? lastAttempt! : (text: content, id: UUID().uuidString)
            lastAttempt = attempt
            let body = SendMessageBody(content: content, locale: AppLanguage.code, clientMessageId: attempt.id)
            let response: SendMessageResponse = try await authStore.authorizedPost(
                "conversation/\(conversationId)/messages",
                body: body
            )
            if response.status == "ok", let userMessage = response.userMessage, let assistantMessage = response.assistantMessage {
                lastAttempt = nil
                withAnimation(.spring(duration: 0.6)) {
                    pendingText = nil
                    // A reload while the reply was on its way (a tab change)
                    // may already have brought the message without its
                    // reply, so each of the two is added on its own.
                    //
                    // If another conversation was opened meanwhile, the two
                    // belong to the one left behind: they are saved there
                    // and show up when it is opened again, not here.
                    if self.conversationId == conversationId {
                        previousConversationId = nil
                        if !messages.contains(where: { $0.id == userMessage.id }) {
                            messages.append(userMessage)
                        }
                        if !messages.contains(where: { $0.id == assistantMessage.id }) {
                            messages.append(assistantMessage)
                        }
                    }
                }
            } else if response.status == "rate-limited" {
                let reached: ChatLimit = switch response.reason {
                case "daily": .daily
                case "burst": .burst
                default: .busy
                }
                withAnimation(.spring(duration: 0.4)) { limit = reached }
            } else {
                errorMessage = L("Mesajul nu a putut fi trimis.")
            }
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? L("Mesajul nu a putut fi trimis.")
        }
        // Nothing was saved, so the text goes back to the field instead of vanishing.
        if pendingText != nil {
            withAnimation(.spring(duration: 0.3)) { pendingText = nil }
            draft = content
        }
        isSending = false
    }
}

// MARK: - Messages

/// What you wrote: a bubble, leaning toward your side.
private struct UserBubble: View {
    let text: String

    private var shape: UnevenRoundedRectangle {
        UnevenRoundedRectangle(
            topLeadingRadius: 22,
            bottomLeadingRadius: 22,
            bottomTrailingRadius: 6,
            topTrailingRadius: 22,
            style: .continuous
        )
    }

    var body: some View {
        Text(text)
            .font(.poppins(size: 15))
            .lineSpacing(4)
            .foregroundStyle(Color.spocoiOnUserBubble)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .background(Color.spocoiUserBubble, in: shape)
            .frame(maxWidth: .infinity, alignment: .trailing)
            .padding(.leading, 52)
    }
}

/// What spocoi says: set straight on the page, like a letter, under the
/// moon mark. No bubble, so a longer reply reads as text, not as a box.
private struct SpocoiReply: View {
    let text: String
    let showsMark: Bool

    static let markWidth: CGFloat = 15
    static let textInset: CGFloat = markWidth + 11

    var body: some View {
        HStack(alignment: .top, spacing: 11) {
            Image("BrandMark")
                .resizable()
                .aspectRatio(contentMode: .fit)
                .frame(width: Self.markWidth, height: 17)
                .padding(.top, 3)
                .opacity(showsMark ? 1 : 0)
                .accessibilityHidden(true)
            Text(text)
                .font(.poppins(size: 16))
                .lineSpacing(4)
                .foregroundStyle(Color.spocoiInk)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.trailing, 20)
    }
}

/// While spocoi is writing, a small moon waxes and wanes in place of the
/// usual three dots.
private struct ThinkingMoon: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.24)) { timeline in
            let step = Int(timeline.date.timeIntervalSinceReferenceDate / 0.24) % 12
            let phase = reduceMotion ? 3 : (step <= 6 ? step : 12 - step)
            MoonPhaseView(phase: phase, size: 20)
                .shadow(color: Color.spocoiBrand.opacity(0.35), radius: 8)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityLabel(L("spocoi scrie"))
    }
}

// MARK: - History

/// The conversations still kept, newest first. Tap one to go back to it.
private struct ConversationHistoryView: View {
    let currentId: String?
    let onPick: (String) -> Void
    let onDeleted: (String) -> Void

    @Environment(AuthStore.self) private var authStore
    @Environment(\.dismiss) private var dismiss
    @State private var conversations: [ConversationSummary] = []
    @State private var isLoading = true
    @State private var failed = false
    @State private var pendingDelete: ConversationSummary?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline) {
                    Text(L("Conversațiile tale"))
                        .font(.poppins(.light, size: 28))
                        .foregroundStyle(Color.spocoiInk)
                    Spacer()
                    Button(L("Închide")) { dismiss() }
                        .font(.poppins(.medium, size: 15))
                        .foregroundStyle(Color.spocoiInk)
                }
                .padding(.top, 28)
                .padding(.bottom, 18)

                if isLoading {
                    ProgressView()
                        .tint(Color.spocoiMuted)
                        .frame(maxWidth: .infinity)
                        .padding(.top, 60)
                } else if failed {
                    note(L("Nu am putut încărca conversațiile. Încearcă din nou."))
                } else if conversations.isEmpty {
                    note(L("Încă nu ai nicio conversație. Prima începe când scrii primul mesaj."))
                } else {
                    ForEach(conversations) { conversation in
                        row(conversation)
                        Rectangle().fill(Color.spocoiHairline).frame(height: 1)
                    }
                    Text(L("Mesajele se păstrează 30 de zile, apoi se șterg singure."))
                        .font(.poppins(size: 12))
                        .foregroundStyle(Color.spocoiMuted)
                        .padding(.top, 18)
                }
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 32)
        }
        .spocoiCanvas()
        .task { await load() }
        .alert(
            L("Ștergi conversația?"),
            isPresented: Binding(get: { pendingDelete != nil }, set: { if !$0 { pendingDelete = nil } }),
            presenting: pendingDelete
        ) { conversation in
            Button(L("Șterge"), role: .destructive) { Task { await delete(conversation) } }
            Button(L("Renunță"), role: .cancel) {}
        } message: { _ in
            Text(L("Mesajele din ea se șterg definitiv și nu le putem recupera."))
        }
    }

    private func note(_ text: String) -> some View {
        Text(text)
            .font(.poppins(size: 15))
            .lineSpacing(4)
            .foregroundStyle(Color.spocoiMuted)
            .padding(.top, 24)
    }

    private func row(_ conversation: ConversationSummary) -> some View {
        let isCurrent = conversation.id == currentId
        return HStack(alignment: .top, spacing: 8) {
            Button {
                onPick(conversation.id)
                dismiss()
            } label: {
                VStack(alignment: .leading, spacing: 5) {
                    HStack(spacing: 7) {
                        if isCurrent {
                            Circle().fill(Color.spocoiBrand).frame(width: 7, height: 7)
                        }
                        Text(isCurrent ? L("Aici ești acum") : dayLabel(conversation))
                            .font(.poppins(size: 12))
                            .foregroundStyle(Color.spocoiMuted)
                    }
                    Text(conversation.preview)
                        .font(.poppins(size: 16))
                        .lineSpacing(3)
                        .foregroundStyle(Color.spocoiInk)
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, 16)
                .contentShape(Rectangle())
            }
            .buttonStyle(.spocoiPress)

            Menu {
                Button(role: .destructive) {
                    pendingDelete = conversation
                } label: {
                    Label(L("Șterge conversația"), systemImage: "trash")
                }
            } label: {
                Image(systemName: "ellipsis")
                    .font(.system(size: 15, weight: .medium))
                    .foregroundStyle(Color.spocoiMuted)
                    .frame(width: 40, height: 44)
                    .contentShape(Rectangle())
            }
            .padding(.top, 8)
            .accessibilityLabel(L("Mai multe"))
        }
    }

    private func dayLabel(_ conversation: ConversationSummary) -> String {
        ServerDate.parse(conversation.startedAt).map(ServerDate.dayLabel) ?? ""
    }

    private func load() async {
        do {
            let response: ConversationsResponse = try await authStore.authorizedGet("conversations")
            conversations = response.conversations
            failed = false
        } catch {
            failed = true
        }
        isLoading = false
    }

    private func delete(_ conversation: ConversationSummary) async {
        do {
            let response: EmptyResponse = try await authStore.authorizedPost(
                "conversation/\(conversation.id)/delete",
                body: EmptyEncodable()
            )
            guard response.status == "ok" else { return }
            withAnimation(.spring(duration: 0.4)) {
                conversations.removeAll { $0.id == conversation.id }
            }
            onDeleted(conversation.id)
        } catch {
            failed = true
        }
    }
}

#Preview {
    let authStore = AuthStore()
    ChatView()
        .environment(authStore)
        .environment(SubscriptionStore(authStore: authStore))
}
