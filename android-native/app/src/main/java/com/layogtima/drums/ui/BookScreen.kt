package com.layogtima.drums.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.layogtima.drums.Desk
import com.layogtima.drums.Practice
import com.layogtima.drums.Screen
import com.layogtima.drums.book.Block
import com.layogtima.drums.book.Box as SideBox
import com.layogtima.drums.book.CLICK
import com.layogtima.drums.book.ENDLESS
import com.layogtima.drums.book.Exercise
import com.layogtima.drums.book.PARTS
import com.layogtima.drums.store.Saved

private val EDGE = 20.dp

/** The book: the cover, the parts as a menu, and every exercise with how hard it is and how far you have got. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun BookScreen(desk: Desk, practice: Practice, modifier: Modifier = Modifier, onOpen: (String) -> Unit) {
    val saved = desk.saved
    val sections = remember(desk.book, saved.part) {
        desk.book.sections.filter { saved.part == "all" || it.part == saved.part }
    }
    val list = rememberLazyListState()
    val stuck by remember { derivedStateOf { list.firstVisibleItemIndex >= 1 } }
    val safe = WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal).asPaddingValues()
    val side = EDGE + safe.calculateStartPadding(LocalLayoutDirection.current)

    LazyColumn(modifier.padding(top = safe.calculateTopPadding()).fadeEnds(), list, contentPadding = PaddingValues(bottom = 48.dp)) {
        item(key = "cover", contentType = "cover") {
            Column(Modifier.padding(start = side, end = EDGE, top = 24.dp, bottom = 20.dp)) {
                Cover(Modifier.width(180.dp).aspectRatio(4f / 3f))
                Text("Hit things.\nOn time.", Modifier.padding(top = 32.dp).semantics { heading() }, style = Type.cover.inherit())
                Text("A drum kit practice room", Modifier.padding(top = 12.dp), color = Ink.Yellow, style = Type.menu.inherit())
            }
        }
        stickyHeader(key = "parts", contentType = "parts") {
            Parts(saved.part, stuck, side, practice::choosePart)
        }
        item(key = "solo", contentType = "solo") {
            Column(Modifier.padding(start = side - 8.dp, end = EDGE - 8.dp, top = 10.dp)) {
                Solo("Just the click", "A metronome, and nothing else", saved.last == CLICK) { onOpen(CLICK) }
                Solo("Endless", "Four new bars at a time, for as long as you play", saved.last == ENDLESS) { onOpen(ENDLESS) }
                Solo("Light show", "Everything you play, as a moving picture", false) { practice.go(Screen.Lights) }
                Solo("Your log", "What you’ve played, and for how long", false) { practice.go(Screen.Log) }
                Solo("About", "Who it’s for, who made it, and what’s yours to copy", false) { practice.go(Screen.About) }
            }
        }
        for (section in sections) {
            item(key = section.title, contentType = "intro") {
                Column(Modifier.padding(start = side, end = EDGE, top = 30.dp, bottom = 8.dp)) {
                    Text(section.title, Modifier.semantics { heading() }, style = Type.title.inherit())
                    Words(section.intro, Modifier.padding(top = 8.dp).widthIn(max = 560.dp), color = Ink.Dim)
                }
            }
            items(
                section.items,
                key = { (it as? Exercise)?.id ?: "box ${(it as SideBox).blocks.first().text}" },
                contentType = { if (it is Exercise) "row" else "box" },
            ) { item ->
                when (item) {
                    is Exercise -> ExerciseRow(item, saved, Modifier.padding(start = side - 8.dp, end = EDGE - 8.dp)) { onOpen(item.id) }
                    is SideBox -> SideBlocks(item, Modifier.padding(start = side, end = EDGE, top = 24.dp))
                }
            }
        }
    }
}

@Composable
private fun Parts(chosen: String, stuck: Boolean, side: Dp, choose: (String) -> Unit) {
    // Once it sticks it needs something behind it, down to a soft edge the list slides under.
    val behind = if (stuck) Brush.verticalGradient(0f to Ink.Deep, 0.8f to Ink.Deep, 1f to Color.Transparent) else null
    Row(
        Modifier
            .fillMaxWidth()
            .then(if (behind != null) Modifier.background(behind) else Modifier)
            .padding(bottom = 10.dp)
            .horizontalScroll(rememberScrollState())
            .padding(start = side - 10.dp, end = EDGE)
            .selectableGroup(),
    ) {
        for ((id, name) in PARTS) {
            val on = id == chosen
            Box(
                Modifier
                    .heightIn(min = FINGER)
                    .clip(RoundedCornerShape(12.dp))
                    .selectable(on, role = Role.Tab) { choose(id) }
                    .padding(horizontal = 10.dp),
                contentAlignment = Alignment.Center,
            ) { Text(name, Modifier.brushed(on), color = if (on) Ink.White else Ink.Quiet, style = Type.menu.inherit(), maxLines = 1) }
        }
    }
}

/** The rows that are not exercises. */
@Composable
private fun Solo(name: String, what: String, here: Boolean, onClick: () -> Unit) {
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable(onClick = onClick).heightIn(min = 52.dp).padding(8.dp),
    ) {
        Text(name, color = if (here) Ink.Yellow else Ink.White, style = Type.row.inherit())
        Text(what, color = Ink.Dim, style = Type.small.inherit())
    }
}

