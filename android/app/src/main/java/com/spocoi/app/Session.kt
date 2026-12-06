package com.spocoi.app

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONObject

/**
 * Who is signed in, and every call made on their behalf. The counterpart
 * of AuthStore.swift; the rules are the same on both phones.
 */
class Session(context: Context) {
    private val tokens = TokenStore(context)
    private val prefs = context.getSharedPreferences("spocoi.prefs", Context.MODE_PRIVATE)
    private val refreshLock = Mutex()

    private var accessToken by mutableStateOf(tokens.get(ACCESS))
    private var refreshToken: String? = tokens.get(REFRESH)

    val isAuthenticated: Boolean get() = accessToken != null

    /** A string resource id, so the message follows the screen's language. */
    var error by mutableStateOf<Int?>(null)
    /** Text the server wrote itself (a sign-in refusal, for instance). */
    var serverMessage by mutableStateOf<String?>(null)
    var isLoading by mutableStateOf(false)
        private set

    /** `null` while not known. Accounts that skipped the age check see it first. */
    var adultConfirmed by mutableStateOf<Boolean?>(null)
        private set

    /**
     * spocoi is for adults only. Once an under-18 birth date has been
     * entered on this phone, signup stays closed, so the date cannot
     * simply be picked again. Self-reported, not verified against an ID.
     */
    var ageGateClosed by mutableStateOf(prefs.getBoolean(AGE_GATE, false))
        private set

    fun clearError() {
        error = null
        serverMessage = null
    }

    /** The stored access token may have expired (they last about an hour). */
    suspend fun bootstrap() {
        if (accessToken != null) refresh(accessToken)
    }

    suspend fun signIn(email: String, password: String) = authCall {
        Api.post("auth/signin", JSONObject().put("email", email).put("password", password))
    }

    /**
     * Someone who just signed up and still has to confirm their address.
     * Kept in memory only, so that coming back from the email signs them in
     * without typing everything again.
     */
    private var awaitingConfirmation: Pair<String, String>? = null

    /** Called when the app comes back to the front. Quiet: a refusal just means the link was not opened yet. */
    suspend fun signInAfterConfirmation() {
        val (email, password) = awaitingConfirmation ?: return
        if (isAuthenticated || isLoading) return
        try {
            val response = Api.post("auth/signin", JSONObject().put("email", email).put("password", password))
            val access = response.text("accessToken", "access_token")
            val refresh = response.text("refreshToken", "refresh_token")
            if (response.optString("status") == "ok" && access != null && refresh != null) {
                awaitingConfirmation = null
                clearError()
                store(access, refresh)
            }
        } catch (e: Exception) {
            // Still unconfirmed, or no connection: the sign-in screen is still there.
        }
    }

    suspend fun signUp(
        email: String,
        password: String,
        birthDate: String,
        confirmed: Boolean,
        consent: Boolean,
        addressForm: String? = null,
    ) {
        awaitingConfirmation = email to password
        authCall {
            Api.post(
                "auth/signup",
                JSONObject()
                    .put("email", email)
                    .put("password", password)
                    .put("birthDate", birthDate)
                    .put("birthDateConfirmed", confirmed)
                    .put("specialCategoryConsent", consent)
                    .apply { if (addressForm != null) put("addressForm", addressForm) },
            )
        }
        if (error != R.string.err_confirm_email) awaitingConfirmation = null
    }

    /** Step 1 of the passwordless sign-in. True if the request went through. */
    suspend fun requestEmailCode(email: String): Boolean {
        isLoading = true
        clearError()
        return try {
            Api.post("auth/otp/request", JSONObject().put("email", email))
            true
        } catch (e: ApiError) {
            report(e)
            false
        } finally {
            isLoading = false
        }
    }

    suspend fun verifyEmailCode(email: String, code: String) = authCall {
        Api.post("auth/otp/verify", JSONObject().put("email", email).put("token", code))
    }

    suspend fun loadAdultConfirmation() {
        if (!isAuthenticated) {
            adultConfirmed = null
            return
        }
        // If the answer cannot be fetched the app carries on: the server
        // refuses messages from an unconfirmed account anyway.
        adultConfirmed = try {
            get("account/confirm-adult").optBoolean("confirmed", true)
        } catch (e: ApiError) {
            true
        }
    }

