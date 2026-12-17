package com.layogtima.drums.kit

import com.layogtima.drums.sound.Voice
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

/** How long a piece's name stays after it is played, then how long it takes to go. */
private const val NAME_HOLD = 1.2
private const val NAME_FADE = 0.6

private val SWEEP = listOf("hat", "crashL", "snare", "tom1", "tom2", "kick", "floor", "ride")

/**
 * How the painted kit moves: as the real thing would, only gently. A drum swells and dips a little, a cymbal tips
 * on its stand and settles, the hi-hat's top cymbal lifts with the foot. Nothing here draws; KitPainting asks it
 * where everything is.
 */
class KitMotion(private val shapes: KitShapes) : Stage.Picture {
    class Mover(val piece: Piece, internal val phase: Double) {
        var hit = 0.0
        var hitAt = -9.0
        var amp = 0.0

        /** The afterglow of a hit: slower to fade than the flash. */
        var lum = 0.0
        var glow = 0.0
        var open = 0.0
        internal var flash = 0.0
    }

    val movers = shapes.pieces.mapIndexed { i, p -> Mover(p, i * 1.7) }
    private val byId = movers.associateBy { it.piece.id }

    /** Asked for less motion: no drifting. */
    var still = false
    var pedalOpen = 0.0
    private var now = 0.0
    private var feet = 0
    private var played = false
    private var sweepAt = -1.0

    /** The cymbals drift only while something is going on, so a kit nobody is playing costs nothing. */
    private var alive = 0.0

    fun of(id: String): Mover = byId.getValue(id)

    /** The hi-hat pedal is held, by a finger, so the cymbals are apart. Returns true when it comes down again. */
    fun foot(down: Boolean): Boolean {
        played = true
        val was = feet
        feet = max(0, feet + if (down) 1 else -1)
        return was > 0 && feet == 0
    }

    val hatOpen get() = feet > 0

    override fun struck(voice: Voice, vel: Float) {
        played = true
        if (voice == Voice.hatPedal) {
            val pedal = of("hatPedal")
            pedal.hit = 1.0
            pedal.lum = max(pedal.lum, 0.6)
            pedal.hitAt = now
            val hat = of("hat")
            hat.hitAt = now
            hat.amp = 0.35
            hat.lum = max(hat.lum, 0.5)
            return
        }
        if (voice == Voice.kick) {
            val pedal = of("kickPedal")
            pedal.hit = 1.0
            pedal.hitAt = now
            pedal.lum = max(pedal.lum, vel * 0.7)
        }
        val m = of(shapes.plays.getValue(voice))
        if (voice == Voice.hatO && feet == 0) m.flash = 1.0
        m.hit = max(m.hit, vel.toDouble())
        m.lum = max(m.lum, vel.toDouble())
        m.amp = vel.toDouble()
        m.hitAt = now
    }

    /** A hand on a cymbal stops it swaying as well as ringing. */
    fun grab(voice: Voice) {
        of(shapes.plays.getValue(voice)).amp = 0.0
    }

    /** Move on to [at] (seconds). Returns whether anything is still moving. */
    fun step(at: Double): Boolean {
        val dt = (at - now).coerceIn(0.0, 0.05)
        now = at
        var busy = false
        if (sweepAt < 0) sweepAt = at + 0.5
        // An invitation: colour passing once across the kit, until somebody plays it.
        val since = at - sweepAt
        val sweeping = !played && since < SWEEP.size * 0.24 + 1.7
        SWEEP.forEachIndexed { i, id ->
            val t = since - i * 0.24
            of(id).glow = if (sweeping && t > 0 && t < 1.6) sin(t / 1.6 * Math.PI).pow(2) else 0.0
        }
        busy = busy || sweeping
        for (m in movers) {
            m.hit = fade(m.hit, dt, 6.0, 0.004)
            m.lum = fade(m.lum, dt, 1.3, 0.01)
            if (m.hit > 0 || m.lum > 0 || (at - m.hitAt < 2.2 && m.amp > 0)) busy = true
            if (m.piece.kind == Piece.Kind.hat) {
                m.flash = fade(m.flash, dt, 6.0, 0.01)
                val want = if (feet > 0 || m.flash > 0.3) 1.0 else pedalOpen
                val gap = want - m.open
                if (abs(gap) > 0.002) {
                    m.open += gap * (1 - exp(-dt * 22))
                    busy = true
                } else {
                    m.open = want
                }
            }
        }
        alive += ((if (busy) 1.0 else 0.0) - alive) * (1 - exp(-dt * 1.2))
        return busy || alive > 0.01
    }

    private fun fade(v: Double, dt: Double, rate: Double, end: Double) = if (v > end) v * exp(-dt * rate) else 0.0

    /** How awake a piece is: nothing at rest, everything just after it is struck. */
    fun wake(m: Mover): Double = (m.lum + m.glow * 0.45).coerceIn(0.0, 1.0)

    fun age(m: Mover): Double = now - m.hitAt

    /** A foot's stroke: quick down, back up, ramping in over 30 ms so the beater is seen to travel. */
    fun press(m: Mover, rate: Double): Double {
        val a = age(m)
        return if (a !in 0.0..1.0) 0.0 else exp(-a * rate) * min(1.0, a / 0.03)
    }

    /** A struck cymbal tips and settles: slowly, and not for long. */
    fun tip(m: Mover, damp: Double, freq: Double): Double = m.amp * exp(-age(m) * damp) * 0.045 * sin(age(m) * freq)

    fun squash(m: Mover, damp: Double, freq: Double): Double =
        1 + m.amp * exp(-age(m) * damp) * 0.06 * abs(sin(age(m) * freq * 1.3 + 0.8))

    /** The slow drift of a cymbal on its stand. */
    fun drift(m: Mover, size: Double): Double =
        if (still) 0.0 else alive * size * (sin(now * 0.55 + m.phase) + 0.4 * sin(now * 1.31 + m.phase * 2.3))

    /** How much of a piece's name shows: while it is played and a moment after, and before anything has been. */
    fun name(m: Mover): Double {
        val since = age(m)
        val lit = if (since < NAME_HOLD) 1.0 else 1 - (since - NAME_HOLD) / NAME_FADE
        return maxOf(lit, m.glow, if (played) 0.0 else 0.5).coerceIn(0.0, 1.0)
    }
}
