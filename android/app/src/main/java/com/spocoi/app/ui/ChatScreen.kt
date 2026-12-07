package com.spocoi.app.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.spocoi.app.ChatLimit
import com.spocoi.app.ChatMessage
import com.spocoi.app.ChatModel
import com.spocoi.app.R
import kotlinx.coroutines.launch
import java.text.DateFormat
import java.time.Instant
import java.util.Date

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ChatScreen(chat: ChatModel, modifier: Modifier = Modifier) {
    val palette = LocalPalette.current
    val scope = rememberCoroutineScope()
    val list = rememberLazyListState()
    var showHistory by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { if (chat.conversationId == null) chat.load() }
    // Keep the newest line in view as messages arrive.
    LaunchedEffect(chat.messages.size, chat.pendingText, chat.limit) {
        val last = list.layoutInfo.totalItemsCount - 1
        if (last >= 0) list.animateScrollToItem(last)
    }
    // The keyboard takes half the screen: bring the newest line back into view.
    val typing = WindowInsets.isImeVisible
    LaunchedEffect(typing) {
        val last = list.layoutInfo.totalItemsCount - 1
        if (typing && last >= 0) list.animateScrollToItem(last)
    }

    Column(modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().padding(start = 22.dp, end = 12.dp, top = 10.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Wordmark()
            Row {
                HeaderButton(Glyphs.History, stringResource(R.string.your_conversations)) {
                    showHistory = true
                    scope.launch { chat.loadHistory() }
                }
                HeaderButton(Glyphs.Compose, stringResource(R.string.new_conversation)) {
                    scope.launch { chat.startNew() }
                }
            }
        }

        Box(Modifier.weight(1f).fillMaxWidth()) {
            when {
                chat.isLoading && chat.messages.isEmpty() ->
                    CircularProgressIndicator(
                        color = palette.brand,
                        strokeWidth = 2.dp,
                        modifier = Modifier.align(Alignment.Center).size(26.dp),
                    )
                chat.messages.isEmpty() && chat.pendingText == null ->
                    EmptyConversation { starter -> chat.draft = starter }
                else -> LazyColumn(
                    state = list,
                    contentPadding = PaddingValues(start = 22.dp, end = 22.dp, top = 12.dp, bottom = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(22.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    items(chat.messages, key = { it.id }) { message -> MessageRow(message, justArrived = message.id == chat.latestReplyId) }
                    chat.pendingText?.let { text ->
                        item(key = "pending") { UserBubble(text) }
                        item(key = "typing") { Typing() }
                    }
                }
            }
        }

        Column(Modifier.padding(horizontal = 16.dp).padding(bottom = 10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            AnimatedVisibility(visible = chat.limit != null) { chat.limit?.let { LimitNote(it) } }
            ErrorNote(chat.error?.let { stringResource(it) })
            Composer(
                value = chat.draft,
                onChange = { chat.draft = it },
                canSend = chat.draft.isNotBlank() && !chat.isSending && !chat.isLoading,
            ) { chat.sendInBackground() }
        }
    }

    if (showHistory) {
        ModalBottomSheet(onDismissRequest = { showHistory = false }, containerColor = palette.canvas) {
            HistorySheet(chat) { id ->
                showHistory = false
                scope.launch { chat.resume(id) }
            }
        }
    }
}

@Composable
private fun HeaderButton(icon: ImageVector, label: String, onClick: () -> Unit) {
    Icon(
        icon,
        contentDescription = label,
        tint = LocalPalette.current.ink,
        modifier = Modifier.clip(CircleShape).clickable(role = Role.Button, onClick = onClick).padding(11.dp).size(24.dp),
    )
}

@Composable
private fun MessageRow(message: ChatMessage, justArrived: Boolean = false) {
    if (message.role == "user") UserBubble(message.content) else AssistantLine(message.content, announce = justArrived)
}

/** What you wrote: a bubble, leaning toward your side. */
@Composable
private fun UserBubble(text: String) {
    val palette = LocalPalette.current
    Box(Modifier.fillMaxWidth().padding(start = 44.dp), contentAlignment = Alignment.CenterEnd) {
        SelectionContainer {
            Text(
                text,
                style = MaterialTheme.typography.bodyLarge,
                color = palette.ink,
                modifier = Modifier
                    .clip(RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp, bottomStart = 22.dp, bottomEnd = 6.dp))
                    .background(palette.userBubble)
                    .padding(horizontal = 18.dp, vertical = 13.dp),
            )
        }
    }
}

/** What spocoi wrote: plain text on the page, marked by the crescent. */
@Composable
private fun AssistantLine(text: String, announce: Boolean = false) {
    val palette = LocalPalette.current
    // Only the reply that just arrived is read out by a screen reader, not every older line scrolled into view.
    val spoken = if (announce) Modifier.semantics { liveRegion = LiveRegionMode.Polite } else Modifier
    Row(Modifier.fillMaxWidth().padding(end = 18.dp).then(spoken)) {
        Icon(Glyphs.Moon, contentDescription = null, tint = palette.brand, modifier = Modifier.padding(top = 4.dp).size(18.dp))
        GapW(12.dp)
        SelectionContainer { Text(text, style = MaterialTheme.typography.bodyLarge, color = palette.ink) }
    }
}

@Composable
private fun Typing() {
    val palette = LocalPalette.current
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(Glyphs.Moon, contentDescription = null, tint = palette.brand, modifier = Modifier.size(18.dp))
        GapW(12.dp)
        Text(stringResource(R.string.typing) + "…", style = MaterialTheme.typography.bodyMedium, color = palette.muted)
    }
}

@Composable
private fun EmptyConversation(onPick: (String) -> Unit) {
    val palette = LocalPalette.current
    val starters = listOf(R.string.starter_1, R.string.starter_2, R.string.starter_3, R.string.starter_4)
    LazyColumn(
        contentPadding = PaddingValues(horizontal = 24.dp, vertical = 28.dp),
        modifier = Modifier.fillMaxSize(),
    ) {
        item {
            Gap(40.dp)
            Text(stringResource(R.string.empty_title), style = MaterialTheme.typography.displaySmall, color = palette.ink)
            Gap(10.dp)
            Text(stringResource(R.string.empty_sub), style = MaterialTheme.typography.bodyLarge, color = palette.muted)
            Gap(30.dp)
            Text(stringResource(R.string.starters_title), style = MaterialTheme.typography.labelMedium, color = palette.muted)
            Gap(10.dp)
        }
        items(starters) { id ->
            val text = stringResource(id)
            Text(
                text,
                style = MaterialTheme.typography.bodyMedium,
                color = palette.ink,
                modifier = Modifier
                    .padding(bottom = 10.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .background(palette.surface)
                    .border(1.dp, palette.hairline, RoundedCornerShape(18.dp))
                    .clickable(role = Role.Button) { onPick(text) }
                    .padding(horizontal = 16.dp, vertical = 12.dp),
            )
        }
        item {
            Gap(14.dp)
            Text(stringResource(R.string.retention), style = MaterialTheme.typography.bodySmall, color = palette.muted)
        }
    }
}

@Composable
private fun LimitNote(limit: ChatLimit) {
    val palette = LocalPalette.current
    val (title, body) = when (limit) {
        ChatLimit.Daily -> R.string.limit_daily_title to R.string.limit_daily_body
        ChatLimit.Burst -> R.string.limit_burst_title to R.string.limit_burst_body
        ChatLimit.Busy -> R.string.limit_busy_title to R.string.limit_busy_body
    }
    Column(
        Modifier
            .fillMaxWidth()
            .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite }
            .clip(RoundedCornerShape(20.dp))
            .background(palette.surface)
            .border(1.dp, palette.hairline, RoundedCornerShape(20.dp))
            .padding(16.dp),
    ) {
        Text(stringResource(title), style = MaterialTheme.typography.titleMedium, color = palette.ink)
        Gap(4.dp)
        Text(stringResource(body), style = MaterialTheme.typography.bodyMedium, color = palette.muted)
    }
}

@Composable
private fun Composer(value: String, onChange: (String) -> Unit, canSend: Boolean, onSend: () -> Unit) {
    val palette = LocalPalette.current
    val shape = RoundedCornerShape(30.dp)
    val hint = stringResource(R.string.composer_hint)
    Row(
        Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(palette.surface)
            .border(1.dp, palette.hairline, shape)
            .padding(start = 20.dp, end = 7.dp, top = 7.dp, bottom = 7.dp),
        verticalAlignment = Alignment.Bottom,
    ) {
        BasicTextField(
            value = value,
            onValueChange = onChange,
            textStyle = MaterialTheme.typography.bodyLarge.copy(color = palette.ink),
            cursorBrush = SolidColor(palette.brand),
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            // The hint is the field's name for a screen reader, also once something is typed.
            modifier = Modifier.weight(1f).heightIn(min = 44.dp, max = 150.dp).padding(vertical = 9.dp).semantics { contentDescription = hint },
            decorationBox = { inner ->
                Box {
                    if (value.isEmpty()) {
                        Text(hint, style = MaterialTheme.typography.bodyLarge, color = palette.muted, modifier = Modifier.clearAndSetSemantics {})
                    }
                    inner()
                }
            },
        )
        GapW(8.dp)
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(44.dp)
                .clip(CircleShape)
                .background(palette.brand.copy(alpha = if (canSend) 1f else 0.35f))
                .clickable(enabled = canSend, role = Role.Button, onClick = onSend),
        ) {
            Icon(Glyphs.ArrowUp, contentDescription = stringResource(R.string.send), tint = palette.onBrand, modifier = Modifier.size(22.dp))
        }
    }
}

