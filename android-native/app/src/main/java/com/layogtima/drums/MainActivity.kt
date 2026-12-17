package com.layogtima.drums

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.layogtima.drums.ui.DrumsTheme
import com.layogtima.drums.ui.Room

private const val SCREEN = "screen"

class MainActivity : ComponentActivity() {
    private val drums get() = application as DrumsApp

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))
        super.onCreate(savedInstanceState)
        val was = savedInstanceState?.getString(SCREEN)
        if (was != null) Screen.entries.find { it.name == was }?.let(drums.practice::go) else show(intent)
        setContent { DrumsTheme(drums.paint) { Room(drums) } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        show(intent)
    }

    override fun onStart() {
        super.onStart()
        drums.midi.start()
    }

    override fun onStop() {
        super.onStop()
        if (isChangingConfigurations) return
        drums.midi.stop()
        drums.ear.stop()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString(SCREEN, drums.practice.screen.value.name)
    }

    /** The widget, the reminder and the notification all open the page. */
    private fun show(intent: Intent) {
        if (intent.action == OPEN_PAGE) drums.practice.go(Screen.Page)
    }

    companion object {
        const val OPEN_PAGE = "com.layogtima.drums.PAGE"
    }
}
