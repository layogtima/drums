package com.layogtima.drums.ui

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LifecycleStartEffect
import com.layogtima.drums.Desk
import com.layogtima.drums.DrumsApp
import com.layogtima.drums.kit.Stage
import com.layogtima.drums.sound.Cues
import com.layogtima.drums.sound.Engine
import com.layogtima.drums.sound.Voice
import com.layogtima.drums.sound.shown
import com.layogtima.drums.sound.voices
import java.util.concurrent.ConcurrentLinkedQueue
import kotlinx.coroutines.delay

/**
 * What the light show's page asks for each frame, and what it hands back. The page has no network and no sound of
 * its own: see app/src/android-lights.ts. Called from the web view's own thread.
 */
private class Phone(private val drums: DrumsApp, private val touched: () -> Unit) : Stage.Picture {
    @Volatile var neon = true
    @Volatile var still = false
    private val cues = ConcurrentLinkedQueue<String>()
    private val reached = Cues()
    private val kit = FloatArray(2048)
    private val room = FloatArray(1024)

    override fun struck(voice: Voice, vel: Float) {
        // Nobody is drawing: there is no use remembering.
        if (cues.size < 64) cues += "${voice.name}:$vel"
    }

    @JavascriptInterface
    fun frame(): String {
        val h = drums.player.heard()
        drums.practice.desk.value?.let { desk ->
            reached.reached(
                if (h.playing) h.beat else Double.NaN,
                desk.timeline,
                onBeat = { first -> cues += "beat:${if (first) 1 else 0}" },
            ) { note -> for (v in note.voices) struck(v, note.shown) }
        }
        val told = generateSequence { cues.poll() }.joinToString(" ")
        Engine.scope(kit)
        val mic = if (drums.ear.on.value) {
            drums.ear.scope(room)
            pack(room)
        } else {
            ""
        }
        return "${if (neon) 1 else 0}${if (still) 1 else 0}|$told|${pack(kit)}|$mic"
    }

    @JavascriptInterface
    fun hit(voice: String, vel: Float) {
        Voice.entries.find { it.name == voice }?.let { drums.stage.play(it, vel.coerceIn(0f, 1f)) }
        touched()
    }

    private fun pack(wave: FloatArray): String {
        val out = ByteArray(wave.size * 2)
        wave.forEachIndexed { i, x ->
            val v = (x.coerceIn(-1f, 1f) * 32767).toInt()
            out[2 * i] = v.toByte()
            out[2 * i + 1] = (v shr 8).toByte()
        }
        return Base64.encodeToString(out, Base64.NO_WRAP)
    }
}

/** Every hit and beat as a living shape, over the whole screen. Touching it plays it. */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun LightShow(desk: Desk, drums: DrumsApp, playing: Boolean, say: (String) -> Unit) {
    val practice = drums.practice
    var touches by remember { mutableLongStateOf(0L) }
    val phone = remember { Phone(drums) { touches++ } }
    val calm = rememberCalm()
    SideEffect {
        phone.neon = desk.saved.neon
        phone.still = calm
    }
    LifecycleStartEffect(phone) {
        drums.stage.add(phone)
        drums.player.hold("lights", true)
        onStopOrDispose {
            drums.stage.remove(phone)
            drums.player.hold("lights", false)
        }
    }

    // The controls step back once you are watching, and any touch brings them in again.
    var shown by remember { mutableStateOf(true) }
    LaunchedEffect(touches, playing) {
        shown = true
        delay(4000)
        shown = false
    }

    Box(Modifier.fillMaxSize().background(Ink.Abyss)) {
        Page(phone, Modifier.fillMaxSize().semantics { contentDescription = "A glowing shape that moves with the music" }) {
            say("The light show stopped.")
            practice.lightsOut()
        }
        AnimatedVisibility(shown, Modifier.windowInsetsPadding(WindowInsets.safeDrawing), enter = fadeIn(), exit = fadeOut()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                Text("Touch it. The middle is the bass drum.", Modifier.weight(1f).padding(start = 12.dp), color = Ink.Dim, style = Type.small.inherit())
                Tool(if (playing) "Stop" else "Play", { if (!practice.toggle()) say("This phone won’t play sound just now.") }) {
                    Icon(if (playing) Ico.Stop else Ico.Play)
                }
                val neon = desk.saved.neon
                Tool("Bright colours", { practice.setNeon(!neon) }, state = if (neon) "on" else "off", color = if (neon) Ink.White else Ink.Quiet) {
                    Icon(Ico.Colours)
                }
                Listen(drums, say)
                Tool("Leave the light show", practice::lightsOut) { Icon(Ico.Close) }
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
@Composable
private fun Page(phone: Phone, modifier: Modifier, gone: () -> Unit) {
    var view by remember { mutableStateOf<WebView?>(null) }
    LifecycleStartEffect(view) {
        view?.onResume()
        onStopOrDispose { view?.onPause() }
    }
    AndroidView(
        factory = { context ->
            WebView(context).apply {
                setBackgroundColor(0xFF150619.toInt())
                settings.javaScriptEnabled = true
                settings.allowContentAccess = false
                settings.blockNetworkLoads = true
                addJavascriptInterface(phone, "Phone")
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

                    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                        gone()
                        return true
                    }
                }
                loadUrl("file:///android_asset/lights.html")
                view = this
            }
        },
        modifier,
        onRelease = {
            it.loadUrl("about:blank")
            it.destroy()
        },
    )
}

/** Starts the microphone, asking for it first if it has to. */
@Composable
fun rememberMicrophone(drums: DrumsApp, say: (String) -> Unit): () -> Unit {
    val context = LocalContext.current
    val activity = LocalActivity.current
    fun listen() {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return
        say(if (drums.ear.start()) "Listening. Hit something." else "Something else is using the microphone.")
    }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { yes ->
        when {
            yes -> listen()
            activity != null && !ActivityCompat.shouldShowRequestPermissionRationale(activity, Manifest.permission.RECORD_AUDIO) ->
                // Android won't show the question again, so take them to the switch.
                context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)))
            else -> say("No microphone, no problem. Everything else still works.")
        }
    }
    return {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            listen()
        } else {
            launcher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }
}
