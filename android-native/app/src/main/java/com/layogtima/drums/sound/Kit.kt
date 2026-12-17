package com.layogtima.drums.sound

import android.content.res.AssetManager
import kotlinx.coroutines.sync.Mutex
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** Every sound a kit makes. The order is the engine's: see kVoices in cpp/engine.h. */
enum class Voice(val letter: Char? = null) {
    kick('b'),
    snare('s'),
    rim('k'),
    hatC('h'),
    hatO,
    hatPedal('p'),
    crashL('c'),
    crashR,
    ride('r'),
    rideBell,
    tom1('t'),
    tom2,
    floor('f'),
    ;

    /** How hard a written note is played: the ones that only keep time are softer. */
    fun written(accent: Boolean): Float = when {
        accent -> 1f
        this == hatC || this == ride || this == hatPedal -> 0.62f
        else -> 0.78f
    }

    companion object {
        fun of(letter: Char): Voice? = entries.find { it.letter == letter }
    }
}

/** A kit that ships with the app, as app/scripts/export-android.mjs writes it. */
@Serializable
data class KitDef(val id: String, val name: String, val blurb: String, val drift: Float, val voices: List<VoiceDef>) {
    @Serializable
    data class VoiceDef(val voice: Voice, val gain: Float, val pan: Float, val rate: Float, val send: Float, val layers: List<List<String>>)

    /** Read every recording and hand the kit to the engine. Takes a moment: not for the main thread. */
    fun load(assets: AssetManager) {
        Engine.kitBegin(drift)
        for (v in voices) {
            Engine.kitVoice(v.voice.ordinal, v.gain, v.pan, v.rate, v.send, v.layers.size)
            v.layers.forEachIndexed { i, takes ->
                for (file in takes) Engine.kitTake(v.voice.ordinal, i, assets.open("sounds/$file").use { it.readBytes() })
            }
        }
        Engine.kitDone()
    }

    companion object {
        /** The engine is handed one kit at a time. */
        val loading = Mutex()

        fun all(assets: AssetManager): List<KitDef> =
            Json.decodeFromString(assets.open("kits.json").bufferedReader().use { it.readText() })
    }
}
