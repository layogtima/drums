# Licences

**Print it. Change it. Hand it out. More copies welcome.**

This repository holds two kinds of thing, under two copyleft licences.

| What | Where | Licence |
|---|---|---|
| The words and music: every exercise, piece, sentence and page of the booklet | `src/content.py`, `src/songs.py`, `src/assets/`, `out/*.pdf`, `app/src/book.json`, `README.md`, `docs/` | [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0.txt) |
| The programs: the booklet's build and engraving code, the QR encoder, the practice app | the rest of `src/`, all of `app/` except the sounds | [GPL-3.0](LICENSE-GPL-3.0.txt) |

**CC BY-SA 4.0** lets anyone copy, print, sell, translate and adapt the booklet, as long as they credit it ("Hit things. On time." by layogtima, drums.layogtima.com) and share what they make under the same licence.

**GPL-3.0** lets anyone run, study, change and share the programs, as long as changed versions they share stay under the GPL with their source.

## Not covered

- **The Wood kit** (`app/public/sounds/wood/`) is cut from the Versilian Community Sample Library, which is public domain (CC0 1.0). See its `CREDITS.txt`.
- **The drum machine sounds** are not in this repository. The app fetches them at run time from the sample collections the Strudel project shares; they keep their own terms.
- **The nine "Classic" samples** (`app/public/sounds/*.wav`, `set/sounds/`) are not covered: where they came from is not recorded here.
- **The typefaces** (Avenir Next, Georgia) are not included and belong to their makers. The PDFs embed subsets of them, as fonts in any PDF are.
- **The painted kit** (`app/src/assets/kit-painted.webp`) was made by layogtima with Canva's AI image tool; the file's content credentials say so. The book prints it too, from a lossless copy (`src/assets/kit-painted.png`, on page 3 and the back cover). It is not covered by the licences above, wherever it appears: in the book, the app, or the screenshots in `src/assets/` and `docs/media/`.
- **`references/`** is not part of the repository.

## Credits

- **Rahul** ([instagram.com/rahul.fl_](https://www.instagram.com/rahul.fl_/)): drum teacher, and the inspiration for the notes.
- **layogtima** ([layogtima.com](https://layogtima.com)): author.

## Made with AI, checked by a human

AI wrote nearly all the code and the first draft of every line, and painted the kit, to layogtima's direction. layogtima plays every line, reads every page and signs off every fix. Wrong note? [Open an issue](https://github.com/layogtima/drums/issues).

## Borrowed from

Swiss and Basel drum corps. Charles Ashworth. William F. Ludwig. Baby Dodds and the New Orleans second line. Jo Jones. Gene Krupa. Kenny Clarke. Earl Palmer. Bo Diddley. Joe Morello. Clyde Stubblefield. Gregory Coleman. Earl Young. Steve Reich. Afro-Cuban clave. Carnatic konnakol. Brazilian samba. Japanese taiko. Carlton Barrett and Jamaican reggae. Detroit soul. Disco.
