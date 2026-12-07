package com.spocoi.app

import android.app.Application
import android.content.Context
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
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.spocoi.app.ui.AdultConfirmationScreen
import com.spocoi.app.ui.AuthFlow
import com.spocoi.app.ui.BackdropPhoto
import com.spocoi.app.ui.LocalPalette
import com.spocoi.app.ui.MainTabs
import com.spocoi.app.ui.SpocoiTheme
import kotlinx.coroutines.launch

/** Lives across screen rotations, so the session and the open conversation do too. */
class AppModel(application: Application) : AndroidViewModel(application) {
    val session = Session(application)
    val chat = ChatModel(session)
    var didBootstrap by mutableStateOf(false)
}

class MainActivity : ComponentActivity() {
    /** The screens are written in the language chosen in the Account tab. */
    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(Settings.localized(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        Settings.load(this)
        BackdropPhoto.load(this)
        // Keeps the reminder alive across app updates, which clear alarms.
        Reminder.schedule(this)
        setContent {
            SpocoiTheme {
                val model: AppModel = viewModel()
                val session = model.session

                // Server-written text follows the language of the screens.
                Api.language = Settings.language

                LaunchedEffect(Unit) {
                    if (!model.didBootstrap) {
                        session.bootstrap()
                        model.didBootstrap = true
                    }
                }
                // Back from the confirmation email: sign in without asking again.
                LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
                    lifecycleScope.launch { session.signInAfterConfirmation() }
                }
                LaunchedEffect(session.isAuthenticated, model.didBootstrap) {
                    if (model.didBootstrap) session.loadAdultConfirmation()
                }
                // However the session ended (signed out, account deleted, or
                // refused by the server), the conversation leaves with it:
                // the next person to sign in on this phone must not see it.
                LaunchedEffect(session.isAuthenticated) {
                    if (!session.isAuthenticated) model.chat.reset()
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
