package com.layogtima.drums

import com.layogtima.drums.book.Book
import com.layogtima.drums.book.Box
import com.layogtima.drums.book.PARTS
import com.layogtima.drums.book.Timeline
import com.layogtima.drums.book.spoken
import com.layogtima.drums.music.NoteKey
import com.layogtima.drums.music.OvalMark
import com.layogtima.drums.music.PathMark
import com.layogtima.drums.music.WordMark
import com.layogtima.drums.music.readEngraving
import java.io.File
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BookTest {
    private val book = Book.parse(File("src/main/assets/book.json").readText())

    @Test
    fun `every exercise is here, once`() {
        assertEquals(104, book.exercises.size)
        assertEquals(104, book.exercises.map { it.id }.toSet().size)
        assertEquals(PARTS.map { it.first }.drop(1).toSet(), book.sections.map { it.part }.toSet())
    }

    @Test
    fun `every side box has something in it`() {
        val boxes = book.sections.flatMap { it.items }.filterIsInstance<Box>()
        assertEquals(4, boxes.size)
        boxes.forEach { assertTrue(it.blocks.size > 1) }
    }

    @Test
    fun `timelines match the website's for every exercise`() {
        val web: Map<String, Timeline> = Json.decodeFromString(File("src/test/resources/timelines.json").readText())
        assertEquals(web.keys, book.exercises.map { it.id }.toSet())
        book.exercises.forEach { assertEquals(it.id, web[it.id], Timeline.of(it)) }
    }

    @Test
    fun `every engraved shape is read, and every note in the music can be lit`() {
        for (ex in book.exercises) for (part in ex.parts) {
            val keys = part.systems.flatMap { s ->
                val marks = readEngraving(s.svg)
                assertEquals(ex.id, Regex("<(path|ellipse|circle|rect|text)").findAll(s.svg).count(), marks.size)
                marks.mapNotNull { it.note }
            }.toSet()
            part.bars.forEachIndexed { b, bar ->
                // A bar drawn as a repeat sign has no notes of its own to light (two of them, in G4).
                if (keys.none { it.bar == b }) return@forEachIndexed
                for (e in bar.events) assertTrue("${ex.id} bar $b beat ${e.t}", NoteKey(b, e.t) in keys)
            }
        }
    }

    @Test
    fun `shapes land where the engraver put them`() {
        val marks = readEngraving(
            """<svg viewBox="0 0 1 1"><g class="ev" data-b="1" data-t="0.5"><ellipse cx="14.9" cy="2.7" rx="1.19" ry="0.79" transform="rotate(-20 14.9 2.7)"/></g>""" +
                """<g transform="translate(88.69 0) scale(1.8)"><path d="M0,0Z"/></g><text x="1" y="2" class="ct amp" text-anchor="middle">&amp;</text></svg>""",
        )
        assertEquals(OvalMark(NoteKey(1, 50), 14.9f, 2.7f, 1.19f, 0.79f, -20f), marks[0])
        assertEquals(PathMark(null, "M0,0Z", null, true, 88.69f, 0f, 1.8f), marks[1])
        assertEquals(WordMark(null, 1f, 2f, "&", "ct amp", true), marks[2])
    }

    @Test
    fun `a line of music can be read aloud`() {
        val part = book.exercises.first { it.id == "D6" }.parts[0]
        assertTrue(spoken(part, part.systems[0]).startsWith("Bar 1: 1 bass drum, 2 snare, 3 hi-hat, 4 hi-hat. Bar 2:"))
    }
}
