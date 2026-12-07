package com.spocoi.app.ui

import org.json.JSONObject
import android.Manifest
import android.app.Activity
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TimePicker
import androidx.compose.material3.TimePickerDefaults
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.spocoi.app.Account
import com.spocoi.app.Api
import com.spocoi.app.ChatModel
import com.spocoi.app.R
import com.spocoi.app.Reminder
import com.spocoi.app.Session
import com.spocoi.app.Settings
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MainTabs(session: Session, chat: ChatModel) {
    val palette = LocalPalette.current
    var tab by rememberSaveable { mutableStateOf("home") }

    // Home has its own moon; a second one behind it would only compete.
    Backdrop(showMoon = tab == "account") {
        // The conversation sits on the backdrop the person chose.
        if (tab == "chat") {
            Box(Modifier.fillMaxSize().background(palette.canvas))
            ChatBackdropView(Settings.backdrop, Modifier.fillMaxSize())
        }
        // With the keyboard up, the screen ends where the keyboard begins and
        // the tab bar steps aside, so what is being typed stays in view.
        val typing = WindowInsets.isImeVisible
        Column(Modifier.fillMaxSize().statusBarsPadding().imePadding()) {
            Box(Modifier.weight(1f)) {
                when (tab) {
                    "home" -> HomeScreen(session) { tab = "chat" }
                    "chat" -> ChatScreen(chat)
                    else -> AccountScreen(session, chat)
                }
            }
            if (!typing) Box(Modifier.fillMaxWidth().navigationBarsPadding().padding(bottom = 10.dp), contentAlignment = Alignment.Center) {
                Row(
                    Modifier
                        .clip(RoundedCornerShape(34.dp))
                        .background(palette.surface)
                        .border(1.dp, palette.hairline, RoundedCornerShape(34.dp))
                        .padding(5.dp)
                        .selectableGroup(),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    TabButton(Glyphs.Home, stringResource(R.string.tab_home), tab == "home") { tab = "home" }
                    TabButton(Glyphs.Chat, stringResource(R.string.tab_chat), tab == "chat") { tab = "chat" }
                    TabButton(Glyphs.Person, stringResource(R.string.tab_account), tab == "account") { tab = "account" }
                }
            }
        }
    }
}

@Composable
private fun TabButton(icon: ImageVector, label: String, selected: Boolean, onClick: () -> Unit) {
    val palette = LocalPalette.current
    val color = if (selected) palette.tint else palette.muted
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .clip(RoundedCornerShape(28.dp))
            .background(if (selected) palette.ink.copy(alpha = 0.08f) else Color.Transparent)
            .selectable(selected = selected, role = Role.Tab, onClick = onClick)
            .padding(horizontal = 24.dp, vertical = 7.dp),
    ) {
        Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(22.dp))
        Text(label, style = MaterialTheme.typography.labelSmall.copy(fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium), color = color)
    }
}

/** The European emergency number: shown even when the server's list cannot be loaded. */
private const val EMERGENCY_NUMBER = "112"

