# How it works

The long version, for the curious and for anyone who wants to change it. The short version is the [README](../README.md).

The book and the app share one source: every exercise is written once, in `src/`.

| Folder | What it is |
|---|---|
| `src/`, `out/` | The printed booklet. `src/` is its source (Python), `out/` the print-ready PDFs in A4 and US Letter. |
| `app/` | The practice room: a phone-first web app with the book's notation, thirty-eight show-off pieces, a metronome, a drum kit to play, and an ear that listens to you and says whether you were late. |
| `set/` | The stand-alone drum set page the app's kit grew out of. |
| `docs/` | This page; `wiki/`, the source of the GitHub wiki (the FAQ and the guides to forking and customising); and the pictures in the README (`app/scripts/readme-media.mjs` makes them). |

## The booklet

```sh
python3 src/build.py        # both sizes; needs Python 3, Google Chrome and poppler
python3 src/build.py A4     # just one
```

Both sizes take about a quarter of an hour: Chrome lays out every page twice, once to measure it and once to print it.

| File | What it holds |
|---|---|
| `src/content.py` | Every page: titles, words, exercises, the history, the credits. Also the title, the address the QR code points to (`SITE`) and the four colours |
| `src/songs.py` | The show-off pieces |
| `src/engrave.py` | The engraver: turns `h h h h / b s b s` into notation, and checks every bar adds up |
| `src/build.py` | Lays out the pages, checks levels, overflow and page count, prints the PDFs |
| `src/export_app.py` | Writes the app's copy of the book (`app/src/book.json`) and Endless's bars (`app/src/endless.json`) |
| `src/watercolour.py` | The painted dots and washes |
| `src/editions.py` | The list of editions |
| `src/qr.py` | The QR code |
| `src/style.css` | The book's styles |

Everything on the pages lives in `src/content.py`; the notation is drawn by `src/engrave.py`, a small engraver written for this book, and the QR code by `src/qr.py`. `src/songs.py` holds the show-off pieces; two of them are also printed on page 19. The app screenshots in `src/assets/` come from `pnpm bookshots` in `app/`. The build checks that every bar adds up, that nothing overflows its page, and that the result is 24 pages.

**Watercolour.** `src/watercolour.py` paints the book's dots as drops (three glazes, a paler middle, a darker rim) and lays a faint wash on each colour page, all as vectors so they print sharp; the paper grain is two small tiled textures in `src/assets/`. The painted kit on page 3 and the back cover is `src/assets/kit-painted.png`, which `app/scripts/painted-kit.py` writes beside the app's copy. Single instruments are cut out of it cleanly and stand above the title of the page they belong to: the snare on *Hands first*, the bass drum and pedal on *Now the feet*, the hi-hat on *Two notes to a click*, the toms on *Your turn to talk*, the whole kit on *Who invented the drum kit?*, the floor tom on *Around the world*, the ride on *Why always four?* (`prop=(name, height in mm)` on a page in `src/content.py`). `pnpm book-props` (in `app/`) cuts them into `src/assets/props/`: each outline is traced only where an instrument touches another, and the painting's own transparent edge does the rest.

**Editions.** `src/editions.py` lists every edition, newest last. The build prints the newest one's number, with the moment the file was made, on the back cover and in the colophon, and writes `out/edition.json` so the app can say which edition its PDFs are. Before a new printing, add an entry there (number, date, what changed), then run `python3 src/build.py` and `python3 src/export_app.py`.

# The app

Everything below is about `app/`; run the commands there.

It runs entirely in the browser. Nothing you play, write or log leaves the device; progress, notes and the log are kept in the browser's own storage. The one thing fetched from outside is the drum machine samples, and only when you pick a drum machine (see The kit's sound).

## Run it

Needs Node 22.18 or newer and pnpm.

```sh
pnpm install
pnpm dev        # http://localhost:5173, on this computer
pnpm phone      # builds, then serves over HTTPS to your Wi-Fi
```

`pnpm phone` prints an `https://…:5173` address to open on the phone. The certificate is self-signed, so the browser warns once; accept it. HTTPS is not optional: browsers only hand over the microphone on HTTPS or localhost.

## The views

