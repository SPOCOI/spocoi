package com.spocoi.app

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

/** Why a message could not be sent just now. The text stays in the field. */
enum class ChatLimit { Daily, Burst, Busy }

/** The open conversation. The counterpart of the state in ChatView.swift. */
class ChatModel(private val session: Session, private val scope: CoroutineScope) {
    val messages = mutableStateListOf<ChatMessage>()
    var conversationId by mutableStateOf<String?>(null)
        private set
    var draft by mutableStateOf("")
    /** What was just sent and has no reply yet. */
    var pendingText by mutableStateOf<String?>(null)
        private set
    var isLoading by mutableStateOf(false)
        private set
    var isSending by mutableStateOf(false)
        private set
    var limit by mutableStateOf<ChatLimit?>(null)
    var error by mutableStateOf<Int?>(null)

    var history by mutableStateOf<List<ConversationSummary>?>(null)
        private set
    var historyFailed by mutableStateOf(false)
        private set

    /** The reply that just arrived, so a screen reader can say it once. Not set for messages loaded from history. */
    var latestReplyId by mutableStateOf<String?>(null)
        private set

    /** The same text sent again after a failure keeps its id, so it is not saved twice. */
    private var lastAttempt: Pair<String, String>? = null

    /** Counts sign-outs, so a send that ends after one leaves nothing on the next person's screen. */
    private var resets = 0

    fun reset() {
        resets++
        messages.clear()
        conversationId = null
        draft = ""
        pendingText = null
        limit = null
        error = null
        history = null
        lastAttempt = null
        latestReplyId = null
    }

    suspend fun load() {
        if (isLoading) return
        isLoading = true
        error = null
        try {
            val active = session.get("conversation/active").getString("conversationId")
            show(active)
        } catch (e: CancellationException) {
            // The screen was left while loading: not a failure, it loads again on return.
            throw e
        } catch (e: Exception) {
            error = R.string.load_failed
        } finally {
            isLoading = false
        }
    }

    private suspend fun show(id: String) {
        val list = session.get("conversation/$id/messages").optJSONArray("messages").objects().map(ChatMessage::from)
        conversationId = id
        limit = null
        latestReplyId = null
        messages.clear()
        messages.addAll(list)
    }

    suspend fun startNew() {
        error = null
        try {
            val response = session.post("conversations")
            val id = response.text("conversationId")
            if (response.optString("status") != "ok" || id == null) {
                error = R.string.new_failed
                return
            }
            conversationId = id
            messages.clear()
            limit = null
            latestReplyId = null
        } catch (e: Exception) {
            error = R.string.new_failed
        }
    }

    suspend fun resume(id: String) {
        if (id == conversationId) return
        error = null
        try {
            if (session.post("conversation/$id/resume").optString("status") != "ok") {
                error = R.string.load_failed
                return
            }
            show(id)
        } catch (e: Exception) {
            error = R.string.load_failed
        }
    }

    suspend fun loadHistory() {
        historyFailed = false
        try {
            history = session.get("conversations").optJSONArray("conversations").objects().map {
                ConversationSummary(
                    id = it.getString("id"),
                    startedAt = it.text("startedAt", "started_at") ?: "",
                    preview = it.optString("preview"),
                    isOpen = it.optBoolean("isOpen", it.optBoolean("is_open")),
                )
            }
        } catch (e: Exception) {
            historyFailed = true
        }
    }

    /** Deletes a conversation and its messages. If it was the open one, another takes its place. */
    suspend fun delete(id: String): Boolean {
        try {
            if (session.post("conversation/$id/delete").optString("status") != "ok") return false
        } catch (e: Exception) {
            return false
        }
        history = history?.filterNot { it.id == id }
        if (id == conversationId) {
            conversationId = null
            messages.clear()
            load()
        }
        return true
    }

    /**
     * Sends from the model's own scope, which outlives the chat screen: a
     * message on its way is not dropped, or shown as failed, because the
     * person switched tab or language while waiting for the reply.
     */
    fun sendInBackground() {
        scope.launch { send() }
    }

    suspend fun send() {
        val content = draft.trim()
        if (content.isEmpty() || isSending) return
        // Taken before the first pause, so a second tap cannot send the same text twice.
        isSending = true
        try {
            deliver(content)
        } finally {
            isSending = false
        }
    }

    private suspend fun deliver(content: String) {
        // The conversation didn't load (no signal when the chat opened):
        // sending tries again first, so the button is never a dead end.
        if (conversationId == null) load()
        val sentTo = conversationId ?: return
        val startedIn = resets
        draft = ""
        error = null
        limit = null
        pendingText = content

        try {
            val attempt = lastAttempt?.takeIf { it.first == content } ?: (content to UUID.randomUUID().toString())
            lastAttempt = attempt
            val response = session.post(
                "conversation/$sentTo/messages",
                JSONObject().put("content", content).put("locale", Api.language).put("clientMessageId", attempt.second),
            )
            val user = response.optJSONObject("userMessage")
            val assistant = response.optJSONObject("assistantMessage")
            when {
                response.optString("status") == "ok" && user != null && assistant != null -> {
                    lastAttempt = null
                    pendingText = null
                    // If another conversation was opened meanwhile, the two
                    // belong to the one left behind and show up there.
                    if (conversationId == sentTo) {
                        for (message in listOf(ChatMessage.from(user), ChatMessage.from(assistant))) {
                            if (messages.none { it.id == message.id }) messages.add(message)
                        }
                        latestReplyId = assistant.optString("id").ifEmpty { null }
                    }
                }
                response.optString("status") == "rate-limited" -> limit = when (response.optString("reason")) {
                    "daily" -> ChatLimit.Daily
                    "burst" -> ChatLimit.Burst
                    else -> ChatLimit.Busy
                }
                else -> error = R.string.send_failed
            }
        } catch (e: CancellationException) {
            // The app itself is closing: nothing failed, so nothing is reported.
            if (pendingText != null) {
                pendingText = null
                if (draft.isEmpty()) draft = content
            }
            throw e
        } catch (e: ApiError) {
            error = if (e is ApiError.Network) R.string.err_network else R.string.send_failed
        } catch (e: Exception) {
            error = R.string.send_failed
        }

        // The session ended while this was on its way: its outcome belongs to nobody now.
        if (resets != startedIn) {
            error = null
            limit = null
            return
        }

        // Nothing was saved, so the text goes back to the field instead of vanishing.
        if (pendingText != null) {
            pendingText = null
            if (draft.isEmpty()) draft = content
        }
    }
}