@Composable
fun AccountScreen(session: Session, chat: ChatModel) {
    val palette = LocalPalette.current
    val scope = rememberCoroutineScope()
    val open = rememberOpen()
    val context = LocalContext.current
    var account by remember { mutableStateOf<Account?>(null) }
    var failed by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    var deleteError by remember { mutableStateOf<Int?>(null) }

    LaunchedEffect(Unit) {
        try {
            account = Account.from(session.get("account"))
        } catch (e: Exception) {
            failed = true
        }
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 22.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Wordmark()
        Gap(2.dp)
        Text(stringResource(R.string.your_account), style = MaterialTheme.typography.headlineSmall, color = palette.ink)

        if (failed) ErrorNote(stringResource(R.string.err_network))

        account?.let { info ->
            Card {
                info.email?.let { Text(it, style = MaterialTheme.typography.titleMedium, color = palette.ink) }
                val since = dayLabel(info.memberSince)
                if (since.isNotEmpty()) {
                    Text(stringResource(R.string.member_since, since), style = MaterialTheme.typography.bodySmall, color = palette.muted)
                }
            }

            Card {
                Text(stringResource(R.string.subscription), style = MaterialTheme.typography.labelMedium, color = palette.muted)
                Text(
                    if (info.tier == "free") stringResource(R.string.free) else info.tier.uppercase(),
                    style = MaterialTheme.typography.titleLarge,
                    color = palette.ink,
                )
                Text(
                    stringResource(R.string.messages_today, info.messagesToday.toString(), info.dailyCap.toString()),
                    style = MaterialTheme.typography.bodyMedium,
                    color = palette.muted,
                )
                val until = dayLabel(info.expiresAt)
                if (info.tier != "free" && until.isNotEmpty()) {
                    Text(stringResource(R.string.valid_until, until), style = MaterialTheme.typography.bodySmall, color = palette.muted)
                }
            }
        }

        // Help in a crisis: always here, never behind a plan, and never
        // behind the network either. Until the account has loaded, or if it
        // cannot, the emergency number is shown on its own.
        Card {
            val emergency = account?.emergency?.takeIf { it.isNotBlank() } ?: EMERGENCY_NUMBER
            val lines = account?.lines.orEmpty()
            Text(stringResource(R.string.need_help), style = MaterialTheme.typography.labelMedium, color = palette.muted)
            Text(stringResource(R.string.in_danger), style = MaterialTheme.typography.titleLarge, color = palette.ink)
            Gap(4.dp)
            CallButton(emergency, null, strong = true) { open("tel:$emergency") }
            if (lines.isNotEmpty()) {
                Text(
                    stringResource(if (lines.size == 1) R.string.crisis_one else R.string.crisis_many),
                    style = MaterialTheme.typography.bodySmall,
                    color = palette.muted,
                )
                lines.forEach { line ->
                    CallButton(line.number, line.label, strong = false) { open("tel:${line.number.replace(" ", "")}") }
                }
            }
            account?.crisisNote?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = palette.muted) }
        }

        BackdropCard()
        LanguageCard()
        account?.let { info ->
            AddressCard(session, info.addressForm) { account = info.copy(addressForm = it) }
        }
        ReminderCard()

        Card(spacing = 0) {
            LinkRow(stringResource(R.string.write_us)) { open("mailto:contact@spocoi.com") }
            HorizontalDivider(color = palette.hairline)
            LinkRow(stringResource(R.string.privacy)) { open(legalUrl("privacy", Api.language)) }
            HorizontalDivider(color = palette.hairline)
            LinkRow(stringResource(R.string.terms)) { open(legalUrl("terms", Api.language)) }
        }

        Card(spacing = 0) {
            LinkRow(stringResource(R.string.sign_out)) {
                chat.reset()
                Settings.setReminder(context, false)
                Reminder.cancel(context)
                session.signOut()
            }
            HorizontalDivider(color = palette.hairline)
            LinkRow(stringResource(R.string.delete_account), muted = true) { confirmDelete = true }
        }
        Gap(8.dp)
    }

    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { if (!deleting) confirmDelete = false },
            title = { Text(stringResource(R.string.delete_title), style = MaterialTheme.typography.titleLarge) },
            text = { Text(stringResource(R.string.delete_body), style = MaterialTheme.typography.bodyMedium) },
            confirmButton = {
                TextButton(enabled = !deleting, onClick = {
                    deleting = true
                    scope.launch {
                        when (session.deleteAccount()) {
                            "deleted" -> {
                                chat.reset()
                                Settings.setReminder(context, false)
                                Reminder.cancel(context)
                            }
                            "subscription" -> deleteError = R.string.delete_sub_failed
                            else -> deleteError = R.string.delete_failed
                        }
                        deleting = false
                        confirmDelete = false
                    }
                }) { Text(stringResource(R.string.delete_confirm)) }
            },
            dismissButton = {
                TextButton(enabled = !deleting, onClick = { confirmDelete = false }) { Text(stringResource(R.string.cancel)) }
            },
        )
    }
    deleteError?.let { message ->
        AlertDialog(
            onDismissRequest = { deleteError = null },
            title = { Text(stringResource(R.string.delete_failed_title), style = MaterialTheme.typography.titleLarge) },
            text = { Text(stringResource(message), style = MaterialTheme.typography.bodyMedium) },
            confirmButton = { TextButton(onClick = { deleteError = null }) { Text(stringResource(R.string.ok)) } },
        )
    }
}