| View | What is there |
|---|---|
| **Book** | The dot grid and the title, then **Just the click** (a bare metronome in 2 to 7 beats), **Endless** and **Your log**, then every exercise by chapter. One line of small capitals filters it: All, Warm up, Drill, Go wild, Show off, Lab. A pip per tempo, filled once you have cleared it. |
| **Page** | One exercise: notation with a playhead, tempos to choose from, what the ear heard, and a box for your own notes. ‹ and › step to the page before and after; on a desk the book list follows, scrolling the new page's line into view and switching part if a filter was hiding it. |
| **Kit** | The painted drum set. Tap it, play it from the keyboard, or plug in a MIDI kit. |
| **Log** | "Receipts": what you played, at what tempo, for how long, and how clean. It opens from **Your log** in the book; ‹ in its header goes back to the music. |

On a phone you see one view at a time, chosen in the bar at the bottom: Book, Page, Kit, Full. On a screen at least 1100 px wide the book, the page and the kit sit side by side: the book is a contents list on the left, the page (or the log) is in the middle, and the kit stands on the right with the metronome under it, always playable from the keyboard.

**The desk bar.** One quiet line across the top, with three icons. At each edge, a panel icon folds away the column on that side, the book on the left and the kit on the right; its panel is filled while the column shows. The full-screen icon sits beside the kit's. The arrows at the top right of the kit give it the whole desk; pressed again, everything comes back as it was. The page and the kit are never both away. Columns slide open and shut over about half a second (`src/desk.ts`); with reduce motion on they snap. The keyboard still plays a folded kit, and the choice is remembered.

**The dock** is the metronome: play, tempo (`−` and `+` move in fives; tap the number in time to set it by ear), **click**, **+ ands** (clicks the eighth notes too), **count in**, **demo** (the kit plays the written notes), and **listen**.

**The kit's bar.** Icons at the top right of the kit: the visualiser, MIDI (shown where the browser has MIDI; it lights yellow while a kit is connected), names (the drum names and key letters on or off), hide (an eye: just the kit, nothing else) and, on a desk, widen. With the controls hidden, moving to an edge of the screen brings them back for a moment; **C** or **Esc** brings them back for good. Under the painting, on the floor the kit stands on, is the row of kit names (see The kit's sound).

**Full** (in the bar at the bottom on a phone, at the top right on a desk, and in the visualiser) fills the screen; **Fit** goes back. It is hidden where the browser has no full screen: on an iPhone, Share, then Add to Home Screen does the same.

At the foot of the book: **On paper.** downloads the printed booklet (A4 or US Letter) and says which edition it is, with what changed in each; **About** opens the dedication, the licence, the credits and the AI note.

## Keys

