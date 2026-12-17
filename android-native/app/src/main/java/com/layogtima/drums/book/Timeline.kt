package com.layogtima.drums.book

import kotlin.math.roundToLong
import kotlinx.serialization.Serializable

// An exercise flattened onto one loop of beats: where the clicks fall and what the demo plays.
// The same as app/src/timeline.ts, and tested against what that makes of every exercise.

@Serializable
data class LoopBar(val start: Double, val len: Double, val part: Int, val index: Int, val free: Boolean)

@Serializable
data class LoopNote(val beat: Double, val notes: String, val accent: Boolean, val bar: Int)

/** [inBar] 0 is the first beat of a bar. [sub] is an "and", halfway between two beats. */
@Serializable
data class LoopClick(val beat: Double, val inBar: Int, val bar: Int, val sub: Boolean)

/** [countIn] is the beats of counting before the first pass: one bar of the opening time signature. */
@Serializable
data class Timeline(
    val beats: Double,
    val bars: List<LoopBar>,
    val notes: List<LoopNote>,
    val clicks: List<LoopClick>,
    val countIn: Double,
) {
    /** The bar a loop beat falls in. */
    fun barAt(beat: Double): Int = bars.indexOfLast { it.start <= beat + 1e-9 }.coerceAtLeast(0)

    companion object {
        fun of(exercise: Exercise): Timeline {
            val bars = mutableListOf<LoopBar>()
            val notes = mutableListOf<LoopNote>()
            val clicks = mutableListOf<LoopClick>()
            var start = 0.0
            exercise.parts.forEachIndexed { pi, part ->
                part.bars.forEachIndexed { bi, bar ->
                    val b = bars.size
                    bars += LoopBar(start, bar.len, pi, bi, bar.free)
                    var k = 0
                    while (k < bar.len) {
                        clicks += LoopClick(start + k, k, b, sub = false)
                        if (k + 0.5 < bar.len) clicks += LoopClick(start + k + 0.5, k, b, sub = true)
                        k++
                    }
                    for (e in bar.events) notes += LoopNote(tidy(start + e.t), e.n, e.accent, b)
                    start = tidy(start + bar.len)
                }
            }
            notes.sortBy { it.beat }
            return Timeline(start, bars, notes, clicks, bars.firstOrNull()?.len ?: 4.0)
        }

        private fun tidy(v: Double) = (v * 1e4).roundToLong() / 1e4
    }
}