/** Closed by default: twelve tiles and a photo row are a lot to scroll past for something set once. */
@Composable
private fun BackdropCard() {
    val palette = LocalPalette.current
    var expanded by rememberSaveable { mutableStateOf(false) }
    Card(spacing = 12) {
        Text(stringResource(R.string.backdrop_title), style = MaterialTheme.typography.labelMedium, color = palette.muted)
        val hint = stringResource(if (expanded) R.string.backdrop_hide else R.string.backdrop_show)
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable(role = Role.Button, onClickLabel = hint) { expanded = !expanded },
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Preview(Settings.backdrop, selected = false, modifier = Modifier.size(width = 34.dp, height = 44.dp), corner = 9.dp)
            GapW(12.dp)
            Text(stringResource(ChatBackdrops.label(Settings.backdrop)), style = MaterialTheme.typography.bodyMedium, color = palette.ink, modifier = Modifier.weight(1f))
            Icon(Glyphs.Chevron, contentDescription = null, tint = palette.muted, modifier = Modifier.size(22.dp).rotate(if (expanded) 180f else 0f))
        }
        AnimatedVisibility(visible = expanded) { ChatBackdropPicker() }
    }
}

@Composable
private fun LanguageCard() {
    val palette = LocalPalette.current
    val context = LocalContext.current
    Card(spacing = 12) {
        Text(stringResource(R.string.language), style = MaterialTheme.typography.labelMedium, color = palette.muted)
        // Five names do not fit on one line of a narrow phone, so they sit three to a row.
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(palette.ink.copy(alpha = 0.06f)).padding(4.dp).selectableGroup(),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Settings.languages.chunked(3).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    row.forEach { code ->
                        val selected = Settings.language == code
                        Text(
                            Settings.nameOf(code),
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal),
                            color = if (selected) palette.ink else palette.muted,
                            textAlign = TextAlign.Center,
                            maxLines = 1,
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (selected) palette.surface else Color.Transparent)
                                .selectable(selected = selected, role = Role.RadioButton) {
                                    if (!selected) {
                                        Settings.chooseLanguage(context, code)
                                        // The screens are drawn again in the new language.
                                        (context as? Activity)?.recreate()
                                    }
                                }
                                .padding(vertical = 10.dp),
                        )
                    }
                }
            }
        }
    }
}

/** Feminine, masculine or no preference: only for the chat's grammar. */
@Composable
fun AddressFormPicker(selected: String?, enabled: Boolean = true, onChoose: (String?) -> Unit) {
    val palette = LocalPalette.current
    val options = listOf(
        "feminine" to R.string.address_feminine,
        "masculine" to R.string.address_masculine,
        null to R.string.address_neutral,
    )
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(palette.ink.copy(alpha = 0.06f)).padding(4.dp).selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        options.forEach { (value, label) ->
            val isSelected = selected == value
            Text(
                stringResource(label),
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal),
                color = if (isSelected) palette.ink else palette.muted,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (isSelected) palette.surface else Color.Transparent)
                    .selectable(selected = isSelected, enabled = enabled, role = Role.RadioButton) { if (!isSelected) onChoose(value) }
                    .padding(vertical = 10.dp),
            )
        }
    }
}

