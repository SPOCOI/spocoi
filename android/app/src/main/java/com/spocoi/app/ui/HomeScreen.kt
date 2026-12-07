package com.spocoi.app.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.spocoi.app.R
import com.spocoi.app.Session
import com.spocoi.app.text
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.Calendar

private data class Mood(val phase: Int, val checkedInToday: Boolean, val trend: String?) {
    companion object {
        fun from(json: JSONObject) =
            Mood(json.optInt("phase"), json.optBoolean("checkedInToday"), json.text("trend"))
    }
}

private data class Recap(val id: String, val summary: String)

/** The first screen after signing in: the moon, today's check-in, yesterday in a line. */
@Composable
fun HomeScreen(session: Session, onOpenChat: () -> Unit) {
    val palette = LocalPalette.current
    val scope = rememberCoroutineScope()
    var mood by remember { mutableStateOf<Mood?>(null) }
    var recap by remember { mutableStateOf<Recap?>(null) }
    var submitting by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        coroutineScope {
            val moodCall = async { runCatching { Mood.from(session.get("mood")) }.getOrNull() }
            val recapCall = async {
                runCatching { session.get("recap/daily").optJSONObject("recap") }.getOrNull()
                    ?.let { Recap(it.getString("id"), it.getString("summary")) }
            }
            mood = moodCall.await()
            recap = recapCall.await()
        }
    }

    val hour = remember { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
    val greeting = when (hour) {
        in 5..11 -> R.string.hello_morning
        in 12..17 -> R.string.hello_day
        else -> R.string.hello_evening
    }
    val line = when (hour) {
        in 5..11 -> R.string.line_morning
        in 12..17 -> R.string.line_day
        in 18..22 -> R.string.line_evening
        else -> R.string.line_night
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        Box(Modifier.padding(horizontal = 2.dp)) { Wordmark() }

        // The moon and the check-in share one night scene: answering the
        // question moves the moon itself, so the result is seen, not read.
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(32.dp)).background(Night.bottom)) {
            Box(Modifier.fillMaxWidth().height(290.dp)) {
                NightScene(phase = mood?.phase ?: 0, modifier = Modifier.fillMaxSize())
                Column(Modifier.padding(horizontal = 24.dp, vertical = 24.dp)) {
                    Text(
                        stringResource(greeting),
                        fontFamily = Poppins,
                        fontWeight = FontWeight.Light,
                        fontSize = 30.sp,
                        color = Color.White,
                    )
                    // Kept to the left of the moon, so a longer line wraps instead of running over it.
                    Text(
                        stringResource(line),
                        modifier = Modifier.fillMaxWidth(0.6f),
                        style = MaterialTheme.typography.bodyMedium,
                        color = Color.White.copy(alpha = 0.7f),
                    )
                }
            }
            mood?.let { state ->
                Column(
                    Modifier.padding(start = 24.dp, end = 24.dp, top = 6.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    if (state.checkedInToday) {
                        val label = when (state.trend) {
                            "better" -> R.string.trend_better
                            "worse" -> R.string.trend_worse
                            else -> R.string.trend_same
                        }
                        Text(stringResource(label), style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.92f))
                    } else {
                        Text(
                            stringResource(R.string.mood_question),
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Medium, fontSize = 16.sp),
                            color = Color.White,
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            for ((label, value) in listOf(
                                R.string.mood_worse to "worse",
                                R.string.mood_same to "same",
                                R.string.mood_better to "better",
                            )) {
                                MoodButton(stringResource(label), enabled = !submitting, modifier = Modifier.weight(1f)) {
                                    submitting = true
                                    scope.launch {
                                        runCatching { Mood.from(session.post("mood", JSONObject().put("value", value))) }
                                            .onSuccess { mood = it }
                                        submitting = false
                                    }
                                }
                            }
                        }
                    }
                    val trendWord = when (state.trend) {
                        null -> null
                        "better" -> R.string.trend_up
                        "worse" -> R.string.trend_down
                        else -> R.string.trend_flat
                    }
                    Text(
                        stringResource(R.string.moon_phase, state.phase.toString()) +
                            (trendWord?.let { ", " + stringResource(it) } ?: ""),
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal),
                        color = Color.White.copy(alpha = 0.5f),
                    )
                }
            }
        }

        PrimaryButton(stringResource(R.string.continue_chat), onClick = onOpenChat)

        recap?.let { item ->
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(palette.surface)
                    .border(1.dp, palette.hairline, RoundedCornerShape(24.dp))
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(stringResource(R.string.recap_title), style = MaterialTheme.typography.labelMedium, color = palette.muted)
                Text(item.summary, style = MaterialTheme.typography.bodyMedium, color = palette.ink)
                QuietLink(stringResource(R.string.recap_seen), modifier = Modifier.offset(x = (-8).dp)) {
                    recap = null
                    scope.launch { runCatching { session.post("recap/daily", JSONObject().put("id", item.id)) } }
                }
            }
        }

        Text(
            stringResource(R.string.home_note),
            style = MaterialTheme.typography.bodySmall,
            color = palette.muted,
            modifier = Modifier.padding(horizontal = 4.dp).padding(bottom = 12.dp),
        )
    }
}

