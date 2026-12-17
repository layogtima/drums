package com.layogtima.drums.sound

import android.app.Application
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.util.Log
import androidx.core.content.ContextCompat
import com.layogtima.drums.book.Timeline
import kotlin.math.floor
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/** What was played, from pressing play to pressing stop. */
data class Session(val bpm: Int, val seconds: Int, val passes: Int)

/** Where the music is, as it is heard: the beat runs on from pass to pass, and is negative while counting in. */
data class Heard(val playing: Boolean, val beat: Double, val bpm: Double)

/** Starts and stops the music, and gets on with the rest of the phone: calls, headphones, the buzz of the beat. */
class Player(private val app: Application, private val scope: CoroutineScope) {
    private val _playing = MutableStateFlow(false)
    val playing: StateFlow<Boolean> = _playing.asStateFlow()

    /** Called with each pass as it begins, and with what was played once it stops. Both on the main thread. */
    var onPass: (Int) -> Unit = {}
    var onSession: (Session) -> Unit = {}

    /** Called as the music starts, however it was started. */
    var onStart: () -> Unit = {}

    var timeline: Timeline? = null
        private set

    /** Whether each beat is felt as a tap. */
    var feel = false
        set(on) {
            field = on
            buzzing?.cancel()
            if (on && _playing.value) startBuzz()
        }

    private val buzz = Buzz(app)
    private val audio = app.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private var bpm = 80
    private var startedAt = 0L
    private var passes = 0
    private var watch: Job? = null
    private var rest: Job? = null

    /** Who wants the road to the speaker kept open, so the first tap is as quick as the rest: the kit on screen, or one plugged in. */
    private val holders = HashSet<String>()

    // Reading the delay is cheap but jumpy, so it is smoothed.
    private var late = 0.0

    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
        .setAudioAttributes(
            AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build(),
        )
        // A call stops the music. Another app playing a song does not: playing along is the point.
        .setOnAudioFocusChangeListener { if (it == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) stop() }
        .build()

    private val unplugged = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = stop()
    }

    fun load(tl: Timeline) {
        timeline = tl
        Engine.setLoop(tl)
    }

    fun setBpm(to: Int) {
        bpm = to
        Engine.setBpm(to.toDouble())
    }

    fun start(countIn: Boolean): Boolean {
        if (_playing.value) return true
        rest?.cancel()
        if (!Engine.open()) return false
        audio.requestAudioFocus(focus)
        ContextCompat.registerReceiver(
            app,
            unplugged,
            IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),
            ContextCompat.RECEIVER_NOT_EXPORTED,
        )
        startedAt = System.currentTimeMillis()
        passes = 0
        late = 0.0
        Engine.start(countIn)
        _playing.value = true
        onStart()
        watch = scope.launch(Dispatchers.Main) { follow() }
        if (feel) startBuzz()
        return true
    }

    fun stop() {
        if (!_playing.value) return
        Engine.stop()
        _playing.value = false
        watch?.cancel()
        buzzing?.cancel()
        app.unregisterReceiver(unplugged)
        audio.abandonAudioFocusRequest(focus)
        onSession(Session(bpm, ((System.currentTimeMillis() - startedAt) / 1000).toInt(), passes))
        restSoon()
    }

    fun hold(who: String, open: Boolean) {
        if (if (open) !holders.add(who) else !holders.remove(who)) return
        if (open) {
            rest?.cancel()
            Engine.open()
        } else {
            restSoon()
        }
    }

    /** Let the speaker go once the last cymbal has died away: an open stream costs battery. */
    private fun restSoon() {
        rest?.cancel()
        rest = scope.launch(Dispatchers.Main) {
            do delay(1500) while (Engine.sounding() > 0)
            delay(1500)
            if (holders.isEmpty() && !_playing.value) Engine.close()
        }
    }

    fun heard(): Heard {
        val now = DoubleArray(3)
        Engine.place(now)
        return Heard(_playing.value && now[0] > 0, now[1] - late * now[2] / 60, now[2])
    }

    private suspend fun follow() {
        var shown = -1
        var tick = 0
        while (true) {
            if (tick++ % 10 == 0) {
                val l = Engine.latency()
                if (l in 0.0..1.0) late = if (late == 0.0) l else late + (l - late) * 0.2
            }
            if (tick == 60) Log.i("Drums", "Speaker: ${Engine.describe()}, ${(late * 1000).toInt()} ms behind")
            val h = heard()
            val length = timeline?.beats ?: 4.0
            if (h.playing && h.beat >= 0) {
                val pass = floor(h.beat / length).toInt()
                if (pass > shown) {
                    shown = pass
                    passes = pass
                    onPass(pass)
                }
            }
            delay(20)
        }
    }

    // ── the beat, felt ──

    private var buzzing: Job? = null

    private fun startBuzz() {
        buzzing = scope.launch(Dispatchers.Default) {
            var last = Double.NEGATIVE_INFINITY
            while (isActive) {
                val h = heard()
                val next = floor(h.beat + 0.02) + 1
                if (!h.playing || next <= last) {
                    delay(4)
                    continue
                }
                // The motor takes a moment to get going, so it is asked a moment early.
                val wait = (next - h.beat) * 60_000 / h.bpm - 12
                if (wait > 60) {
                    // Look again nearer the time: the tempo may change under us.
                    delay((wait / 2).toLong())
                    continue
                }
                if (wait > 0) delay(wait.toLong())
                last = next
                val tl = timeline ?: continue
                val inLoop = ((next % tl.beats) + tl.beats) % tl.beats
                buzz.beat(first = next >= 0 && tl.bars.any { kotlin.math.abs(it.start - inLoop) < 0.01 })
            }
        }
    }
}
