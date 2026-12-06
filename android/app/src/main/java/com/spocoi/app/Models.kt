package com.spocoi.app

import org.json.JSONArray
import org.json.JSONObject

data class ChatMessage(val id: String, val role: String, val content: String, val createdAt: String) {
    companion object {
        fun from(json: JSONObject) = ChatMessage(
            id = json.getString("id"),
            role = json.getString("role"),
            content = json.getString("content"),
            createdAt = json.text("createdAt", "created_at") ?: "",
        )
    }
}

data class ConversationSummary(val id: String, val startedAt: String, val preview: String, val isOpen: Boolean)

data class CrisisLine(val label: String, val number: String)

data class Account(
    val email: String?,
    val memberSince: String?,
    val tier: String,
    val status: String?,
    val expiresAt: String?,
    val messagesToday: Int,
    val dailyCap: Int,
    val emergency: String,
    val lines: List<CrisisLine>,
    val crisisNote: String?,
    /** "feminine", "masculine" or null when the person has not chosen. */
    val addressForm: String? = null,
) {
    companion object {
        fun from(json: JSONObject): Account {
            val crisis = json.getJSONObject("crisis")
            return Account(
                email = json.text("email"),
                memberSince = json.text("memberSince"),
                tier = json.optString("tier", "free"),
                status = json.text("status"),
                expiresAt = json.text("expiresAt"),
                messagesToday = json.optInt("messagesToday"),
                dailyCap = json.optInt("dailyCap"),
                emergency = crisis.optString("emergency", "112"),
                lines = crisis.optJSONArray("lines").objects().map {
                    CrisisLine(it.getString("label"), it.getString("number"))
                },
                crisisNote = crisis.text("note"),
                addressForm = json.text("addressForm"),
            )
        }
    }
}

fun JSONArray?.objects(): List<JSONObject> =
    if (this == null) emptyList() else (0 until length()).map { getJSONObject(it) }
