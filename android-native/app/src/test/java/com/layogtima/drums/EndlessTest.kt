package com.layogtima.drums

import com.layogtima.drums.book.Endless
import com.layogtima.drums.book.EndlessBars
import com.layogtima.drums.music.BoxMark
import com.layogtima.drums.music.NoteKey
import com.layogtima.drums.music.OvalMark
import com.layogtima.drums.music.WordMark
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class EndlessTest {
    private val bars = EndlessBars.parse(File("src/main/assets/endless.json").readText())

    @Test
    fun `every phrase is four bars of four, and its notes are all on the page`() {
        for (show in listOf(false, true)) {
            val run = Endless(bars, seed = 7) { show }
            repeat(60) { pass ->
                val p = run.phrase(pass)
                assertEquals(16.0, p.timeline.beats, 0.0)
                val systems = p.exercise.parts[0].systems
                assertEquals(listOf(0, 1, 2, 3), systems.flatMap { s -> s.bars.map { it.index } })
                val keys = systems.flatMap { it.marks!! }.mapNotNull { it.note }.toSet()
                p.exercise.parts[0].bars.forEachIndexed { b, bar ->
                    if (keys.any { it.bar == b }) bar.events.forEach { assertTrue("pass $pass bar $b beat ${it.t}", NoteKey(b, it.t) in keys) }
                }
            }
        }
    }

    @Test
    fun `the second bar of a line has no clef of its own, and sits clear of the first`() {
        val system = Endless(bars, seed = 3).phrase(0).exercise.parts[0].systems[0]
        val marks = system.marks!!
        assertEquals(2, marks.filterIsInstance<BoxMark>().count { it.h > 3 && it.x < 10 })
        assertEquals(2, marks.filterIsInstance<WordMark>().count { it.style == "ts" })
        assertTrue(marks.filterIsInstance<OvalMark>().filter { it.note?.bar == 1 }.all { it.cx > system.bars[0].x1 })
    }

    @Test
    fun `a phrase stays as written until it is forgotten`() {
        val run = Endless(bars, seed = 1)
        val third = run.phrase(2)
        assertSame(third, run.phrase(2))
        run.forget(2)
        assertNotSame(third, run.phrase(2))
    }
}
