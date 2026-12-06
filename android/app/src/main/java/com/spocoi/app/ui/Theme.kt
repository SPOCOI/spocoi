package com.spocoi.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.spocoi.app.R

/** The brand colours, as in BrandColor.swift and globals.css. */
data class Palette(
    val dark: Boolean,
    val brand: Color = Color(0xFFFFC700),
    val onBrand: Color = Color(0xFF202836),
    val ink: Color,
    val muted: Color,
    val canvas: Color,
    val surface: Color,
    val hairline: Color,
    val userBubble: Color,
    val tint: Color,
)

private val Light = Palette(
    dark = false,
    ink = Color(0xFF202836),
    muted = Color(0x94202836),
    canvas = Color(0xFFFAFAFC),
    surface = Color(0xFFFFFFFF),
    hairline = Color(0x17202836),
    userBubble = Color(0xFFFFF1B0),
    tint = Color(0xFF202836),
)

private val Dark = Palette(
    dark = true,
    ink = Color(0xFFFAFAFC),
    muted = Color(0x99FAFAFC),
    canvas = Color(0xFF10151F),
    surface = Color(0xFF1A2130),
    hairline = Color(0x1AFAFAFC),
    userBubble = Color(0xFF443F29),
    tint = Color(0xFFFFC700),
)

val LocalPalette = staticCompositionLocalOf { Light }

/** Poppins is the brand's only typeface. */
val Poppins = FontFamily(
    Font(R.font.poppins_light, FontWeight.Light),
    Font(R.font.poppins_regular, FontWeight.Normal),
    Font(R.font.poppins_medium, FontWeight.Medium),
    Font(R.font.poppins_semibold, FontWeight.SemiBold),
    Font(R.font.poppins_bold, FontWeight.Bold),
)

private fun type(size: Int, weight: FontWeight, line: Int) =
    TextStyle(fontFamily = Poppins, fontSize = size.sp, fontWeight = weight, lineHeight = line.sp)

private val SpocoiTypography = Typography(
    displaySmall = type(32, FontWeight.SemiBold, 40),
    headlineSmall = type(24, FontWeight.SemiBold, 32),
    titleLarge = type(20, FontWeight.SemiBold, 28),
    titleMedium = type(17, FontWeight.SemiBold, 24),
    bodyLarge = type(17, FontWeight.Normal, 27),
    bodyMedium = type(15, FontWeight.Normal, 23),
    bodySmall = type(13, FontWeight.Normal, 19),
    labelLarge = type(16, FontWeight.SemiBold, 22),
    labelMedium = type(13, FontWeight.Medium, 18),
    labelSmall = type(12, FontWeight.Medium, 16),
)

@Composable
fun SpocoiTheme(content: @Composable () -> Unit) {
    val palette = if (isSystemInDarkTheme()) Dark else Light
    val scheme = if (palette.dark) {
        darkColorScheme(
            primary = palette.brand, onPrimary = palette.onBrand, background = palette.canvas,
            onBackground = palette.ink, surface = palette.surface, onSurface = palette.ink,
            surfaceVariant = palette.surface, onSurfaceVariant = palette.muted, outline = palette.hairline,
            surfaceContainerHigh = palette.surface, surfaceContainerLow = palette.surface,
        )
    } else {
        lightColorScheme(
            primary = palette.ink, onPrimary = palette.canvas, background = palette.canvas,
            onBackground = palette.ink, surface = palette.surface, onSurface = palette.ink,
            surfaceVariant = palette.surface, onSurfaceVariant = palette.muted, outline = palette.hairline,
            surfaceContainerHigh = palette.surface, surfaceContainerLow = palette.surface,
        )
    }
    CompositionLocalProvider(LocalPalette provides palette) {
        MaterialTheme(colorScheme = scheme, typography = SpocoiTypography, content = content)
    }
}

/** The handful of drawings the app needs, kept here so no icon library ships with it. */
object Glyphs {
    private fun glyph(path: String, evenOdd: Boolean = false) =
        ImageVector.Builder(defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 24f, viewportHeight = 24f)
            .addPath(
                pathData = addPathNodes(path),
                fill = SolidColor(Color.Black),
                pathFillType = if (evenOdd) PathFillType.EvenOdd else PathFillType.NonZero,
            )
            .build()

    /** The crescent from the logo (same path as Logo.tsx). */
    val Moon = glyph("M17.58,2.52 A11,11 0 1,0 17.58,21.48 A9.5,9.5 0 0,1 17.58,2.52 Z")
    /** A crescent with a small star, for the Home tab. */
    val Home = glyph(
        "M13.6,4.6 A8.5,8.5 0 1,0 19.4,17.8 A7,7 0 0,1 13.6,4.6 Z M18.5,3 l0.9,2.1 2.1,0.9 -2.1,0.9 -0.9,2.1 -0.9,-2.1 -2.1,-0.9 2.1,-0.9 Z",
    )
    val ArrowUp = glyph("M11 20V7.83l-5.59 5.59L4 12l8-8 8 8-1.41 1.41L13 7.83V20z")
    val Back = glyph("M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z")
    val History = glyph(
        "M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3zm-1 5v5l4.25 2.52.77-1.28-3.52-2.09V8z",
    )
    val Compose = glyph(
        "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
    )
    val Chevron = glyph("M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z")
    val Chat = glyph("M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z")
    val Person = glyph("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z")
    val Phone = glyph(
        "M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z",
    )
}
