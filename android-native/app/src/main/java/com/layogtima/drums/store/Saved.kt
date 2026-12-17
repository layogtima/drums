package com.layogtima.drums.store

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.core.CorruptionException
import androidx.datastore.core.Serializer
import androidx.datastore.core.handlers.ReplaceFileCorruptionHandler
import androidx.datastore.dataStore
import java.io.InputStream
import java.io.OutputStream
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json

/** One sitting: when it ended, what, how fast, for how long, and how many times through. */
@Serializable
data class LogEntry(val at: Long, val id: String, val title: String, val bpm: Int, val seconds: Int, val passes: Int)

/** What the app remembers, on this phone and nowhere else. */
@Serializable
data class Saved(
    /** The exercise on the stand. */
    val last: String = "D11",
    /** Its name, for the widget and the reminder, which have no book to look in. */
    val title: String = "",
    /** The part of the book being shown. */
    val part: String = "all",
    val bpm: Map<String, Int> = emptyMap(),
    /** Tempos marked done, by ear, per exercise. */
    val cleared: Map<String, List<Int>> = emptyMap(),
    val notes: Map<String, String> = emptyMap(),
    val log: List<LogEntry> = emptyList(),
    val click: Boolean = true,
    val ands: Boolean = false,
    val countIn: Boolean = true,
    val demo: Boolean = false,
    /** Each beat as a tap under the fingers. */
    val feel: Boolean = false,
    /** The line that follows the music, and the notes lighting as they pass. */
    val line: Boolean = true,
    /** Which kit it plays: see kits.json. */
    val kit: String = "wood",
    /** Which recording of each sound, for a drum machine that has several. */
    val takes: Map<String, Map<String, Int>> = emptyMap(),
    /** The light show in bright colours, or the booklet's four. */
    val neon: Boolean = true,
    /** When to be reminded to practise, in minutes after midnight. Null is never. */
    val remindAt: Int? = null,
) {
    /** A tempo counts as done if it, or anything faster, has been marked. */
    fun isCleared(id: String, bpm: Int): Boolean = cleared[id].orEmpty().any { it >= bpm }

    /** Mark a tempo done; or, if it already counts as done, take back it and everything faster. */
    fun toggleCleared(id: String, bpm: Int): Saved {
        val marks = cleared[id].orEmpty()
        val next = if (isCleared(id, bpm)) marks.filter { it < bpm } else marks + bpm
        return copy(cleared = if (next.isEmpty()) cleared - id else cleared + (id to next))
    }

    fun logged(entry: LogEntry): Saved = copy(log = (log + entry).takeLast(2000))

    fun withNote(id: String, text: String): Saved = copy(notes = if (text.isBlank()) notes - id else notes + (id to text))
}

private object SavedSerializer : Serializer<Saved> {
    private val json = Json { ignoreUnknownKeys = true }
    override val defaultValue = Saved()

    override suspend fun readFrom(input: InputStream): Saved = try {
        json.decodeFromString(input.readBytes().decodeToString())
    } catch (e: SerializationException) {
        throw CorruptionException("Unreadable save", e)
    }

    override suspend fun writeTo(t: Saved, output: OutputStream) = output.write(json.encodeToString(Saved.serializer(), t).encodeToByteArray())
}

val Context.savedStore: DataStore<Saved> by dataStore(
    fileName = "saved.json",
    serializer = SavedSerializer,
    corruptionHandler = ReplaceFileCorruptionHandler { Saved() },
)
