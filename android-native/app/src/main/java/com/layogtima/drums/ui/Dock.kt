package com.layogtima.drums.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.layogtima.drums.Desk
import com.layogtima.drums.Practice
import kotlin.math.floor
import kotlinx.coroutines.delay

/** The metronome: play at one end, the tempo at the other, and its few switches under them. [tall] stacks it into a narrow column. */
@Composable
fun Dock(desk: Desk, practice: Practice, playing: Boolean, head: Playhead, say: (String) -> Unit, modifier: Modifier = Modifier, tall: Boolean = false) {
    val play: () -> Unit = { if (!practice.toggle()) say("This phone won’t play sound just now.") }
    Column(modifier, horizontalAlignment = if (tall) Alignment.CenterHorizontally else Alignment.Start) {
        Beats(desk, head, Modifier.padding(horizontal = 4.dp))
        if (tall) {
            PlayButton(playing, play, Modifier.padding(top = 4.dp))
            Tempo(desk.bpm, practice, say)
        } else {
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                PlayButton(playing, play)
                Tempo(desk.bpm, practice, say)
            }
        }
        val s = desk.saved
        FlowRow(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
            Switch("Click", s.click, practice::setClick)
            Switch("Ands", s.ands, practice::setAnds, "Click on the ands too")
            Switch("Count in", s.countIn, practice::setCountIn)
            Switch("Demo", s.demo, practice::setDemo, "Demo: hear the notes played")
            Switch("Feel", s.feel, practice::setFeel, "Feel each beat as a tap")
        }
    }
}

/** A dot for each beat of the bar, the one being heard lit. */
@Composable
private fun Beats(desk: Desk, head: Playhead, modifier: Modifier) {
    val tl = desk.timeline
    Canvas(modifier.fillMaxWidth().height(16.dp)) {
        val beat = head.beat
        val inLoop = if (beat.isNaN()) Double.NaN else ((beat % tl.beats) + tl.beats) % tl.beats
        val counting = beat < 0
        val bar = if (beat.isNaN() || counting) tl.bars.first() else tl.bars[tl.barAt(inLoop)]
        val n = if (counting) tl.countIn.toInt() else bar.len.toInt().coerceAtLeast(1)
        val on = when {
            beat.isNaN() -> -1
            counting -> floor(beat + tl.countIn).toInt()
            else -> floor(inLoop - bar.start).toInt()
        }
        repeat(n) { i ->
            val at = Offset(5.dp.toPx() + i * 18.dp.toPx(), size.height / 2)
            when {
                i != on -> drawCircle(Ink.White.copy(alpha = 0.28f), 4.dp.toPx(), at)
                counting -> drawCircle(Ink.White, 5.dp.toPx(), at)
                else -> drawCircle(if (i == 0) Ink.Coral else Ink.Yellow, 6.dp.toPx(), at)
            }
        }
    }
}

/** A drop of coral paint. */
@Composable
fun PlayButton(playing: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val shape = LocalPaint.current.drops[0]
    Canvas(
        modifier
            .size(68.dp)
            .clip(CircleShape)
            .clickable(role = Role.Button, onClick = onClick)
            .semantics { contentDescription = if (playing) "Stop" else "Play" },
    ) {
        drop(shape, Ink.Coral, Offset.Zero, size.width)
        val u = size.width / 24f
        if (playing) {
            val side = 7.5f * u
            drawRoundRect(Ink.Abyss, Offset((size.width - side) / 2, (size.height - side) / 2), Size(side, side), CornerRadius(u * 0.8f))
        } else {
            val p = Path().apply {
                moveTo(9.2f * u, 7.2f * u)
                lineTo(17.4f * u, 12f * u)
                lineTo(9.2f * u, 16.8f * u)
                close()
            }
            drawPath(p, Ink.Abyss)
        }
    }
}

@Composable
private fun Tempo(bpm: Int, practice: Practice, say: (String) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Step("−", "Slower") { practice.nudge(up = false) }
        Box(
            Modifier
                .clip(CircleShape)
                .clickable(onClickLabel = "Tap in time to set the tempo", role = Role.Button) {
                    if (!practice.tapTempo()) say("And again, in time…")
                }
                .semantics(mergeDescendants = true) { contentDescription = "$bpm beats a minute" }
                .widthIn(min = 92.dp)
                .padding(horizontal = 6.dp),
            contentAlignment = Alignment.Center,
        ) { Text("$bpm", Modifier.clearAndSetSemantics { }, style = Type.number.inherit(), maxLines = 1) }
        Step("+", "Faster") { practice.nudge(up = true) }
    }
}

/** Once for a tap, and on and on while it is held. */
@Composable
private fun Step(sign: String, label: String, go: () -> Unit) {
    val touch = remember { MutableInteractionSource() }
    val pressed by touch.collectIsPressedAsState()
    var ran by remember { mutableStateOf(false) }
    val step by rememberUpdatedState(go)
    LaunchedEffect(pressed) {
        if (!pressed) return@LaunchedEffect
        ran = false
        delay(420)
        ran = true
        while (true) {
            step()
            delay(110)
        }
    }
    Box(
        Modifier
            .size(52.dp)
            .clip(CircleShape)
            .clickable(touch, ripple(), role = Role.Button) { if (!ran) go() }
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { Text(sign, Modifier.clearAndSetSemantics { }, color = Ink.Dim, style = Type.sign.inherit()) }
}

/** A word that is on or off: the brush says which. */
@Composable
fun Switch(name: String, on: Boolean, set: (Boolean) -> Unit, aloud: String = name, role: Role = Role.Switch) {
    Box(
        Modifier
            .heightIn(min = FINGER)
            .widthIn(min = FINGER)
            .clip(CircleShape)
            .toggleable(on, role = role, onValueChange = set)
            .semantics(mergeDescendants = true) { contentDescription = aloud }
            .padding(horizontal = 4.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            name,
            Modifier.clearAndSetSemantics { }.brushed(on),
            color = if (on) Ink.White else Ink.Quiet,
            style = Type.menu.inherit(),
            maxLines = 1,
        )
    }
}
