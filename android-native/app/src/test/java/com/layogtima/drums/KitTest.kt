package com.layogtima.drums

import com.layogtima.drums.book.Timeline
import com.layogtima.drums.kit.KitMotion
import com.layogtima.drums.kit.KitShapes
import com.layogtima.drums.kit.Piece
import com.layogtima.drums.phone.Reminder
import com.layogtima.drums.sound.ClickSpotter
import com.layogtima.drums.sound.Cues
import com.layogtima.drums.sound.Machine
import com.layogtima.drums.sound.MidiEar
import com.layogtima.drums.sound.MidiReader
import com.layogtima.drums.sound.Onset
import com.layogtima.drums.sound.OnsetDetector
import com.layogtima.drums.sound.Voice
import java.io.File
import java.time.LocalDateTime
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin
import kotlin.random.Random
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class KitTest {
    private val shapes = KitShapes.parse(File("src/main/assets/kit.json").readText())

    @Test fun everyPieceCanBeHitInItsMiddle() {
        for (p in shapes.pieces) {
            if (p.ghost) continue
            assertEquals(p.id, shapes.pick(p.x, p.y, 0f)?.piece?.id)
        }
        assertNull(shapes.pick(5f, 5f, 0f))
    }

    @Test fun standingUprightEveryPieceIsStillWhereItLooks() {
        val frame = shapes.frame(upright = true)
        for (p in shapes.pieces) {
            if (p.ghost) continue
            val by = shapes.move(p.id, true)?.by ?: listOf(0f, 0f)
            val x = p.x + by[0]
            val y = p.y + by[1]
            assertEquals(p.id, shapes.pick(x, y, 0f, upright = true)?.piece?.id)
            assertTrue("${p.id} is in the picture", x > frame.x && x < frame.x + frame.w && y > frame.y && y < frame.y + frame.h)
        }
    }

    @Test fun everyDrumMachineHasSomethingForEveryDrum() {
        val library = Json.parseToJsonElement(File("src/main/assets/machines.json").readText()).jsonObject
        val parts = library.getValue("parts").jsonObject
        val machines = Json.decodeFromJsonElement<List<Machine>>(library.getValue("machines"))
        assertEquals(machines.size, machines.map { it.id }.toSet().size)
        for (m in machines) for (v in Voice.entries) {
            val choices = parts.getValue(v.name).jsonArray.map { it.jsonObject.getValue("s").jsonPrimitive.content }
            assertTrue("${m.name}: $v", choices.any { m.file(it, emptyMap()) != null })
        }
    }

    @Test fun shufflingAlwaysFindsAnotherRecording() {
        val m = Machine("m", "A", "B", 1f, mapOf("bd" to listOf("1", "2", "3"), "sd" to listOf("only")))
        var takes = emptyMap<String, Int>()
        repeat(50) {
            val next = m.others(takes)
            assertTrue(m.file("bd", next) != m.file("bd", takes))
            assertEquals("only", m.file("sd", next))
            takes = next
        }
    }

    @Test fun theMiddleIsLouderThanTheEdge() {
        val snare = shapes.piece("snare")
        val middle = shapes.pick(snare.x, snare.y, 0f)!!.vel
        val edge = shapes.pick(snare.x - snare.rx * 0.9f, snare.y, 0f)!!.vel
        assertTrue("$middle against $edge", middle > edge + 0.3f)
        assertTrue(shapes.pick(shapes.piece("ride").x, shapes.piece("ride").y, 0f)!!.bell)
    }

    @Test fun everyVoiceHasAPieceToLightUp() {
        for (v in Voice.entries) shapes.piece(shapes.plays.getValue(v))
        for (note in 0..127) shapes.voiceFor(note)
        assertEquals(Voice.snare, shapes.voiceFor(38))
        assertEquals(Voice.hatC, shapes.voiceFor(22))
    }

    @Test fun aHitMovesTheKitAndThenItRests() {
        val m = KitMotion(shapes)
        m.step(1.0)
        m.struck(Voice.snare, 0.9f)
        assertTrue(m.step(1.016))
        assertTrue(m.of("snare").hit > 0.7)
        var t = 1.016
        var frames = 0
        while (m.step(t)) {
            t += 0.016
            frames++
            assertTrue("still moving after a minute", frames < 3750)
        }
        assertEquals(0.0, m.of("snare").hit, 0.0)
    }

    @Test fun theHiHatOpensWithTheFootAndChicksWhenItComesDown() {
        val m = KitMotion(shapes)
        assertFalse(m.foot(down = true))
        assertTrue(m.hatOpen)
        for (i in 0..60) m.step(i * 0.016)
        assertEquals(1.0, m.of("hat").open, 0.01)
        assertTrue(m.foot(down = false))
        assertFalse(m.foot(down = false))
        assertEquals(Piece.Kind.hat, m.of("hat").piece.kind)
    }

    // ── electronic kits ──

    private class Notes : MidiEar {
        val heard = mutableListOf<String>()
        override fun note(note: Int, vel: Float) { heard += "$note:${(vel * 127).toInt()}" }
        override fun grabbed(note: Int) { heard += "grab $note" }
        override fun pedal(open: Float) { heard += "pedal ${(open * 10).toInt()}" }
    }

    private fun read(vararg messages: List<Int>) = Notes().also { n ->
        val r = MidiReader(n)
        for (m in messages) r.read(ByteArray(m.size) { m[it].toByte() }, 0, m.size)
    }.heard

    @Test fun readsMidiHoweverItArrives() {
        assertEquals(listOf("38:100"), read(listOf(0x99, 38, 100)))
        // Split in two; the first byte left out the second time; a clock tick in the middle; a note let go.
        assertEquals(listOf("38:100", "36:90", "42:80"), read(listOf(0x99, 38), listOf(100, 36, 0xF8, 90, 42, 80, 42, 0)))
        assertEquals(listOf("grab 49", "pedal 10", "pedal 0"), read(listOf(0xA9, 49, 127, 0xB9, 4, 0, 4, 127)))
        assertEquals(listOf("38:64"), read(listOf(0xF0, 1, 2, 3, 0xF7, 0xC9, 5, 0x99, 38, 64)))
    }

    // ── the microphone ──

    private val rate = 48000

    private fun listen(sound: FloatArray): List<Onset> {
        val found = mutableListOf<Onset>()
        val d = OnsetDetector(rate) { found += it }
        sound.toList().chunked(480).forEach { d.process(it.toFloatArray()) }
        return found
    }

    private fun room(seconds: Double) = Random(7).let { r -> FloatArray((seconds * rate).toInt()) { (r.nextFloat() - 0.5f) * 0.004f } }

    @Test fun hearsEachHitOnceAndWhichKindItWas() {
        val sound = room(3.0)
        val r = Random(3)
        fun add(at: Double, f: (Double) -> Double) {
            val from = (at * rate).toInt()
            for (i in 0 until rate / 4) sound[from + i] += f(i / rate.toDouble()).toFloat()
        }
        add(0.5) { 0.6 * sin(2 * PI * 60 * it) * exp(-it * 18) }
        var last = 0.0
        add(1.2) { (r.nextDouble() * 2 - 1).let { n -> (n - last).also { last = n } } * 0.3 * exp(-it * 60) }
        add(2.0) { 0.5 * sin(2 * PI * 400 * it) * exp(-it * 30) }
        val hits = listen(sound)
        assertEquals(listOf(Voice.kick, Voice.hatC, Voice.snare), hits.map { it.like })
        assertEquals(0.5, hits[0].frame / rate.toDouble(), 0.006)
    }

    @Test fun staysQuietInAQuietRoom() = assertEquals(0, listen(room(4.0)).size)

    @Test fun tellsTheClickFromADrum() {
        val s = ClickSpotter()
        val beat = 60.0 / 80
        val late = 0.04 / beat
        for (b in -4..-2) assertTrue(s.isClick(b + late, beat, 0.1f, false))
        assertTrue("on the click, and as quiet", s.isClick(3 + late, beat, 0.1f, false))
        assertFalse("on the click, but a real drum", s.isClick(3 + late, beat, 0.6f, false))
        assertFalse("between clicks", s.isClick(3.5 + late, beat, 0.1f, false))
        assertTrue("on an and, when those click too", s.isClick(3.5 + late, beat, 0.1f, true))
        s.reset()
        assertFalse("without a count-in there is nothing to go by", s.isClick(3 + late, beat, 0.1f, false))
    }

    // ── what the pictures are told ──

    @Test fun everyNoteIsToldOnceHoweverUnevenTheFrames() {
        val book = com.layogtima.drums.book.Book.parse(File("src/main/assets/book.json").readText())
        val r = Random(1)
        for (ex in book.exercises.take(40)) {
            val tl = Timeline.of(ex)
            val cues = Cues()
            var notes = 0
            var beats = 0
            var at = -tl.countIn + 0.01
            cues.reached(at, tl, {}, {})
            while (at < tl.beats * 3 - 0.01) {
                at = minOf(at + r.nextDouble(0.005, 0.4), tl.beats * 3 - 0.01)
                cues.reached(at, tl, { beats++ }, { notes++ })
            }
            assertEquals(ex.id, tl.notes.size * 3, notes)
            assertEquals(ex.id, kotlin.math.ceil(tl.beats * 3 - 0.01).toInt() + tl.countIn.toInt() - 1, beats)
        }
    }

    // ── the reminder ──

    @Test fun remindsTodayIfThereIsTimeAndTomorrowIfNot() {
        val now = LocalDateTime.of(2026, 12, 31, 18, 30)
        assertEquals(LocalDateTime.of(2026, 12, 31, 19, 0), Reminder.next(now, 19 * 60))
        assertEquals(LocalDateTime.of(2027, 1, 1, 18, 30), Reminder.next(now, 18 * 60 + 30))
    }
}
