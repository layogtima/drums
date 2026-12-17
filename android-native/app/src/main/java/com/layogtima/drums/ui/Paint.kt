package com.layogtima.drums.ui

import android.graphics.Bitmap
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Canvas
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.graphics.drawscope.inset
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.core.graphics.createBitmap
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** The painted shapes shared with the website: three drops of paint (100 by 100) and a brush stroke (100 by 10). */
class PaintShapes private constructor(val drops: List<Path>, val brush: Path) {
    /** The cover as a picture, for the notification and the lock screen. */
    val cover: Bitmap by lazy {
        val side = 384
        createBitmap(side, side).also { picture ->
            CanvasDrawScope().draw(Density(1f), LayoutDirection.Ltr, Canvas(picture.asImageBitmap()), Size(side.toFloat(), side.toFloat())) {
                drawRect(Brush.verticalGradient(listOf(Ink.Purple, Ink.Deep)))
                inset(side * 0.14f, side * 0.235f) { cover(drops) }
            }
        }
    }

    @Serializable
    private data class Raw(val drops: List<String>, val brush: String)

    companion object {
        private fun path(d: String) = PathParser().parsePathString(d).toPath()

        fun parse(text: String): PaintShapes {
            val raw = Json.decodeFromString<Raw>(text)
            return PaintShapes(raw.drops.map(::path), path(raw.brush))
        }
    }
}

/** One drop of watercolour, `size` wide: pigment pooled at the rim, paler where it thinned. */
fun DrawScope.drop(shape: Path, color: Color, at: Offset, size: Float) = translate(at.x, at.y) {
    scale(size / 100f, pivot = Offset.Zero) {
        drawPath(
            shape,
            Brush.radialGradient(
                0f to color,
                0.62f to color,
                1f to lerp(color, Color.Black, 0.22f),
                center = Offset(50f, 50f),
                radius = 48f,
            ),
        )
        drawPath(
            shape,
            Brush.radialGradient(
                listOf(Color.White.copy(alpha = 0.28f), Color.Transparent),
                center = Offset(38f, 34f),
                radius = 46f,
            ),
        )
    }
}

/** The chosen one of a set: a coral brush stroke under it, painted on from the left. */
@Composable
fun Modifier.brushed(on: Boolean): Modifier {
    val brush = LocalPaint.current.brush
    val drawn by animateFloatAsState(if (on) 1f else 0f, tween(if (on) 220 else 120), label = "brush")
    return drawBehind {
        if (drawn == 0f) return@drawBehind
        val h = 5.dp.toPx()
        clipRect(right = size.width * drawn, bottom = size.height + h) {
            translate(0f, size.height) {
                scale(size.width / 100f, h / 10f, Offset.Zero) { drawPath(brush, Ink.Coral) }
            }
        }
    }
}

/** The room behind everything: deep purple sinking to black, with two washes of colour bled into it. */
fun Modifier.room(): Modifier = background(Brush.verticalGradient(listOf(Ink.Deep, Ink.Abyss))).drawBehind {
    val r = size.maxDimension * 0.55f
    drawCircle(Brush.radialGradient(listOf(Ink.Plum.copy(alpha = 0.30f), Color.Transparent), Offset(size.width, 0f), r), r, Offset(size.width, 0f))
    val low = Offset(0f, size.height * 0.8f)
    drawCircle(Brush.radialGradient(listOf(Ink.Purple.copy(alpha = 0.55f), Color.Transparent), low, r), r, low)
}

/** What scrolls fades out at the ends of its space, instead of stopping at a line. */
fun Modifier.fadeEnds(): Modifier = graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen).drawWithContent {
    drawContent()
    val foot = 32.dp.toPx()
    drawRect(
        Brush.verticalGradient(listOf(Color.Black, Color.Transparent), size.height - foot, size.height),
        topLeft = Offset(0f, size.height - foot),
        blendMode = BlendMode.DstIn,
    )
    val head = 10.dp.toPx()
    drawRect(
        Brush.verticalGradient(listOf(Color.Transparent, Color.Black), 0f, head),
        size = Size(size.width, head),
        blendMode = BlendMode.DstIn,
    )
}

private val COVER = listOf(
    Ink.Coral, Ink.Coral, Ink.Coral, Ink.Coral,
    Ink.Plum, Ink.Yellow, Ink.Plum, Ink.Yellow,
    Ink.Coral, Ink.Plum, Ink.Coral, Ink.Plum,
)

/** The cover: a beat as twelve drops (hi-hat, snare, bass drum). */
@Composable
fun Cover(modifier: Modifier = Modifier) {
    val drops = LocalPaint.current.drops
    Canvas(modifier) { cover(drops) }
}

private fun DrawScope.cover(drops: List<Path>) {
    val gap = size.width * 0.05f
    val d = (size.width - gap * 3) / 4
    COVER.forEachIndexed { i, c -> drop(drops[i % 3], c, Offset((i % 4) * (d + gap), (i / 4) * (d + gap)), d) }
}
