package com.layogtima.drums.book

import com.layogtima.drums.music.readEngraving
import com.layogtima.drums.music.setIn
import kotlin.math.max
import kotlin.math.min
import kotlin.random.Random
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

// Endless: four bars at a time, written while you play, for as long as you play. The same as app/src/endless.ts.
//
// The bars come from the book. A phrase is four of them, chosen by a small story that goes round and round, and
// asks a little more of you each time. With the demo on it stops teaching and shows off.

@Serializable
data class EndlessBar(
    val svg: String,
    val top: Float,
    val height: Float,
    val bar: Bar,
    val kind: String,
    val crash: Boolean,
    val dense: Int,
    val from: String,
) {
    /** How hard it is to play, 1 to 3, from how many separate moments it asks for. */
    val tier get() = if (dense <= 5) 1 else if (dense <= 9) 2 else 3
}

@Serializable
data class EndlessBars(val w: Float, val crop: Float, val x0: Float, val x1: Float, val staff: List<Float>, val bars: List<EndlessBar>) {
    companion object {
        private val json = Json { ignoreUnknownKeys = true }

        fun parse(text: String): EndlessBars = json.decodeFromString(text)
    }
}

/** One time round: four bars, what this chapter is called, and one line about what to listen for. */
data class Phrase(val pass: Int, val exercise: Exercise, val timeline: Timeline, val chapter: String, val line: String)

/** G the phrase's groove, C a crash bar, F a fill, S a sparse bar, Y yours to fill, N a new groove. */
private class Chapter(val name: String, val slots: String, vararg val lines: String)

private val STORY = listOf(
    Chapter(
        "Settle in.", "GGGG",
        "One groove, four times. Can you make the fourth sound exactly like the first?",
        "Nothing changes for four bars. That is the whole exercise, and the hardest part of it.",
    ),
    Chapter(
        "An answer.", "GGGF",
        "Three bars saying something, one bar answering back. Keep the answer in time.",
        "Listen to where the fill ends. Bar one of the next phrase is waiting for you there.",
    ),
    Chapter(
        "Somewhere new.", "CGGF",
        "A crash opens the door, and on the other side is a new groove. Walk through without slowing down.",
        "New groove. Does it feel faster? It isn’t. Only the notes changed.",
    ),
    Chapter(
        "Your turn.", "GGYY",
        "Two bars written, two bars blank. The blank ones are yours. Play anything, but keep the time.",
        "Make something up in the empty bars. Simple is brave. Then come back to the groove.",
    ),
    Chapter(
        "Quiet now.", "SSSF",
        "Fewer notes. Hear how much room the silence makes?",
        "Space is part of the music. Count the rests as carefully as the notes.",
    ),
    Chapter(
        "Bring it home.", "CGFF",
        "Everything you have, and then land it. The last bar decides how the whole thing felt.",
        "Big now. Two fills in a row, and the next bar one comes in like a door slamming.",
    ),
)

private val SHOW = listOf(
    Chapter("The drop.", "CGGF", "Crash, and the groove comes in."),
    Chapter("Break.", "GFGF", "Hands everywhere."),
    Chapter("Ride it out.", "CGNF", "Keep it rolling."),
    Chapter("Fill city.", "FFCF", "No groove survives this."),
    Chapter("Lock in.", "GGGF", "One groove, three times, then off a cliff."),
)

/** One run. [showing] is asked before each phrase is written. */
class Endless(private val library: EndlessBars, seed: Long = System.nanoTime(), private val showing: () -> Boolean = { false }) {
    private val random = Random(seed)
    private val phrases = sortedMapOf<Int, Phrase>()
    private var top = -1
    private var climbed = 0

    /** How far up the difficulty the story has climbed: 1 to 3, in halves. */
    private var heat = 1.0
    private var last: EndlessBar? = null

    /** The phrase for a pass, writing it, and any before it, if it does not exist yet. */
    fun phrase(pass: Int): Phrase {
        phrases[pass]?.let { return it }
        for (k in min(top + 1, pass)..pass) phrases[k] = write(k)
        top = max(top, pass)
        phrases.headMap(top - 3).clear()
        return phrases.getValue(pass)
    }

    /** Unwrite every phrase from this pass on: they are written again when asked for. */
    fun forget(from: Int) {
        phrases.tailMap(from).clear()
        top = min(top, from - 1)
    }

    private fun pool(kind: String, crash: Boolean? = null): List<EndlessBar> {
        val show = showing()
        val cap = if (show) 3 else heat.toInt()
        val floor = if (show) 2 else 1
        var list = library.bars.filter { it.kind == kind && it.tier in min(floor, cap)..cap && (crash == null || it.crash == crash) }
        if (show) {
            list.filter { it.from == "show" }.let { if (it.size >= 4) list = it }
        } else if (list.size > 6) {
            // Lean towards the top of the range, so climbing is felt.
            val hard = list.filter { it.tier == cap }
            if (hard.size >= 3 && random.nextDouble() < 0.6) list = hard
        }
        return list.ifEmpty { library.bars.filter { it.kind == kind } }
    }

    private fun groove(fresh: Boolean): EndlessBar {
        last?.let { if (!fresh) return it }
        val list = pool("groove", crash = false)
        var g = list.random(random)
        repeat(4) { if (g === last) g = list.random(random) }
        last = g
        return g
    }

    private fun write(pass: Int): Phrase {
        val show = showing()
        val chapter = if (show) SHOW.random(random) else STORY[pass % STORY.size]
        if (!show && pass > climbed && pass % STORY.size == 0) {
            climbed = pass
            heat = min(3.0, heat + 0.5)
        }
        var groove = groove(false)
        val bars = chapter.slots.map { slot ->
            when (slot) {
                'N' -> groove(true).also { groove = it }
                // The crash bar is the doorway; the groove after it is a fresh one.
                'C' -> pool("groove", crash = true).random(random).also { if (it.crash) groove = groove(true) }
                'F' -> pool("fill").random(random)
                'S' -> pool("sparse").random(random)
                'Y' -> library.bars.firstOrNull { it.kind == "free" } ?: pool("sparse").random(random)
                else -> groove
            }
        }
        val ex = compose(bars)
        return Phrase(pass, ex, Timeline.of(ex), chapter.name, chapter.lines.random(random))
    }

    /** Four engraved bars, two to a line, as one exercise. */
    private fun compose(bars: List<EndlessBar>) = Exercise(
        id = ENDLESS,
        title = "Endless",
        level = 2,
        tempos = listOf(60, 70, 80, 90, 100),
        parts = listOf(Part(listOf(4, 4), bars.map { it.bar }, bars.chunked(2).mapIndexed { i, (a, b) -> line(a, b, i * 2) })),
    )

    private fun line(a: EndlessBar, b: EndlessBar, first: Int): MusicSystem {
        val top = min(a.top, b.top)
        val shift = library.w - 0.4f - library.crop
        // The time signature belongs on the phrase's first line only.
        val left = if (first == 0) a.svg else a.svg.replace(Regex("""<text[^>]*class="ts"[^>]*>[^<]*</text>"""), "")
        return MusicSystem(
            svg = "",
            bars = listOf(BarSpan(first, library.x0, library.x1), BarSpan(first + 1, library.x0 + shift, library.x1 + shift)),
            top = top,
            height = max(a.top + a.height, b.top + b.height) - top,
            width = 100f,
            staff = library.staff,
            marks = readEngraving(left).setIn(0f, -1f, first) + readEngraving(b.svg).setIn(shift, library.crop, first + 1),
        )
    }
}
