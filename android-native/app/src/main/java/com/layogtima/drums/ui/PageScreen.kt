package com.layogtima.drums.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import com.layogtima.drums.Desk
import com.layogtima.drums.Practice
import com.layogtima.drums.book.CLICK
import com.layogtima.drums.book.ENDLESS
import com.layogtima.drums.book.Exercise
import com.layogtima.drums.book.spoken
import com.layogtima.drums.music.Follow
import com.layogtima.drums.music.MusicLine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch

/** The page: one exercise at a time, and a swipe to the one beside it. The click and Endless have no neighbours. */
@Composable
fun PageScreen(desk: Desk, practice: Practice, head: Playhead, full: Boolean, say: (String) -> Unit, modifier: Modifier = Modifier) {
    if (desk.index < 0) {
        Box(modifier) { Sheet(desk.stand, desk, practice, head, full, say, null, null) }
        return
    }
    val exercises = desk.book.exercises
    val pager = rememberPagerState(desk.index) { exercises.size }
    val scope = rememberCoroutineScope()
    val turn: (Int) -> Unit = { to -> scope.launch { pager.animateScrollToPage(to) } }
    val index by rememberUpdatedState(desk.index)

    // The book can change the page, and so can a swipe.
    LaunchedEffect(desk.index) { if (pager.settledPage != desk.index) pager.scrollToPage(desk.index) }
    LaunchedEffect(pager) {
        snapshotFlow { pager.settledPage }.drop(1).collect { if (it != index) practice.pick(exercises[it].id) }
    }

    HorizontalPager(pager, modifier, key = { exercises[it].id }) { at ->
        Sheet(
            exercises[at],
            desk,
            practice,
            head,
            full,
            say,
            onPrev = { turn(at - 1) }.takeIf { at > 0 },
            onNext = { turn(at + 1) }.takeIf { at < exercises.lastIndex },
        )
    }
}

/** One exercise: its words and controls over its music; or, [full], the music and nothing else. */
@Composable
private fun Sheet(
    ex: Exercise,
    desk: Desk,
    practice: Practice,
    head: Playhead,
    full: Boolean,
    say: (String) -> Unit,
    onPrev: (() -> Unit)?,
    onNext: (() -> Unit)?,
) {
    if (full) {
        JustTheNotes(ex, desk, practice, head, say)
        return
    }
    Column(
        Modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))
            .imePadding()
            .fadeEnds()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp)
            .padding(top = 12.dp, bottom = 40.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(Modifier.widthIn(max = 880.dp)) {
            val turn = desk.turn.takeIf { ex.id == ENDLESS }
            Header(ex, turn?.now?.chapter ?: ex.title, onPrev, onNext)
            ex.hist?.let { Words(it, Modifier.padding(top = 10.dp).widthIn(max = 600.dp), color = Ink.Dim) }
            (turn?.now?.line ?: ex.note)?.let { Words("<b>$it</b>", Modifier.padding(top = 10.dp).widthIn(max = 600.dp)) }
            if (ex.id == CLICK) BeatsInABar(desk.timeline.countIn.toInt(), practice::setBeats)
            Controls(ex, desk, practice, say)
            Music(ex, desk, head, Modifier.padding(top = 14.dp))
            ex.twist?.let { Words("<b>Twist.</b> $it", Modifier.padding(top = 18.dp).widthIn(max = 600.dp), color = Ink.Dim) }
        }
    }
}

/**
 * Two things, kept apart: how fast, and whether that tempo is done; then, on the right and over the music, what you
 * can do with the music. On a narrow page the second drops to a line of its own.
 */
