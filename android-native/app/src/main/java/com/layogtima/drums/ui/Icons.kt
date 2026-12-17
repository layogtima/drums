package com.layogtima.drums.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Line icons on a 16 by 16 grid, the same drawings as app/src/icons.ts. They take the colour of the words around them. */
enum class Ico(d: String) {
    Tick("M2.5 8.6l3.6 3.6 7.4-8.4"),
    Pencil("M2 14l.8-3.4 8.4-8.4a1 1 0 0 1 1.4 0l1.2 1.2a1 1 0 0 1 0 1.4L5.4 13.2zM9.8 3.6l2.6 2.6"),
    Line("M1.5 5h13M1.5 8h13M1.5 11h13M8 1.5v13"),
    Wide("M9.5 1.5h5v5M14.5 1.5 9 7M6.5 14.5h-5v-5M1.5 14.5 7 9"),
    Narrow("M14.5 6.5h-5v-5M9.5 6.5 15 1M1.5 9.5h5v5M6.5 9.5 1 15"),
    Back("M10 2.5 4.5 8l5.5 5.5"),
    Next("M6 2.5 11.5 8 6 13.5"),
    ;

    val path by lazy { PathParser().parsePathString(d).toPath() }
}

/** Always beside words or inside a labelled button, so it says nothing of its own to a screen reader. */
@Composable
fun Icon(ico: Ico, modifier: Modifier = Modifier, size: Dp = 20.dp, color: Color = LocalContentColor.current) {
    Canvas(modifier.size(size)) {
        scale(this.size.width / 16f, Offset.Zero) {
            drawPath(ico.path, color, style = Stroke(1.5f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    }
}
