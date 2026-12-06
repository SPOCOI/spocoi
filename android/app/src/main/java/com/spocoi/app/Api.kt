package com.spocoi.app

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

sealed class ApiError : Exception() {
    object Network : ApiError()
    object Decoding : ApiError()
    object Unauthorized : ApiError()
    class Server(val body: String) : ApiError()
}

/**
 * Talks to src/app/api/ios in the web project, the same routes the iOS
 * app uses. There is no cookie session in a native app, so every signed-in
 * call carries `Authorization: Bearer <supabase access token>`.
 */
object Api {
    /** The language the screens are in, so server-written text matches them. */
    @Volatile
    var language: String = "ro"

    suspend fun get(path: String, token: String): JSONObject = send(path, "GET", null, token)

    suspend fun post(path: String, body: JSONObject = JSONObject(), token: String? = null): JSONObject =
        send(path, "POST", body, token)

    private suspend fun send(path: String, method: String, body: JSONObject?, token: String?): JSONObject =
        withContext(Dispatchers.IO) {
            val connection = try {
                URL("${BuildConfig.API_BASE}/$path").openConnection() as HttpURLConnection
            } catch (e: IOException) {
                throw ApiError.Network
            }
            try {
                connection.requestMethod = method
                connection.connectTimeout = 15_000
                // A reply can take a while to be written.
                connection.readTimeout = 90_000
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setRequestProperty("Accept-Language", language)
                if (token != null) connection.setRequestProperty("Authorization", "Bearer $token")
                if (body != null) {
                    connection.doOutput = true
                    connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                }

                val status = connection.responseCode
                val stream = if (status in 200..299) connection.inputStream else connection.errorStream
                val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""

                if (status == 401) throw ApiError.Unauthorized
                if (status !in 200..299) throw ApiError.Server(text)
                try {
                    JSONObject(text)
                } catch (e: JSONException) {
                    throw ApiError.Decoding
                }
            } catch (e: IOException) {
                throw ApiError.Network
            } finally {
                connection.disconnect()
            }
        }
}

/** A field the server may send in camelCase or snake_case. */
fun JSONObject.text(camel: String, snake: String = camel): String? {
    val key = if (has(camel)) camel else snake
    return if (has(key) && !isNull(key)) getString(key) else null
}
