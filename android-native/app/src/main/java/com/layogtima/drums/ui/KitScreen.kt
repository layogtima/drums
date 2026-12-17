package com.layogtima.drums.ui

import android.content.pm.ActivityInfo
import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.PointerId
import androidx.compose.ui.input.pointer.changedToDown
import androidx.compose.ui.input.pointer.changedToUp
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.graphics.withTranslation
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.layogtima.drums.Desk
import com.layogtima.drums.DrumsApp
import com.layogtima.drums.Screen
import com.layogtima.drums.book.CLICK
import com.layogtima.drums.kit.KitMotion
import com.layogtima.drums.kit.KitPainting
import com.layogtima.drums.kit.Piece
import com.layogtima.drums.kit.Stage
import com.layogtima.drums.sound.Cues
import com.layogtima.drums.sound.Voice
import com.layogtima.drums.sound.shown
import com.layogtima.drums.sound.voices
import kotlin.math.max
import kotlin.math.min
import kotlinx.coroutines.flow.first

/** Room under the painting for the hi-hat pedal's name, in the painting's own pixels. */
private const val FOOT = 30f
private const val SHAPE = 1084f / (742f + FOOT)

/** The same, rearranged for a phone held upright. */
private const val TALL_W = 797f
private const val TALL_H = 884f + FOOT

/** What the upright kit leaves for its row of tools and a line of music. */
private val OVER = 170.dp

/** The kit, with the music you were on over it when there is room. [low] is a phone on its side: the kit alone. */
@Composable
fun KitScreen(desk: Desk, drums: DrumsApp, head: Playhead, low: Boolean, say: (String) -> Unit, modifier: Modifier = Modifier) {
    val practice = drums.practice
    BoxWithConstraints(
        modifier.windowInsetsPadding(
            WindowInsets.safeDrawing.only(if (low) WindowInsetsSides.Vertical + WindowInsetsSides.Start else WindowInsetsSides.Top + WindowInsetsSides.Horizontal),
        ),
    ) {
        // The music goes over the kit only if a few lines of it fit there.
        val alone = low || maxHeight < maxWidth / SHAPE + 190.dp
        // Held upright, the kit stands taller and closer together, so every drum is bigger. The music keeps a line or two,
        // and on a shorter phone the kit gives way a little, for as long as that still beats the wide one.
        val tall = min((maxWidth / TALL_W).value, ((maxHeight - OVER) / TALL_H).value)
        val upright = !alone && tall > (maxWidth / 1084f).value * 1.1f
        Column(Modifier.fillMaxSize()) {
            if (!alone) {
                Column(
                    Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .fadeEnds()
                        .verticalScroll(rememberScrollState())
                        .padding(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 32.dp),
                    Arrangement.Center,
                ) { if (desk.stand.id != CLICK) Music(desk.stand, desk, head) }
            }
            FlowRow(
                Modifier.fillMaxWidth().padding(horizontal = 14.dp),
                Arrangement.SpaceBetween,
            ) {
                KitPicker(desk, drums)
                Row(Modifier.offset(x = 8.dp)) {
                    Listen(drums, say)
                    Tool("Light show", { practice.go(Screen.Lights) }) { Icon(Ico.Lights) }
                    Tool("Full screen: just the kit", { practice.setFull(true) }) { Icon(Ico.Wide) }
                }
            }
            Kit(
                desk,
                drums,
                head,
                when {
                    alone -> Modifier.weight(1f).fillMaxWidth()
                    upright -> Modifier.fillMaxWidth().height((tall * TALL_H).dp)
                    else -> Modifier.fillMaxWidth().aspectRatio(SHAPE)
                }.padding(horizontal = 4.dp),
                upright,
            )
        }
    }
}

/** Just the kit, on its side, as big as it goes. */
@Composable
fun JustTheKit(desk: Desk, drums: DrumsApp, head: Playhead, playing: Boolean, say: (String) -> Unit) {
    val activity = LocalActivity.current
    DisposableEffect(Unit) {
        val before = activity?.requestedOrientation ?: ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        onDispose { activity?.requestedOrientation = before }
    }
    Box(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.displayCutout)) {
        Kit(desk, drums, head, Modifier.fillMaxSize().padding(vertical = 8.dp))
        Row(Modifier.align(Alignment.TopEnd).padding(4.dp)) {
            Tool(if (playing) "Stop" else "Play", { if (!drums.practice.toggle()) say("This phone won’t play sound just now.") }, color = Ink.Dim) {
                Icon(if (playing) Ico.Stop else Ico.Play)
            }
            Tool("Leave full screen", { drums.practice.setFull(false) }, color = Ink.Dim) { Icon(Ico.Narrow) }
        }
    }
}

