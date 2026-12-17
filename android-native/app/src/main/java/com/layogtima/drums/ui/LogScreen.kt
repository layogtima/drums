package com.layogtima.drums.ui

import android.Manifest
import android.content.Context
import android.os.Build
import android.text.format.DateFormat
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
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
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimePicker
import androidx.compose.material3.TimePickerDialog
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import com.layogtima.drums.Desk
import com.layogtima.drums.Practice
import com.layogtima.drums.phone.Reminder
import com.layogtima.drums.store.day
import com.layogtima.drums.store.minutesThisWeek
import com.layogtima.drums.store.streak
import java.time.LocalTime
import java.time.format.DateTimeFormatter

/** What was played, a day at a time, and three numbers that sum it up. */
@Composable
fun LogScreen(
    desk: Desk,
    practice: Practice,
    back: () -> Unit,
    open: (String) -> Unit,
    say: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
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
        item { Remind(desk.saved.remindAt, practice::remindAt, say, Modifier.padding(start = 16.dp, end = 12.dp, top = 12.dp)) }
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
        item { Text("This log stays on this phone, and in your own backup if you have one.", edge.padding(top = 32.dp), color = Ink.Dim, style = Type.small.inherit()) }
    }
}

@Composable
private fun Tally(n: Int, one: String, many: String, modifier: Modifier) {
    Column(modifier.semantics(mergeDescendants = true) {}) {
        Text("$n", color = Ink.Yellow, style = Type.number.inherit())
        Text(if (n == 1) one else many, color = Ink.Dim, style = Type.small.inherit())
    }
}

/** A nudge a day, at a time of your choosing: the switch, and then the time beside it. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Remind(at: Int?, set: (Int?) -> Unit, say: (String) -> Unit, modifier: Modifier) {
    val context = LocalContext.current
    var picking by rememberSaveable { mutableStateOf(false) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { yes ->
        if (yes) picking = true else say("Reminders need notifications. You can allow them in the phone’s settings.")
    }
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        Switch("Remind me", at != null, { on ->
            when {
                !on -> set(null)
                Reminder.allowed(context) -> picking = true
                Build.VERSION.SDK_INT >= 33 -> ask.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }, "Remind me to practise")
        AnimatedVisibility(at != null, enter = fadeIn(), exit = fadeOut()) {
            val clock = clock(context, at ?: 0)
            Tool("Every day at $clock. Change the time", { picking = true }, color = Ink.Yellow) {
                Text("every day at $clock", style = Type.menu.inherit())
            }
        }
    }
    if (!picking) return
    val start = at ?: (19 * 60)
    val time = rememberTimePickerState(start / 60, start % 60, DateFormat.is24HourFormat(context))
    TimePickerDialog(
        onDismissRequest = { picking = false },
        title = { Text("When do you like to play?", Modifier.padding(bottom = 16.dp), style = Type.row.inherit()) },
        confirmButton = {
            TextButton({
                picking = false
                set(time.hour * 60 + time.minute)
                say("If you haven’t played by ${clock(context, time.hour * 60 + time.minute)}, you’ll hear about it.")
            }) { Text("Remind me") }
        },
        dismissButton = { TextButton({ picking = false }) { Text("Never mind") } },
    ) { TimePicker(time) }
}

private fun clock(context: Context, minutes: Int): String {
    val pattern = if (DateFormat.is24HourFormat(context)) "HH:mm" else "h:mm a"
    return LocalTime.of(minutes / 60, minutes % 60).format(DateTimeFormatter.ofPattern(pattern))
}
