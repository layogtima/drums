package com.layogtima.drums.sound

import com.layogtima.drums.book.Timeline

/** The sound engine, in C++: see cpp/engine.h. Everything here is quick, and safe to call from the main thread. */
object Engine {
    init {
        System.loadLibrary("drums")
    }

    external fun open(): Boolean
    external fun close()

    /** Which road to the speaker the phone gave us, for the log. */
    external fun describe(): String

    /** Seconds from a sound being made to its being heard, or -1 when the phone won't say. */
    external fun latency(): Double

    external fun start(countIn: Boolean)
    external fun stop()
    external fun setBpm(bpm: Double)
    external fun setOptions(click: Boolean, ands: Boolean, notes: Boolean)
    external fun hit(voice: Int, vel: Float): Boolean
    external fun choke(voice: Int): Boolean
    external fun sounding(): Int

    /** Playing (1 or 0), the beat being made at this moment, and the tempo. */
    external fun place(out: DoubleArray)
    external fun scope(out: FloatArray)

    external fun kitBegin(drift: Float)
    external fun kitVoice(voice: Int, gain: Float, pan: Float, rate: Float, send: Float, layers: Int)
    external fun kitTake(voice: Int, layer: Int, wav: ByteArray)
    external fun kitDone()

    private external fun setLoop(beats: Double, countIn: Int, at: DoubleArray, clicks: IntArray, voices: IntArray, vels: FloatArray)

    /** Hand over an exercise. While something plays, it waits for the next time round. */
    fun setLoop(tl: Timeline) {
        val clicks = tl.clicks.map { Cue(it.beat, click = if (it.sub) 2 else if (it.inBar == 0) 0 else 1) }
        val notes = tl.notes.flatMap { n -> n.notes.mapNotNull { Voice.of(it) }.map { Cue(n.beat, voice = it.ordinal, vel = it.written(n.accent)) } }
        val all = clicks + notes
        setLoop(
            tl.beats,
            tl.countIn.toInt(),
            DoubleArray(all.size) { all[it].beat },
            IntArray(all.size) { all[it].click },
            IntArray(all.size) { all[it].voice },
            FloatArray(all.size) { all[it].vel },
        )
    }

    private class Cue(val beat: Double, val click: Int = -1, val voice: Int = -1, val vel: Float = 0f)
}
