package com.layogtima.drums.sound

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.round

/** A hit, heard: when (the frame it was noticed on), how loud, and where its energy was. */
data class Onset(val frame: Long, val peak: Float, val low: Float, val mid: Float, val high: Float) {
    /** Which part of the kit it sounds most like. A hint, not a verdict. */
    val like: Voice
        get() = when {
            low >= 0.45f -> Voice.kick
            high >= 0.35f && high > low -> Voice.hatC
            else -> Voice.snare
        }

    /** How hard to show it. */
    val vel: Float get() = 0.35f + min(1f, peak * 2.5f) * 0.65f
}

/**
 * Hears a hit. A drum stroke is a sudden jump in loudness, so this follows the sound with two envelopes, one quick
 * and one slow, and calls it a hit when the quick one leaps clear of the slow one. The same as app/src/onset.ts.
 */
class OnsetDetector(
    rate: Int,
    private val ratio: Float = 3.2f,
    private val floor: Float = 0.012f,
    hold: Float = 0.055f,
    private val heard: (Onset) -> Unit,
) {
    private val hold = round(hold * rate).toInt()
    private val window = round(0.03f * rate).toInt()
    private val dc = exp(-2 * PI * 30 / rate).toFloat()
    private val release = exp(-1 / (0.008 * rate)).toFloat()
    private val slowly = (1 - exp(-1 / (0.12 * rate))).toFloat()
    private val lowK = (1 - exp(-2 * PI * 150 / rate)).toFloat()
    private val highK = (1 - exp(-2 * PI * 5000 / rate)).toFloat()

    private var x1 = 0f
    private var hp = 0f
    private var fast = 0f
    private var slow = 0f
    private var lp = 0f
    private var hlp = 0f
    private var since = 1_000_000_000
    private var left = 0
    private var frame = 0L
    private var at = 0L
    private var peak = 0f
    private var eLow = 0f
    private var eHigh = 0f
    private var eAll = 0f

    fun process(block: FloatArray, n: Int = block.size) {
        for (i in 0 until n) {
            val x = block[i]
            // Take out rumble, then follow the size of what is left.
            hp = dc * (hp + x - x1)
            x1 = x
            val a = abs(hp)
            fast = if (a > fast) a else fast * release
            since++
            if (left > 0) {
                lp += lowK * (hp - lp)
                hlp += highK * (hp - hlp)
                val high = hp - hlp
                eLow += lp * lp
                eHigh += high * high
                eAll += hp * hp
                if (a > peak) peak = a
                if (--left == 0) {
                    val all = if (eAll > 0) eAll else 1f
                    val lowShare = min(1f, eLow / all)
                    val highShare = min(1 - lowShare, eHigh / all)
                    heard(Onset(at, peak, lowShare, 1 - lowShare - highShare, highShare))
                }
            } else if (since > hold && fast > floor && fast > slow * ratio) {
                since = 0
                left = window
                at = frame
                peak = a
                eLow = 0f
                eHigh = 0f
                eAll = 0f
                lp = 0f
                hlp = 0f
            }
            slow += slowly * (fast - slow)
            frame++
        }
    }
}

/**
 * Tells the click, coming back in through the microphone, from a drum. Nobody plays during the count-in, so what is
 * heard then is the click: how late it arrives, and how loud. After that, a sound that lands where a click should
 * and is no louder than one is the click.
 */
class ClickSpotter {
    private val gaps = ArrayList<Double>()
    private var loud = 0f

    fun reset() {
        gaps.clear()
        loud = 0f
    }

    /** [beat] is where the music was when the sound arrived, [seconds] how long a beat lasts. */
    fun isClick(beat: Double, seconds: Double, peak: Float, ands: Boolean): Boolean {
        val grid = if (ands) 2 else 1
        if (beat < -0.5) {
            val gap = (beat - kotlin.math.floor(beat)) * seconds
            if (gap < 0.35) {
                gaps += gap
                loud = maxOf(loud, peak)
            }
            return true
        }
        if (gaps.size < 2) return false
        val late = gaps.sorted()[gaps.size / 2] / seconds
        val off = abs((beat - late) - round((beat - late) * grid) / grid) * seconds
        return off < 0.025 && peak < loud * 1.8f
    }
}
