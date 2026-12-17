package com.layogtima.drums.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.layogtima.drums.Desk
import com.layogtima.drums.DrumsApp

/** What the kit sounds like now. Pressing it opens every kit there is; a drum machine also has other takes to shuffle to. */
@Composable
fun KitPicker(desk: Desk, drums: DrumsApp) {
    val id = desk.saved.kit
    val machine = drums.machines.find(id)
    val name = machine?.model ?: (drums.kits.find { it.id == id } ?: drums.kits.first()).name
    val fetching by drums.practice.fetching.collectAsStateWithLifecycle()
    var open by rememberSaveable { mutableStateOf(false) }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Tool("The kit’s sound: ${machine?.name ?: name}. Change it", { open = true }, color = Ink.White) {
            Text(if (fetching) "Fetching…" else name, Modifier.brushed(!fetching), style = Type.menu.inherit(), maxLines = 1)
            Icon(Ico.Down, size = 14.dp, color = Ink.Dim)
        }
        if (machine?.hasOthers == true) {
            Tool("Other recordings of the same machine", drums.practice::shuffleKit) { Icon(Ico.Shuffle) }
        }
    }
    if (open) AllKits(desk, drums, name, fetching) { open = false }
}

/** Every kit, by maker. It stays open while you try them, and leaves the painted kit in view. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AllKits(desk: Desk, drums: DrumsApp, name: String, fetching: Boolean, close: () -> Unit) {
    val makers = remember { drums.machines.all.groupBy { it.maker }.toList() }
    val here = desk.saved.kit
    val at = makers.indexOfFirst { (_, list) -> list.any { it.id == here } }
    ModalBottomSheet(close, containerColor = Ink.Panel, contentColor = Ink.White, scrimColor = Color.Transparent) {
        LazyColumn(state = rememberLazyListState(if (at < 0) 0 else at + 1)) {
            item {
                Column(Modifier.padding(horizontal = 20.dp)) {
                    Text(if (fetching) "Fetching the $name…" else "Pick a kit.", Modifier.semantics { heading() }, style = Type.title.inherit())
                    Text(
                        "These two are always here. The drum machines are fetched the first time you pick one, then kept.",
                        Modifier.padding(top = 6.dp),
                        color = Ink.Dim,
                        style = Type.small.inherit(),
                    )
                    FlowRow(Modifier.padding(top = 4.dp).offset(x = (-4).dp), Arrangement.spacedBy(10.dp)) {
                        for (kit in drums.kits) Switch(kit.name, kit.id == here, { drums.practice.setKit(kit.id) }, role = Role.RadioButton)
                    }
                }
            }
            items(makers, key = { it.first }) { (maker, machines) ->
                Column(Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 14.dp)) {
                    Text(maker, Modifier.semantics { heading() }, color = Ink.Coral, style = Type.small.inherit())
                    FlowRow(Modifier.offset(x = (-4).dp), Arrangement.spacedBy(10.dp)) {
                        for (m in machines) Switch(m.model, m.id == here, { drums.practice.setKit(m.id) }, m.name, Role.RadioButton)
                    }
                }
            }
            item { Text("From the Strudel project’s library.", Modifier.padding(20.dp), color = Ink.Quiet, style = Type.small.inherit()) }
        }
    }
}
