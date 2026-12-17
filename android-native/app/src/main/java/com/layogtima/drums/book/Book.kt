package com.layogtima.drums.book

import com.layogtima.drums.music.Mark
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.Transient
import kotlinx.serialization.json.Json

// The book, as app/scripts/export-android.mjs writes it. Beats are quarter notes unless said otherwise.

/** One note, or several struck together: [t] and [d] in beats from the bar's start, [n] the instrument letters. */
@Serializable
data class Event(val t: Double, val d: Double, val n: String, val v: Int = 0, val a: Int = 0) {
    val accent get() = a != 0
}

/** A [free] bar is all slashes: improvise. */
@Serializable
data class Bar(val len: Double, val free: Boolean = false, val events: List<Event> = emptyList())

/** Where a bar sits along its line, in the engraving's own units. */
@Serializable
data class BarSpan(val index: Int, val x0: Float, val x1: Float)

/** One engraved line of music. [staff] is its top and bottom staff lines. */
@Serializable
data class MusicSystem(
    val svg: String,
    val bars: List<BarSpan>,
    val top: Float,
    val height: Float,
    val width: Float,
    val staff: List<Float>,
    /** Already read, for a line put together on the phone instead of by the engraver. */
    @Transient val marks: List<Mark>? = null,
)

@Serializable
data class Part(val time: List<Int>, val bars: List<Bar>, val systems: List<MusicSystem>)

@Serializable
sealed interface Item

@Serializable
@SerialName("ex")
data class Exercise(
    val id: String,
    val title: String,
    val level: Int,
    val tempos: List<Int>,
    val `when`: String? = null,
    val note: String? = null,
    val hist: String? = null,
    val twist: String? = null,
    val parts: List<Part>,
) : Item

/** One of the booklet's side boxes. */
@Serializable
@SerialName("box")
data class Box(val blocks: List<Block>) : Item

@Serializable
data class Block(
    val type: String,
    val text: String = "",
    val items: List<String> = emptyList(),
    val rows: List<GridRow> = emptyList(),
)

@Serializable
data class GridRow(val label: String, val steps: List<String>)

@Serializable
data class Section(val part: String, val title: String, val intro: String, val items: List<Item>)

@Serializable
data class Book(val sections: List<Section>) {
    val exercises: List<Exercise> by lazy { sections.flatMap { it.items }.filterIsInstance<Exercise>() }
    private val places by lazy { exercises.withIndex().associate { it.value.id to it.index } }

    /** Where an exercise comes in the book, or -1. */
    fun indexOf(id: String): Int = places[id] ?: -1

    companion object {
        private val json = Json {
            ignoreUnknownKeys = true
            classDiscriminator = "kind"
        }

        fun parse(text: String): Book = json.decodeFromString(text)
    }
}

/** The metronome on its own: one free bar, so nothing is expected. */
fun justTheClick(beats: Int = 4) = Exercise(
    id = CLICK,
    title = "Just the click",
    level = 1,
    tempos = listOf(60, 80, 100, 120),
    note = "No page. No rules. Play anything, as long as it lands.",
    parts = listOf(Part(listOf(beats, 4), listOf(Bar(beats.toDouble(), free = true)), emptyList())),
)

/** The ids of the two things that are not in the book. */
const val CLICK = "M"
const val ENDLESS = "E"

/** The parts of the book, in order, as the menu names them. */
val PARTS = listOf(
    "all" to "All",
    "warm" to "Warm up",
    "drill" to "Drill",
    "wild" to "Go wild",
    "show" to "Show off",
    "lab" to "Lab",
)

private val INSTRUMENTS = mapOf(
    'b' to "bass drum",
    'f' to "floor tom",
    's' to "snare",
    'k' to "rim click",
    't' to "high tom",
    'r' to "ride",
    'h' to "hi-hat",
    'c' to "crash",
    'p' to "hi-hat pedal",
)

/** A line of music in words, for someone listening to the page instead of looking at it. */
fun spoken(part: Part, system: MusicSystem): String = system.bars.joinToString(" ") { span ->
    val bar = part.bars[span.index]
    val notes = if (bar.free) {
        "yours to fill"
    } else {
        bar.events.groupBy { it.t }.toSortedMap().entries.joinToString(", ") { (t, together) ->
            val names = together.flatMap { e -> e.n.map { INSTRUMENTS[it] ?: "drum" } }.distinct().joinToString(" and ")
            val accent = if (together.any { it.accent }) ", loud" else ""
            "${count(t)} $names$accent"
        }.ifEmpty { "silence" }
    }
    "Bar ${span.index + 1}: $notes."
}

/** How a drummer says a place in the bar: "2", "2 and", or the decimal when it is neither. */
private fun count(t: Double): String {
    val beat = t.toInt() + 1
    val over = t - t.toInt()
    return when {
        over < 0.01 -> "$beat"
        over in 0.49..0.51 -> "$beat and"
        else -> "$beat point ${(over * 100).toInt()}"
    }
}