@Composable
private fun MoodButton(text: String, enabled: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val shape = RoundedCornerShape(50)
    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .heightIn(min = 46.dp)
            .clip(shape)
            .background(Color.White.copy(alpha = 0.12f))
            .border(1.dp, Color.White.copy(alpha = 0.16f), shape)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick),
    ) {
        Text(text, style = MaterialTheme.typography.labelMedium.copy(fontSize = 14.sp), color = Color.White)
    }
}

/** The night colours are the same in both themes: it is always night in this panel. */
private object Night {
    val top = Color(0xFF2A3550)
    val bottom = Color(0xFF141925)
    val moonLight = Color(0xFFFFE895)
    val moon = Color(0xFFFFC700)
    val moonDeep = Color(0xFFEFAF00)
    val moonSea = Color(0xFFB07200)
    val moonShade = Color(0xFF323E5C)
    val hillFar = Color(0xFF232C44)
    val hillMid = Color(0xFF1A2134)
    val house = Color(0xFF0E121C)
}

// Fixed, so the sky does not reshuffle on every redraw: x, y, radius, brightness.
private val STARS = listOf(
    floatArrayOf(0.08f, 0.42f, 1.4f, 0.5f), floatArrayOf(0.17f, 0.58f, 1.0f, 0.35f),
    floatArrayOf(0.29f, 0.36f, 1.2f, 0.45f), floatArrayOf(0.41f, 0.50f, 0.9f, 0.3f),
    floatArrayOf(0.52f, 0.14f, 1.3f, 0.5f), floatArrayOf(0.58f, 0.40f, 1.0f, 0.35f),
    floatArrayOf(0.93f, 0.12f, 1.2f, 0.45f), floatArrayOf(0.95f, 0.52f, 1.5f, 0.5f),
    floatArrayOf(0.36f, 0.20f, 0.8f, 0.3f), floatArrayOf(0.12f, 0.30f, 0.9f, 0.3f),
    floatArrayOf(0.62f, 0.62f, 1.1f, 0.35f), floatArrayOf(0.47f, 0.66f, 0.8f, 0.25f),
)

private val SEAS = listOf(
    floatArrayOf(0.16f, 0.20f, 0.26f, 0.20f, 0.16f), floatArrayOf(0.10f, 0.48f, 0.18f, 0.24f, 0.12f),
    floatArrayOf(0.36f, 0.56f, 0.24f, 0.17f, 0.11f), floatArrayOf(0.46f, 0.22f, 0.17f, 0.14f, 0.09f),
    floatArrayOf(0.30f, 0.78f, 0.16f, 0.10f, 0.10f), floatArrayOf(0.62f, 0.44f, 0.20f, 0.22f, 0.10f),
)