@Composable
private fun ExerciseRow(ex: Exercise, saved: Saved, modifier: Modifier, onClick: () -> Unit) {
    val here = saved.last == ex.id
    val done = ex.tempos.map { saved.isCleared(ex.id, it) }
    val aloud = "${ex.id}, ${ex.title}. Level ${ex.level} of 3. ${done.count { it }} of ${done.size} tempos done." +
        if (here) " Open on the page." else ""
    // The number's column grows with the phone's text size, so the titles stay lined up.
    val idWidth = with(LocalDensity.current) { 44.sp.toDp() }
    Row(
        modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .clearAndSetSemantics {
                contentDescription = aloud
                onClick {
                    onClick()
                    true
                }
            }
            .heightIn(min = 52.dp)
            .padding(horizontal = 8.dp, vertical = 8.dp),
        Arrangement.spacedBy(10.dp),
        Alignment.CenterVertically,
    ) {
        Text(ex.id, Modifier.widthIn(min = idWidth), color = Ink.Coral, style = Type.menu.inherit())
        Text(ex.title, Modifier.weight(1f), color = if (here) Ink.Yellow else Ink.White, style = Type.row.inherit())
        Level(ex.level)
        Pips(done)
    }
}

/** The booklet's side boxes: too easy, finished, play along and so on. */
@Composable
private fun SideBlocks(box: SideBox, modifier: Modifier) {
    Column(modifier.widthIn(max = 560.dp), Arrangement.spacedBy(8.dp)) {
        box.blocks.forEachIndexed { i, b ->
            when (b.type) {
                "heading" -> Text(
                    b.text,
                    Modifier.padding(top = if (i == 0) 0.dp else 14.dp).semantics { heading() },
                    color = Ink.Coral,
                    style = Type.row.inherit(),
                )
                "text" -> Words(b.text, color = Ink.Dim)
                "steps", "list" -> b.items.forEachIndexed { n, item ->
                    Row(Modifier.semantics(mergeDescendants = true) {}, Arrangement.spacedBy(10.dp)) {
                        Text(if (b.type == "steps") "${n + 1}" else "–", color = Ink.Yellow, style = Type.menu.inherit())
                        Words(item, color = Ink.Dim)
                    }
                }
                "grid" -> StepGrid(b)
            }
        }
    }
}

/** A drum machine's row of steps: lit squares, and the count over them. */
@Composable
private fun StepGrid(block: Block) {
    Column(Modifier.padding(top = 4.dp), Arrangement.spacedBy(2.dp)) {
        for (row in block.rows) {
            val lit = row.steps.withIndex().filter { it.value == "●" }.map { it.index + 1 }
            val words = row.steps.any { it.isNotEmpty() && it != "●" }
            Row(
                Modifier.clearAndSetSemantics {
                    if (!words) contentDescription = "${row.label}: steps ${lit.joinToString(", ")}"
                },
                Arrangement.spacedBy(2.dp),
                Alignment.CenterVertically,
            ) {
                Text(row.label, Modifier.width(28.dp), color = Ink.Coral, style = Type.small.inherit(), maxLines = 1)
                for (step in row.steps) {
                    if (words) {
                        Text(step, Modifier.weight(1f), color = Ink.Dim, textAlign = TextAlign.Center, style = Type.small.inherit(), maxLines = 1)
                    } else {
                        Spacer(
                            Modifier
                                .weight(1f)
                                .aspectRatio(0.8f)
                                .background(if (step.isEmpty()) Ink.Plum.copy(alpha = 0.45f) else Ink.Yellow, RoundedCornerShape(3.dp)),
                        )
                    }
                }
            }
        }
    }
}
