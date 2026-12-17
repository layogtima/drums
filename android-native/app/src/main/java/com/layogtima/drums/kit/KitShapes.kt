package com.layogtima.drums.kit

import com.layogtima.drums.sound.Voice
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** A region of the painting: a polygon (x, y, x, y…) or an ellipse (cx, cy, rx, ry, tilt). */
@Serializable
data class Region(val poly: List<Float>? = null, val ell: List<Float>? = null, val add: Boolean = true)

/** A part of the kit, and where to hit it: a drum's head, a cymbal's disc, the bass drum's front, a pedal's box. */
@Serializable
data class Piece(
    val id: String,
    val kind: Kind,
    val voice: Voice? = null,
    val name: String? = null,
    val bell: Boolean = false,
    /** Not drawn: another piece stands in for it (the right crash plays on the one painted crash). */
    val ghost: Boolean = false,
    val x: Float,
    val y: Float,
    val rx: Float = 0f,
    val ry: Float = 0f,
    val r: Float = 0f,
    val d: Float = 0f,
    val w: Float = 0f,
    val h: Float = 0f,
    val tilt: Float = 0f,
) {
    @Suppress("EnumEntryName")
    enum class Kind { cym, kick, pedal, drum, hat, hatpedal }
}

/** A hit on the picture: which piece, how hard (nearer the middle is harder), and whether it caught the bell. */
data class Struck(val piece: Piece, val vel: Float, val bell: Boolean = false)

/** Where everything is in the painted kit and what it plays: app/src/kit-shapes.ts, as the export script hands it over. */
@Serializable
class KitShapes(
    val width: Int,
    val height: Int,
    /** Back to front. */
    val pieces: List<Piece>,
    val paint: Map<String, Paint>,
    val patch: List<Patch>,
    /** Front to back: a nearer piece takes the pixels it shares with one behind it. */
    val claim: List<String>,
    val rod: Point,
    private val tint: Map<String, List<Int>>,
    val plays: Map<Voice, String>,
    private val midi: Map<Int, Voice>,
    private val octave: List<Voice>,
    /** The same kit rearranged for a phone held upright: see app/scripts/kit-tall.mjs. */
    val tall: Tall,
) {
    @Serializable
    class Tall(val frame: Frame, val moves: Map<String, Move>, val stands: List<Stand>)

    @Serializable
    class Frame(val x: Float, val y: Float, val w: Float, val h: Float)

    @Serializable
    class Move(val by: List<Float>, val name: List<Float> = listOf(0f, 0f), val trim: List<Float>? = null)

    /** A piece of the bare painting, and how far it moves. */
    @Serializable
    class Stand(val clip: Region, val by: List<Float>)

    /** As painted: everything where it is. */
    val asPainted = Frame(0f, 0f, width.toFloat(), height.toFloat())

    fun frame(upright: Boolean): Frame = if (upright) tall.frame else asPainted

    fun move(id: String, upright: Boolean): Move? = if (upright) tall.moves[id] else null

    /** How a piece is cut out, the point it moves about, and where its name goes. */
    @Serializable
    class Paint(val mask: List<Region>, val pivot: List<Float>, val label: List<Float>, val dark: Boolean)

    /** What shows behind a part that moves: the hole is filled with the painting from a little way off. */
    @Serializable
    class Patch(val into: String, val clip: Region, val from: List<Float>, val replace: Boolean)

    @Serializable
    class Point(val x: Float, val y: Float)

    private val byId = pieces.associateBy { it.id }

    fun piece(id: String): Piece = byId.getValue(id)

    /** The light a piece gives off when it is struck, as an opaque colour. */
    fun tint(id: String): Int = tint.getValue(id).let { (r, g, b) -> (0xFF shl 24) or (r shl 16) or (g shl 8) or b }

    /** What a note from an electronic kit plays. Anything off the drum map folds into one kit per octave. */
    fun voiceFor(note: Int): Voice = midi[note] ?: octave[note % 12]

    /** What is under a finger, nearest first. [pad] is how far it may miss by. */
    fun pick(x: Float, y: Float, pad: Float, upright: Boolean = false): Struck? = pieces.asReversed().firstNotNullOfOrNull {
        val by = move(it.id, upright)?.by
        hit(it, x - (by?.get(0) ?: 0f), y - (by?.get(1) ?: 0f), pad)
    }

    private fun hit(p: Piece, x: Float, y: Float, pad: Float): Struck? {
        if (p.ghost) return null
        val dx = x - p.x
        val dy = y - p.y
        fun struck(vel: Float, bell: Boolean = false) = Struck(p, vel.coerceIn(0.45f, 1f), bell)
        return when (p.kind) {
            Piece.Kind.drum -> {
                val n = hypot(dx / (p.rx + pad), dy / (p.ry + pad))
                when {
                    n <= 1 -> struck(1 - 0.42f * n)
                    abs(dx) <= p.rx + pad && dy >= 0 && dy <= p.d + p.ry + pad -> struck(0.62f)
                    else -> null
                }
            }
            Piece.Kind.kick -> {
                val n = hypot(dx, dy) / (p.r + pad)
                if (n <= 1) struck(1 - 0.3f * n) else null
            }
            Piece.Kind.cym, Piece.Kind.hat -> {
                // Into the cymbal's own tilt, then a generous oval: cymbals are thin targets.
                val c = cos(-p.tilt)
                val s = sin(-p.tilt)
                val along = dx * c - dy * s
                val across = dx * s + dy * c
                val tall = p.ry * 1.9f
                val n = hypot(along / (p.rx + pad), across / (tall + pad))
                if (n > 1) null else struck(0.95f - 0.25f * n, p.bell && abs(along) < p.rx * 0.2f && abs(across) < tall * 0.5f)
            }
            Piece.Kind.pedal, Piece.Kind.hatpedal ->
                if (abs(dx) <= p.w / 2 + pad && abs(dy) <= p.h / 2 + pad) struck(0.95f) else null
        }
    }

    companion object {
        fun parse(text: String): KitShapes = Json.decodeFromString(text)
    }
}
