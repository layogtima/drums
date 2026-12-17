package com.layogtima.drums.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.layogtima.drums.Practice
import com.layogtima.drums.Screen
import kotlinx.coroutines.launch

/** From this wide, the book and the page sit side by side and there is nothing to switch between. */
private val TWO_UP = 840.dp

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Room(practice: Practice) {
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

    BoxWithConstraints(Modifier.fillMaxSize().room()) {
        val desk = ready ?: return@BoxWithConstraints
        val wide = maxWidth >= TWO_UP
        if (wide) {
            Row(Modifier.fillMaxSize()) {
                BookScreen(desk, practice, Modifier.width(410.dp), onOpen = practice::pick)
                PageScreen(desk, practice, say, Modifier.weight(1f))
            }
        } else {
            // Back goes to the book first, and leaves the app from there.
            BackHandler(screen == Screen.Page) { practice.go(Screen.Book) }
            Column(Modifier.fillMaxSize()) {
                AnimatedContent(
                    screen,
                    Modifier.weight(1f),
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
                        Screen.Page -> PageScreen(desk, practice, say, Modifier.fillMaxSize())
                    }
                }
                // While you write a note, the keyboard has the bottom of the screen to itself.
                if (!WindowInsets.isImeVisible) Tabs(screen, practice::go)
            }
        }
        SnackbarHost(
            snacks,
            Modifier
                .align(Alignment.BottomCenter)
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .then(if (wide) Modifier else Modifier.padding(bottom = 56.dp)),
        )
    }
}

@Composable
private fun Tabs(screen: Screen, go: (Screen) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom))
            .selectableGroup(),
    ) {
        for (tab in Screen.entries) {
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
