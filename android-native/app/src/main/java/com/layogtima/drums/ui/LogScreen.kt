package com.layogtima.drums.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.layogtima.drums.Desk
import com.layogtima.drums.store.day
import com.layogtima.drums.store.minutesThisWeek
import com.layogtima.drums.store.streak
import java.time.format.DateTimeFormatter

/** What was played, a day at a time, and three numbers that sum it up. */
@Composable
fun LogScreen(desk: Desk, back: () -> Unit, open: (String) -> Unit, modifier: Modifier = Modifier) {
    val log = desk.saved.log
    val days = remember(log) { log.asReversed().groupBy { it.day() }.toList() }
    val date = remember { DateTimeFormatter.ofPattern("EEEE d MMMM") }
    val edge = Modifier.padding(horizontal = 20.dp)

    LazyColumn(
        modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal)).fadeEnds(),
        contentPadding = PaddingValues(top = 12.dp, bottom = 48.dp),
    ) {
        item {
            Row(Modifier.padding(start = 6.dp, end = 20.dp), verticalAlignment = Alignment.CenterVertically) {
                Tool("Back to the book", back) { Icon(Ico.Back) }
                Text("Receipts.", Modifier.semantics { heading() }, style = Type.title.inherit())
            }
            Row(edge.fillMaxWidth().padding(top = 16.dp), Arrangement.spacedBy(16.dp)) {
                Tally(streak(log), "day running", "days running", Modifier.weight(1f))
                Tally(minutesThisWeek(log), "minute this week", "minutes this week", Modifier.weight(1f))
                Tally(desk.saved.cleared.values.sumOf { it.size }, "tempo circled", "tempos circled", Modifier.weight(1f))
            }
        }
        if (days.isEmpty()) {
            item {
                Text(
                    "Nothing here yet. Play anything for more than a few seconds and it will be written down here.",
                    edge.padding(top = 28.dp),
                    color = Ink.Dim,
                )
            }
        }
        for ((day, entries) in days) {
            item { Text(date.format(day), edge.padding(top = 28.dp, bottom = 4.dp).semantics { heading() }, color = Ink.Coral, style = Type.row.inherit()) }
            items(entries) { e ->
                Column(
                    Modifier
                        .padding(horizontal = 12.dp)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .clickable { open(e.id) }
                        .heightIn(min = 56.dp)
                        .padding(8.dp),
                ) {
                    Text(e.title, style = Type.row.inherit())
                    val times = if (e.passes == 0) "" else if (e.passes == 1) ", once through" else ", ${e.passes} times through"
                    Text(
                        "${e.bpm} bpm, %d:%02d".format(e.seconds / 60, e.seconds % 60) + times,
                        color = Ink.Dim,
                        style = Type.small.inherit(),
                    )
                }
            }
        }
        item { Text("This log stays on this phone and goes nowhere else.", edge.padding(top = 32.dp), color = Ink.Dim, style = Type.small.inherit()) }
    }
}

@Composable
private fun Tally(n: Int, one: String, many: String, modifier: Modifier) {
    Column(modifier.semantics(mergeDescendants = true) {}) {
        Text("$n", color = Ink.Yellow, style = Type.number.inherit())
        Text(if (n == 1) one else many, color = Ink.Dim, style = Type.small.inherit())
    }
}
