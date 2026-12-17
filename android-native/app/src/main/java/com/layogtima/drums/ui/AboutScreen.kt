package com.layogtima.drums.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

private fun link(to: String, words: String) = "<a href=\"https://$to\">$words</a>"

/** Who it is for, whose it is, and where everything came from. The website's About, with what differs on a phone. */
private val ABOUT = listOf(
    "Print the book" to listOf(
        "The same exercises as a small booklet, free to print: ${link("drums.layogtima.com", "drums.layogtima.com")}",
    ),
    "Yours to copy" to listOf(
        "Print it, change it, give it away. The more copies there are, the happier we’ll be.",
        "Words and music: ${link("creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}. You may share and adapt it, even for money, as long as you " +
            "credit the book and share what you make on the same terms. Code: ${link("www.gnu.org/licenses/gpl-3.0.html", "GPL-3.0")}.",
        "The source and every change ever made: ${link("github.com/layogtima/drums", "github.com/layogtima/drums")}",
    ),
    "Borrowed from" to listOf(
        "Swiss and Basel drum corps. Charles Ashworth. William F. Ludwig. Baby Dodds and the New Orleans second line. Jo Jones. Gene Krupa. " +
            "Kenny Clarke. Earl Palmer. Bo Diddley. Joe Morello. Clyde Stubblefield. Gregory Coleman. Earl Young. Steve Reich. Afro-Cuban clave. " +
            "Carnatic konnakol. Brazilian samba. Japanese taiko. Carlton Barrett and Jamaican reggae. Detroit soul. Disco.",
    ),
    "Made with AI, checked by a human" to listOf(
        "AI tools helped write the code, draft the words and paint the kit, all to Amit’s direction. Amit plays every exercise and reads every page " +
            "before it goes in. Found a wrong note? ${link("github.com/layogtima/drums/issues", "Open an issue.")}",
    ),
    "Made by" to listOf("Amit (${link("layogtima.com", "layogtima")}). Every exercise and piece here is original."),
    "Sounds, letters and parts" to listOf(
        "Wood kit: the ${link("github.com/sgossner/VCSL", "Versilian Community Sample Library")} (public domain, CC0). Drum machines: the sample banks shared by the ${link("strudel.cc", "Strudel")} project.",
        "The typeface is Nunito Sans, under the ${link("openfontlicense.org", "SIL Open Font License")}. The sound goes out through " +
            "${link("github.com/google/oboe", "Oboe")}, and the screens are built with Android’s own Jetpack libraries: both under the " +
            "${link("www.apache.org/licenses/LICENSE-2.0", "Apache License 2.0")}.",
    ),
    "Privacy" to listOf(
        "Nothing about you is collected or sent anywhere: your tempos, notes and log stay on this phone, and in your own backup if you have one. " +
            "The app uses the internet for one thing, fetching a drum machine’s sounds from GitHub the first time you pick it. The microphone is only on while its button is lit, and what it hears is never kept. " +
            link("drums.layogtima.com/privacy.html", "The details."),
    ),
)

@Composable
fun AboutScreen(back: () -> Unit, modifier: Modifier = Modifier) {
    Column(
        modifier
            .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))
            .fadeEnds()
            .verticalScroll(rememberScrollState())
            .padding(top = 12.dp, bottom = 48.dp),
    ) {
        Row(Modifier.padding(start = 6.dp, end = 20.dp)) {
            Tool("Back to the book", back) { Icon(Ico.Back) }
            Text("Dedicated to Rahul.", Modifier.padding(top = 6.dp).semantics { heading() }, style = Type.title.inherit())
        }
        Column(Modifier.padding(horizontal = 20.dp).widthIn(max = 560.dp), Arrangement.spacedBy(8.dp)) {
            Words(
                "My teacher, and the reason these notes exist at all: every page began at one of Rahul’s lessons. " +
                    link("www.instagram.com/rahul.fl_/", "instagram.com/rahul.fl_"),
                Modifier.padding(top = 8.dp),
            )
            for ((title, words) in ABOUT) {
                Text(title, Modifier.padding(top = 20.dp).semantics { heading() }, color = Ink.Coral, style = Type.row.inherit())
                for (w in words) Words(w, color = Ink.Dim)
            }
        }
    }
}
