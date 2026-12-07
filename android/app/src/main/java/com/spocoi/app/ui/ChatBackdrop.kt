package com.spocoi.app.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.provider.Settings as SystemSettings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.spocoi.app.R
import com.spocoi.app.Settings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin

/**
 * What sits behind the conversation: twelve drawn in the app's own hand, or
 * a photo of the person's choosing. The counterpart of ChatBackdrop.swift.
 * Every one keeps the text readable in both themes: the drawn ones by
 * staying quiet, the photo by sitting under a veil of the canvas colour.
 */
object ChatBackdrops {
    /** The drawn ones, each named after a month, in the order of the year. */
    val gallery = listOf(
        "paper", "mist", "dawn", "rain", "hills", "fireflies",
        "sea", "stars", "dusk", "forest", "moon", "plain",
    )

    fun label(name: String): Int = when (name) {
        "stars" -> R.string.bd_stars
        "moon" -> R.string.bd_moon
        "hills" -> R.string.bd_hills
        "forest" -> R.string.bd_forest
        "sea" -> R.string.bd_sea
        "dawn" -> R.string.bd_dawn
        "dusk" -> R.string.bd_dusk
        "mist" -> R.string.bd_mist
        "rain" -> R.string.bd_rain
        "fireflies" -> R.string.bd_fireflies
        "paper" -> R.string.bd_paper
        "photo" -> R.string.bd_photo
        else -> R.string.bd_plain
    }

    val moving = setOf("stars", "sea", "rain", "fireflies")
}

/**
 * The photo someone picked for their conversation. It lives in a file on
 * this phone and nowhere else: it is never sent to the server.
 */
object BackdropPhoto {
    var image by mutableStateOf<ImageBitmap?>(null)
        private set

    private fun file(context: Context) = File(context.filesDir, "chat-backdrop.jpg")

    /** Decoded away from the main thread: a large photo would otherwise hold up the first frame. */
    suspend fun load(context: Context) {
        if (image != null) return
        val decoded = withContext(Dispatchers.IO) {
            val saved = file(context)
            if (saved.exists()) BitmapFactory.decodeFile(saved.path)?.asImageBitmap() else null
        }
        if (image == null && decoded != null) image = decoded
    }

    /** Keeps a copy no larger than a phone screen needs. Decoded and written away from the main thread. */
    suspend fun store(context: Context, uri: Uri): Boolean {
        val stored = withContext(Dispatchers.IO) { decodeAndSave(context, uri) } ?: return false
        image = stored
        return true
    }

    private fun decodeAndSave(context: Context, uri: Uri): ImageBitmap? {
        val bitmap = try {
            if (Build.VERSION.SDK_INT >= 28) {
                ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, info, _ ->
                    val longest = max(info.size.width, info.size.height)
                    val scale = minOf(1f, 1600f / longest)
                    decoder.setTargetSize(
                        max(1, (info.size.width * scale).toInt()),
                        max(1, (info.size.height * scale).toInt()),
                    )
                    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                }
            } else {
                context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }
            }
        } catch (e: Exception) {
            null
        } ?: return null

        return try {
            file(context).outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 82, it) }
            bitmap.asImageBitmap()
        } catch (e: Exception) {
            null
        }
    }

    fun remove(context: Context) {
        file(context).delete()
        image = null
        if (Settings.backdrop == "photo") Settings.chooseBackdrop(context, "plain")
    }
}

// Unit coordinates; kept to the upper part, away from the composer.
private val Stars = listOf(
    floatArrayOf(0.08f, 0.16f, 1.2f, 0.55f), floatArrayOf(0.19f, 0.27f, 0.8f, 0.35f), floatArrayOf(0.31f, 0.13f, 1.0f, 0.45f),
    floatArrayOf(0.44f, 0.22f, 0.7f, 0.3f), floatArrayOf(0.56f, 0.15f, 1.3f, 0.6f), floatArrayOf(0.68f, 0.29f, 0.8f, 0.35f),
    floatArrayOf(0.79f, 0.18f, 1.0f, 0.5f), floatArrayOf(0.91f, 0.25f, 0.7f, 0.3f), floatArrayOf(0.13f, 0.38f, 0.7f, 0.28f),
    floatArrayOf(0.37f, 0.35f, 0.9f, 0.32f), floatArrayOf(0.62f, 0.41f, 0.7f, 0.25f), floatArrayOf(0.86f, 0.37f, 1.0f, 0.38f),
    floatArrayOf(0.25f, 0.47f, 0.6f, 0.2f), floatArrayOf(0.74f, 0.50f, 0.6f, 0.2f), floatArrayOf(0.49f, 0.53f, 0.7f, 0.18f),
)

