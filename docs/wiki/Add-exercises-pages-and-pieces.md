# Add exercises, pages and pieces

Every exercise is written once, as text, and becomes both a page in the book and a page in the app. Here's how to write one, and where it goes.

## Writing the music
Music is written as plain text, a bar at a time, with `|` between bars:

```
h h h h / b s b s
```

That's the most famous beat there is: the hi-hat on every beat above the `/`, and the bass drum and snare taking turns below it. The full alphabet is at the top of `src/engrave.py`, but here it is in short:

| Write | For |
|---|---|
| `h` `r` `c` | hi-hat, ride, crash |
| `s` `k` | snare, rim click |
| `t` `f` | rack tom, floor tom |
| `b` `p` | bass drum, hi-hat foot |
| `sb` | two at once: here, snare and bass drum |
| `s8` `s2` `s1` | an eighth note, a half note, a whole note (a plain `s` is a quarter) |
| `s4.` | a dotted note |
| `>s` | an accent |
| `-` `-2` | a rest, a half-note rest |
| `h8*8` | eight eighth notes on the hi-hat |
| `?` | a bar to make up yourself |
| `%` | the same bar again |

Above the `/` the stems go up; below it, down. A bar with no `/` sorts itself out: cymbals up, drums down.

## Adding an exercise
Exercises live in `src/content.py`, page by page, inside `pages()`. Each one is a call to `ex()`:

```python
ex('D32', 'Ghost town', 3, 'h8*8 / b s b s',
   tempos=(60, 70, 80, 90, 100),
   note='Play the snare on 2 and 4 as quietly as you can, and the rest of the bar will seem to get louder.'),
```

- The **id** (`D32`) must be new. The app remembers your progress by it, so never reuse or renumber an old one.
- The **level** is 1, 2 or 3 – the dots beside the title. The build is strict about levels 1 and 2: they may only use the snare, hi-hat and bass drum, quarter notes and quarter or half rests, in 4/4, with no more than two limbs landing together at level 1 and three at level 2. Anything fancier is level 3.
- `tempos` are the circles a player climbs. `note` is the line underneath. There's also `twist` (a variation to try) and `when` (a little label beside the title).

## Adding a page
`pages()` builds the book as a list, one entry per page. A page of exercises looks like this:

```python
P.append(dict(tag='Drills 6', title='Ghost notes.', app='Hear this page',
              intro='A sentence or two about what this page is for.',
              items=[ ex(...), ex(...) ]))
```

- `tag` isn't printed. It files the page under a part in the app (see below), so it still has to be there.
- `app='Hear this page'` puts the small line at the foot of the page that points to the app. Leave it out and there's none.
- `prop=('snare', 17)` stands a painted instrument above the title, 17 mm tall. The names are the files in `src/assets/props/`.

Two rules to know before you add one:
- **Pages come in fours.** A stapled booklet is folded sheets, four pages to a sheet, so the build refuses any other count. Add four pages, or swap one out for each you add.
- **Pages are small.** If something doesn't fit, the build says which page overflows and by how much. Shorten the words, or move an exercise to the next page.

## Getting it into the app
The app files each section by the start of its `tag`: `Warm-up`, `Drills`, `Go wild`, `Show off` or `The lab`. Begin your tag with one of those and the new section appears under that filter. Then:

```sh
python3 src/build.py      # the book
cd app && pnpm book       # the app's copy
```

Want a whole new part, with its own filter? Add it to `PARTS` in `src/export_app.py`, and to `PartId` and `PART_NAMES` in `app/src/data.ts`.

## Show-off pieces
The show-off pieces are in `src/songs.py`. They only appear in the app (apart from the two printed on page 19), so they don't have to fit a page and can run as long as you like. They're grouped in chapters, each with a `title`, an `intro` and its `items`, and written with the same `ex()`. Continue the numbering from the last one, and never renumber, for the same reason as above.

## Starting a new edition
If your changes are going to print, add an entry at the end of `src/editions.py`: the next number, the date, and a sentence on what changed. Rebuild the book and export to the app. The edition number and the moment the file was made go on the back cover, so anyone holding a copy can tell which one it is, and the app lists every edition.

## Checking your music
Every bar has to add up to its time signature, and the engraver checks that for you – the build and `pnpm book` both stop and tell you which bar is short. To hear it, open the exercise in the app and turn on **demo**.
