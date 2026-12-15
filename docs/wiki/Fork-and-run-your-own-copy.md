# Fork and run your own copy

The repository holds two things made from one source. The book's words and music are written once, in Python, in `src/`; the book is built from them, and so is the app's copy of every exercise. Change a line in `src/` and both follow.

| Folder | What it is |
|---|---|
| `src/` | The book's source: `content.py` (every page), `songs.py` (the show-off pieces), `engrave.py` (draws the music), `build.py` (makes the PDFs) |
| `out/` | The finished PDFs |
| `app/` | The practice room, a web app in TypeScript |
| `docs/` | How it works, this wiki, and the README's pictures |

## 1. Fork it
Press **Fork** at the top of [the repository](https://github.com/layogtima/drums), then clone your fork:

```sh
git clone https://github.com/YOUR-NAME/drums.git
cd drums
```

## 2. Build the book
You need Python 3 (nothing else to install for it), Google Chrome, which turns the pages into a PDF, and poppler, which checks the page count (`brew install poppler` on a Mac, `apt install poppler-utils` on Linux).

```sh
python3 src/build.py          # both sizes (about a quarter of an hour)
python3 src/build.py A4       # just one
```

The PDFs land in `out/`. The build checks every bar of music, tells you if anything spills off a page, and refuses to make a book whose pages can't be stapled.

> **Not on a Mac?** `build.py` looks for Chrome at its Mac address. Open `src/build.py` and change `CHROME` to wherever Chrome or Chromium lives on your machine, for instance `/usr/bin/google-chrome` or `/usr/bin/chromium`.

## 3. Run the app
You need Node 22.18 or newer and [pnpm](https://pnpm.io).

```sh
cd app
pnpm install
pnpm dev          # http://localhost:5173 on this computer
pnpm phone        # serves it over https to your Wi-Fi, so a phone can listen
```

## 4. After you change the book's source
The app keeps its own copy of the exercises in `app/src/book.json`. Bring it up to date with:

```sh
cd app
pnpm book         # the same as: python3 ../src/export_app.py
```

## 5. Check nothing broke
```sh
cd app
pnpm verify       # type-check, lint, format check, unit tests, the whole app driven in Chrome, and the visualiser's no-flash test
```

Now you have a copy of your own. Next: [publish it](Publish-your-copy.md), or start [making it yours](Home.md).
