package com.layogtima.drums

import android.app.Application
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import com.layogtima.drums.book.Book
import com.layogtima.drums.book.CLICK
import com.layogtima.drums.book.ENDLESS
import com.layogtima.drums.book.Endless
import com.layogtima.drums.book.Exercise
import com.layogtima.drums.book.Phrase
import com.layogtima.drums.book.Timeline
import com.layogtima.drums.book.justTheClick
import com.layogtima.drums.sound.Engine
import com.layogtima.drums.sound.Session
import com.layogtima.drums.store.LogEntry
import com.layogtima.drums.store.Saved
import com.layogtima.drums.store.savedStore
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class Screen { Book, Page, Log }

/** Endless as the page shows it: the phrase being played, and the one waiting. */
data class Turn(val now: Phrase, val next: Phrase)

/** Everything a screen needs once the book has been read. */
data class Desk(val book: Book, val saved: Saved, val stand: Exercise, val timeline: Timeline, val turn: Turn? = null) {
    /** Where the stand's exercise comes in the book, or -1 for the click and Endless. */
    val index: Int = book.indexOf(stand.id)
    val bpm: Int get() = bpm(stand)

    fun bpm(ex: Exercise): Int = saved.bpm[ex.id] ?: if (ex.level < 3) 80 else 60
}

class Practice(app: Application, private val state: SavedStateHandle) : AndroidViewModel(app) {
    private val drums = app as DrumsApp
    private val player = drums.player
    private val _desk = MutableStateFlow<Desk?>(null)

    /** Null only for the moment it takes to read the book and what was saved. */
    val desk: StateFlow<Desk?> = _desk.asStateFlow()
    val screen: StateFlow<Screen> = state.getStateFlow("screen", Screen.Book)

    /** Only the notes on screen. */
    val full: StateFlow<Boolean> = state.getStateFlow("full", false)
    val playing: StateFlow<Boolean> = player.playing

    private var run: Endless? = null
    private var taps = listOf<Long>()

    init {
        player.onPass = ::onPass
        player.onSession = ::onSession
        viewModelScope.launch {
            val book = drums.book.await()
            val saved = app.savedStore.data.first()
            val stand = book.exercises.getOrNull(book.indexOf(saved.last)) ?: justTheClick()
            _desk.value = Desk(book, saved, stand, Timeline.of(stand))
            put(saved.last)
            // The sound follows what is chosen, from wherever it was chosen.
            launch { _desk.filterNotNull().map { it.timeline }.distinctUntilChanged().collect { if (run == null) player.load(it) } }
            launch { _desk.filterNotNull().map { it.bpm }.distinctUntilChanged().collect(player::setBpm) }
            launch {
                _desk.filterNotNull().map { it.saved }.distinctUntilChanged().collect {
                    Engine.setOptions(it.click, it.ands, it.demo)
                    if (player.feel != it.feel) player.feel = it.feel
                }
            }
        }
        // Written down as it changes, by a scope that outlives the screen, so the last change is never lost.
        drums.scope.launch {
            _desk.filterNotNull().map { it.saved }.distinctUntilChanged().drop(1).conflate()
                .collect { saved -> app.savedStore.updateData { saved } }
        }
    }

    override fun onCleared() = player.stop()

    fun go(to: Screen) {
        if (to != Screen.Page) setFull(false)
        state["screen"] = to
    }

    fun setFull(on: Boolean) {
        state["full"] = on
    }

    private fun change(edit: (Saved) -> Saved) = _desk.update { it?.copy(saved = edit(it.saved)) }

    // ── what is on the stand ──

    fun open(id: String) {
        pick(id)
        go(Screen.Page)
    }

    /** Put something on the stand without leaving the screen you are on. */
    fun pick(id: String) {
        if (_desk.value?.stand?.id == id) return
        player.stop()
        put(id)
    }

