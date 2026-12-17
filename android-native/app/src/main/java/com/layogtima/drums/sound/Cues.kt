package com.layogtima.drums.sound

import com.layogtima.drums.book.LoopNote
import com.layogtima.drums.book.Timeline
import kotlin.math.floor

/** Says what the music has reached since it was last asked, for pictures that answer every beat and note. */
class Cues {
    private var last = Double.NaN

    /** [beat] is where the music is now, running on from pass to pass; NaN when nothing plays. */
    fun reached(beat: Double, tl: Timeline, onBeat: (first: Boolean) -> Unit, onNote: (LoopNote) -> Unit) {
        val from = last
        last = beat
        if (beat.isNaN()) return
        // Starting, or back after a long look away: begin from here.
        val since = if (from.isNaN() || beat < from || beat - from > 2) beat - 0.05 else from
        var count = floor(since) + 1
        while (count <= beat) {
            val inLoop = count.mod(tl.beats)
            onBeat(count >= 0 && tl.bars.any { kotlin.math.abs(it.start - inLoop) < 0.01 })
            count++
        }
        if (beat < 0) return
        var pass = floor(maxOf(since, 0.0) / tl.beats)
        while (pass * tl.beats <= beat) {
            val start = pass * tl.beats
            for (n in tl.notes) if (start + n.beat > since && start + n.beat <= beat) onNote(n)
            pass++
        }
    }
}

/** How hard a written note is shown. */
val LoopNote.shown: Float get() = if (accent) 1f else 0.75f

/** The voices a written note is made of. */
val LoopNote.voices: List<Voice> get() = notes.mapNotNull(Voice::of)
