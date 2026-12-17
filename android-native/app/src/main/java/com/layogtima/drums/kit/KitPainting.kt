package com.layogtima.drums.kit

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import androidx.core.graphics.ColorUtils
import androidx.core.graphics.createBitmap
import androidx.core.graphics.withSave
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

private const val MOON = 0xFFFFF6D6.toInt()

/**
 * The drum set: a watercolour of a real kit, cut into layers so each piece can move on its own. What is left over
 * (stands, legs, the bottom hi-hat cymbal) stays still underneath. Pieces only ever grow, never shrink, so no gap
 * opens where one was cut out.
 */
class KitPainting(val shapes: KitShapes, painting: Bitmap) {
    private class Layer(val x: Float, val y: Float, val img: Bitmap, tint: Int) {
        val lit = Paint(Paint.FILTER_BITMAP_FLAG).apply {
            colorFilter = PorterDuffColorFilter(tint, PorterDuff.Mode.SRC_IN)
            xfermode = PorterDuffXfermode(PorterDuff.Mode.ADD)
        }
        val halo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            xfermode = PorterDuffXfermode(PorterDuff.Mode.ADD)
            val clear = ColorUtils.setAlphaComponent(tint, 0)
            shader = RadialGradient(0f, 0f, 1f, intArrayOf(tint, tint, clear), floatArrayOf(0f, 0.3f, 1f), Shader.TileMode.CLAMP)
        }
        val halfW = img.width / 2f
        val halfH = img.height / 2f
        val reach = max(img.width, img.height) * 0.62f
    }

    private val base: Bitmap

    /** The stands, moved to where an upright kit needs them. */
    private val tallBase: Bitmap
    private val trims: Map<String, Path> = shapes.tall.moves.mapNotNull { (id, m) -> m.trim?.let { id to path(Region(poly = it)) } }.toMap()
    private val layers = HashMap<String, Layer>()

    private val plain = Paint(Paint.FILTER_BITMAP_FLAG)
    private val rod = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(230, 206, 204, 212)
        style = Paint.Style.STROKE
        strokeWidth = 3.2f
    }
    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        xfermode = PorterDuffXfermode(PorterDuff.Mode.ADD)
    }
    private val words = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply { textAlign = Paint.Align.CENTER }
    private val over = Paint().apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.ADD) }
    private val sweep = Paint().apply {
        xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
        val none = ColorUtils.setAlphaComponent(MOON, 0)
        shader = LinearGradient(0f, 0f, 1f, 0f, intArrayOf(none, MOON, none), null, Shader.TileMode.CLAMP)
    }
    private val moonlight = PorterDuffColorFilter(MOON, PorterDuff.Mode.SRC_IN)
    private val onLayer = Paint(Paint.FILTER_BITMAP_FLAG).apply { colorFilter = moonlight }
    private val at = Matrix()
    private val box = RectF()

    init {
        val w = shapes.width
        val h = shapes.height
        val taken = createBitmap(w, h)
        val claimed = Canvas(taken)
        val into = Paint(Paint.ANTI_ALIAS_FLAG)
        fun mode(m: PorterDuff.Mode?) = into.apply { xfermode = m?.let(::PorterDuffXfermode) }
        for (id in shapes.claim) {
            val ops = shapes.paint.getValue(id).mask
            val mask = createBitmap(w, h)
            Canvas(mask).run { for (op in ops) drawPath(path(op), mode(if (op.add) null else PorterDuff.Mode.DST_OUT)) }
            val bounds = bounds(ops, w, h)
            val x = -bounds.left
            val y = -bounds.top
            val piece = createBitmap(bounds.width().toInt(), bounds.height().toInt())
            Canvas(piece).run {
                drawBitmap(mask, x, y, mode(null))
                drawBitmap(painting, x, y, mode(PorterDuff.Mode.SRC_IN))
                // What a nearer piece already took is not this one's.
                drawBitmap(taken, x, y, mode(PorterDuff.Mode.DST_OUT))
            }
            claimed.drawBitmap(mask, 0f, 0f, mode(null))
            layers[id] = Layer(bounds.left, bounds.top, piece, shapes.tint(id))
        }
        base = createBitmap(w, h)
        Canvas(base).run {
            drawBitmap(painting, 0f, 0f, mode(null))
            drawBitmap(taken, 0f, 0f, mode(PorterDuff.Mode.DST_OUT))
        }
        for (p in shapes.patch) {
            val target = layers[p.into]
            Canvas(target?.img ?: base).run {
                translate(-(target?.x ?: 0f), -(target?.y ?: 0f))
                clipPath(path(p.clip))
                if (p.replace) drawColor(0, PorterDuff.Mode.CLEAR)
                // Only into the hole: what is already there stays on top.
                drawBitmap(painting, -p.from[0], -p.from[1], mode(PorterDuff.Mode.DST_OVER))
            }
        }
        val frame = shapes.tall.frame
        tallBase = createBitmap(frame.w.toInt(), frame.h.toInt())
        Canvas(tallBase).run {
            for (stand in shapes.tall.stands) withSave {
                translate(stand.by[0] - frame.x, stand.by[1] - frame.y)
                clipPath(path(stand.clip))
                drawBitmap(base, 0f, 0f, mode(null))
            }
        }
        // Shown smaller than it was painted on most phones: this keeps its lines from crumbling.
        for (b in layers.values.map { it.img } + base + tallBase) b.setHasMipMap(true)
    }

    private fun path(r: Region) = Path().apply {
        val e = r.ell
        if (e != null) {
            addOval(RectF(e[0] - e[2], e[1] - e[3], e[0] + e[2], e[1] + e[3]), Path.Direction.CW)
            transform(Matrix().apply { setRotate(Math.toDegrees(e[4].toDouble()).toFloat(), e[0], e[1]) })
        } else {
            val p = r.poly!!
            moveTo(p[0], p[1])
            for (i in 2 until p.size step 2) lineTo(p[i], p[i + 1])
            close()
        }
    }

    private fun bounds(ops: List<Region>, w: Int, h: Int): RectF {
        val all = RectF()
        val one = RectF()
        for (op in ops) {
            if (!op.add) continue
            @Suppress("DEPRECATION")
            path(op).computeBounds(one, true)
            if (all.isEmpty) all.set(one) else all.union(one)
        }
        return RectF(
            max(0f, floor(all.left) - 2),
            max(0f, floor(all.top) - 2),
            min(w.toFloat(), ceil(all.right) + 2),
            min(h.toFloat(), ceil(all.bottom) + 2),
        )
    }

    /**
     * Draw it as it is now, in the painting's own pixels, as painted or rearranged [upright]. [px] is one screen
     * pixel, and [names] how big a name is, or 0.
     */
    fun draw(c: Canvas, m: KitMotion, px: Float, names: Float, face: Typeface, upright: Boolean) {
        c.withSave {
            // The bass drum's thump goes through the floor: the whole kit sits down a hair.
            translate(0f, (1.3 * m.press(m.of("kickPedal"), 18.0)).toFloat())
            if (upright) drawBitmap(tallBase, shapes.tall.frame.x, shapes.tall.frame.y, plain) else drawBitmap(base, 0f, 0f, plain)
            for (mover in m.movers) {
                if (mover.piece.ghost || mover.piece.kind == Piece.Kind.pedal) continue
                val by = shapes.move(mover.piece.id, upright)?.by
                withSave {
                    if (by != null) translate(by[0], by[1])
                    piece(this, m, mover, px, trims[mover.piece.id].takeIf { upright })
                }
            }
            if (names > 0) names(this, m, names, face, upright)
        }
    }

    private fun piece(c: Canvas, m: KitMotion, mover: KitMotion.Mover, px: Float, trim: Path?) {
        val p = mover.piece
        val layer = layers[p.id] ?: return
        val (pivotX, pivotY) = shapes.paint.getValue(p.id).pivot
        val wake = m.wake(mover)
        val kick = m.press(m.of("kickPedal"), 16.0)
        var turn = 0.0
        var sx = 1.0
        var sy = 1.0
        var lift = 0.0
        var dip = 0.0
        var shine = 0.0
        when (p.kind) {
            Piece.Kind.drum -> {
                // The bass drum shakes the shells around it a little: the snare's wires most.
                sx = 1 + 0.024 * mover.hit + (if (p.id == "snare") 0.009 else 0.005) * kick
                sy = sx
                dip = 2.2 * mover.hit
            }
            Piece.Kind.kick -> {
                sx = 1 + 0.016 * mover.hit
                sy = sx
            }
            Piece.Kind.cym -> {
                // One cymbal struck sets the other humming, a little.
                val other = m.of(if (p.id == "ride") "crashL" else "ride")
                turn = m.tip(mover, 1.6, 7.0) + 0.22 * m.tip(other, 1.6, 7.0) + m.drift(mover, 0.004)
                sy = m.squash(mover, 1.6, 7.0)
                shine = mover.amp * Math.exp(-m.age(mover) * 1.1)
            }
            Piece.Kind.hat -> {
                turn = 0.6 * m.tip(mover, 3 + (1 - mover.open) * 4, 9.0) + m.drift(mover, 0.0025)
                lift = 11 * mover.open
                shine = 0.6 * mover.amp * Math.exp(-m.age(mover) * (2 + 5 * (1 - mover.open)))
            }
            // Toe down for the chick; toe up while the hi-hat is held open.
            Piece.Kind.hatpedal -> turn = -0.07 * m.press(mover, 12.0) + 0.06 * m.of("hat").open
            Piece.Kind.pedal -> Unit
        }
        if (wake > 0.01) halo(c, layer, wake)
        // The rod shows in the gap the top cymbal leaves.
        if (lift > 0.3) c.drawLine(shapes.rod.x, shapes.rod.y - lift.toFloat() - 6, shapes.rod.x, shapes.rod.y + 2, rod)
        c.withSave {
            about(pivotX, pivotY, turn, sx, sy, dip - lift)
            if (trim != null) clipPath(trim)
            paint(this, layer, (if (p.kind == Piece.Kind.hatpedal) 0.25 else 0.42) * wake)
            if (shine > 0.02) shine(this, layer, shine, m.age(mover))
            if (p.kind == Piece.Kind.kick) {
                // Its pedal, inside its motion: the beater swings in to the head, the footboard goes down.
                val glow = 0.42 * max(wake, m.wake(m.of("kickPedal")))
                withSave {
                    val (x, y) = shapes.paint.getValue("kickPedal").pivot
                    about(x, y, 0.05 * kick, 1.0, 1.0, 0.0)
                    paint(this, layers.getValue("kickPedal"), glow)
                }
                withSave {
                    val (x, y) = shapes.paint.getValue("kickBeater").pivot
                    about(x, y, 0.0, 1 - 0.05 * kick, 1 - 0.16 * kick, 0.0)
                    paint(this, layers.getValue("kickBeater"), glow)
                }
            }
        }
        rings(c, m, mover, px)
    }

    private fun Canvas.about(x: Float, y: Float, turn: Double, sx: Double, sy: Double, down: Double) {
        translate(x, y + down.toFloat())
        rotate(Math.toDegrees(turn).toFloat())
        scale(sx.toFloat(), sy.toFloat())
        translate(-x, -y)
    }

    /** Lit from behind: a soft halo in the piece's colour while it rings. */
    private fun halo(c: Canvas, layer: Layer, wake: Double) = c.withSave {
        translate(layer.x + layer.halfW, layer.y + layer.halfH)
        scale(layer.reach, layer.reach)
        layer.halo.alpha = (0.16 * wake * 255).toInt()
        drawCircle(0f, 0f, 1f, layer.halo)
    }

    /** A layer of the painting, then its colour laid over the paint while it rings. */
    private fun paint(c: Canvas, layer: Layer, lit: Double) {
        c.drawBitmap(layer.img, layer.x, layer.y, plain)
        if (lit <= 0.004) return
        layer.lit.alpha = (lit * 255).toInt().coerceAtMost(255)
        c.drawBitmap(layer.img, layer.x, layer.y, layer.lit)
    }

    /** Light running across a ringing cymbal, the way a stage light catches one as it moves. */
    private fun shine(c: Canvas, layer: Layer, amount: Double, age: Double) {
        val w = layer.img.width.toFloat()
        val h = layer.img.height.toFloat()
        box.set(layer.x, layer.y, layer.x + w, layer.y + h)
        over.alpha = (min(1.0, amount) * 0.38 * 255).toInt()
        val from = c.saveLayer(box, over)
        c.drawBitmap(layer.img, layer.x, layer.y, onLayer)
        at.setScale(w * 0.32f, 1f)
        at.postRotate(12f)
        at.postTranslate(layer.x + w * (((age * 0.85) % 1.5) - 0.41).toFloat(), layer.y)
        sweep.shader.setLocalMatrix(at)
        c.drawRect(box, sweep)
        c.restoreToCount(from)
    }

    /** After a drum is hit, two soft rings spread across its head in its colour. */
    private fun rings(c: Canvas, m: KitMotion, mover: KitMotion.Mover, px: Float) {
        val p = mover.piece
        val age = m.age(mover)
        if ((p.kind != Piece.Kind.drum && p.kind != Piece.Kind.kick) || age !in 0.0..1.1 || mover.amp <= 0) return
        val rx = if (p.r > 0) p.r else p.rx
        val ry = if (p.r > 0) p.r else p.ry
        ring.color = shapes.tint(p.id)
        ring.strokeWidth = px * 1.6f
        for (lag in doubleArrayOf(0.0, 0.16)) {
            val t = (age - lag) / 0.9
            if (t <= 0 || t >= 1) continue
            val e = (0.12 + 0.86 * (1 - (1 - t) * (1 - t))).toFloat()
            ring.alpha = ((1 - t) * 0.55 * mover.amp * (if (lag > 0) 0.6 else 1.0) * 255).toInt()
            val y = p.y + 2.2f * mover.hit.toFloat()
            c.drawOval(p.x - rx * e, y - ry * e, p.x + rx * e, y + ry * e, ring)
        }
    }

    /** Each piece's name, beside it in the painting, while it is being played. */
    private fun names(c: Canvas, m: KitMotion, size: Float, face: Typeface, upright: Boolean) {
        words.typeface = face
        words.textSize = size
        for (mover in m.movers) {
            val name = mover.piece.name ?: continue
            val a = m.name(mover)
            if (mover.piece.ghost || a <= 0.01) continue
            val spot = shapes.paint.getValue(mover.piece.id)
            // Names on the bass drum's pale head are written dark.
            words.color = if (spot.dark) DARK else ColorUtils.blendARGB(PALE, shapes.tint(mover.piece.id), (0.1 + 0.9 * max(m.wake(mover), 0.5)).toFloat())
            words.alpha = (a * 0.9 * 255).toInt()
            // Under the painting's own edge, where there is no paint to sit on.
            val under = if (mover.piece.kind == Piece.Kind.hatpedal) size * 0.5f else 0f
            val move = shapes.move(mover.piece.id, upright)
            val x = spot.label[0] + (move?.run { by[0] + this.name[0] } ?: 0f)
            val y = spot.label[1] + (move?.run { by[1] + this.name[1] } ?: 0f)
            c.drawText(name, x, y + size * 0.35f + under, words)
        }
    }

    private companion object {
        val DARK = 0xFF421454.toInt()
        val PALE = 0xFFDEC8D6.toInt()
    }
}
