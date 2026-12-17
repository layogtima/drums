package com.layogtima.drums.ui

import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalActivity
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.layogtima.drums.DrumsApp
import com.layogtima.drums.Screen
import com.layogtima.drums.book.CLICK
import kotlinx.coroutines.launch

/** From this wide, the book and the page sit side by side and there is nothing to switch between. */
private val TWO_UP = 840.dp

/** Shorter than this, there is no room to stack a metronome under the page. */
private val LOW = 480.dp

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Room(drums: DrumsApp) {
    val practice = drums.practice
    val ready by practice.desk.collectAsStateWithLifecycle()
    val screen by practice.screen.collectAsStateWithLifecycle()
    val snacks = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val say: (String) -> Unit = { words ->
        scope.launch {
            snacks.currentSnackbarData?.dismiss()
            snacks.showSnackbar(words)
        }
    }

    val playing by practice.playing.collectAsStateWithLifecycle()
    val wantsFull by practice.full.collectAsStateWithLifecycle()
    val head = rememberPlayhead(playing, practice)
    KeepAwake(playing || screen == Screen.Lights)
    Greet(drums, say)
    LaunchedEffect(practice) { practice.news.collect(say) }

    BoxWithConstraints(Modifier.fillMaxSize().room()) {
        val desk = ready ?: return@BoxWithConstraints
        val wide = maxWidth >= TWO_UP
        val low = maxHeight < LOW
        val kitOnly = wantsFull && screen == Screen.Kit
        val full = wantsFull && (if (wide) screen != Screen.Kit else screen == Screen.Page) && desk.stand.id != CLICK
        val lights = screen == Screen.Lights
        HideBars(full || kitOnly || lights)
        // Back goes to the book first, and leaves the app from there.
        BackHandler(!full && !kitOnly && screen != Screen.Book && !(wide && screen == Screen.Page)) { practice.go(Screen.Book) }
        BackHandler(full || kitOnly) { practice.setFull(false) }
        BackHandler(lights, practice::lightsOut)

        when {
            lights -> LightShow(desk, drums, playing, say)
            kitOnly -> JustTheKit(desk, drums, head, playing, say)
            full -> PageScreen(desk, practice, head, true, say, Modifier.fillMaxSize())
            wide -> Row(Modifier.fillMaxSize()) {
                val left = Modifier.width(410.dp)
                when (screen) {
                    Screen.Log -> LogScreen(desk, practice, { practice.go(Screen.Book) }, practice::pick, say, left)
                    Screen.About -> AboutScreen({ practice.go(Screen.Book) }, left)
                    else -> BookScreen(desk, practice, left, onOpen = practice::pick)
                }
                Column(Modifier.weight(1f)) {
                    val kit = screen == Screen.Kit
                    if (kit) {
                        KitScreen(desk, drums, head, false, say, Modifier.weight(1f).widthIn(max = 900.dp))
                    } else {
                        PageScreen(desk, practice, head, false, say, Modifier.weight(1f))
                    }
                    Row(Modifier.dockEdges().padding(bottom = 12.dp).fillMaxWidth(), Arrangement.SpaceBetween, Alignment.Bottom) {
                        Dock(desk, practice, playing, head, say, Modifier.weight(1f, fill = false).widthIn(max = 520.dp))
                        Tabs(if (kit) Screen.Kit else Screen.Page, practice::go, Modifier.width(200.dp), listOf(Screen.Page, Screen.Kit))
                    }
                }
            }
            else -> {
                val screens: @Composable (Modifier) -> Unit = { modifier ->
                    AnimatedContent(
                        screen,
                        modifier,
                        transitionSpec = {
                            val way = if (targetState > initialState) 1 else -1
                            (fadeIn(tween(200, 60)) + slideInHorizontally(tween(260)) { way * it / 10 })
                                .togetherWith(fadeOut(tween(90)) + slideOutHorizontally(tween(260)) { -way * it / 10 })
                                .using(SizeTransform(clip = false))
                        },
                        label = "screen",
                    ) { at ->
                        when (at) {
                            Screen.Book -> BookScreen(desk, practice, Modifier.fillMaxSize(), onOpen = practice::open)
                            Screen.Page -> PageScreen(desk, practice, head, false, say, Modifier.fillMaxSize())
                            Screen.Kit -> KitScreen(desk, drums, head, low, say, Modifier.fillMaxSize())
                            Screen.Log -> LogScreen(desk, practice, { practice.go(Screen.Book) }, practice::open, say, Modifier.fillMaxSize())
                            Screen.About -> AboutScreen({ practice.go(Screen.Book) }, Modifier.fillMaxSize())
                            Screen.Lights -> Unit
                        }
                    }
                }
                // While you write a note, the keyboard has the bottom of the screen to itself.
                val typing = WindowInsets.isImeVisible
                if (low) {
                    // A phone on its side: the metronome stands beside the page, not under it.
                    Row(Modifier.fillMaxSize()) {
                        screens(Modifier.weight(1f))
                        if (!typing) {
                            Column(
                                Modifier
                                    .width(230.dp)
                                    .fillMaxHeight()
                                    .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.End + WindowInsetsSides.Vertical))
                                    .verticalScroll(rememberScrollState())
                                    .padding(8.dp),
                                Arrangement.SpaceBetween,
                            ) {
                                Dock(desk, practice, playing, head, say, tall = true)
                                Tabs(screen, practice::go)
                            }
                        }
                    }
                } else {
                    Column(Modifier.fillMaxSize()) {
                        screens(Modifier.weight(1f))
                        if (!typing) {
                            if (screen == Screen.Page || screen == Screen.Kit) Dock(desk, practice, playing, head, say, Modifier.dockEdges(bottom = false))
                            Tabs(
                                screen,
                                practice::go,
                                Modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom)),
                            )
                        }
                    }
                }
            }
        }
        SnackbarHost(
            snacks,
            // Clear of the metronome, so it never covers the play button.
            Modifier.align(Alignment.TopCenter).windowInsetsPadding(WindowInsets.safeDrawing),
        )
    }
}

