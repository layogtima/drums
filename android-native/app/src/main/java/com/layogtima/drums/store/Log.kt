package com.layogtima.drums.store

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

// What the log adds up to. Days are the phone's own, midnight to midnight.

fun LogEntry.day(zone: ZoneId = ZoneId.systemDefault()): LocalDate = Instant.ofEpochMilli(at).atZone(zone).toLocalDate()

/** Days in a row with something played, counting back from today, or from yesterday while today is still empty. */
fun streak(log: List<LogEntry>, today: LocalDate = LocalDate.now(), zone: ZoneId = ZoneId.systemDefault()): Int {
    val days = log.mapTo(HashSet()) { it.day(zone) }
    var day = if (today in days) today else today.minusDays(1)
    var n = 0
    while (day in days) {
        n++
        day = day.minusDays(1)
    }
    return n
}

/** Whole minutes in the last seven days, rounded up. */
fun minutesThisWeek(log: List<LogEntry>, now: Long = System.currentTimeMillis()): Int =
    (log.filter { it.at >= now - 7 * 86_400_000L }.sumOf { it.seconds } + 59) / 60