@Composable
private fun Controls(ex: Exercise, desk: Desk, practice: Practice, say: (String) -> Unit) {
    val note = desk.saved.notes[ex.id].orEmpty()
    val bpm = desk.bpm(ex)
    val inBook = ex.parts.any { it.systems.isNotEmpty() } && ex.id != ENDLESS
    var writing by rememberSaveable(ex.id) { mutableStateOf(note.isNotEmpty()) }
    // Opened by hand just now: the keyboard is wanted, and Back puts it away. One with a note in it stays open.
    var opened by remember(ex.id) { mutableStateOf(false) }
    BackHandler(opened && desk.stand.id == ex.id) {
        opened = false
        writing = note.isNotEmpty()
    }

    FlowRow(Modifier.fillMaxWidth().padding(top = 8.dp), Arrangement.SpaceBetween) {
        // The first number lines up with the words over it; its ring may lean out a little.
        FlowRow(Modifier.offset(x = (-12).dp), verticalArrangement = Arrangement.Center) {
            Tempos(ex, bpm, desk, practice::setBpm)
            if (inBook) Done(ex, bpm, desk, practice, say)
        }
        if (ex.id != CLICK) {
            Row(Modifier.weight(1f).offset(x = 14.dp), Arrangement.End) {
                if (inBook) {
                    Tool(
                        "Note to self",
                        onClick = {
                            writing = !writing
                            opened = writing
                        },
                        state = if (writing) "open" else "closed",
                        color = if (writing) Ink.Yellow else Ink.Dim,
                    ) { Icon(Ico.Pencil) }
                }
                val line = desk.saved.line
                Tool(
                    "The line that follows the music",
                    onClick = { practice.setLine(!line) },
                    state = if (line) "on" else "off",
                    color = if (line) Ink.White else Ink.White.copy(alpha = 0.4f),
                ) { Icon(Ico.Line) }
                Tool("Full screen: just the notes", onClick = { practice.setFull(true) }) { Icon(Ico.Wide) }
            }
        }
    }
    AnimatedVisibility(writing && inBook, enter = expandVertically() + fadeIn(), exit = shrinkVertically() + fadeOut()) {
        Note(note, focus = opened) { practice.setNote(ex.id, it) }
    }
}

/** The lines of an exercise, the one being played kept in view. Endless has the next phrase waiting faintly under this one. */
@Composable
private fun Music(ex: Exercise, desk: Desk, head: Playhead, modifier: Modifier = Modifier) {
    val turn = desk.turn.takeIf { ex.id == ENDLESS }
    Column(modifier, Arrangement.spacedBy(16.dp)) {
        var before = 0
        for (part in ex.parts) {
            for (system in part.systems) {
                val first = before + system.bars[0].index
                val playing = desk.stand.id == ex.id
                val follow = remember(system, desk.timeline, playing) {
                    if (playing) Follow(desk.timeline, head, first, system.bars.size) else null
                }
                val view = remember { BringIntoViewRequester() }
                val here by remember(follow) { derivedStateOf { follow?.beat() != null } }
                LaunchedEffect(here) { if (here) view.bringIntoView() }
                MusicLine(
                    system,
                    remember(system) { spoken(part, system) },
                    Modifier.bringIntoViewRequester(view),
                    follow.takeIf { desk.saved.line },
                )
            }
            before += part.bars.size
        }
        if (turn != null) {
            Text("Next: ${turn.next.chapter}", Modifier.padding(top = 6.dp), color = Ink.Dim, style = Type.menu.inherit())
            val part = turn.next.exercise.parts[0]
            for (system in part.systems) MusicLine(system, remember(system) { spoken(part, system) }, Modifier.alpha(0.4f))
        }
    }
}

/** The music, as big as the screen allows. A tap on it plays and stops; Back, or the corner, brings the rest back. */
@Composable
private fun JustTheNotes(ex: Exercise, desk: Desk, practice: Practice, head: Playhead, say: (String) -> Unit) {
    BoxWithConstraints(
        Modifier
            .fillMaxSize()
            .clickable(null, null, onClickLabel = "Play or stop") { if (!practice.toggle()) say("This phone won’t play sound just now.") }
            .windowInsetsPadding(WindowInsets.displayCutout),
    ) {
        val systems = ex.parts.flatMap { it.systems } + desk.turn?.takeIf { ex.id == ENDLESS }?.next?.exercise?.parts?.get(0)?.systems.orEmpty()
        val w = maxWidth - 32.dp
        val h = maxHeight - 32.dp
        // All of it at once if that leaves it readable; otherwise as wide as two lines allow, and it scrolls along.
        val perWidth = systems.sumOf { (it.height / it.width).toDouble() }.toFloat()
        val gaps = 16.dp * systems.size
        val whole = (h - gaps) / perWidth
        val pair = (h - 32.dp) / (2 * systems.maxOf { it.height / it.width })
        val width = when {
            whole >= w -> w
            whole >= w * 0.62f -> whole
            else -> minOf(w, maxOf(whole, pair))
        }
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).heightIn(min = maxHeight).padding(16.dp),
            Arrangement.Center,
            Alignment.CenterHorizontally,
        ) { Music(ex, desk, head, Modifier.width(width)) }
        Box(Modifier.align(Alignment.TopEnd).padding(4.dp)) {
            Tool("Leave full screen", { practice.setFull(false) }, color = Ink.Quiet) { Icon(Ico.Narrow) }
        }
    }
}

