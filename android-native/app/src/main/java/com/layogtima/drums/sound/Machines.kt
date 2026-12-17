package com.layogtima.drums.sound

import android.content.Context
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import kotlin.random.Random
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** One drum machine: its name, and for each sound it has, the recordings to choose from. */
@Serializable
data class Machine(val id: String, val maker: String, val model: String, val room: Float, val sounds: Map<String, List<String>>) {
    val name get() = "$maker $model"

    fun file(sound: String, takes: Map<String, Int>): String? = sounds[sound]?.let { it[(takes[sound] ?: 0).mod(it.size)] }

    /** A fresh recording of every sound that has more than one. */
    fun others(now: Map<String, Int>, random: Random = Random): Map<String, Int> = sounds.filterValues { it.size > 1 }.mapValues { (s, files) ->
        val pick = random.nextInt(files.size)
        if (pick == (now[s] ?: 0)) (pick + 1) % files.size else pick
    }

    /** Some machines have only one of everything. */
    val hasOthers get() = sounds.values.any { it.size > 1 }
}

/**
 * The classic drum machines, from the library the Strudel project shares. The app ships with the list, not the
 * sounds: a machine's own few files are fetched from GitHub the first time it is picked, and kept on the phone.
 */
class Machines(context: Context, text: String) {
    /** A machine has what it has: for each drum, what to use, best first. */
    @Serializable
    data class Part(val s: String, val gain: Float, val pan: Float, val rate: Float, val send: Float)

    @Serializable
    private class Library(val base: String, val parts: Map<Voice, List<Part>>, val machines: List<Machine>)

    private val library = Json.decodeFromString<Library>(text)

    // Not in the phone's backup: they can always be fetched again.
    private val shelf = File(context.noBackupFilesDir, "machines")

    val all: List<Machine> get() = library.machines

    fun find(id: String): Machine? = all.find { it.id == id }

    /** The recording each drum plays, with how to play it. */
    private fun parts(m: Machine, takes: Map<String, Int>): Map<Voice, Pair<Part, String>> = library.parts.mapNotNull { (voice, choices) ->
        choices.firstNotNullOfOrNull { p -> m.file(p.s, takes)?.let { voice to (p to it) } }
    }.toMap()

    private fun kept(file: String) = File(shelf, file.replace('/', '_'))

    /** Whether it can be played without the internet. */
    fun has(m: Machine, takes: Map<String, Int> = emptyMap()): Boolean = parts(m, takes).values.all { (_, file) -> kept(file).exists() }

    /** Fetch what is missing, and hand the machine to the engine. Throws an IOException if something can't be had. */
    suspend fun load(m: Machine, takes: Map<String, Int>) = withContext(Dispatchers.IO) {
        val parts = parts(m, takes)
        val few = Semaphore(6)
        val sounds = coroutineScope {
            parts.values.map { it.second }.distinct().map { file -> async { file to few.withPermit { get(file) } } }.awaitAll().toMap()
        }
        KitDef.loading.withLock {
            Engine.kitBegin(0f)
            for ((voice, part) in parts) {
                val (p, file) = part
                Engine.kitVoice(voice.ordinal, p.gain, p.pan, p.rate, p.send * m.room, 1)
                Engine.kitTake(voice.ordinal, 0, sounds.getValue(file))
            }
            Engine.kitDone()
        }
    }

    private fun get(file: String): ByteArray {
        val home = kept(file)
        if (home.exists()) return home.readBytes()
        val path = file.split('/').joinToString("/") { URLEncoder.encode(it, "UTF-8").replace("+", "%20") }
        val line = URL(library.base + path).openConnection() as HttpURLConnection
        try {
            line.connectTimeout = 8000
            line.readTimeout = 12000
            // Android would otherwise say which phone this is.
            line.setRequestProperty("User-Agent", "drum practice app")
            if (line.responseCode != 200) throw IOException("$file: ${line.responseCode}")
            val sound = line.inputStream.use { it.readBytes() }
            if (sound.size < 44 || String(sound, 0, 4, Charsets.US_ASCII) != "RIFF") throw IOException("$file is not a sound")
            shelf.mkdirs()
            // Written beside and then moved into place, so half a file is never mistaken for a whole one.
            val draft = File.createTempFile("new", null, shelf)
            draft.writeBytes(sound)
            draft.renameTo(home)
            return sound
        } finally {
            line.disconnect()
        }
    }
}
