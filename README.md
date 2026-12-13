# Hit things. On time.

A drum kit practice kit, in three parts.

| Folder | What it is |
|---|---|
| `app/` | The practice room: a phone-first web app with the notation, a metronome, a kit to tap and an ear that says whether you were late. See `app/README.md`. |
| `src/`, `out/` | The printed booklet, "Hit things. On time.": 20 pages of warm-ups, drills, pieces and experiments. `src/` is its source, `out/` holds the print-ready PDFs in A4 and Letter. |
| `set/` | The stand-alone drum set page the app's kit grew out of. |

## The booklet

```sh
python3 src/build.py        # needs Python 3, Google Chrome and poppler
```

Everything on the pages lives in `src/content.py`; the notation is drawn by `src/engrave.py`. `src/songs.py` holds the show-off pieces that are only in the app.

## The app

```sh
cd app
pnpm install
pnpm dev
```

Every exercise and piece here is original.
