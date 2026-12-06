package com.spocoi.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.spocoi.app.Account
import com.spocoi.app.Api
import com.spocoi.app.ChatModel
import com.spocoi.app.R
import com.spocoi.app.Session
import kotlinx.coroutines.launch

@Composable
fun MainTabs(session: Session, chat: ChatModel) {
    val palette = LocalPalette.current
    var tab by rememberSaveable { mutableStateOf("home") }

    // Home has its own moon; a second one behind it would only compete.
    Backdrop(showMoon = tab != "home") {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Box(Modifier.weight(1f)) {
                when (tab) {
                    "home" -> HomeScreen(session) { tab = "chat" }
                    "chat" -> ChatScreen(chat)
                    else -> AccountScreen(session, chat)
                }
            }
            Box(Modifier.fillMaxWidth().navigationBarsPadding().padding(bottom = 10.dp), contentAlignment = Alignment.Center) {
                Row(
                    Modifier
                        .clip(RoundedCornerShape(34.dp))
                        .background(palette.surface)
                        .border(1.dp, palette.hairline, RoundedCornerShape(34.dp))
                        .padding(5.dp),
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
            .clickable(role = Role.Tab, onClick = onClick)
            .padding(horizontal = 24.dp, vertical = 7.dp),
    ) {
        Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(22.dp))
        Text(label, style = MaterialTheme.typography.labelSmall.copy(fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium), color = color)
    }
}

@Composable
fun AccountScreen(session: Session, chat: ChatModel) {
    val palette = LocalPalette.current
    val scope = rememberCoroutineScope()
    val open = rememberOpen()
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

            // Help in a crisis: always here, never behind a plan.
            Card {
                Text(stringResource(R.string.need_help), style = MaterialTheme.typography.labelMedium, color = palette.muted)
                Text(stringResource(R.string.in_danger), style = MaterialTheme.typography.titleLarge, color = palette.ink)
                Gap(4.dp)
                CallButton(info.emergency, null, strong = true) { open("tel:${info.emergency}") }
                if (info.lines.isNotEmpty()) {
                    Text(
                        stringResource(if (info.lines.size == 1) R.string.crisis_one else R.string.crisis_many),
                        style = MaterialTheme.typography.bodySmall,
                        color = palette.muted,
                    )
                    info.lines.forEach { line ->
                        CallButton(line.number, line.label, strong = false) { open("tel:${line.number.replace(" ", "")}") }
                    }
                }
                info.crisisNote?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = palette.muted) }
            }
        }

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
                            "deleted" -> chat.reset()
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
