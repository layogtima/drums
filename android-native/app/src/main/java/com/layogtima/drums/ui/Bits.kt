package com.layogtima.drums.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.PlainTooltip
import androidx.compose.material3.Text
import androidx.compose.material3.TooltipAnchorPosition
import androidx.compose.material3.TooltipBox
import androidx.compose.material3.TooltipDefaults
import androidx.compose.material3.rememberTooltipState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.fromHtml
import androidx.compose.ui.unit.dp

/** The smallest thing a finger should be asked to hit. */
val FINGER = 48.dp

/** One of the sizes in [Type], in the app's own face. */
@Composable
fun TextStyle.inherit(): TextStyle = LocalTextStyle.current.merge(this)

/** The book's words, with the few tags it uses. */
@Composable
fun Words(html: String, modifier: Modifier = Modifier, style: TextStyle = Type.body, color: Color = Ink.White) {
    val text = remember(html) { AnnotatedString.fromHtml(html, TextLinkStyles(SpanStyle(color = Ink.Yellow))) }
    Text(text, modifier, color = color, style = style.inherit())
}

/** A button that is mostly an icon. Its name is spoken, and shown when it is held. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Tool(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    state: String? = null,
    color: Color = Ink.Dim,
    content: @Composable RowScope.() -> Unit,
) {
    TooltipBox(
        TooltipDefaults.rememberTooltipPositionProvider(TooltipAnchorPosition.Above),
        tooltip = { PlainTooltip { Text(label) } },
        state = rememberTooltipState(),
    ) {
        Row(
            modifier
                .heightIn(min = FINGER)
                .widthIn(min = FINGER)
                .clip(CircleShape)
                .clickable(enabled, role = Role.Button, onClick = onClick)
                .semantics(mergeDescendants = true) {
                    contentDescription = label
                    if (state != null) stateDescription = state
                }
                .alpha(if (enabled) 1f else 0.25f)
                .padding(horizontal = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
        ) { CompositionLocalProvider(LocalContentColor provides color) { content() } }
    }
}

/** How hard an exercise is: one to three coral dots. */
@Composable
fun Level(level: Int, modifier: Modifier = Modifier) = Dots(3, modifier, Ink.Coral) { it < level }

/** A dot for each tempo, filled once it is done. */
@Composable
fun Pips(done: List<Boolean>, modifier: Modifier = Modifier) = Dots(done.size, modifier, Ink.Yellow, Ink.Quiet) { done[it] }

/** One drawing for the whole row of them: the book has hundreds, and it has to scroll smoothly. */
@Composable
private fun Dots(n: Int, modifier: Modifier, color: Color, empty: Color = color, on: (Int) -> Boolean) {
    Spacer(
        modifier.size(width = (n * 10 - 3).dp, height = 7.dp).drawBehind {
            val line = 1.2.dp.toPx()
            val r = size.height / 2
            repeat(n) { i ->
                val at = Offset(r + i * 10.dp.toPx(), r)
                if (on(i)) drawCircle(color, r, at) else drawCircle(empty, r - line / 2, at, style = Stroke(line))
            }
        },
    )
}

/** A ring round something that has been earned, the way you would in pencil. */
fun Modifier.circled(on: Boolean, strong: Boolean): Modifier =
    if (on) border(BorderStroke(1.5.dp, Ink.Yellow.copy(alpha = if (strong) 1f else 0.45f)), CircleShape) else this
