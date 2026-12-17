package com.layogtima.drums.ui

import android.provider.Settings
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.platform.LocalContext
import com.layogtima.drums.Practice
import com.layogtima.drums.sound.Heard

/** Asked for less motion, in the phone's own settings. */
@Composable
fun rememberCalm(): Boolean {
    val context = LocalContext.current
    return remember { Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }
}

/**
 * Where the music is on this frame: beats since the first pass began, negative while counting in, NaN when
 * nothing plays. Read it while drawing, not while composing: it changes every frame.
 */
@Stable
class Playhead {
    var beat by mutableDoubleStateOf(Double.NaN)
        internal set
    var bpm by mutableDoubleStateOf(80.0)
        internal set
}

@Composable
fun rememberPlayhead(playing: Boolean, practice: Practice): Playhead {
    val head = remember { Playhead() }
    LaunchedEffect(playing) {
        if (!playing) {
            head.beat = Double.NaN
            return@LaunchedEffect
        }
        while (true) {
            withFrameNanos { }
            val h: Heard = practice.heard()
            if (h.playing) {
                head.beat = h.beat
                head.bpm = h.bpm
            }
        }
    }
    return head
}
