package com.layogtima.drums

import com.layogtima.drums.store.Saved
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SavedTest {
    @Test
    fun `a faster tempo covers the slower ones`() {
        val s = Saved().toggleCleared("D6", 80)
        assertTrue(s.isCleared("D6", 60))
        assertTrue(s.isCleared("D6", 80))
        assertFalse(s.isCleared("D6", 90))
        assertFalse(s.isCleared("D7", 60))
    }

    @Test
    fun `taking a tempo back takes the faster ones too, and keeps the slower`() {
        val s = Saved().toggleCleared("D6", 60).toggleCleared("D6", 100).toggleCleared("D6", 80)
        assertEquals(listOf(60), s.cleared["D6"])
        assertTrue(s.toggleCleared("D6", 60).cleared.isEmpty())
    }

    @Test
    fun `an empty note is no note`() {
        val s = Saved().withNote("D6", "Elbows")
        assertEquals("Elbows", s.notes["D6"])
        assertTrue(s.withNote("D6", "  ").notes.isEmpty())
    }
}
