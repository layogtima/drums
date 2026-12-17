package com.layogtima.drums

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import com.layogtima.drums.ui.DrumsTheme
import com.layogtima.drums.ui.Room

class MainActivity : ComponentActivity() {
    private val practice: Practice by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))
        super.onCreate(savedInstanceState)
        setContent { DrumsTheme((application as DrumsApp).paint) { Room(practice) } }
    }
}
