package com.layogtima.drums

import android.os.SystemClock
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
import com.layogtima.drums.sound.Voice
import com.layogtima.drums.store.LogEntry
import com.layogtima.drums.store.Saved
import com.layogtima.drums.store.savedStore
import com.layogtima.drums.phone.Reminder
import java.io.IOException
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** A kit introduces itself. */
private val TASTE = listOf(Voice.kick to 0.9f, Voice.hatC to 0.6f, Voice.snare to 0.9f, Voice.hatC to 0.6f, Voice.kick to 0.9f, Voice.crashL to 0.8f)

/** In the order they slide past each other. [Lights] covers everything. */
enum class Screen { Book, Page, Kit, Log, About, Lights }

/** Endless as the page shows it: the phrase being played, and the one waiting. */
data class Turn(val now: Phrase, val next: Phrase)

/** Everything a screen needs once the book has been read. */
data class Desk(val book: Book, val saved: Saved, val stand: Exercise, val timeline: Timeline, val turn: Turn? = null) {
    /** Where the stand's exercise comes in the book, or -1 for the click and Endless. */
    val index: Int = book.indexOf(stand.id)
    val bpm: Int get() = bpm(stand)

    fun bpm(ex: Exercise): Int = saved.bpm[ex.id] ?: if (ex.level < 3) 80 else 60
}

/** The practice session itself. It belongs to the app, not to a screen, so the music can go on when there is no screen. */
class Practice(private val drums: DrumsApp) {
    private val scope = CoroutineScope(drums.scope.coroutineContext + Dispatchers.Main.immediate)
    private val player = drums.player
    private val _desk = MutableStateFlow<Desk?>(null)

    /** Null only for the moment it takes to read the book and what was saved. */
    val desk: StateFlow<Desk?> = _desk.asStateFlow()
    private val _screen = MutableStateFlow(Screen.Book)
    val screen: StateFlow<Screen> = _screen.asStateFlow()
    private var cameFrom = Screen.Kit

    /** Only the notes on screen, or only the kit. */
    private val _full = MutableStateFlow(false)
    val full: StateFlow<Boolean> = _full.asStateFlow()
    val playing: StateFlow<Boolean> = player.playing

    private var run: Endless? = null
    private var taps = listOf<Long>()

    init {
        player.onPass = ::onPass
        player.onSession = ::onSession
        scope.launch {
            val book = drums.book.await()
            val saved = drums.savedStore.data.first()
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
            launch { _desk.filterNotNull().map { it.saved.kit to it.saved.takes[it.saved.kit].orEmpty() }.distinctUntilChanged().collectLatest { (id, takes) -> sound(id, takes) } }
        }
        // Written down as it changes, by a scope that outlives the screen, so the last change is never lost.
        drums.scope.launch {
            _desk.filterNotNull().map { it.saved }.distinctUntilChanged().drop(1).conflate()
                .collect { saved -> drums.savedStore.updateData { saved } }
        }
    }

    fun go(to: Screen) {
        if (to == _screen.value) return
        setFull(false)
        if (to == Screen.Lights) cameFrom = _screen.value
        _screen.value = to
    }

    /** Out of the light show, to wherever it was opened from. */
    fun lightsOut() = go(cameFrom)

    fun setFull(on: Boolean) {
        _full.value = on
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
            ENDLESS -> scope.launch {
                val fresh = newRun()
                run = fresh
                change { it.copy(last = ENDLESS, title = "Endless") }
                turn(0)
                player.load(fresh.phrase(0).timeline)
            }
            CLICK -> place(justTheClick())
            else -> desk.book.exercises.getOrNull(desk.book.indexOf(id))?.let(::place)
        }
    }

    private fun place(ex: Exercise) =
        _desk.update { it?.copy(saved = it.saved.copy(last = ex.id, title = ex.title), stand = ex, timeline = Timeline.of(ex), turn = null) }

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
        return play()
    }

    /** False if the phone won't hand over its speaker. */
    fun play(): Boolean = player.start(_desk.value?.saved?.countIn ?: true)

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

    fun setKit(id: String) = change { it.copy(kit = id) }

    /** A drum machine has several of most sounds: another one of each. */
    fun shuffleKit() {
        val machine = drums.machines.find(_desk.value?.saved?.kit ?: return) ?: return
        change { it.copy(takes = it.takes + (machine.id to machine.others(it.takes[machine.id].orEmpty()))) }
    }

    /** The kit that last loaded: where a failed one falls back to. */
    private var sounding: Pair<String, Map<String, Int>>? = null

    private suspend fun sound(id: String, takes: Map<String, Int>) {
        val first = sounding == null
        val machine = drums.machines.find(id)
        _fetching.value = machine != null && !drums.machines.has(machine, takes)
        try {
            if (machine != null) drums.machines.load(machine, takes) else drums.loadKit(id)
        } catch (_: IOException) {
            val more = id == sounding?.first
            _news.emit("Couldn’t fetch ${if (more) "more recordings of " else ""}the ${machine?.name ?: id}. ${if (more) "New ones need" else "It needs"} the internet the first time.")
            // Back to what was playing, or to one that is always here.
            val back = sounding
            if (back == null) drums.loadKit("wood")
            change { it.copy(kit = back?.first ?: "wood", takes = if (back == null) it.takes else it.takes + back) }
            return
        } finally {
            _fetching.value = false
        }
        sounding = id to takes
        // A taste of it, unless the music is already giving one.
        if (first || player.playing.value) return
        for ((voice, vel) in TASTE) {
            drums.stage.play(voice, vel)
            delay(190)
        }
    }

    private val _fetching = MutableStateFlow(false)

    /** A drum machine is on its way. */
    val fetching: StateFlow<Boolean> = _fetching.asStateFlow()
    private val _news = MutableSharedFlow<String>(extraBufferCapacity = 4)

    /** Things worth saying that nobody asked for. */
    val news: SharedFlow<String> = _news.asSharedFlow()

    fun setNeon(on: Boolean) = change { it.copy(neon = on) }

    /** Minutes after midnight, or null for never. */
    fun remindAt(minutes: Int?) {
        change { it.copy(remindAt = minutes) }
        Reminder.set(drums, minutes)
    }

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
