package com.spocoi.app

import android.app.Application
import android.content.Context
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.spocoi.app.ui.AdultConfirmationScreen
import com.spocoi.app.ui.AuthFlow
import com.spocoi.app.ui.Backdrop
import com.spocoi.app.ui.BackdropPhoto
import com.spocoi.app.ui.LocalPalette
import com.spocoi.app.ui.MainTabs
import com.spocoi.app.ui.SpocoiTheme
import com.spocoi.app.ui.Wordmark
import kotlinx.coroutines.launch

/** Lives across screen rotations, so the session and the open conversation do too. */
class AppModel(application: Application) : AndroidViewModel(application) {
    val session = Session(application)
    // The model's own scope: a message being sent outlives the screen it was sent from.
    val chat = ChatModel(session, viewModelScope)
    var didBootstrap by mutableStateOf(false)
}

class MainActivity : ComponentActivity() {
    /** The screens are written in the language chosen in the Account tab. */
    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(Settings.localized(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Conversations stay out of the recents screen and of screenshots.
        // Debug builds are left open so the developer can capture them.
        if (!BuildConfig.DEBUG) {
            window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
        }
        enableEdgeToEdge()
        Settings.load(this)
        // Read from the file off the main thread; the chat shows its plain canvas until it is ready.
        lifecycleScope.launch { BackdropPhoto.load(applicationContext) }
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
                            else -> Splash()
                        }
                    }
                }
            }
        }
    }
}

/** Shown while the stored session is checked, so the app never opens on an empty screen. */
@Composable
private fun Splash() {
    Backdrop {
        Column(
            Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(22.dp, Alignment.CenterVertically),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Wordmark()
            CircularProgressIndicator(color = LocalPalette.current.brand, strokeWidth = 2.dp, modifier = Modifier.size(26.dp))
        }
    }
}
