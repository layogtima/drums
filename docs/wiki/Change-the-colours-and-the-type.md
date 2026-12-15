# Change the colours and the type

The whole thing is painted with four colours: a deep purple, a plum, a coral and a yellow. Swap those four and almost everything changes with them. Here is where each one is written down.

## The four colours

| Where | What it colours | What to edit |
|---|---|---|
| `src/style.css` | the printed book | `--purple`, `--plum`, `--coral`, `--yellow` in the `:root` line near the top |
| `src/content.py` | the book's cover dots and a few drawings | `PURPLE, PLUM, CORAL, YELLOW` near the top |
| `app/src/style.css` | the app's words, buttons and panels | `--purple`, `--plum`, `--coral`, `--yellow` in the `:root` block at the top |
| `app/src/palette.ts` | everything the app *draws*: the kit's glow, the ripples, the paper, the visualiser's own colours | `PURPLE`, `PLUM`, `CORAL`, `YELLOW` |
| `app/index.html` and `app/public/site.webmanifest` | the phone's address bar and the installed app | `theme-color`, `background_color`, `theme_color` |
| `app/public/icon.svg`, `favicon.svg` | the icons | the `fill` of each shape |

Keep the CSS and the `palette.ts` values the same, or the drawn parts and the written parts will drift apart. One of the app's tests (`app/test/palette.test.ts`) fails if they don't agree; when you change the four colours, change the values it expects too.

## The background
The app sits on a purple sinking towards black. Those darker shades are separate, so you can move them on their own:
- `app/src/style.css`: `--bg`, `--panel`, `--abyss`
- `app/src/palette.ts`: `DEEP` and `ABYSS` (the paper behind the kit is washed from these)

## A light theme?
It can be done, but it's more than a colour swap. The app was designed for the dark: its text colours (`--ink`, `--dim`, `--quiet`, `--faint`) are shades of white, the glow is added light (which vanishes on a pale background), and the painted kit was lit for a dark stage. Start with the variables above and `--ink`, then look at `app/src/room.ts` and `app/src/kit.ts`, where glow is drawn with the `'lighter'` blend.

## The visualiser
It has two colour sets, swapped with the three dots in its top bar. The booklet's set follows `palette.ts` (`HOUSE` in `app/src/viz3d.ts`). Neon is its own set, in the same file – look for `const NEON`.

## Each drum's colour
When a drum is struck it glows in its own colour, set in `TINT` in `app/src/kit.ts`. They're mixes of the four, so they follow your palette; change them there if you'd like, say, every cymbal gold.

## The painted edges
The soft, painted rims on the dots, the play button and the underlines are shapes, not colours: `--drop1` to `--drop3` and `--brush` in `app/src/style.css`. They take on whatever colour sits under them, so you can leave them as they are.

## The typeface
Both use **Avenir Next**, which comes with Macs and iPhones but isn't free to share. On other computers they fall back to Helvetica or Arial. To use a typeface of your own (an open one, such as [Inter](https://rsms.me/inter/) or [Figtree](https://fonts.google.com/specimen/Figtree), travels best):
- **The app:** add an `@font-face` for it to the top of `app/src/style.css` and put its name first in `font-family` on `body`.
- **The book:** do the same in `src/style.css`. Chrome embeds the font in the PDF when it prints, so the print shop needs nothing extra.

The book is laid out tightly. After changing the type, run `python3 src/build.py` and read its report: if a page overflows, it tells you which one and by how many millimetres.
