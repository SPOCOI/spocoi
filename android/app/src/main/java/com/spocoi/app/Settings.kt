package com.spocoi.app

import android.content.Context
import android.content.SharedPreferences
import android.content.res.Configuration
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.util.Locale

/**
 * What the person chose on this phone: the language of the screens, the
 * daily reminder and what sits behind the conversation. None of it is sent
 * to the server.
 */
object Settings {
    val languages = listOf("ro", "en")

    private var prefs: SharedPreferences? = null

    var language by mutableStateOf("ro")
        private set
    var backdrop by mutableStateOf("plain")
        private set
    var reminderOn by mutableStateOf(false)
        private set
    var reminderHour by mutableStateOf(20)
        private set
    var reminderMinute by mutableStateOf(0)
        private set

    private fun open(context: Context): SharedPreferences =
        prefs ?: context.applicationContext.getSharedPreferences("spocoi.settings", Context.MODE_PRIVATE).also { prefs = it }

    /** Reads what was saved. Safe to call more than once. */
    fun load(context: Context) {
        val saved = open(context)
        language = saved.getString("language", null)?.takeIf { it in languages } ?: systemLanguage(context)
        backdrop = saved.getString("backdrop", "plain") ?: "plain"
        reminderOn = saved.getBoolean("reminderOn", false)
        reminderHour = saved.getInt("reminderHour", 20)
        reminderMinute = saved.getInt("reminderMinute", 0)
    }

    /** Romanian unless the phone is set to English. */
    private fun systemLanguage(context: Context): String =
        if (context.resources.configuration.locales.get(0)?.language == "en") "en" else "ro"

    /** Each language is listed under its own name, so it can be found by someone who cannot read the current one. */
    fun nameOf(code: String) = if (code == "en") "English" else "Română"

    fun chooseLanguage(context: Context, code: String) {
        if (code !in languages || code == language) return
        open(context).edit().putString("language", code).apply()
        language = code
    }

    fun chooseBackdrop(context: Context, name: String) {
        open(context).edit().putString("backdrop", name).apply()
        backdrop = name
    }

    fun setReminder(context: Context, on: Boolean, hour: Int = reminderHour, minute: Int = reminderMinute) {
        open(context).edit().putBoolean("reminderOn", on).putInt("reminderHour", hour).putInt("reminderMinute", minute).apply()
        reminderOn = on
        reminderHour = hour
        reminderMinute = minute
    }

    /**
     * The same context, with its texts and dates in the chosen language.
     * Used by the screen and by the reminder, which runs without a screen.
     */
    fun localized(context: Context): Context {
        val saved = open(context).getString("language", null)?.takeIf { it in languages } ?: return context
        val locale = if (saved == "en") Locale.UK else Locale.forLanguageTag("ro-RO")
        Locale.setDefault(locale)
        val configuration = Configuration(context.resources.configuration)
        configuration.setLocale(locale)
        return context.createConfigurationContext(configuration)
    }
}
