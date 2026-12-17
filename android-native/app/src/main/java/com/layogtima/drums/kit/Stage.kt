package com.layogtima.drums.kit

import android.os.Handler
import android.os.Looper
import com.layogtima.drums.sound.Engine
import com.layogtima.drums.sound.Voice
import java.util.concurrent.CopyOnWriteArraySet

/**
 * Where every hit passes through, whoever made it: a finger, an electronic kit, the microphone or the demo. The
 * sound is made at once, on whatever thread brought it; the pictures are told on the main thread.
 */
class Stage {
    fun interface Picture {
        fun struck(voice: Voice, vel: Float)
    }

    private val main = Handler(Looper.getMainLooper())
    private val pictures = CopyOnWriteArraySet<Picture>()

    /** How far an electronic kit's own pedal holds its hi-hat open, 0 to 1. */
    @Volatile var pedalOpen = 0f

    fun add(picture: Picture) = pictures.add(picture)

    fun remove(picture: Picture) = pictures.remove(picture)

    /** Sound it, and show it. */
    fun play(voice: Voice, vel: Float) {
        Engine.hit(voice.ordinal, vel)
        show(voice, vel)
    }

    /** Show it being struck, without a sound: something else has made one. */
    fun show(voice: Voice, vel: Float) {
        if (Looper.myLooper() == main.looper) tell(voice, vel) else main.post { tell(voice, vel) }
    }

    private fun tell(voice: Voice, vel: Float) = pictures.forEach { it.struck(voice, vel) }
}