@Composable
private fun HistorySheet(chat: ChatModel, onPick: (String) -> Unit) {
    val palette = LocalPalette.current
    val scope = rememberCoroutineScope()
    val history = chat.history
    var pendingDelete by remember { mutableStateOf<String?>(null) }
    var deleteFailed by remember { mutableStateOf(false) }

    pendingDelete?.let { id ->
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text(stringResource(R.string.delete_conv_title), style = MaterialTheme.typography.titleLarge) },
            text = { Text(stringResource(R.string.delete_conv_body), style = MaterialTheme.typography.bodyMedium) },
            confirmButton = {
                TextButton(onClick = {
                    pendingDelete = null
                    scope.launch { deleteFailed = !chat.delete(id) }
                }) { Text(stringResource(R.string.delete_conv)) }
            },
            dismissButton = { TextButton(onClick = { pendingDelete = null }) { Text(stringResource(R.string.cancel)) } },
        )
    }

    Column(Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 22.dp).padding(bottom = 18.dp)) {
        Text(stringResource(R.string.your_conversations), style = MaterialTheme.typography.titleLarge, color = palette.ink)
        Gap(4.dp)
        Text(stringResource(R.string.retention), style = MaterialTheme.typography.bodySmall, color = palette.muted)
        Gap(16.dp)
        if (deleteFailed) {
            ErrorNote(stringResource(R.string.delete_conv_failed))
            Gap(10.dp)
        }
        when {
            chat.historyFailed -> ErrorNote(stringResource(R.string.history_failed))
            history == null -> CircularProgressIndicator(color = palette.brand, strokeWidth = 2.dp, modifier = Modifier.size(24.dp))
            history.isEmpty() -> Text(stringResource(R.string.history_empty), style = MaterialTheme.typography.bodyMedium, color = palette.muted)
            else -> LazyColumn(Modifier.heightIn(max = 460.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(history, key = { it.id }) { item ->
                    val current = item.id == chat.conversationId
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .background(palette.surface)
                            .border(1.dp, if (current) palette.brand else palette.hairline, RoundedCornerShape(18.dp))
                            .semantics { selected = current }
                            .clickable(role = Role.Button) { onPick(item.id) }
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                if (current) stringResource(R.string.here_now) else dayLabel(item.startedAt),
                                style = MaterialTheme.typography.labelMedium,
                                color = palette.muted,
                                modifier = Modifier.weight(1f),
                            )
                            val deleteLabel = stringResource(R.string.delete_conv_label)
                            Text(
                                stringResource(R.string.delete_conv),
                                style = MaterialTheme.typography.labelMedium,
                                color = palette.muted,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(10.dp))
                                    .clickable(role = Role.Button, onClickLabel = deleteLabel) { pendingDelete = item.id }
                                    .padding(horizontal = 8.dp, vertical = 6.dp),
                            )
                        }
                        Gap(2.dp)
                        Text(
                            item.preview,
                            style = MaterialTheme.typography.bodyMedium,
                            color = palette.ink,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.widthIn(max = 520.dp),
                        )
                    }
                }
            }
        }
    }
}

/** A server timestamp as a readable day, in the phone's language. */
fun dayLabel(iso: String?): String {
    if (iso.isNullOrEmpty()) return ""
    return try {
        val instant = java.time.OffsetDateTime.parse(iso).toInstant()
        DateFormat.getDateInstance(DateFormat.LONG).format(Date.from(instant))
    } catch (e: Exception) {
        runCatching { DateFormat.getDateInstance(DateFormat.LONG).format(Date.from(Instant.parse(iso))) }.getOrDefault("")
    }
}
