package com.layogtima.drums

import android.app.Application
import android.graphics.BitmapFactory
import android.graphics.ColorSpace
import com.layogtima.drums.book.Book
import com.layogtima.drums.book.EndlessBars
import com.layogtima.drums.kit.KitPainting
import com.layogtima.drums.kit.KitShapes
import com.layogtima.drums.kit.Stage
import com.layogtima.drums.phone.PlaybackService
import com.layogtima.drums.phone.Widget
import com.layogtima.drums.sound.ClickSpotter
import com.layogtima.drums.sound.Ear
import com.layogtima.drums.sound.Engine
import com.layogtima.drums.sound.KitDef
import com.layogtima.drums.sound.Machines
import com.layogtima.drums.sound.Midi
import com.layogtima.drums.sound.MidiEar
import com.layogtima.drums.sound.Onset
import com.layogtima.drums.sound.Player
import com.layogtima.drums.sound.Voice
import com.layogtima.drums.ui.PaintShapes
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

/**
 * Holds what outlives any one screen. All of it waits until it is asked for: the widget and the reminder wake this
 * app too, and they need neither the book nor the drums.
 */
class DrumsApp : Application() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    val book: Deferred<Book> by lazy { scope.async(Dispatchers.IO, CoroutineStart.LAZY) { Book.parse(asset("book.json")) } }

    /** Read the first time Endless is picked. */
    val endless: Deferred<EndlessBars> by lazy {
        scope.async(Dispatchers.IO, CoroutineStart.LAZY) { EndlessBars.parse(asset("endless.json")) }
    }
    val paint: PaintShapes by lazy { PaintShapes.parse(asset("paint.json")) }
    val kits: List<KitDef> by lazy { KitDef.all(assets) }
    val machines by lazy { Machines(this, asset("machines.json")) }
    val shapes: KitShapes by lazy { KitShapes.parse(asset("kit.json")) }

    /** Cut up the first time it is shown: a tenth of a second's work, kept off the screen's thread. */
    val painting: Deferred<KitPainting> by lazy {
        scope.async(Dispatchers.Default, CoroutineStart.LAZY) {
            val how = BitmapFactory.Options().apply { inPreferredColorSpace = ColorSpace.get(ColorSpace.Named.SRGB) }
            KitPainting(shapes, assets.open("kit-painted.webp").use { BitmapFactory.decodeStream(it, null, how)!! })
        }
    }

    val player by lazy { Player(this, scope) }
    val stage = Stage()
    val midi by lazy { Midi(this, electronic) }
    val ear by lazy { Ear(this, ::heard) }

    val practice: Practice by lazy {
        Practice(this).also { practice ->
            player.onStart = {
                clicks.reset()
                PlaybackService.start(this)
            }
            scope.launch {
                practice.desk.filterNotNull().map { Widget.Face(it.saved) }.distinctUntilChanged().collect { Widget.show(this@DrumsApp, it) }
            }
        }
    }

    private val clicks = ClickSpotter()

    suspend fun loadKit(id: String) = withContext(Dispatchers.IO) {
        KitDef.loading.withLock { (kits.find { it.id == id } ?: kits.first()).load(assets) }
    }

    /** Your real kit, heard: the pictures answer it. Not the click, and not while the demo is playing them already. */
    private fun heard(o: Onset) {
        val now = player.heard()
        if (now.playing) {
            val saved = practice.desk.value?.saved ?: return
            if (saved.demo) return
            if (saved.click && clicks.isClick(now.beat, 60 / now.bpm, o.peak, saved.ands)) return
        }
        stage.show(o.like, o.vel)
    }

    private val electronic = object : MidiEar {
        override fun note(note: Int, vel: Float) = stage.play(shapes.voiceFor(note), vel)

        override fun grabbed(note: Int) {
            val voice = shapes.voiceFor(note)
            if (voice == Voice.crashL || voice == Voice.crashR || voice == Voice.ride || voice == Voice.rideBell) {
                Engine.choke(voice.ordinal)
            }
        }

        override fun pedal(open: Float) {
            stage.pedalOpen = open
        }
    }

    private fun asset(name: String) = assets.open(name).bufferedReader().use { it.readText() }
}
