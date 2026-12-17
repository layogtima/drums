package com.layogtima.drums.music

import android.content.Context
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.core.graphics.PathParser
import com.layogtima.drums.book.MusicSystem
import com.layogtima.drums.book.Timeline
import com.layogtima.drums.ui.Ink
import com.layogtima.drums.ui.Playhead
import com.layogtima.drums.ui.typeface

/** How each kind of word in the music is set: its size in the engraving's units, weight, colour and spacing. */
private class WordStyle(val size: Float, val face: Typeface, val color: Int, val spacing: Float = 0f)

private class WordStyles(context: Context) {
    private val faces = listOf(600, 700, 800, 900).associateWith { typeface(context, it) }
    private val styles = mapOf(
        "st" to WordStyle(2.6f, faces.getValue(700), Ink.White.toArgb()),
        "ct" to WordStyle(2.4f, faces.getValue(600), Ink.Dim.toArgb()),
        "ct amp" to WordStyle(2.2f, faces.getValue(600), Ink.Quiet.toArgb()),
        "ud" to WordStyle(2.3f, faces.getValue(700), Ink.White.toArgb()),
        "bl" to WordStyle(2.3f, faces.getValue(800), Ink.Coral.toArgb()),
        "ts" to WordStyle(4.8f, faces.getValue(900), Ink.White.toArgb()),
        "dy" to WordStyle(3.4f, Typeface.create(Typeface.SERIF, Typeface.BOLD_ITALIC), Ink.White.toArgb()),
        "mk" to WordStyle(2.2f, faces.getValue(800), Ink.Coral.toArgb(), spacing = 0.12f),
    )

    operator fun get(name: String) = styles[name] ?: styles.getValue("st")

    companion object {
        private var made: WordStyles? = null

        fun of(context: Context) = made ?: WordStyles(context.applicationContext).also { made = it }
    }
}

/** An engraved line at one size, ready to draw: every shape already scaled to pixels, so it stays sharp. */
private class Drawing(marks: List<Mark>, private val styles: WordStyles, private val scale: Float, top: Float) {
    private class Inked(val note: NoteKey?, val path: Path, val stroke: Stroke?, val filled: Boolean)

    private val down = -top * scale
    private val shapes = marks.mapNotNull { mark ->
        when (mark) {
            is PathMark -> Inked(
                mark.note,
                PathParser.createPathFromPathData(mark.d).apply { transform(place(mark.dx, mark.dy, mark.scale)) },
                mark.stroke?.let { it.copy(width = it.width * mark.scale * scale) },
                mark.filled,
            )
            is OvalMark -> Inked(
                mark.note,
                Path().apply {
                    addOval(mark.cx - mark.rx, mark.cy - mark.ry, mark.cx + mark.rx, mark.cy + mark.ry, Path.Direction.CW)
                    transform(Matrix().apply { setRotate(mark.turn, mark.cx, mark.cy) })
                    transform(place(0f, 0f, 1f))
                },
                null,
                true,
            )
            is BoxMark -> Inked(
                mark.note,
                Path().apply {
                    addRect(mark.x, mark.y, mark.x + mark.w, mark.y + mark.h, Path.Direction.CW)
                    transform(place(0f, 0f, 1f))
                },
                null,
                true,
            )
            is WordMark -> null
        }
    }
    private val words = marks.filterIsInstance<WordMark>()

    private fun place(dx: Float, dy: Float, own: Float) = Matrix().apply {
        setScale(own, own)
        postTranslate(dx, dy)
        postScale(scale, scale)
        postTranslate(0f, down)
    }

    private val ink = Paint(Paint.ANTI_ALIAS_FLAG)
    private val type = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG)

    /** Only the notes asked for, lit; or, with no notes given, the whole line. */
    fun draw(canvas: Canvas, lit: Set<NoteKey>? = null) {
        ink.color = (if (lit == null) Ink.White else Ink.Yellow).toArgb()
        for (s in shapes) {
            if (lit != null && s.note !in lit) continue
            if (s.filled) {
                ink.style = Paint.Style.FILL
                canvas.drawPath(s.path, ink)
            }
            if (s.stroke != null) {
                ink.style = Paint.Style.STROKE
                ink.strokeWidth = s.stroke.width
                ink.strokeCap = if (s.stroke.round) Paint.Cap.ROUND else Paint.Cap.BUTT
                ink.strokeJoin = if (s.stroke.round) Paint.Join.ROUND else Paint.Join.MITER
                canvas.drawPath(s.path, ink)
            }
        }
        if (lit != null) return
        for (w in words) {
            val style = styles[w.style]
            type.typeface = style.face
            type.textSize = style.size * scale
            type.color = style.color
            type.letterSpacing = style.spacing
            type.textAlign = if (w.centred) Paint.Align.CENTER else Paint.Align.LEFT
            canvas.drawText(w.text, w.x * scale, w.y * scale + down, type)
        }
    }
}

/** Which bars of the loop a line holds, and where the music is: what the moving line needs to know. */
class Follow(val timeline: Timeline, val head: Playhead, val firstBar: Int, val bars: Int) {
    private val from = timeline.bars[firstBar].start
    private val to = timeline.bars[firstBar + bars - 1].let { it.start + it.len }

    /** The beat of the loop, if it falls on this line. */
    fun beat(): Double? {
        if (head.beat.isNaN() || head.beat < 0) return null
        return (head.beat % timeline.beats).takeIf { it >= from && it < to }
    }
}

/**
 * One line of music, as wide as it is given. [aloud] is the same line in words. With [follow] given, a line moves
 * along it and the notes light as they pass.
 */
@Composable
fun MusicLine(system: MusicSystem, aloud: String, modifier: Modifier = Modifier, follow: Follow? = null) {
    val context = LocalContext.current
    val marks = remember(system) { system.marks ?: readEngraving(system.svg) }
    val styles = remember { WordStyles.of(context) }
    // Only the line being played redraws with every frame.
    val here by remember(follow) { derivedStateOf { follow?.beat() != null } }
    Spacer(
        modifier
            .fillMaxWidth()
            .aspectRatio(system.width / system.height)
            .semantics { contentDescription = aloud }
            .drawWithCache {
                val scale = size.width / system.width
                val drawing = Drawing(marks, styles, scale, system.top)
                onDrawBehind {
                    drawIntoCanvas { drawing.draw(it.nativeCanvas) }
                    if (!here || follow == null) return@onDrawBehind
                    val beat = follow.beat() ?: return@onDrawBehind
                    val tl = follow.timeline
                    // A note stays lit for about a seventh of a second after it sounds.
                    val glow = 0.14 * follow.head.bpm / 60
                    val lit = tl.notes.filter { beat >= it.beat && beat < it.beat + glow }.mapTo(HashSet()) {
                        NoteKey(tl.bars[it.bar].index, it.beat - tl.bars[it.bar].start)
                    }
                    if (lit.isNotEmpty()) drawIntoCanvas { drawing.draw(it.nativeCanvas, lit) }
                    val bi = tl.barAt(beat)
                    val bar = tl.bars[bi]
                    val span = system.bars[bi - follow.firstBar]
                    val x = (span.x0 + (span.x1 - span.x0) * ((beat - bar.start) / bar.len).toFloat()) * scale
                    val over = 1.2f * scale
                    drawLine(
                        Ink.Coral.copy(alpha = 0.9f),
                        Offset(x, (system.staff[0] - system.top) * scale - over),
                        Offset(x, (system.staff[1] - system.top) * scale + over),
                        strokeWidth = 3.dp.toPx(),
                        cap = StrokeCap.Round,
                    )
                }
            },
    )
}
