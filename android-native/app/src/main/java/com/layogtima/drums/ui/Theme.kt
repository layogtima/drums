package com.layogtima.drums.ui

import android.content.Context
import android.graphics.Typeface
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

/** The booklet's four colours, white, and purple on its way to black. Nothing else is used. */
object Ink {
    val Purple = Color(0xFF421454)
    val Plum = Color(0xFF802C62)
    val Coral = Color(0xFFFF5B42)
    val Yellow = Color(0xFFFFD749)
    val White = Color.White
    val Deep = Color(0xFF2B0D38)
    val Panel = Color(0xFF1D0826)
    val Abyss = Color(0xFF150619)

    /** Quieter words. Both still read on Deep. */
    val Dim = White.copy(alpha = 0.72f)
    val Quiet = White.copy(alpha = 0.6f)
    val Faint = White.copy(alpha = 0.16f)
}

private const val FONT = "fonts/NunitoSans.ttf"

@OptIn(ExperimentalTextApi::class)
private fun family(context: Context) = FontFamily(
    listOf(400, 600, 700, 800, 900).map { w ->
        Font(FONT, context.assets, FontWeight(w), variationSettings = FontVariation.Settings(FontVariation.weight(w)))
    },
)

/** The same face for words drawn straight onto a canvas. */
fun typeface(context: Context, weight: Int): Typeface =
    Typeface.Builder(context.assets, FONT).setFontVariationSettings("'wght' $weight").build() ?: Typeface.DEFAULT_BOLD

/** Every size is in sp, so the phone's own text setting is the one that counts. */
object Type {
    val cover = TextStyle(fontSize = 64.sp, lineHeight = 0.92.em, fontWeight = FontWeight.Black, letterSpacing = (-0.045).em)
    val title = TextStyle(fontSize = 30.sp, lineHeight = 1.05.em, fontWeight = FontWeight.Black, letterSpacing = (-0.03).em)
    val body = TextStyle(fontSize = 16.sp, lineHeight = 1.45.em)
    val row = TextStyle(fontSize = 17.sp, lineHeight = 1.2.em, fontWeight = FontWeight.Bold)
    val menu = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.ExtraBold)
    val tempo = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.ExtraBold, fontFeatureSettings = "tnum")
    val number = TextStyle(fontSize = 44.sp, lineHeight = 1.1.em, fontWeight = FontWeight.Black, letterSpacing = (-0.03).em, fontFeatureSettings = "tnum")
    val sign = TextStyle(fontSize = 28.sp, fontWeight = FontWeight.Medium)
    val small = TextStyle(fontSize = 13.sp, lineHeight = 1.4.em)
}

val LocalPaint = staticCompositionLocalOf<PaintShapes> { error("No paint") }

@Composable
fun DrumsTheme(paint: PaintShapes, content: @Composable () -> Unit) {
    val context = LocalContext.current.applicationContext
    val family = remember { family(context) }
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Ink.Coral,
            onPrimary = Ink.Abyss,
            secondary = Ink.Yellow,
            onSecondary = Ink.Abyss,
            primaryContainer = Ink.Plum,
            onPrimaryContainer = Ink.White,
            tertiaryContainer = Ink.Plum,
            onTertiaryContainer = Ink.White,
            surfaceContainerHigh = Ink.Purple,
            surfaceContainerHighest = Ink.Panel,
            background = Ink.Deep,
            onBackground = Ink.White,
            surface = Ink.Deep,
            onSurface = Ink.White,
            onSurfaceVariant = Ink.Dim,
            inverseSurface = Ink.White,
            inverseOnSurface = Ink.Purple,
            inversePrimary = Ink.Plum,
        ),
        typography = Typography().run {
            fun TextStyle.ours() = copy(fontFamily = family)
            // The few Material pieces used here (a label, a tip, a message) speak in the same face.
            copy(bodyLarge = bodyLarge.ours(), bodyMedium = bodyMedium.ours(), bodySmall = bodySmall.ours(), labelLarge = labelLarge.ours())
        },
    ) {
        CompositionLocalProvider(
            LocalPaint provides paint,
            LocalContentColor provides Ink.White,
            LocalTextStyle provides Type.body.copy(fontFamily = family),
            content = content,
        )
    }
}
