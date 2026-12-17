package com.layogtima.drums

import android.app.Application
import com.layogtima.drums.book.Book
import com.layogtima.drums.book.EndlessBars
import com.layogtima.drums.sound.KitDef
import com.layogtima.drums.sound.Player
import com.layogtima.drums.ui.PaintShapes
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.launch

/** Holds what outlives any one screen: the book, the sound, and somewhere to finish saving. */
class DrumsApp : Application() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    lateinit var book: Deferred<Book>
        private set

    /** Read the first time Endless is picked. */
    val endless: Deferred<EndlessBars> by lazy {
        scope.async(Dispatchers.IO, CoroutineStart.LAZY) { EndlessBars.parse(asset("endless.json")) }
    }
    val paint: PaintShapes by lazy { PaintShapes.parse(asset("paint.json")) }
    val player by lazy { Player(this, scope) }

    override fun onCreate() {
        super.onCreate()
        book = scope.async(Dispatchers.IO) { Book.parse(asset("book.json")) }
        scope.launch(Dispatchers.IO) { KitDef.all(assets).first().load(assets) }
    }

    private fun asset(name: String) = assets.open(name).bufferedReader().use { it.readText() }
}