| Key | What it does |
|---|---|
| `A` | Hi-hat. Hold `Z` or Left Shift to open it |
| `S` | Snare |
| `D` | High tom |
| `F` or `G` | Mid tom |
| `J` or `H` | Floor tom |
| `B`, `V` or `N` | Bass drum |
| `Q` or `W` | Crash |
| `K` | The second crash sound (the painting has one crash, so it plays there too) |
| `L` or `O` | Ride |
| `I`, `U` | The next kit, the one before |
| `Space` (or `Enter`) | Play, stop |
| `↑` `↓` | Tempo up or down by one; with `Shift`, by five |
| `C` | Hide or show the controls, when the kit is in view |
| `[` `]` `\` | On a desk: fold the book, fold the kit, fold both (focus: just the page and the metronome) |
| `Esc` | Close what is open, one thing at a time: the list of machines, hidden controls, the visualiser, About |

While a button, a link or a text box has the keyboard's focus, `Space`, `Enter` and the arrows belong to it, not to the metronome; a click with the mouse hands the keys straight back to the music. While About is open, nothing behind it takes keys.

## The kit's sound

The kits are named in a row under the painting; the one playing is underlined, and one tap changes it. Hover a name for what it is. The row holds the five kits with the most hits on this device (`kitRow` in `src/kits.ts`, counted in `saved.kitUse`), most played first, and the one sounding; before anything has been played it is Wood, 909, 808, Linn, Classic. It re-sorts when the kit changes, not while you play.

| Kit | What it is |
|---|---|
| **Wood** | The default: an acoustic kit. Every drum has three to five loudness layers and two takes of each, so a harder hit is a different recording, not the same one turned up, and no take plays twice running. A short room reverb sits around it. |
| **909**, **808**, **Linn** | Drum machines. Each has several variants of most sounds; the shuffle icon at the end of the row picks a new one of each (it only shows for a machine that has more than one of something). The 808 has no ride, so its cowbell stands in. |
| **Classic** | The nine samples the drum set page came with. |
| **More** | The machines in Strudel's library that have at least a kick, a snare and a hi-hat: 60 of them, listed by maker in `MACHINE_LIST` in `kits.ts`. More slides a list up over the foot of the painting, your own kits first and then the machines by maker; a tap loads one and plays it, and the list stays open so the next can be tried (tapping the drums doesn't close it; a tap anywhere else, or Esc, does). **I** steps to the next kit and **U** back, through every kit (`ALL_KITS`). Machines go by `m:` and their bank name, e.g. `m:RolandTR707`. Where a machine lacks a tom or a cymbal, the nearest sound it has stands in, pitched to fit, so every drum on the kit always plays. |

Sound names and banks follow [Strudel](https://strudel.cc): `bd sd hh oh cr rd ht mt lt rim`, a bank per machine, a number per variant.

- **Wood** is cut from the Versilian Community Sample Library (CC0), one of the banks Strudel has a sample map for. `python3 scripts/wood-kit.py` rebuilds it: it downloads the recordings it needs into `.cache/`, trims each to its attack, shortens and levels it, and writes `public/sounds/wood/` (8 MB, 65 files) with a `strudel.json`, so the folder also loads in Strudel with `samples('<address>/sounds/wood/strudel.json')`. Needs ffmpeg.
- **The drum machines** are not stored in the app. Picking one fetches Strudel's sample map and then that machine's samples from GitHub, so it needs the internet. If they cannot be reached, the app says so and goes back to the kit that was playing, and **I** and **U** skip the machines until one loads again.
- **Strudel's own engine (superdough) is not used.** It skips any sound whose start time has already passed and gives no way to stop a ringing cymbal, which suits patterns scheduled ahead but not a pad that has to sound the instant you tap it. The player here (`src/audio.ts`) starts a hit on the next audio frame.

## What it looks like

Dark, quiet, minimal: type, space, and one coral button. No boxes, nothing that floats. The kit is a watercolour, and the rest of the room borrows from it: the background is a faint wash on grained paper, every hit blooms in the paint behind the kit and fades, and the dots on the cover, the play button and the brush line under whatever is chosen (a tempo, a part, a kit) have soft, painted edges. Those edges are fixed shapes used as masks (`--drop1` to `--drop3` and `--brush` in `style.css`), and the underline is one rule shared by everything that has one.

The kit is a watercolour of a real five-piece kit, cut into layers: crash, ride, hi-hat (top cymbal on its own), snare, two toms, floor tom, bass drum with its pedal, the beater, both pedals' footboards, and the hi-hat pedal. What is left over (stands, legs, the bottom hi-hat cymbal) stays still underneath. Hit a piece and it answers gently, the way the real one would: a drum swells and its head dips, a cymbal tips on its stand and settles, the hi-hat's top cymbal lifts with the pedal. The feet move too: on a bass drum note the footboard goes down and the beater swings into the head, and the hi-hat pedal presses for a closed hi-hat or a pedal chick. A bass drum note shakes the whole kit a touch and the snare buzzes in sympathy; the cymbals drift slowly on their stands and catch a moving shine when struck. With the system's reduce-motion setting on, nothing drifts. With **listen** on (and the demo not playing), your real drums light the painted kit too: low, middle and high sounds play the bass drum, the snare and the hi-hat. It is lit in its own colour while it rings, soft rings spread across a drum's head, and **its name appears** beside it for a second or two (all the names show together while the kit introduces itself, and on hover; the names icon turns them off, and a kit drawn smaller than 300 px across leaves them out). Pieces only ever grow, never shrink, so no gap opens where one was cut out. The painting has one crash, so the second crash sound (K) plays on it too.

The painting arrives as an SVG that holds a picture, not shapes. `python3 scripts/painted-kit.py kit.svg` turns it into `src/assets/kit-painted.webp`; Three tables in `src/kit.ts` take it apart, all in the painting's own pixels. `PAINT` gives each piece its outline, built from ellipses and polygons added (`+`) or cut away (`-`); each drum is cut to its own shell, so where two overlap the one in front keeps its hoop. `CLAIM` lists the pieces nearest first, and decides which one gets a pixel two outlines share. `PATCH` fills the holes left behind the moving parts with nearby paint. `GEO` is where each piece is struck. A copy of its edge lifts off and travels out across the whole page with a few fainter echoes behind it, the way a tape echo repeats a note. The floor under the kit is one line that takes the shape of the sound (coral) and of the microphone (yellow).

## The visualiser

Tap the visualiser icon at the top of the kit (Esc or × leaves it). It takes the whole screen and leaves only the metronome; its own bar has ×, the colour switch, the eye that hides the controls, and full screen. It is a living cell in real depth, drawn on the graphics card. It is round and soft, except where the sound is sharp: round for thump, sharp for crack. Nothing flashes.

| Part | What it is | What moves it |
|---|---|---|
| The nucleus | A glass ball tiled with flowers, a second ball turning inside it | Bass drum: it swells and sends a soft ring out |
| The membrane | A soft translucent skin round the nucleus, with rounded lobes and fine contour rings | Snare: its lobes bloom and it shoots out 62 glassy spikes; crash: longer ones; hi-hat: a frost of fine needles. All of them melt back into the round as the note dies. The bass drum and toms never spike. The sound itself shapes it too: low notes swell its big lobes, high ones ripple its small ones |
| The walls | Rings of soft beads, like the wall of a cell, round all of it | The three toms: a ripple crosses them |
| The plankton | Soft discs and rings drifting outward | Hi-hat |
| The tide | A slow wave of light moving outward through everything | Crash and ride |

- **It breathes.** A slow breath, about five seconds at rest, quicker when it is played. A heartbeat, lub-dub, in the nucleus: at its own resting pace when idle, locked to the metronome when it runs.
- **Shaped by the sound.** It listens to what the kit plays (or to the microphone, when **listen** is on) in twelve bands from low to high, so a bass drum bulges it, a hi-hat frosts it, and an 808 looks different from the Wood kit. Written notes with the demo off still move it, each drum with its own typical shape.
- **No strobe.** Every change has a soft attack and a long release, a hit can lift its part's light by about a quarter at most, and overall brightness can only change so fast from one frame to the next. `pnpm vizcheck` plays four hits a second into it and fails if anything counts as a flash (a rise and fall of a tenth of the brightness inside half a second).
- **The camera** circles slowly, and moves a stage closer every fourth bar.
- **Touch:** it is also an instrument. The middle is the bass drum, then the snare, then the toms, and the cymbals are at the edges.
- **Colours:** three dots in the bar, drawn in the colours in use, swap between neon and the booklet's four. It remembers.
- **Less motion:** with the system's reduce-motion setting on, it holds still between hits.

It needs WebGL 2, which every current phone and desktop browser has. Where it is missing, or if the graphics card takes its picture back while it runs, the older flat kaleidoscope (`src/viz.ts`) is used instead. If frames come slowly it draws fewer pixels, down to half.

`pnpm vizshots` (after `pnpm build`) saves stills of it in several states to `smoke-shots/viz/`.

## Show off

Thirty-eight pieces written to be played for someone, in the Show off part of the book, in seven chapters:

| Chapter | What is in it |
|---|---|
| Play it for someone. | A two-bar ending, stomp-and-clap, four on the floor (Glitterball), snare on all four (Motor City) |
| Bigger than it looks. | Half-time, a surf beat, a solo with two bars left blank |
| Ways in. Ways out. | A count-off, fills up and down the kit, a drumroll, stop time, the cha-cha-cha ending, a false ending |
| Borrowed beats. | Three-then-two on the toms, boom bap, the train beat, a one-drop, a tom groove, a waltz, one in five |
| The long ones. | A sixteen-bar build, a quiet/loud piece, a drums-only solo, a medley, and a big finish |
| Dance floor. | Glitterball's relatives: a breakdown and comeback, leaning hi-hats, late-night house with a rim click, toms answering back, a silent bar before the drop, the ride on the & |
| Soul. | Motor City's relatives: floor tom with the backbeat, sneaky bass drum pickups, snare and floor tom as one, a tambourine hi-hat, everything on every beat, a crash on every backbeat, and a 24-bar night that moves between the two |

They use nothing beyond quarter and eighth notes. They are original, built on beats and habits that belong to everybody, and they live in `src/songs.py`. Glitterball and Motor City are also printed on page 19 of the booklet.

## Endless

The ∞ row in the book list. It never loops: every four bars it puts a new phrase on the page, with the one after it dimmed underneath.

- **The bars.** `src/export_app.py` takes every distinct bar in 4/4 from the book and the show-off pieces (309 of them), engraves each one alone, and sorts it: groove, fill, sparse, your-own-bar or other. That goes to `app/src/endless.json`, which the app loads only when Endless is picked (about 30 KB compressed).
- **The story.** `app/src/endless.ts` writes four bars at a time by chapter, round and round: *Settle in* (one groove ×4), *An answer* (groove ×3 and a fill), *Somewhere new* (a crash into a new groove), *Your turn* (two bars blank), *Quiet now* (sparse bars), *Bring it home* (two fills). Each chapter has a line or two of what to listen for.
- **Getting harder.** Bars are graded 1–3 by how many separate moments they ask for. Each full round raises the ceiling by half a grade; a clean pass nudges it up and a rough one eases it down.
- **Demo.** With the demo on, the chapters change to show-off ones (*The drop*, *Break*, *Fill city*…), using the busiest bars from the show-off pieces, with no blank bars. Switching the demo rewrites every phrase not yet on its way to the speakers.
- **The joins.** Each bar is engraved with its clef at the same width, so two can sit on one line: the second is cropped after its clef and laid on the first one's barline. The time signature is kept on the phrase's first line only.
- **The transport.** `Transport.next` is asked for each pass's timeline just before that pass is scheduled, so a new phrase lands exactly on its bar line. Every phrase is 16 beats, so pass numbers, scoring and the playhead work as they do for any exercise.

## Listening

Press **listen** and allow the microphone. While the transport runs, every hit it hears is matched to the nearest written note:

- on the page, the note turns yellow (on time), coral (early or late) or plum (never played);
- the dock says how the last hit landed: "On it.", "A touch early.", "Late.", "Way late.";
- the strip under the notation plots each hit, early above the line and late below;
- at the end of each pass you get one line (clean, rushing, dragging, uneven, or notes missing) and a plain summary such as "14 of 16 notes · a little early · even".

All of it is in words. The numbers behind the words live in `src/score.ts`: "on time" is within 25 ms of the note.

Three clean passes in a row at one tempo circles that tempo. Tapping the tempo chip you are on circles it by hand.

Hits on the on-screen kit and over MIDI are judged the same way, with no microphone needed.

**Latency.** The microphone hears a hit some milliseconds after it happens, and the click reaches your ears some milliseconds after it is scheduled. Two ways to cancel that out:

- *Phone speaker:* leave **count in** on. The microphone hears the count-in clicks, measures the round trip, and uses it. It also learns how loud the click is from where it sits, so it can tell the click from you.
- *Headphones:* play a pass as evenly as you can, then tap "Sure you were on time? Say so here…" under the result. This assumes your average was on the click, so it cannot tell you about a steady lean afterwards, only about unevenness and changes.

**What it cannot do.** It hears *when*, not *what*: two limbs landing together are one sound, and it does not check that you hit the right drum. A hit that lands on a click and is no louder than the click is taken for the click. The low / middle / high colour of a ripple is a rough guess.

## Where things come from

- **The exercises** come from `src/content.py`, the same source the printed booklet is built from, and the show-off pieces from `src/songs.py`. `pnpm book` (or `python3 ../src/export_app.py` from `app/`) rewrites `app/src/book.json`: each exercise as two-bars-a-line SVG from the booklet's own engraver, with every note tagged, plus the same music as timed events.
- **The kit** is the drum set page in `set/`, ported to TypeScript: where everything stands, how it moves and how it is played. The look is new, and so are the sounds (above); the page's own nine samples are the Classic kit, in `public/sounds`.
- **From nodewaves:** the toolchain and project layout, running the listener in an audio worklet, the three bands a hit is sorted by (`src/onset.ts`), the falling-sine recipe behind the click, and the speaker-face scope that became the kit's floor (`src/room.ts`). No nodewaves code is imported at run time.

## What it remembers

Everything is one JSON object in the browser's local storage, under the key `hitthings.v1` (`src/store.ts`). Nothing is sent anywhere.

| Field | What it is |
|---|---|
| `last`, `view`, `part` | The exercise, view and part filter you were on |
| `bpm`, `cleared`, `notes` | Per exercise: the tempo you left it at, the tempos you have cleared, your notes |
| `log` | The practice log (the newest 400 entries are kept) |
| `click`, `sub`, `countIn`, `demo` | The metronome's switches |
| `micLatency` | The measured delay between a click and the microphone hearing it |
| `kit`, `variants`, `kitUse` | The kit sounding, which variant of each sound per drum machine, and how many hits each kit has had |
| `neon`, `labels` | The visualiser's colours; the names on the kit |
| `bookOpen`, `pageOpen`, `kitOpen` | Which desk columns are open |

Reading it back is defensive: each field is taken only if it has the right type, and anything missing or damaged falls back to its default, so an old or half-written save can't stop the app opening. It is written when something changes, and once more when the page is hidden or closed.

## Develop

```sh
pnpm build         # type-check, then bundle to dist/, then copy in the booklet's PDFs
pnpm lint          # ESLint, then knip (unused files, exports and dependencies)
pnpm format        # Prettier, over everything; format:check only reports
pnpm test          # unit tests
pnpm smoke         # drives the built app in headless Chrome, with a fake microphone
pnpm vizcheck      # plays the visualiser and fails if anything counts as a flash
pnpm verify        # all of the above, in that order
pnpm perf          # frames per second and the cost of a draw, at rest and under hits
```

`pnpm smoke` needs Google Chrome. It runs the app at phone size and again at desktop size, and writes screenshots to `smoke-shots/`. Its drum machine check needs the internet and is skipped, with a note, without it.

The type-checker is TypeScript 7 (`tsc`). The linter's TypeScript plugin still needs the TypeScript 6 programming interface, so `package.json` installs the TypeScript team's compatibility package under the name `typescript` and TypeScript 7 itself as `@typescript/native`; that pairing is theirs, and can go once the plugin supports 7.

**The code**, in `app/src/`:

| File | What it holds |
|---|---|
| `main.ts` | The wiring: choosing an exercise, the transport's cues, hits, the frame loop, the phone and desk layouts, the click and key handlers |
| `booklist.ts` | The book list: its opening, the part menu, the rows, following the current page |
| `kitbar.ts` | The kit's sound: the row of names, the machines drawer, switching, shuffle |
| `desk.ts` | Folding the desk's columns, and the sum that sizes them |
| `logview.ts` | The log, as HTML from the saved entries |
| `about.ts`, `fullscreen.ts`, `icons.ts`, `dom.ts` | The About box; full screen; the icons; two small helpers |
| `clock.ts` | The transport: schedules clicks, demo notes and expected notes on the audio clock |
| `timeline.ts` | An exercise flattened onto one loop of beats |
| `endless.ts` | Endless: writes the next phrase from the sorted bars |
| `score.ts` | Matching hits to notes, pass statistics, and everything it says about them |
| `onset.ts`, `onset-worklet.ts`, `listen.ts` | Hearing hits: the detector, its audio-thread wrapper, the microphone |
| `kit.ts`, `room.ts` | The painted drum set (and the keyboard and MIDI that play it), and the room around it |
| `viz3d.ts`, `bands.ts` | The visualiser: the scene, its shaders and its camera; the sound in twelve bands |
| `viz.ts` | The flat visualiser, used where there is no WebGL 2 |
| `kits.ts`, `wood.json` | Which sounds each kit has, the list of machines, and reading a kit out of a Strudel sample map |
| `sheet.ts` | Notation, playhead, note colours |
| `audio.ts` | Sound out: the sample player, the click, the reverb |
| `pace.ts` | Lowering the stage's sharpness when frames come slowly |
| `store.ts`, `data.ts`, `palette.ts` | What is remembered; the book as data; the four colours |
| `book.json`, `endless.json` | Written by `pnpm book` from the booklet's source; not edited by hand |

`test/` has a file per module worth testing on its own: scoring and its wording, hit detection, the sound bands, the book's data, the kits, Endless, the saved data, the transport (against a fake sound card), the desk's columns, the log, the pacer, and the palette (the four colours agree in the drawing code, the app's styles and the book's).

**The tools**, in `app/scripts/`:

| Script | Run it with | What it does |
|---|---|---|
| `smoke.mjs`, `vizcheck.mjs`, `perf.mjs` | `pnpm smoke`, `vizcheck`, `perf` | The checks above |
| `copy-book.mjs` | part of `pnpm build` | Copies the two PDFs from `out/` into `dist/` |
| `cert.mjs` | part of `pnpm phone` | Makes the self-signed certificate (needs openssl) |
| `vizshots.mjs` | `pnpm vizshots` | Stills of the visualiser in several states, to `smoke-shots/viz/` |
| `bookshots.mjs` | `pnpm bookshots` | The app screenshots printed in the book, to `src/assets/` |
| `book-props.mjs` | `pnpm book-props` | Cuts single instruments out of the painting for the book |
| `readme-media.mjs` | `pnpm readme-media` | The README's banner, clips and stills in `docs/media/` (each clip also as an MP4). Needs ffmpeg and poppler. Name some to make only those: `banner desk viz phone stills` |
| `share-media.mjs` | `pnpm share-media` | The link-preview picture `public/og.jpg` (1200×630) and the app icons, from `public/icon.svg` and `public/favicon.svg`. Needs ffmpeg. The tags that use them are at the top of `index.html` |
| `painted-kit.py` | `python3 scripts/painted-kit.py kit.svg` | Turns the painting's SVG into the app's WebP and the book's PNG |
| `wood-kit.py` | `python3 scripts/wood-kit.py` | Rebuilds the Wood kit from its source recordings |

**Keeping it quick.** The paper behind everything is painted once per screen size into its own canvas (`#paper`), so the stage is only cleared each frame. The painting is shrunk once to the size it is shown at, rather than every frame. The painted edges are fixed shapes used as masks, not a live filter. While it plays, the notation's line sizes are measured once and reused, not asked of the browser every frame. The stage is drawn at no more than two pixels per point. If frames come slowly while things move, `src/pace.ts` tries a lower resolution for a second: if that makes frames quicker it stays there and climbs back later, and if it doesn't (a display that simply runs at 30 frames a second, say) it goes back to full sharpness and stops trying.

