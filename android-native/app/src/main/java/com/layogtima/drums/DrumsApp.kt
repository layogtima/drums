package com.layogtima.drums

import android.app.Application
import com.layogtima.drums.book.Book
import com.layogtima.drums.ui.PaintShapes
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async

/** Holds what outlives any one screen: the book, read once, and somewhere to finish saving. */
class DrumsApp : Application() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    lateinit var book: Deferred<Book>
        private set
    val paint: PaintShapes by lazy { PaintShapes.parse(asset("paint.json")) }

    override fun onCreate() {
        super.onCreate()
        book = scope.async(Dispatchers.IO) { Book.parse(asset("book.json")) }
    }

    private fun asset(name: String) = assets.open(name).bufferedReader().use { it.readText() }
}
