# Hit things. On time.

A drum kit practice kit, in three parts.

| Folder | What it is |
|---|---|
| `app/` | The practice room: a phone-first web app with the notation, a metronome, a kit to tap and an ear that says whether you were late. See `app/README.md`. |
| `src/`, `out/` | The printed booklet, "Hit things. On time.": 24 pages of warm-ups, drills, pieces and experiments, with a QR code to the app. `src/` is its source, `out/` holds the print-ready PDFs in A4 and Letter. |
| `set/` | The stand-alone drum set page the app's kit grew out of. |

## The booklet

```sh
python3 src/build.py        # needs Python 3, Google Chrome and poppler
```

Everything on the pages lives in `src/content.py`; the notation is drawn by `src/engrave.py` and the QR code by `src/qr.py`. `src/songs.py` holds the show-off pieces; two of them are also printed on page 19. The app screenshots in `src/assets/` come from `pnpm bookshots` in `app/`.

## The app

```sh
cd app
pnpm install
pnpm dev
```

Every exercise and piece here is original.

Live at **https://drums.layogtima.com**, once deployed (`pnpm cf:deploy` in `app/`).

## Licence and credits

Copyleft. The booklet's words and music are CC BY-SA 4.0; the programs are GPL-3.0. Print it, change it, hand it out: more copies are welcome. See [LICENSE.md](LICENSE.md) for what covers what.

- **Rahul** ([instagram.com/rahul.fl_](https://www.instagram.com/rahul.fl_/)): drum teacher, and the inspiration for the notes.
- **layogtima** ([layogtima.com](https://layogtima.com)): author.
- Sounds: the Versilian Community Sample Library (CC0) and the Strudel project's shared drum machine samples.

**Borrowed from:** Swiss and Basel drum corps. Charles Ashworth. William F. Ludwig. Baby Dodds and the New Orleans second line. Jo Jones. Gene Krupa. Kenny Clarke. Earl Palmer. Bo Diddley. Joe Morello. Clyde Stubblefield. Gregory Coleman. Earl Young. Steve Reich. Afro-Cuban clave. Carnatic konnakol. Brazilian samba. Japanese taiko. Carlton Barrett and Jamaican reggae. Detroit soul. Disco.

**Made with AI, checked by a human.** AI wrote nearly all the code and the first draft of every line, and painted the kit, to layogtima's direction. layogtima plays every line, reads every page and signs off every fix. Wrong note? [Open an issue](https://github.com/layogtima/drums/issues).