**Looking inside.** Open the page with `?debug` (or run `pnpm dev`) for a `window.__hit` handle: `audio`, `transport`, `scorer`, `ear`, `kit`, `room`, `lights`, `saved`, `chooseKit(id)`, `setViz(on)`, and `state()`, which returns the current exercise, timeline, view and the rest. The browser test drives the app through it.

**Styles.** `src/style.css` is one file. Colours, the two small-capitals styles (`--caps-label`, `--caps-menu`), the stacking levels (`--z-…`) and the painted shapes are variables at the top; hover styles sit together at the end, inside `@media (hover: hover)`, so they don't stick on a touch screen.

## Deploy

The built site is static, and goes to Cloudflare as an assets-only Worker with the `cf` CLI, set up in `cloudflare.config.ts`: Worker name `drums`, address **drums.layogtima.com** (the address the booklet's QR code points to; the `layogtima.com` zone has to be on the account that deploys). `pnpm build` copies the booklet PDFs from `out/` into `dist/`, so build the booklet first if it has changed.

```sh
pnpm cf:check   # builds, then a dry run: shows what would be uploaded, sends nothing
pnpm cf:deploy  # runs every check, then deploys dist/
```

Sign in once with `pnpm exec cf auth login`. A deployed copy is on HTTPS, so the microphone works on a phone with no certificate warning.

## Licence

The programs are GPL-3.0 (`app/LICENSE`); the words and music in `app/src/book.json` come from the booklet and are CC BY-SA 4.0. See [LICENSE.md](../LICENSE.md) for what covers what. Credits are in the [README](../README.md#thanks).

## Not done yet

- It has been tested in desktop Chrome at phone and desktop sizes, not on a real phone or against a real acoustic kit. The detector's thresholds (`src/onset.ts`) and what counts as clean (`CLEAN` in `src/score.ts`) are first guesses.
- The Wood kit was built by measurement (length, level, where the attack starts), not by ear. The balance between its drums is set by the gains in `src/kits.ts`.
- The room redraws all the time the app is open (twenty frames a second when nothing is happening), so the kit can breathe and the paint can dry. Its cost on a phone's battery has not been measured.
- It has not been tried with a screen reader. Buttons are labelled and the keyboard reaches everything, but the kit and the notation are pictures: the kit says which keys play it, and the notation has no spoken form.
- The visualiser was judged from still frames and from measured brightness, not watched in motion. It draws 60 frames a second on an M1 Mac; how smoothly it runs on a real phone has not been measured.
- The show-off pieces were checked by the engraver (every bar adds up) and read through for playability, not played.
- No offline mode: it needs the server each time it is opened.
- The drum set page's 16-step sequencer was not carried over.