// Fir trees along the bottom edge: where each stands, how tall, and whether it is in the far row.
private val Firs = listOf(
    Triple(0.03f, 0.62f, true), Triple(0.12f, 0.85f, true), Triple(0.24f, 0.55f, true), Triple(0.35f, 0.78f, true),
    Triple(0.47f, 0.60f, true), Triple(0.58f, 0.90f, true), Triple(0.70f, 0.66f, true), Triple(0.82f, 0.82f, true),
    Triple(0.94f, 0.58f, true),
    Triple(0.07f, 0.50f, false), Triple(0.18f, 0.66f, false), Triple(0.30f, 0.44f, false), Triple(0.41f, 0.58f, false),
    Triple(0.53f, 0.40f, false), Triple(0.64f, 0.62f, false), Triple(0.76f, 0.46f, false), Triple(0.88f, 0.64f, false),
    Triple(0.98f, 0.42f, false),
)

private class BackdropColors(val star: Color, val hillFar: Color, val hillNear: Color, val dawn: Color, val dusk: Color, val paper: Color)

/**
 * @param animated off in the small previews, so a dozen skies don't move at once.
 */
@Composable
fun ChatBackdropView(name: String, modifier: Modifier = Modifier, animated: Boolean = true) {
    val palette = LocalPalette.current
    val context = LocalContext.current
    val colors = remember(palette.dark) {
        if (palette.dark) {
            BackdropColors(Color(0xFFFAFAFC), Color(0xFF182031), Color(0xFF1F2739), Color(0xFF3B2E2A), Color(0xFF2B2547), Color(0xFF17181D))
        } else {
            BackdropColors(Color(0xFF202836), Color(0xFFEDF0F6), Color(0xFFE2E6EF), Color(0xFFFFE7AE), Color(0xFFDDD9F3), Color(0xFFF7F1E3))
        }
    }
    // People who turned animations off on their phone get the still version.
    val still = !animated || name !in ChatBackdrops.moving || remember {
        SystemSettings.Global.getFloat(context.contentResolver, SystemSettings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    }
    val time by produceState(0f, still) {
        if (!still) {
            val start = withFrameNanos { it }
            while (true) withFrameNanos { value = (it - start) / 1_000_000_000f }
        }
    }

    if (name == "photo") {
        val photo = BackdropPhoto.image
        Box(modifier.background(palette.canvas)) {
            if (photo != null) {
                Image(photo, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                Box(Modifier.fillMaxSize().background(palette.canvas.copy(alpha = if (animated) 0.62f else 0.25f)))
            }
        }
        return
    }

    Canvas(modifier) {
        when (name) {
            "stars" -> stars(colors.star, time, still, animated)
            "moon" -> moon(palette.brand)
            "hills" -> hills(colors)
            "forest" -> forest(colors)
            "sea" -> sea(colors, time)
            "dawn" -> drawRect(Brush.verticalGradient(0f to Color.Transparent, 0.3f to Color.Transparent, 1f to colors.dawn))
            "dusk" -> drawRect(Brush.verticalGradient(0f to colors.dusk, 0.65f to Color.Transparent, 1f to Color.Transparent))
            "mist" -> mist(colors.star)
            "rain" -> rain(colors.star, time)
            "fireflies" -> fireflies(palette.brand, time, still, animated)
            "paper" -> paper(colors, animated)
        }
    }
}

private fun DrawScope.stars(color: Color, time: Float, still: Boolean, large: Boolean) {
    Stars.forEachIndexed { index, star ->
        val speed = 0.4f + (index % 5) * 0.14f
        val twinkle = if (still) 1f else 0.55f + 0.45f * sin(time * speed + index * 1.7f)
        // Smaller in the previews, where the whole sky is a thumbnail.
        val radius = star[2].dp.toPx() * (if (large) 1f else 0.8f)
        drawCircle(color.copy(alpha = star[3] * twinkle), radius, Offset(star[0] * size.width, star[1] * size.height))
    }
}

/** A thin crescent high in the corner, and the light it gives off. */
private fun DrawScope.moon(brand: Color) {
    val centre = Offset(size.width * 0.78f, size.height * 0.2f)
    val radius = size.width * 0.11f
    drawRect(
        Brush.radialGradient(
            listOf(brand.copy(alpha = 0.16f), brand.copy(alpha = 0f)),
            center = centre,
            radius = size.width * 0.75f,
        ),
    )
    val disc = Path().apply { addOval(Rect(centre, radius)) }
    val bite = Path().apply { addOval(Rect(Offset(centre.x + radius * 0.45f, centre.y - radius * 0.12f), radius)) }
    drawPath(Path.combine(PathOperation.Difference, disc, bite), brand.copy(alpha = 0.42f))
}

/** A ridge whose crest passes through the given heights, smoothed between them. */
private fun DrawScope.ridge(crest: List<Float>, top: Float, color: Color) {
    val band = size.height - top
    val step = size.width / (crest.size - 1)
    val points = crest.mapIndexed { index, height -> Offset(index * step, top + band * height) }
    val path = Path().apply {
        moveTo(0f, size.height)
        lineTo(points[0].x, points[0].y)
        for (index in 1 until points.size) {
            val previous = points[index - 1]
            val current = points[index]
            val middle = (previous.x + current.x) / 2
            cubicTo(middle, previous.y, middle, current.y, current.x, current.y)
        }
        lineTo(size.width, size.height)
        close()
    }
    drawPath(path, color)
}

/** Low ridges that stay behind the field you write in. */
private fun DrawScope.hills(colors: BackdropColors) {
    ridge(listOf(0.55f, 0.28f, 0.46f, 0.18f, 0.36f, 0.60f, 0.42f), size.height * 0.76f, colors.hillFar)
    ridge(listOf(0.42f, 0.60f, 0.32f, 0.26f, 0.50f, 0.30f, 0.48f), size.height * 0.83f, colors.hillNear)
}

/** Two rows of firs along the bottom edge. */
private fun DrawScope.forest(colors: BackdropColors) {
    val band = size.height * 0.2f
    for ((x, tall, far) in Firs.sortedByDescending { it.third }) {
        val height = band * tall
        val half = height * 0.27f
        val centre = x * size.width
        val tree = Path().apply {
            moveTo(centre, size.height - height)
            lineTo(centre + half, size.height)
            lineTo(centre - half, size.height)
            close()
        }
        drawPath(tree, if (far) colors.hillFar else colors.hillNear)
    }
}

/** Three slow swells below the field you write in. */
private fun DrawScope.sea(colors: BackdropColors, time: Float) {
    val layers = listOf(
        floatArrayOf(0.80f, 0.012f, 0.9f, 0.22f),
        floatArrayOf(0.86f, 0.010f, 0.6f, -0.3f),
        floatArrayOf(0.92f, 0.008f, 0.45f, 0.38f),
    )
    layers.forEachIndexed { index, layer ->
        val wave = Path().apply {
            moveTo(0f, size.height)
            var x = 0f
            while (x <= size.width + 8f) {
                val angle = x / (size.width * layer[2]) * 2 * PI.toFloat() + time * layer[3]
                lineTo(x, size.height * (layer[0] + layer[1] * sin(angle)))
                x += 8f
            }
            lineTo(size.width, size.height)
            close()
        }
        drawPath(wave, if (index == 1) colors.hillNear else colors.hillFar)
    }
}

/** Soft bands of fog lying across the screen. */
private fun DrawScope.mist(color: Color) {
    for (index in 0 until 4) {
        val centre = size.height * (0.22f + 0.2f * index)
        val half = size.height * 0.1f
        drawRect(
            Brush.verticalGradient(
                listOf(Color.Transparent, color.copy(alpha = 0.07f), Color.Transparent),
                startY = centre - half,
                endY = centre + half,
            ),
            topLeft = Offset(0f, centre - half),
            size = Size(size.width, half * 2),
        )
    }
}

/** Thin rain, falling slowly enough to read through. */
private fun DrawScope.rain(color: Color, time: Float) {
    for (index in 0 until 46) {
        // A fixed scatter: each drop keeps its own lane and pace.
        val lane = ((index * 73) % 100) / 100f
        val start = ((index * 37) % 100) / 100f
        val pace = 0.10f + (index % 5) * 0.025f
        val fall = (start + time * pace) % 1f
        val length = size.height * (0.018f + (index % 3) * 0.006f)
        val x = lane * size.width * 1.1f
        val y = fall * (size.height + length) - length
        drawLine(
            color.copy(alpha = 0.10f + (index % 4) * 0.03f),
            Offset(x, y),
            Offset(x - length * 0.22f, y + length),
            strokeWidth = 1.dp.toPx(),
        )
    }
}

/** A few warm lights drifting low in the dark. */
private fun DrawScope.fireflies(brand: Color, time: Float, still: Boolean, large: Boolean) {
    for (index in 0 until 11) {
        val seed = index.toFloat()
        val homeX = ((index * 59 + 13) % 100) / 100f
        val homeY = 0.42f + ((index * 31 + 7) % 50) / 100f
        val centre = Offset(
            (homeX + 0.05f * sin(time * 0.17f + seed * 2.1f)) * size.width,
            (homeY + 0.035f * cos(time * 0.13f + seed * 1.3f)) * size.height,
        )
        val glow = if (still) 0.8f else 0.45f + 0.55f * (0.5f + 0.5f * sin(time * 0.6f + seed * 2.7f))
        val halo = (if (large) 9.dp else 4.dp).toPx()
        val core = (if (large) 1.6.dp else 1.1.dp).toPx()
        drawCircle(
            Brush.radialGradient(listOf(brand.copy(alpha = 0.22f * glow), brand.copy(alpha = 0f)), center = centre, radius = halo),
            halo,
            centre,
        )
        drawCircle(Color(0xFFFDE882).copy(alpha = 0.75f * glow), core, centre)
    }
}

/** A page from a notebook: a warm sheet with a fine dot grid. */
private fun DrawScope.paper(colors: BackdropColors, large: Boolean) {
    drawRect(colors.paper)
    val step = (if (large) 22.dp else 9.dp).toPx()
    val radius = (if (large) 0.9.dp else 0.6.dp).toPx()
    var y = step
    while (y < size.height) {
        var x = step
        while (x < size.width) {
            drawCircle(colors.star.copy(alpha = 0.09f), radius, Offset(x, y))
            x += step
        }
        y += step
    }
}

/** The backdrops as small pictures to choose from, and below them a place to bring a photo of one's own. */
@Composable
fun ChatBackdropPicker() {
    val palette = LocalPalette.current
    val context = LocalContext.current
    var photoFailed by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val pickPhoto = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) {
            scope.launch {
                photoFailed = !BackdropPhoto.store(context, uri)
                if (!photoFailed) Settings.chooseBackdrop(context, "photo")
            }
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        ChatBackdrops.gallery.chunked(4).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEach { name ->
                    val selected = Settings.backdrop == name
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(7.dp),
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .clickable(role = Role.RadioButton) { Settings.chooseBackdrop(context, name) }
                            .semantics { this.selected = selected },
                    ) {
                        Preview(name, selected, Modifier.fillMaxWidth().height(84.dp))
                        Text(
                            stringResource(ChatBackdrops.label(name)),
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal),
                            color = if (selected) palette.ink else palette.muted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        HorizontalDivider(color = palette.hairline)

        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            if (BackdropPhoto.image != null) {
                Preview(
                    "photo",
                    Settings.backdrop == "photo",
                    Modifier
                        .width(62.dp)
                        .height(84.dp)
                        .clickable(role = Role.RadioButton) { Settings.chooseBackdrop(context, "photo") },
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(stringResource(R.string.bd_photo), style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium), color = palette.ink)
                Text(
                    stringResource(if (photoFailed) R.string.photo_failed else R.string.photo_note),
                    style = MaterialTheme.typography.bodySmall,
                    color = palette.muted,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                    QuietAction(
                        stringResource(if (BackdropPhoto.image == null) R.string.photo_choose else R.string.photo_change),
                        palette.tint,
                    ) {
                        pickPhoto.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                    }
                    if (BackdropPhoto.image != null) {
                        QuietAction(stringResource(R.string.photo_remove), palette.muted) { BackdropPhoto.remove(context) }
                    }
                }
            }
        }
    }
}

@Composable
private fun QuietAction(text: String, color: Color, onClick: () -> Unit) {
    Text(
        text,
        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
        color = color,
        modifier = Modifier.clip(RoundedCornerShape(8.dp)).clickable(role = Role.Button, onClick = onClick).padding(vertical = 6.dp),
    )
}

/** One backdrop as a small still picture. */
@Composable
fun Preview(name: String, selected: Boolean, modifier: Modifier = Modifier, corner: Dp = 14.dp) {
    val palette = LocalPalette.current
    val shape = RoundedCornerShape(corner)
    Box(
        modifier
            .clip(shape)
            .background(palette.canvas)
            .border(if (selected) 1.5.dp else 1.dp, if (selected) palette.ink else palette.hairline, shape),
    ) {
        ChatBackdropView(name, Modifier.fillMaxSize(), animated = false)
    }
}
