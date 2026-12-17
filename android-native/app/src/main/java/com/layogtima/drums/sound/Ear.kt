package com.layogtima.drums.sound

import android.Manifest
import android.app.Application
import android.content.Context
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import androidx.annotation.RequiresPermission
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread
import kotlin.math.max
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

private const val RATE = 48000

/** The microphone: listens for hits, and nothing else. What it hears is looked at as it passes and never kept. */
class Ear(private val app: Application, private val hit: (Onset) -> Unit) {
    private val _on = MutableStateFlow(false)
    val on: StateFlow<Boolean> = _on.asStateFlow()

    private val last = FloatArray(1024)
    private var run: AtomicBoolean? = null

    @RequiresPermission(Manifest.permission.RECORD_AUDIO)
    fun start(): Boolean {
        if (_on.value) return true
        val audio = app.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        // Everything a phone does to make voices sound nice smears a drum hit, so ask for the sound as it comes.
        val source = if (audio.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED) == "true") {
            MediaRecorder.AudioSource.UNPROCESSED
        } else {
            MediaRecorder.AudioSource.VOICE_RECOGNITION
        }
        val least = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_FLOAT)
        if (least <= 0) return false
        val mic = try {
            AudioRecord(source, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_FLOAT, max(least, 4 * 1920))
        } catch (_: IllegalArgumentException) {
            return false
        }
        if (mic.state != AudioRecord.STATE_INITIALIZED) {
            mic.release()
            return false
        }
        mic.startRecording()
        if (mic.recordingState != AudioRecord.RECORDSTATE_RECORDING) {
            mic.release()
            return false
        }
        val going = AtomicBoolean(true)
        run = going
        _on.value = true
        thread(name = "ear") {
            android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_URGENT_AUDIO)
            val detector = OnsetDetector(RATE, heard = hit)
            val block = FloatArray(480)
            while (going.get()) {
                val n = mic.read(block, 0, block.size, AudioRecord.READ_BLOCKING)
                if (n <= 0) break
                detector.process(block, n)
                synchronized(last) {
                    last.copyInto(last, 0, n)
                    block.copyInto(last, last.size - n, 0, n)
                }
            }
            mic.stop()
            mic.release()
            // The phone took the microphone away (a call): say so.
            if (going.get()) _on.value = false
        }
        return true
    }

    fun stop() {
        run?.set(false)
        run = null
        _on.value = false
    }

    /** The last thousand samples heard, for drawing. */
    fun scope(out: FloatArray) = synchronized(last) { last.copyInto(out) }
}
