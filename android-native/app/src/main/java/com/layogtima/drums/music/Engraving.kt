package com.layogtima.drums.music

// Reads the booklet's engraved music. The engraver draws with a handful of shapes (paths, dots, boxes
// and words), so this understands those and nothing else of SVG. No Android in here: see MusicLine.kt
// for putting it on a screen.

/** The note a shape belongs to: its bar within the part, and hundredths of a beat into that bar. */
data class NoteKey(val bar: Int, val at: Int) {
    constructor(bar: Int, t: Double) : this(bar, Math.round(t * 100).toInt())
}

sealed interface Mark {
    val note: NoteKey?
}

/** [stroke] is null for a filled shape. [dx] and [scale] place it: some rests are drawn at home and moved. */
data class Stroke(val width: Float, val round: Boolean)

data class PathMark(
    override val note: NoteKey?,
    val d: String,
    val stroke: Stroke?,
    val filled: Boolean,
    val dx: Float = 0f,
    val dy: Float = 0f,
    val scale: Float = 1f,
) : Mark

/** A note head, or a dot. [turn] in degrees about its own middle. */
data class OvalMark(override val note: NoteKey?, val cx: Float, val cy: Float, val rx: Float, val ry: Float, val turn: Float) : Mark

data class BoxMark(override val note: NoteKey?, val x: Float, val y: Float, val w: Float, val h: Float) : Mark

/** This mark moved along by [dx], or null if it belongs to the part that is cut away, left of [crop]. */
private fun Mark.placed(dx: Float, crop: Float, bar: Int): Mark? {
    val at = note?.copy(bar = bar)
    return when (this) {
        is PathMark -> {
            val start = Regex("""^M([-\d.]+)""").find(d)?.groupValues?.get(1)?.toFloat() ?: 0f
            when {
                this.dx + start * scale >= crop -> copy(note = at, dx = this.dx + dx)
                // A staff line runs the whole width: keep the part of it that shows.
                'H' in d && start * scale < 1 -> copy(note = at, d = d.replaceFirst(Regex("""^M[-\d.]+"""), "M$crop"), dx = this.dx + dx)
                else -> null
            }
        }
        is OvalMark -> if (cx < crop) null else copy(note = at, cx = cx + dx)
        is BoxMark -> if (x < crop) null else copy(note = at, x = x + dx)
        is WordMark -> if (x < crop) null else copy(note = at, x = x + dx)
    }
}

/** One bar set into a line of its own making: shifted by [dx], with everything left of [crop] cut away, and renumbered [bar]. */
fun List<Mark>.setIn(dx: Float, crop: Float, bar: Int): List<Mark> = mapNotNull { it.placed(dx, crop, bar) }

/** [style] is the engraver's name for the kind of word: a sticking, a count, a time signature and so on. */
data class WordMark(override val note: NoteKey?, val x: Float, val y: Float, val text: String, val style: String, val centred: Boolean) :
    Mark

private val TAG = Regex("""<(/?)([a-z]+)([^>]*?)(/?)>([^<]*)""")
private val ATTR = Regex("""([a-z-]+)="([^"]*)"""")
private val MOVE = Regex("""translate\(([-\d.]+)[ ,]+([-\d.]+)\)""")
private val SCALE = Regex("""scale\(([-\d.]+)\)""")
private val TURN = Regex("""rotate\(([-\d.]+)""")

private data class Group(val note: NoteKey?, val dx: Float, val dy: Float, val scale: Float)

fun readEngraving(svg: String): List<Mark> {
    val marks = mutableListOf<Mark>()
    val groups = ArrayDeque(listOf(Group(null, 0f, 0f, 1f)))
    for (tag in TAG.findAll(svg)) {
        val (closing, name, rawAttrs, _, text) = tag.destructured
        if (closing.isNotEmpty()) {
            if (name == "g") groups.removeLast()
            continue
        }
        val at = ATTR.findAll(rawAttrs).associate { it.groupValues[1] to it.groupValues[2] }
        fun num(key: String) = at[key]?.toFloat() ?: 0f
        val here = groups.last()
        when (name) {
            "g" -> {
                val move = at["transform"]?.let(MOVE::find)?.groupValues
                val scale = at["transform"]?.let(SCALE::find)?.groupValues?.get(1)?.toFloat() ?: 1f
                val note = at["data-b"]?.let { NoteKey(it.toInt(), at.getValue("data-t").toDouble()) } ?: here.note
                groups += Group(
                    note,
                    here.dx + here.scale * (move?.get(1)?.toFloat() ?: 0f),
                    here.dy + here.scale * (move?.get(2)?.toFloat() ?: 0f),
                    here.scale * scale,
                )
            }
            "path" -> marks += PathMark(
                here.note,
                at.getValue("d"),
                at["stroke"]?.let { Stroke(num("stroke-width"), at["stroke-linecap"] == "round") },
                filled = at["fill"] != "none",
                here.dx,
                here.dy,
                here.scale,
            )
            "ellipse" -> marks += OvalMark(
                here.note,
                here.dx + here.scale * num("cx"),
                here.dy + here.scale * num("cy"),
                here.scale * num("rx"),
                here.scale * num("ry"),
                at["transform"]?.let(TURN::find)?.groupValues?.get(1)?.toFloat() ?: 0f,
            )
            "circle" -> marks += OvalMark(
                here.note,
                here.dx + here.scale * num("cx"),
                here.dy + here.scale * num("cy"),
                here.scale * num("r"),
                here.scale * num("r"),
                0f,
            )
            "rect" -> marks += BoxMark(
                here.note,
                here.dx + here.scale * num("x"),
                here.dy + here.scale * num("y"),
                here.scale * num("width"),
                here.scale * num("height"),
            )
            "text" -> marks += WordMark(
                here.note,
                here.dx + here.scale * num("x"),
                here.dy + here.scale * num("y"),
                text.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&"),
                at["class"].orEmpty(),
                centred = at["text-anchor"] == "middle",
            )
        }
    }
    return marks
}
