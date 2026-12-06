package com.spocoi.app

import android.app.Application
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewmodel.compose.viewModel
import com.spocoi.app.ui.AdultConfirmationScreen
import com.spocoi.app.ui.AuthFlow
import com.spocoi.app.ui.LocalPalette
import com.spocoi.app.ui.MainTabs
import com.spocoi.app.ui.SpocoiTheme

/** Lives across screen rotations, so the session and the open conversation do too. */
class AppModel(application: Application) : AndroidViewModel(application) {
    val session = Session(application)
    val chat = ChatModel(session)
    var didBootstrap by mutableStateOf(false)
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            SpocoiTheme {
                val model: AppModel = viewModel()
                val session = model.session

                // The screens are Romanian unless the phone is set to English.
                val locales = LocalConfiguration.current.locales
                Api.language = if (locales.get(0)?.language == "en") "en" else "ro"

                LaunchedEffect(Unit) {
                    if (!model.didBootstrap) {
                        session.bootstrap()
                        model.didBootstrap = true
                    }
                }
                LaunchedEffect(session.isAuthenticated, model.didBootstrap) {
                    if (model.didBootstrap) session.loadAdultConfirmation()
                }

                val screen = when {
                    !model.didBootstrap -> "splash"
                    !session.isAuthenticated -> "auth"
                    session.adultConfirmed == false -> "adult"
                    else -> "main"
                }
                Box(Modifier.fillMaxSize().background(LocalPalette.current.canvas)) {
                    Crossfade(targetState = screen, label = "screen") { current ->
                        when (current) {
                            "auth" -> AuthFlow(session)
                            "adult" -> AdultConfirmationScreen(session)
                            "main" -> MainTabs(session, model.chat)
                            else -> Box(Modifier.fillMaxSize())
                        }
                    }
                }
            }
        }
    }
}