@Composable
private fun BeatsInABar(chosen: Int, choose: (Int) -> Unit) {
    Text("Beats in a bar", Modifier.padding(top = 18.dp), color = Ink.Dim)
    FlowRow(Modifier.offset(x = (-12).dp).selectableGroup()) {
        for (n in 2..7) {
            Box(
                Modifier.size(FINGER).clip(CircleShape).selectable(n == chosen, role = Role.RadioButton) { choose(n) },
                contentAlignment = Alignment.Center,
            ) {
                Text("$n", Modifier.brushed(n == chosen), color = if (n == chosen) Ink.White else Ink.Quiet, style = Type.tempo.inherit())
            }
        }
    }
}

@Composable
private fun Header(ex: Exercise, title: String, onPrev: (() -> Unit)?, onNext: (() -> Unit)?) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, Modifier.semantics { heading() }, style = Type.title.inherit())
            Row(
                Modifier.padding(top = 4.dp).semantics(mergeDescendants = true) {},
                Arrangement.spacedBy(10.dp),
                Alignment.CenterVertically,
            ) {
                if (ex.id == ENDLESS) {
                    Text("Endless", color = Ink.Coral, style = Type.menu.inherit())
                } else if (ex.id != CLICK) {
                    Text(ex.id, color = Ink.Coral, style = Type.menu.inherit())
                    Level(ex.level, Modifier.semantics { contentDescription = "Level ${ex.level} of 3" })
                }
                ex.`when`?.let { Words(it, color = Ink.Dim, style = Type.small) }
            }
        }
        if (onPrev != null || onNext != null) {
            Tool("Previous exercise", onPrev ?: {}, enabled = onPrev != null) { Icon(Ico.Back) }
            Tool("Next exercise", onNext ?: {}, enabled = onNext != null) { Icon(Ico.Next) }
        }
    }
}

@Composable
private fun Tempos(ex: Exercise, bpm: Int, desk: Desk, choose: (Int) -> Unit) {
    Row(Modifier.selectableGroup()) {
        for (t in ex.tempos) {
            val on = t == bpm
            val done = desk.saved.isCleared(ex.id, t)
            Box(
                Modifier
                    .heightIn(min = FINGER)
                    .widthIn(min = FINGER)
                    .clip(CircleShape)
                    .selectable(on, role = Role.RadioButton) { choose(t) }
                    .semantics {
                        contentDescription = "$t beats a minute"
                        if (done) stateDescription = if (on) "chosen, done" else "done"
                    }
                    .padding(vertical = 4.dp)
                    .circled(done, strong = on)
                    .padding(horizontal = 8.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    "$t",
                    Modifier.brushed(on && !done),
                    color = if (done) Ink.Yellow else if (on) Ink.White else Ink.Quiet,
                    style = Type.tempo.inherit(),
                )
            }
        }
    }
}

/** You are the judge: when a tempo sounds right to you, say so, and it is circled. */
@Composable
private fun Done(ex: Exercise, bpm: Int, desk: Desk, practice: Practice, say: (String) -> Unit) {
    val done = desk.saved.isCleared(ex.id, bpm)
    val touch = LocalHapticFeedback.current
    Tool(
        if (done) "$bpm is done. Undo" else "Mark $bpm done",
        onClick = {
            practice.toggleCleared(ex.id, bpm)
            if (!done) {
                touch.performHapticFeedback(HapticFeedbackType.Confirm)
                val next = ex.tempos.firstOrNull { it > bpm }
                say(if (next != null) "$bpm is circled. Ready for $next?" else "$bpm is circled. That’s the top of this ladder.")
            }
        },
        color = if (done) Ink.Yellow else Ink.Dim,
    ) {
        Icon(Ico.Tick)
        Text("Done", style = Type.menu.inherit())
    }
}

@Composable
private fun Note(saved: String, focus: Boolean, save: (String) -> Unit) {
    // Typed into its own copy, so saving can never fight the keyboard.
    var text by rememberSaveable { mutableStateOf(saved) }
    val here = remember { FocusRequester() }
    LaunchedEffect(Unit) { if (focus) here.requestFocus() }
    TextField(
        text,
        onValueChange = {
            text = it
            save(it)
        },
        Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 8.dp).focusRequester(here),
        textStyle = Type.body.inherit(),
        label = { Text("Note to self") },
        placeholder = { Text("What did your teacher say? What will you try tomorrow?") },
        minLines = 2,
        colors = TextFieldDefaults.colors(
            focusedContainerColor = Color.Transparent,
            unfocusedContainerColor = Color.Transparent,
            focusedIndicatorColor = Ink.Yellow,
            unfocusedIndicatorColor = Ink.Faint,
            focusedLabelColor = Ink.Yellow,
            unfocusedLabelColor = Ink.Dim,
            focusedPlaceholderColor = Ink.Quiet,
            unfocusedPlaceholderColor = Ink.Quiet,
            cursorColor = Ink.Yellow,
        ),
    )
}