@Composable
private fun Modifier.dockEdges(bottom: Boolean = true): Modifier = this
    .windowInsetsPadding(
        WindowInsets.safeDrawing.only(if (bottom) WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom else WindowInsetsSides.Horizontal),
    )
    .padding(horizontal = 20.dp)

/** An electronic kit plays the moment it is plugged in. Say so, and keep the sound ready for it. */
@Composable
private fun Greet(drums: DrumsApp, say: (String) -> Unit) {
    val kit by drums.midi.kit.collectAsStateWithLifecycle()
    DisposableEffect(kit) {
        val name = kit
        if (name != null) {
            drums.player.hold("electronic", true)
            say("$name is plugged in. Play away.")
        }
        onDispose { drums.player.hold("electronic", false) }
    }
}

/** While music plays the screen stays on: your hands are full. */
@Composable
private fun KeepAwake(on: Boolean) {
    val view = LocalView.current
    DisposableEffect(on) {
        view.keepScreenOn = on
        onDispose { view.keepScreenOn = false }
    }
}

/** Full screen means the phone's own bars go too. A swipe from the edge shows them for a moment. */
@Composable
private fun HideBars(on: Boolean) {
    val view = LocalView.current
    val window = LocalActivity.current?.window ?: return
    DisposableEffect(on) {
        val bars = WindowCompat.getInsetsController(window, view)
        bars.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (on) bars.hide(WindowInsetsCompat.Type.systemBars()) else bars.show(WindowInsetsCompat.Type.systemBars())
        onDispose { bars.show(WindowInsetsCompat.Type.systemBars()) }
    }
}

@Composable
private fun Tabs(
    screen: Screen,
    go: (Screen) -> Unit,
    modifier: Modifier = Modifier,
    tabs: List<Screen> = listOf(Screen.Book, Screen.Page, Screen.Kit),
) {
    Row(
        modifier.fillMaxWidth().selectableGroup(),
    ) {
        for (tab in tabs) {
            val on = tab == screen
            Box(
                Modifier.weight(1f).heightIn(min = 56.dp).selectable(on, role = Role.Tab) { go(tab) },
                contentAlignment = Alignment.Center,
            ) {
                Text(tab.name, Modifier.brushed(on), color = if (on) Ink.White else Ink.Quiet, style = Type.menu.inherit())
            }
        }
    }
}