    private fun put(id: String) {
        val desk = _desk.value ?: return
        run = null
        when (id) {
            ENDLESS -> viewModelScope.launch {
                val fresh = newRun()
                run = fresh
                change { it.copy(last = ENDLESS) }
                turn(0)
                player.load(fresh.phrase(0).timeline)
            }
            CLICK -> place(justTheClick())
            else -> desk.book.exercises.getOrNull(desk.book.indexOf(id))?.let(::place)
        }
    }

    private fun place(ex: Exercise) =
        _desk.update { it?.copy(saved = it.saved.copy(last = ex.id), stand = ex, timeline = Timeline.of(ex), turn = null) }

    /** Just the click: how many beats in its bar. */
    fun setBeats(n: Int) {
        player.stop()
        place(justTheClick(n))
    }

    // ── Endless ──

    private suspend fun newRun(): Endless = drums.endless.await().let { bars -> Endless(bars) { _desk.value?.saved?.demo == true } }

    /** Put a pass's phrase on the page, with the next one waiting under it. */
    private fun turn(pass: Int) {
        val run = run ?: return
        val now = run.phrase(pass)
        val next = run.phrase(pass + 1)
        _desk.update { it?.copy(stand = now.exercise, timeline = now.timeline, turn = Turn(now, next)) }
    }

    private fun onPass(pass: Int) {
        val run = run ?: return
        turn(pass)
        // Handed over as this one begins, so it is ready long before it is due.
        player.load(run.phrase(pass + 1).timeline)
    }

    private fun onSession(s: Session) {
        val desk = _desk.value ?: return
        if (s.seconds >= 12 || s.passes > 0) {
            change { it.logged(LogEntry(System.currentTimeMillis(), desk.stand.id, desk.stand.title, s.bpm, s.seconds, s.passes)) }
        }
        // Next time tells a new story, and the page shows how it begins.
        if (run != null) put(ENDLESS)
    }

    // ── playing ──

    fun toggle(): Boolean {
        if (player.playing.value) {
            player.stop()
            return true
        }
        return player.start(_desk.value?.saved?.countIn ?: true)
    }

    fun stop() = player.stop()

    fun heard() = player.heard()

    fun setBpm(bpm: Int) = change { it.copy(bpm = it.bpm + (_desk.value!!.stand.id to bpm.coerceIn(30, 240))) }

    /** To the next multiple of five, up or down. */
    fun nudge(up: Boolean) {
        val now = (_desk.value ?: return).bpm / 5.0
        setBpm((if (up) floor(now) + 1 else ceil(now) - 1).toInt() * 5)
    }

    /** Tapped in: the average gap between the last few taps. Returns false until there are two to go by. */
    fun tapTempo(): Boolean {
        val now = SystemClock.uptimeMillis()
        taps = (taps.filter { now - it < 10_000 }.takeIf { t -> t.isNotEmpty() && now - t.last() < 2000 }.orEmpty() + now).takeLast(5)
        if (taps.size < 2) return false
        setBpm((60_000.0 * (taps.size - 1) / (taps.last() - taps.first())).roundToInt())
        return true
    }

    fun setClick(on: Boolean) = change { it.copy(click = on) }

    fun setAnds(on: Boolean) = change { it.copy(ands = on) }

    fun setCountIn(on: Boolean) = change { it.copy(countIn = on) }

    fun setFeel(on: Boolean) = change { it.copy(feel = on) }

    fun setLine(on: Boolean) = change { it.copy(line = on) }

    fun setDemo(on: Boolean) {
        change { it.copy(demo = on) }
        // Endless rewrites whatever is not on its way to the speaker yet, so it follows at once.
        val run = run ?: return
        val pass = _desk.value?.turn?.now?.pass ?: 0
        if (!player.playing.value) {
            put(ENDLESS)
            return
        }
        run.forget(pass + 1)
        turn(pass)
        player.load(run.phrase(pass + 1).timeline)
    }

    // ── the book and the page ──

    fun choosePart(part: String) = change { it.copy(part = part) }

    fun toggleCleared(id: String, bpm: Int) = change { it.toggleCleared(id, bpm) }

    fun setNote(id: String, text: String) = change { it.withNote(id, text) }
}
