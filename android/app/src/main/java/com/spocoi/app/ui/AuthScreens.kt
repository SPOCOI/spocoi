package com.spocoi.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DisplayMode
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.spocoi.app.Api
import com.spocoi.app.R
import com.spocoi.app.Session
import kotlinx.coroutines.launch
import java.text.DateFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

@Composable
private fun sessionError(session: Session): String? =
    session.serverMessage ?: session.error?.let { stringResource(it) }

/** A centred column that scrolls when the keyboard takes the room. */
@Composable
private fun AuthPage(onBack: (() -> Unit)? = null, content: @Composable () -> Unit) {
    val palette = LocalPalette.current
    Backdrop {
        Column(
            Modifier
                .fillMaxSize()
                .systemBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 26.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                if (onBack != null) {
                    Icon(
                        Glyphs.Back,
                        contentDescription = stringResource(R.string.close),
                        tint = palette.ink,
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .clickable(role = Role.Button, onClick = onBack)
                            .padding(10.dp)
                            .size(24.dp),
                    )
                    GapW(4.dp)
                }
                Wordmark()
            }
            Column(Modifier.widthIn(max = 460.dp).fillMaxWidth()) { content() }
        }
    }
}

@Composable
fun AuthFlow(session: Session) {
    var page by rememberSaveable { mutableStateOf("login") }
    fun go(next: String) {
        session.clearError()
        page = next
    }
    BackHandler(enabled = page != "login") { go("login") }

    when {
        session.ageGateClosed && page == "signup" -> AuthPage(onBack = { go("login") }) { AdultsOnly() }
        page == "signup" -> SignupScreen(session, onBack = { go("login") })
        page == "code" -> EmailCodeScreen(session, onBack = { go("login") })
        else -> LoginScreen(session, onSignup = { go("signup") }, onCode = { go("code") })
    }
}

@Composable
private fun LoginScreen(session: Session, onSignup: () -> Unit, onCode: () -> Unit) {
    val scope = rememberCoroutineScope()
    val palette = LocalPalette.current
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }

    AuthPage {
        Gap(72.dp)
        Text(stringResource(R.string.tagline), style = MaterialTheme.typography.displaySmall, color = palette.ink)
        Gap(36.dp)
        Field(email, { email = it }, stringResource(R.string.email), KeyboardType.Email)
        Gap(12.dp)
        Field(password, { password = it }, stringResource(R.string.password), KeyboardType.Password, secret = true)
        Gap(14.dp)
        ErrorNote(sessionError(session))
        Gap(14.dp)
        PrimaryButton(
            stringResource(R.string.sign_in),
            enabled = email.isNotBlank() && password.isNotEmpty(),
            busy = session.isLoading,
        ) { scope.launch { session.signIn(email.trim(), password) } }
        Gap(10.dp)
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            QuietLink(stringResource(R.string.sign_in_code), onClick = onCode)
            QuietLink(stringResource(R.string.no_account), onClick = onSignup)
        }
    }
}

@Composable
private fun EmailCodeScreen(session: Session, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    val palette = LocalPalette.current
    var email by rememberSaveable { mutableStateOf("") }
    var code by rememberSaveable { mutableStateOf("") }
    var sent by rememberSaveable { mutableStateOf(false) }

    AuthPage(onBack = onBack) {
        Gap(48.dp)
        Text(stringResource(R.string.code_title), style = MaterialTheme.typography.headlineSmall, color = palette.ink)
        Gap(24.dp)
        if (!sent) {
            Field(email, { email = it }, stringResource(R.string.email), KeyboardType.Email)
            Gap(14.dp)
            ErrorNote(sessionError(session))
            Gap(14.dp)
            PrimaryButton(stringResource(R.string.send_code), enabled = email.isNotBlank(), busy = session.isLoading) {
                scope.launch { if (session.requestEmailCode(email.trim())) sent = true }
            }
        } else {
            Text(
                stringResource(R.string.code_sent, email.trim()),
                style = MaterialTheme.typography.bodyMedium,
                color = palette.muted,
            )
            Gap(16.dp)
            Field(code, { code = it.filter(Char::isDigit).take(8) }, stringResource(R.string.code_field), KeyboardType.Number)
            Gap(14.dp)
            ErrorNote(sessionError(session))
            Gap(14.dp)
            PrimaryButton(stringResource(R.string.confirm_code), enabled = code.length >= 6, busy = session.isLoading) {
                scope.launch { session.verifyEmailCode(email.trim(), code) }
            }
        }
    }
}

@Composable
private fun SignupScreen(session: Session, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    val palette = LocalPalette.current
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var repeat by rememberSaveable { mutableStateOf("") }
    val answers = remember { AgeAnswers() }
    var addressForm by rememberSaveable { mutableStateOf<String?>(null) }
    val mismatch = repeat.isNotEmpty() && repeat != password

    AuthPage(onBack = onBack) {
        Gap(32.dp)
        Text(stringResource(R.string.create_account), style = MaterialTheme.typography.headlineSmall, color = palette.ink)
        Gap(22.dp)
        Field(email, { email = it }, stringResource(R.string.email), KeyboardType.Email)
        Gap(12.dp)
        Field(password, { password = it }, stringResource(R.string.password_min), KeyboardType.Password, secret = true)
        Gap(12.dp)
        Field(
            repeat,
            { repeat = it },
            stringResource(R.string.confirm_password),
            KeyboardType.Password,
            secret = true,
            errorText = if (mismatch) stringResource(R.string.passwords_differ) else null,
        )
        Gap(18.dp)
        AgeAndConsentFields(answers)
        Gap(20.dp)
        Text(stringResource(R.string.address_label), style = MaterialTheme.typography.labelMedium, color = palette.muted)
        Gap(8.dp)
        AddressFormPicker(addressForm) { addressForm = it }
        Gap(8.dp)
        Text(stringResource(R.string.address_note_signup), style = MaterialTheme.typography.bodySmall, color = palette.muted)
        Gap(14.dp)
        ErrorNote(if (mismatch) stringResource(R.string.passwords_differ) else sessionError(session))
        Gap(14.dp)
        PrimaryButton(
            stringResource(R.string.create_account),
            enabled = email.isNotBlank() && password.length >= 8 && repeat == password && answers.complete,
            busy = session.isLoading,
        ) {
            scope.launch {
                session.signUp(email.trim(), password, answers.isoDate!!, answers.confirmed, answers.consent, addressForm)
            }
        }
        Gap(6.dp)
        TermsLink()
        Gap(24.dp)
    }
}

