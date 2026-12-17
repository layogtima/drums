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
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.core.graphics.PathParser
import com.layogtima.drums.book.MusicSystem
import com.layogtima.drums.ui.Ink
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
    private class Inked(val path: Path, val stroke: Stroke?, val filled: Boolean)

    private val down = -top * scale
    private val shapes = marks.mapNotNull { mark ->
        when (mark) {
            is PathMark -> Inked(
                PathParser.createPathFromPathData(mark.d).apply { transform(place(mark.dx, mark.dy, mark.scale)) },
                mark.stroke?.let { it.copy(width = it.width * mark.scale * scale) },
                mark.filled,
            )
            is OvalMark -> Inked(
                Path().apply {
                    addOval(mark.cx - mark.rx, mark.cy - mark.ry, mark.cx + mark.rx, mark.cy + mark.ry, Path.Direction.CW)
                    transform(Matrix().apply { setRotate(mark.turn, mark.cx, mark.cy) })
                    transform(place(0f, 0f, 1f))
                },
                null,
                true,
            )
            is BoxMark -> Inked(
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

    private val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Ink.White.toArgb() }
    private val type = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG)

    fun draw(canvas: Canvas) {
        for (s in shapes) {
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

/** One line of music, as wide as it is given. [aloud] is the same line in words. */
@Composable
fun MusicLine(system: MusicSystem, aloud: String, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val marks = remember(system) { readEngraving(system.svg) }
    val styles = remember { WordStyles.of(context) }
    Spacer(
        modifier
            .fillMaxWidth()
            .aspectRatio(system.width / system.height)
            .semantics { contentDescription = aloud }
            .drawWithCache {
                val drawing = Drawing(marks, styles, size.width / system.width, system.top)
                onDrawBehind { drawIntoCanvas { drawing.draw(it.nativeCanvas) } }
            },
    )
}