/** A night sky, hills and a small lit house, with the moon at the given phase (0 to 6). */
@Composable
fun NightScene(phase: Int, modifier: Modifier = Modifier) {
    // The brand crescent's own thinness at phase 0, a full moon at 6.
    val start = 0.2725f
    val target = start + (1 - start) * (phase.coerceIn(0, 6) / 6f)
    val lit by animateFloatAsState(target, spring(dampingRatio = 0.8f, stiffness = 40f), label = "moon")

    Canvas(modifier) {
        drawRect(Brush.verticalGradient(listOf(Night.top, Night.bottom)))
        for (star in STARS) {
            drawCircle(Color.White.copy(alpha = star[3]), star[2].dp.toPx(), Offset(star[0] * size.width, star[1] * size.height))
        }

        val moonSize = 112.dp.toPx()
        val moonCenter = Offset(size.width * 0.74f, size.height * 0.44f)
        drawCircle(
            Brush.radialGradient(listOf(Night.moon.copy(alpha = 0.22f), Color.Transparent), moonCenter, moonSize * 1.3f),
            moonSize * 1.3f,
            moonCenter,
        )
        drawMoon(moonCenter, moonSize, lit)

        val w = size.width
        val h = size.height
        drawPath(
            Path().apply {
                moveTo(0f, h * 0.80f)
                cubicTo(w * 0.22f, h * 0.66f, w * 0.42f, h * 0.70f, w * 0.60f, h * 0.80f)
                cubicTo(w * 0.76f, h * 0.88f, w * 0.90f, h * 0.80f, w, h * 0.74f)
                lineTo(w, h); lineTo(0f, h); close()
            },
            Night.hillFar,
        )
        drawPath(
            Path().apply {
                moveTo(0f, h * 0.92f)
                cubicTo(w * 0.18f, h * 0.82f, w * 0.36f, h * 0.82f, w * 0.52f, h * 0.90f)
                cubicTo(w * 0.70f, h * 0.98f, w * 0.86f, h * 0.90f, w, h * 0.86f)
                lineTo(w, h); lineTo(0f, h); close()
            },
            Night.hillMid,
        )

        // The house on the near hill, one window lit.
        val unit = 9.dp.toPx()
        val base = Offset(w * 0.20f, h * 0.875f)
        drawRect(Night.house, Offset(base.x, base.y - unit * 2.2f), Size(unit * 3.2f, unit * 2.4f))
        drawPath(
            Path().apply {
                moveTo(base.x - unit * 0.5f, base.y - unit * 2.2f)
                lineTo(base.x + unit * 1.6f, base.y - unit * 3.9f)
                lineTo(base.x + unit * 3.7f, base.y - unit * 2.2f)
                close()
            },
            Night.house,
        )
        drawRect(Night.moonLight, Offset(base.x + unit * 1.9f, base.y - unit * 1.6f), Size(unit * 0.75f, unit * 0.9f))
    }
}

private fun DrawScope.drawMoon(center: Offset, diameter: Float, litFraction: Float) {
    val r = diameter / 2
    val disc = Rect(center.x - r, center.y - r, center.x + r, center.y + r)
    clipPath(Path().apply { addOval(disc) }) {
        drawCircle(
            Brush.radialGradient(
                listOf(Night.moonLight, Night.moon, Night.moonDeep),
                Offset(disc.left + diameter * 0.32f, disc.top + diameter * 0.32f),
                diameter * 0.78f,
            ),
            r,
            center,
        )
        for (sea in SEAS) {
            drawOval(
                Night.moonSea.copy(alpha = sea[4]),
                Offset(disc.left + sea[0] * diameter, disc.top + sea[1] * diameter),
                Size(sea[2] * diameter, sea[3] * diameter),
            )
        }
        // The unlit part: the right half of the disc plus a half-ellipse
        // whose width says how much is lit. The lit crescent sits on the
        // left, as in the brand mark.
        val theta = 1 - 2 * litFraction
        val rx = r * theta * 1.05f
        val rr = r * 1.05f
        val k = 0.5522848f
        val sideX = center.x - rx
        drawPath(
            Path().apply {
                moveTo(center.x, center.y - rr)
                arcTo(Rect(center.x - rr, center.y - rr, center.x + rr, center.y + rr), -90f, 180f, false)
                cubicTo(center.x - k * rx, center.y + rr, sideX, center.y + k * rr, sideX, center.y)
                cubicTo(sideX, center.y - k * rr, center.x - k * rx, center.y - rr, center.x, center.y - rr)
                close()
            },
            Night.moonShade,
        )
    }
}