/** The painted kit: it plays, and it answers whatever else is playing. [stands] picks the upright arrangement; left out, the space decides. */
@Composable
private fun Kit(desk: Desk, drums: DrumsApp, head: Playhead, modifier: Modifier, stands: Boolean? = null) {
    val painting by produceState<KitPainting?>(null) { value = drums.painting.await() }
    val motion = remember { KitMotion(drums.shapes) }
    motion.still = rememberCalm()
    LifecycleStartEffect(Unit) {
        drums.stage.add(motion)
        drums.player.hold("kit", true)
        onStopOrDispose {
            drums.stage.remove(motion)
            drums.player.hold("kit", false)
        }
    }

    // It is drawn again only while something moves, and a sleeping kit wakes when it is struck.
    var frame by remember { mutableLongStateOf(0L) }
    var woken by remember { mutableLongStateOf(0L) }
    val now by rememberUpdatedState(desk)
    LifecycleStartEffect(motion) {
        val waker = Stage.Picture { _, _ -> woken++ }
        drums.stage.add(waker)
        onStopOrDispose { drums.stage.remove(waker) }
    }
    LaunchedEffect(motion, painting) {
        if (painting == null) return@LaunchedEffect
        val cues = Cues()
        while (true) {
            var moving = true
            while (moving || !head.beat.isNaN()) {
                val t = withFrameNanos { it }
                cues.reached(head.beat, now.timeline, onBeat = {}) { note ->
                    if (now.saved.demo) for (v in note.voices) motion.struck(v, note.shown)
                }
                motion.pedalOpen = drums.stage.pedalOpen.toDouble()
                moving = motion.step(t / 1e9)
                frame = t
            }
            val asleep = woken
            snapshotFlow { woken != asleep || !head.beat.isNaN() }.first { it }
        }
    }

    val face = LocalContext.current.let { remember { typeface(it, 800) } }
    val density = LocalDensity.current
    val touch = LocalHapticFeedback.current
    BoxWithConstraints(modifier) {
        val w = constraints.maxWidth.toFloat()
        val h = constraints.maxHeight.toFloat()
        val upright = stands ?: (w < h)
        val shown = drums.shapes.frame(upright)
        val scale = min(w / shown.w, h / (shown.h + FOOT))
        val left = (w - shown.w * scale) / 2 - shown.x * scale
        val top = (h - (shown.h + FOOT) * scale) / 2 - shown.y * scale
        val one = density.density
        // Names grow with the phone's text size until they would run into each other. On a very small kit there are none.
        val names = if (shown.w * scale / one >= 300) min(with(density) { 12.sp.toPx() } / scale, 40f) else 0f

        fun strike(piece: Piece, vel: Float, bell: Boolean) {
            val voice = when {
                piece.kind == Piece.Kind.pedal -> Voice.kick
                piece.kind == Piece.Kind.hat -> if (motion.hatOpen) Voice.hatO else Voice.hatC
                bell -> Voice.rideBell
                else -> piece.voice ?: return
            }
            drums.stage.play(voice, vel)
            if (now.saved.feel) touch.performHapticFeedback(HapticFeedbackType.VirtualKey)
        }

        fun foot(down: Boolean) {
            if (motion.foot(down)) drums.stage.play(Voice.hatPedal, 0.8f) else woken++
        }

        Spacer(
            Modifier
                .fillMaxSize()
                .drawBehind {
                    if (frame < 0) return@drawBehind
                    val p = painting ?: return@drawBehind
                    drawIntoCanvas {
                        it.nativeCanvas.withTranslation(left, top) {
                            scale(scale, scale)
                            p.draw(this, motion, one / scale, names, face, upright)
                        }
                    }
                }
                .pointerInput(scale, left, top) {
                    val feet = HashSet<PointerId>()
                    try {
                        awaitPointerEventScope {
                            while (true) {
                                for (change in awaitPointerEvent().changes) {
                                    if (change.changedToDown()) {
                                        val at = (change.position - Offset(left, top)) / scale
                                        val hit = drums.shapes.pick(at.x, at.y, 8 * one / scale, upright) ?: continue
                                        change.consume()
                                        if (hit.piece.kind == Piece.Kind.hatpedal) {
                                            feet += change.id
                                            foot(down = true)
                                        } else {
                                            strike(hit.piece, hit.vel, hit.bell)
                                        }
                                    } else if (change.changedToUp() && feet.remove(change.id)) {
                                        foot(down = false)
                                    }
                                }
                            }
                        }
                    } finally {
                        // The gesture was taken away (a turn of the phone): the foot comes off the pedal.
                        repeat(feet.size) { motion.foot(down = false) }
                    }
                },
        )
        // For a screen reader each drum is a button, lying over its picture. A finger never meets these.
        for (p in drums.shapes.pieces) {
            val name = p.name ?: continue
            val by = drums.shapes.move(p.id, upright)?.by
            val x = p.x + (by?.get(0) ?: 0f)
            val y = p.y + (by?.get(1) ?: 0f)
            val rx = max(p.rx, max(p.r, p.w / 2)) * scale
            val ry = max(max(p.ry, max(p.r, p.h / 2)) * scale, 24 * one)
            with(density) {
                Box(
                    Modifier
                        .offset((left + x * scale - rx).toDp(), (top + y * scale - ry).toDp())
                        .size((rx * 2).toDp(), (ry * 2).toDp())
                        .semantics {
                            contentDescription = name
                            role = Role.Button
                            onClick("Play") {
                                if (p.kind == Piece.Kind.hatpedal) drums.stage.play(Voice.hatPedal, 0.8f) else strike(p, 0.88f, false)
                                true
                            }
                        },
                )
            }
        }
    }
}

/** Lets the pictures hear your real drums. Off until it is asked for, and off again when you leave. */
@Composable
fun Listen(drums: DrumsApp, say: (String) -> Unit) {
    val on by drums.ear.on.collectAsStateWithLifecycle()
    val ask = rememberMicrophone(drums, say)
    Tool(
        if (on) "Stop listening to your drums" else "Listen to your drums",
        { if (on) drums.ear.stop() else ask() },
        state = if (on) "on" else "off",
        color = if (on) Ink.Yellow else Ink.Dim,
    ) { Icon(Ico.Mic) }
}
