package com.layogtima.drums

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import com.layogtima.drums.book.Book
import com.layogtima.drums.book.Exercise
import com.layogtima.drums.store.Saved
import com.layogtima.drums.store.savedStore
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class Screen { Book, Page }

/** Everything a screen needs once the book has been read. */
data class Desk(val book: Book, val saved: Saved) {
    val index: Int = book.indexOf(saved.last).coerceAtLeast(0)

    fun bpm(ex: Exercise): Int = saved.bpm[ex.id] ?: if (ex.level < 3) 80 else 60
}

class Practice(app: Application, private val state: SavedStateHandle) : AndroidViewModel(app) {
    private val drums = app as DrumsApp
    private val _desk = MutableStateFlow<Desk?>(null)

    /** Null only for the moment it takes to read the book and what was saved. */
    val desk: StateFlow<Desk?> = _desk.asStateFlow()
    val screen: StateFlow<Screen> = state.getStateFlow("screen", Screen.Book)

    init {
        viewModelScope.launch { _desk.value = Desk(drums.book.await(), app.savedStore.data.first()) }
        // Written down as it changes, by a scope that outlives the screen, so the last change is never lost.
        drums.scope.launch {
            _desk.filterNotNull().drop(1).conflate().collect { desk -> app.savedStore.updateData { desk.saved } }
        }
    }

    fun go(to: Screen) {
        state["screen"] = to
    }

    private fun change(edit: (Saved) -> Saved) = _desk.update { it?.copy(saved = edit(it.saved)) }

    fun open(id: String) {
        pick(id)
        go(Screen.Page)
    }

    /** Put an exercise on the stand without leaving the screen you are on. */
    fun pick(id: String) = change { it.copy(last = id) }

    fun choosePart(part: String) = change { it.copy(part = part) }

    fun setBpm(id: String, bpm: Int) = change { it.copy(bpm = it.bpm + (id to bpm.coerceIn(30, 240))) }

    fun toggleCleared(id: String, bpm: Int) = change { it.toggleCleared(id, bpm) }

    fun setNote(id: String, text: String) = change { it.withNote(id, text) }
}
