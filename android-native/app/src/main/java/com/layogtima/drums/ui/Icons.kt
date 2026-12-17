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
    Down("M3 6l5 5 5-5"),
    Shuffle("M1.5 4.5h2.2c4 0 4.6 7 8.6 7h2.2M1.5 11.5h2.2c1.6 0 2.6-1.1 3.4-2.4M9 6.8c.8-1.3 1.8-2.3 3.3-2.3h2.2M12.5 2.5l2 2-2 2M12.5 9.5l2 2-2 2"),
    Mic("M8 1.3a2.3 2.3 0 0 1 2.3 2.3v3.4a2.3 2.3 0 0 1-4.6 0V3.6A2.3 2.3 0 0 1 8 1.3zM3 7.4a5 5 0 0 0 10 0M8 12.4v2.3"),
    Lights("M8 5.6a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8M8 .8v1.8M8 13.4v1.8M.8 8h1.8M13.4 8h1.8M2.9 2.9l1.3 1.3M11.8 11.8l1.3 1.3M2.9 13.1l1.3-1.3M11.8 4.2l1.3-1.3"),
    Play("M4.5 2.5 13 8l-8.5 5.5z"),
    Stop("M3.5 3.5h9v9h-9z"),
    Close("M3 3l10 10M13 3 3 13"),
    Colours("M8 1.6s4.6 5 4.6 8.2a4.6 4.6 0 0 1-9.2 0C3.4 6.6 8 1.6 8 1.6zM8 11.8a2.2 2.2 0 0 0 2.2-2.2"),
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
