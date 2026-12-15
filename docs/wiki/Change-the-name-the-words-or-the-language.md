# Change the name, the words or the language

## The name
"Hit things. On time." is written in a handful of places. To call your copy something else:

| Where | What |
|---|---|
| `src/content.py` | `TITLE`, and the cover's heading in the first page of `pages()` |
| `app/index.html` | the `<title>`, the description, the `og:` and `twitter:` tags, and the structured data block |
| `app/public/site.webmanifest` | `name` and `short_name` (what a phone shows under the icon) |
| `app/index.html` | `application-name` and `apple-mobile-web-app-title` |
| `app/src/booklist.ts` | the heading at the top of the book list |
| `app/scripts/share-media.mjs` | the words on the share image – then run it again |

## The words
Almost every word a reader sees lives in one of four places:
- **The book and the app's exercises:** `src/content.py` (page titles, introductions, notes, the history, the credits) and `src/songs.py` (the show-off pieces). Change them there and both the book and the app follow, once you've run `python3 src/build.py` and `pnpm book`.
- **What the app says while you play:** `app/src/score.ts` – "On it.", "Rushing a little", and so on. A few of these sentences are checked word for word by the tests in `app/test/score.test.ts`, so change them in both places.
- **Everything else in the app** – buttons, notices, hints: mostly `app/src/main.ts`, with the book list's in `booklist.ts`, the kit row's in `kitbar.ts`, the log's in `logview.ts`, and `app/index.html` for the About box and the labels screen readers hear.
- **The README and this wiki**, which are plain Markdown.

## The language
There's no translation system yet – every word is written straight into the files above, in British English. A translated edition is therefore a fork with those files translated. Then:
- set `lang` at the top of `app/index.html` (`<html lang="pt-BR">`, say) and `og:locale` to match, and do the same for the book's HTML in `src/build.py`;
- check the book still fits: some languages run a good deal longer than English, and `python3 src/build.py` will tell you which pages overflow;
- remember that the drum names are written on the painted kit by the app (`name` in `DEFS`, in `app/src/kit.ts`).

If you do translate it, please [open an issue](https://github.com/layogtima/drums/issues) to say so – it would be lovely to link to it.