@Composable
private fun AddressCard(session: Session, current: String?, onSaved: (String?) -> Unit) {
    val palette = LocalPalette.current
    val scope = rememberCoroutineScope()
    var saving by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    Card(spacing = 12) {
        Text(stringResource(R.string.address_label), style = MaterialTheme.typography.labelMedium, color = palette.muted)
        AddressFormPicker(current, enabled = !saving) { choice ->
            saving = true
            failed = false
            scope.launch {
                val ok = try {
                    val body = JSONObject().put("addressForm", choice ?: JSONObject.NULL)
                    session.post("account/address-form", body).optString("status") == "ok"
                } catch (e: Exception) {
                    false
                }
                if (ok) onSaved(choice) else failed = true
                saving = false
            }
        }
        Text(
            stringResource(if (failed) R.string.address_failed else R.string.address_note),
            style = MaterialTheme.typography.bodySmall,
            color = palette.muted,
            // A failed save replaces the note in place; a screen reader says so.
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ReminderCard() {
    val palette = LocalPalette.current
    val context = LocalContext.current
    var pickingTime by remember { mutableStateOf(false) }

    fun turnOn() {
        Settings.setReminder(context, true)
        Reminder.schedule(context)
    }
    val askPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) turnOn()
    }

    Card(spacing = 10) {
        Text(stringResource(R.string.reminders), style = MaterialTheme.typography.labelMedium, color = palette.muted)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(stringResource(R.string.daily_reminder), style = MaterialTheme.typography.bodyLarge, color = palette.ink, modifier = Modifier.weight(1f))
            Switch(
                checked = Settings.reminderOn,
                onCheckedChange = { on ->
                    when {
                        !on -> {
                            Settings.setReminder(context, false)
                            Reminder.cancel(context)
                        }
                        Reminder.canNotify(context) -> turnOn()
                        Build.VERSION.SDK_INT >= 33 -> askPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }
                },
                colors = SwitchDefaults.colors(
                    checkedTrackColor = palette.brand,
                    checkedThumbColor = palette.onBrand,
                    uncheckedTrackColor = palette.ink.copy(alpha = 0.08f),
                    uncheckedThumbColor = palette.muted,
                    uncheckedBorderColor = palette.hairline,
                ),
            )
        }
        if (Settings.reminderOn) {
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable(role = Role.Button) { pickingTime = true }.padding(vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(stringResource(R.string.reminder_time), style = MaterialTheme.typography.bodyLarge, color = palette.ink, modifier = Modifier.weight(1f))
                Text(
                    "%02d:%02d".format(Settings.reminderHour, Settings.reminderMinute),
                    style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                    color = palette.tint,
                )
            }
        }
        Text(stringResource(R.string.reminder_note), style = MaterialTheme.typography.bodySmall, color = palette.muted)
    }

    if (pickingTime) {
        val state = rememberTimePickerState(Settings.reminderHour, Settings.reminderMinute, is24Hour = true)
        AlertDialog(
            onDismissRequest = { pickingTime = false },
            text = {
                TimePicker(
                    state,
                    colors = TimePickerDefaults.colors(
                        clockDialColor = palette.ink.copy(alpha = 0.06f),
                        clockDialSelectedContentColor = palette.onBrand,
                        clockDialContentColor = palette.ink,
                        selectorColor = palette.brand,
                        timeSelectorSelectedContainerColor = palette.brand,
                        timeSelectorSelectedContentColor = palette.onBrand,
                        timeSelectorContainerColor = palette.ink.copy(alpha = 0.06f),
                        timeSelectorContentColor = palette.ink,
                    ),
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    pickingTime = false
                    Settings.setReminder(context, true, state.hour, state.minute)
                    Reminder.schedule(context)
                }) { Text(stringResource(R.string.ok)) }
            },
            dismissButton = { TextButton(onClick = { pickingTime = false }) { Text(stringResource(R.string.cancel)) } },
        )
    }
}

@Composable
private fun Card(spacing: Int = 6, content: @Composable () -> Unit) {
    val palette = LocalPalette.current
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(palette.surface)
            .border(1.dp, palette.hairline, RoundedCornerShape(24.dp))
            .padding(horizontal = 18.dp, vertical = if (spacing == 0) 4.dp else 16.dp),
        verticalArrangement = Arrangement.spacedBy(spacing.dp),
    ) { content() }
}

@Composable
private fun LinkRow(text: String, muted: Boolean = false, onClick: () -> Unit) {
    val palette = LocalPalette.current
    Text(
        text,
        style = MaterialTheme.typography.bodyLarge,
        color = if (muted) palette.muted else palette.ink,
        modifier = Modifier.fillMaxWidth().clickable(role = Role.Button, onClick = onClick).padding(vertical = 14.dp),
    )
}

@Composable
private fun CallButton(number: String, label: String?, strong: Boolean, onClick: () -> Unit) {
    val palette = LocalPalette.current
    val shape = RoundedCornerShape(18.dp)
    Row(
        Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(if (strong) palette.brand else Color.Transparent)
            .border(1.dp, if (strong) Color.Transparent else palette.hairline, shape)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val color = if (strong) palette.onBrand else palette.ink
        Box(Modifier.clip(CircleShape)) { Icon(Glyphs.Phone, contentDescription = null, tint = color, modifier = Modifier.size(20.dp)) }
        GapW(12.dp)
        Column {
            Text(stringResource(R.string.call, number), style = MaterialTheme.typography.labelLarge, color = color)
            if (label != null) Text(label, style = MaterialTheme.typography.bodySmall, color = palette.muted)
        }
    }
}