    suspend fun confirmAdult(birthDate: String, confirmed: Boolean, consent: Boolean) {
        isLoading = true
        clearError()
        try {
            val response = post(
                "account/confirm-adult",
                JSONObject()
                    .put("birthDate", birthDate)
                    .put("birthDateConfirmed", confirmed)
                    .put("specialCategoryConsent", consent),
            )
            when (response.optString("status")) {
                "ok" -> adultConfirmed = true
                "adults-only" -> closeAgeGate()
                "consent-required" -> error = R.string.err_consent
                else -> error = R.string.err_generic
            }
        } catch (e: ApiError) {
            report(e)
        } finally {
            isLoading = false
        }
    }

    fun signOut() {
        accessToken = null
        refreshToken = null
        adultConfirmed = null
        tokens.remove(ACCESS)
        tokens.remove(REFRESH)
    }

    /** "deleted", "subscription" (a plan could not be stopped) or "failed". */
    suspend fun deleteAccount(): String =
        try {
            val response = post("account/delete")
            when {
                response.optString("status") == "ok" -> {
                    signOut()
                    "deleted"
                }
                response.optString("reason") == "subscription" -> "subscription"
                else -> "failed"
            }
        } catch (e: ApiError) {
            "failed"
        }

    // Signed-in requests: one retry with a fresh token after a 401.

    suspend fun get(path: String): JSONObject = authorized { Api.get(path, it) }

    suspend fun post(path: String, body: JSONObject = JSONObject()): JSONObject =
        authorized { Api.post(path, body, it) }

    private suspend fun authorized(call: suspend (String) -> JSONObject): JSONObject {
        val token = accessToken ?: throw ApiError.Unauthorized
        return try {
            call(token)
        } catch (e: ApiError.Unauthorized) {
            if (!refresh(token)) throw ApiError.Unauthorized
            call(accessToken ?: throw ApiError.Unauthorized)
        }
    }

    /**
     * True if there is a fresh access token. `staleToken` is the one the
     * caller failed with: if another request already replaced it, that
     * newer one is used instead of spending the refresh token twice.
     */
    private suspend fun refresh(staleToken: String?): Boolean = refreshLock.withLock {
        if (accessToken != null && accessToken != staleToken) return true
        val current = refreshToken ?: return false
        try {
            val response = Api.post("auth/refresh", JSONObject().put("refresh_token", current))
            val access = response.text("accessToken", "access_token")
            val next = response.text("refreshToken", "refresh_token")
            if (response.optString("status") != "ok" || access == null || next == null) {
                signOut()
                return false
            }
            store(access, next)
            true
        } catch (e: ApiError.Unauthorized) {
            signOut()
            false
        } catch (e: ApiError) {
            // Offline or a server hiccup says nothing about the session:
            // keep the tokens so the next attempt can still succeed.
            false
        }
    }

    private suspend fun authCall(call: suspend () -> JSONObject) {
        isLoading = true
        clearError()
        try {
            val response = call()
            when (response.optString("status")) {
                "ok" -> {
                    val access = response.text("accessToken", "access_token")
                    val refresh = response.text("refreshToken", "refresh_token")
                    if (access != null && refresh != null) store(access, refresh) else error = R.string.err_decoding
                }
                "confirm-email" -> error = R.string.err_confirm_email
                "adults-only" -> closeAgeGate()
                "consent-required" -> error = R.string.err_consent
                "rate-limited" -> error = R.string.err_rate
                else -> {
                    serverMessage = response.text("message")
                    if (serverMessage == null) error = R.string.err_generic
                }
            }
        } catch (e: ApiError) {
            report(e)
        } finally {
            isLoading = false
        }
    }

    private fun store(access: String, refresh: String) {
        tokens.set(ACCESS, access)
        tokens.set(REFRESH, refresh)
        refreshToken = refresh
        accessToken = access
    }

    private fun closeAgeGate() {
        ageGateClosed = true
        prefs.edit().putBoolean(AGE_GATE, true).apply()
    }

    private fun report(e: ApiError) {
        error = errorText(e)
    }

    companion object {
        private const val ACCESS = "accessToken"
        private const val REFRESH = "refreshToken"
        private const val AGE_GATE = "ageGateClosed"

        fun errorText(e: ApiError): Int = when (e) {
            ApiError.Network -> R.string.err_network
            ApiError.Decoding -> R.string.err_decoding
            ApiError.Unauthorized -> R.string.err_session
            is ApiError.Server -> R.string.err_generic
        }
    }
}
