package com.spocoi.app.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** The crescent and the wordmark, as in the header of every screen. */
@Composable
fun Wordmark(size: Dp = 26.dp) {
    val palette = LocalPalette.current
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Icon(Glyphs.Moon, contentDescription = null, tint = palette.brand, modifier = Modifier.size(size))
        Text(
            "spocoi",
            color = palette.ink,
            fontFamily = Poppins,
            fontWeight = FontWeight.Bold,
            fontSize = (size.value * 1.05f).sp,
            letterSpacing = (-0.5).sp,
        )
    }
}

/**
 * The quiet scene behind every screen: a soft glow from one corner and a
 * large, faint crescent, so the page never reads as a blank form.
 */
@Composable
fun Backdrop(showMoon: Boolean = true, content: @Composable () -> Unit) {
    val palette = LocalPalette.current
    val moon = rememberVectorPainter(Glyphs.Moon)
    Box(Modifier.fillMaxSize().background(palette.canvas)) {
        Canvas(Modifier.fillMaxSize()) {
            drawRect(
                Brush.radialGradient(
                    colors = listOf(palette.brand.copy(alpha = if (palette.dark) 0.13f else 0.2f), Color.Transparent),
                    center = Offset(size.width * 0.95f, size.height * 0.2f),
                    radius = size.width * 0.95f,
                ),
            )
            if (!showMoon) return@Canvas
            val side = size.width * 0.30f
            drawContext.canvas.save()
            drawContext.canvas.translate(size.width * 0.70f, size.height * 0.045f)
            with(moon) {
                draw(
                    size = androidx.compose.ui.geometry.Size(side, side),
                    alpha = if (palette.dark) 0.22f else 0.38f,
                    colorFilter = androidx.compose.ui.graphics.ColorFilter.tint(palette.brand),
                )
            }
            drawContext.canvas.restore()
        }
        content()
    }
}

@Composable
fun Field(
    value: String,
    onChange: (String) -> Unit,
    label: String,
    keyboard: KeyboardType = KeyboardType.Text,
    secret: Boolean = false,
    /** What is wrong with this field, for a screen reader; the visible message is an [ErrorNote]. */
    errorText: String? = null,
) {
    val palette = LocalPalette.current
    val shape = RoundedCornerShape(18.dp)
    BasicTextField(
        value = value,
        onValueChange = onChange,
        singleLine = true,
        textStyle = MaterialTheme.typography.bodyLarge.copy(color = palette.ink),
        cursorBrush = SolidColor(palette.brand),
        keyboardOptions = KeyboardOptions(keyboardType = keyboard),
        visualTransformation = if (secret) PasswordVisualTransformation() else VisualTransformation.None,
        // The label is drawn only while the field is empty; a screen reader hears it either way.
        modifier = Modifier.fillMaxWidth().semantics {
            contentDescription = label
            if (errorText != null) error(errorText)
        },
        decorationBox = { inner ->
            Box(
                Modifier
                    .clip(shape)
                    .background(palette.surface)
                    .border(1.dp, palette.hairline, shape)
                    .padding(horizontal = 18.dp, vertical = 15.dp),
            ) {
                if (value.isEmpty()) {
                    Text(label, style = MaterialTheme.typography.bodyLarge, color = palette.muted, modifier = Modifier.clearAndSetSemantics {})
                }
                inner()
            }
        },
    )
}

@Composable
fun PrimaryButton(text: String, enabled: Boolean = true, busy: Boolean = false, onClick: () -> Unit) {
    val palette = LocalPalette.current
    val active = enabled && !busy
    Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier
            .fillMaxWidth()
            .height(54.dp)
            .clip(RoundedCornerShape(27.dp))
            .background(palette.brand.copy(alpha = if (active) 1f else 0.45f))
            .clickable(enabled = active, role = Role.Button, onClick = onClick)
            // While busy the text is replaced by a spinner; the button keeps its name.
            .semantics { if (busy) contentDescription = text },
    ) {
        if (busy) {
            CircularProgressIndicator(color = palette.onBrand, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
        } else {
            Text(text, style = MaterialTheme.typography.labelLarge, color = palette.onBrand)
        }
    }
}

@Composable
fun QuietLink(text: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Text(
        text,
        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
        color = LocalPalette.current.tint,
        modifier = modifier.clip(RoundedCornerShape(10.dp)).clickable(role = Role.Button, onClick = onClick).padding(8.dp),
    )
}

@Composable
fun ErrorNote(text: String?) {
    if (text == null) return
    val palette = LocalPalette.current
    Text(
        text,
        style = MaterialTheme.typography.bodyMedium,
        color = palette.ink,
        modifier = Modifier
            .fillMaxWidth()
            // Read out when it appears or changes, without moving focus.
            .semantics { liveRegion = LiveRegionMode.Polite }
            .clip(RoundedCornerShape(14.dp))
            .background(palette.brand.copy(alpha = if (palette.dark) 0.16f else 0.28f))
            .padding(horizontal = 14.dp, vertical = 11.dp),
    )
}

@Composable
fun Gap(height: Dp) = Spacer(Modifier.height(height))

@Composable
fun GapW(width: Dp) = Spacer(Modifier.width(width))

@Composable
fun rememberOpen(): (String) -> Unit {
    val context = LocalContext.current
    return { target ->
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(target))) }
    }
}

/** The legal pages are written in Romanian and English only; every other language reads the English ones. */
fun legalUrl(page: String, language: String) =
    "https://www.spocoi.com/${if (language == "ro") "ro" else "en"}/legal/$page"