/** For an account that signed up without the age questions. */
@Composable
fun AdultConfirmationScreen(session: Session) {
    val scope = rememberCoroutineScope()
    val palette = LocalPalette.current
    val answers = remember { AgeAnswers() }

    AuthPage {
        if (session.ageGateClosed) {
            AdultsOnly()
        } else {
            Gap(40.dp)
            Text(stringResource(R.string.one_more_step), style = MaterialTheme.typography.headlineSmall, color = palette.ink)
            Gap(10.dp)
            Text(stringResource(R.string.one_more_body), style = MaterialTheme.typography.bodyMedium, color = palette.muted)
            Gap(22.dp)
            AgeAndConsentFields(answers)
            Gap(14.dp)
            ErrorNote(sessionError(session))
            Gap(14.dp)
            PrimaryButton(stringResource(R.string.continue_), enabled = answers.complete, busy = session.isLoading) {
                scope.launch { session.confirmAdult(answers.isoDate!!, answers.confirmed, answers.consent) }
            }
            Gap(6.dp)
            TermsLink()
        }
        Gap(8.dp)
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            QuietLink(stringResource(R.string.sign_out)) { session.signOut() }
        }
    }
}

@Composable
private fun AdultsOnly() {
    val palette = LocalPalette.current
    Gap(72.dp)
    Text(stringResource(R.string.adults_only_title), style = MaterialTheme.typography.headlineSmall, color = palette.ink)
    Gap(12.dp)
    Text(stringResource(R.string.adults_only_body), style = MaterialTheme.typography.bodyLarge, color = palette.muted)
    Gap(24.dp)
}

@Composable
private fun TermsLink() {
    val open = rememberOpen()
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        QuietLink(stringResource(R.string.see_terms)) { open(legalUrl("terms", Api.language)) }
    }
}

/** The birth date and the two confirmations asked at signup. */
class AgeAnswers {
    var birthMillis by mutableStateOf<Long?>(null)
    var confirmed by mutableStateOf(false)
    var consent by mutableStateOf(false)

    val complete: Boolean get() = birthMillis != null && confirmed && consent

    /** "yyyy-MM-dd", as the server expects. The picker reports UTC midnight. */
    val isoDate: String?
        get() = birthMillis?.let {
            SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date(it))
        }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AgeAndConsentFields(answers: AgeAnswers) {
    val palette = LocalPalette.current
    var picking by remember { mutableStateOf(false) }
    val shape = RoundedCornerShape(18.dp)
    val shown = answers.birthMillis?.let {
        DateFormat.getDateInstance(DateFormat.LONG).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date(it))
    }

    Row(
        Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(palette.surface)
            .border(1.dp, palette.hairline, shape)
            .clickable(role = Role.Button) { picking = true }
            .padding(horizontal = 18.dp, vertical = 15.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(stringResource(R.string.birth_date), style = MaterialTheme.typography.bodyLarge, color = palette.muted)
        if (shown != null) Text(shown, style = MaterialTheme.typography.bodyLarge, color = palette.ink)
    }
    Gap(6.dp)
    Text(
        stringResource(R.string.birth_note),
        style = MaterialTheme.typography.bodySmall,
        color = palette.muted,
        modifier = Modifier.padding(horizontal = 6.dp),
    )
    Gap(10.dp)
    Tick(answers.confirmed, { answers.confirmed = it }, stringResource(R.string.birth_confirm))
    Tick(answers.consent, { answers.consent = it }, stringResource(R.string.consent))

    if (picking) {
        val state = rememberDatePickerState(
            initialSelectedDateMillis = answers.birthMillis,
            initialDisplayMode = DisplayMode.Input,
        )
        LaunchedEffect(Unit) { }
        DatePickerDialog(
            onDismissRequest = { picking = false },
            confirmButton = {
                TextButton(onClick = {
                    answers.birthMillis = state.selectedDateMillis
                    picking = false
                }) { Text(stringResource(R.string.ok)) }
            },
            dismissButton = { TextButton(onClick = { picking = false }) { Text(stringResource(R.string.cancel)) } },
        ) { DatePicker(state = state) }
    }
}

@Composable
private fun Tick(checked: Boolean, onChange: (Boolean) -> Unit, text: String) {
    val palette = LocalPalette.current
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .clickable(role = Role.Checkbox) { onChange(!checked) }
            .padding(vertical = 6.dp),
        verticalAlignment = Alignment.Top,
    ) {
        Checkbox(
            checked = checked,
            onCheckedChange = null,
            colors = CheckboxDefaults.colors(
                checkedColor = palette.brand,
                checkmarkColor = palette.onBrand,
                uncheckedColor = palette.muted,
            ),
            modifier = Modifier.padding(top = 2.dp, start = 4.dp, end = 12.dp),
        )
        Text(text, style = MaterialTheme.typography.bodyMedium, color = palette.ink)
    }
}
