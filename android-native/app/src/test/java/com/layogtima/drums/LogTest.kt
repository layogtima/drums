package com.layogtima.drums

import com.layogtima.drums.store.LogEntry
import com.layogtima.drums.store.minutesThisWeek
import com.layogtima.drums.store.streak
import java.time.LocalDate
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Test

class LogTest {
    private val zone = ZoneId.of("Asia/Kolkata")
    private val today = LocalDate.of(2026, 12, 17)
    private fun ago(days: Long, seconds: Int = 60) =
        LogEntry(today.minusDays(days).atTime(23, 30).atZone(zone).toInstant().toEpochMilli(), "D6", "", 80, seconds, 1)

    @Test
    fun `days in a row count back from today, or from yesterday`() {
        assertEquals(0, streak(emptyList(), today, zone))
        assertEquals(3, streak(listOf(ago(2), ago(1), ago(0), ago(0)), today, zone))
        assertEquals(2, streak(listOf(ago(2), ago(1)), today, zone))
        assertEquals(1, streak(listOf(ago(3), ago(2), ago(0)), today, zone))
        assertEquals(0, streak(listOf(ago(2)), today, zone))
    }

    @Test
    fun `minutes are this week's, rounded up`() {
        val now = ago(0).at
        assertEquals(2, minutesThisWeek(listOf(ago(9, 600), ago(1, 61)), now))
        assertEquals(0, minutesThisWeek(emptyList(), now))
    }
}
