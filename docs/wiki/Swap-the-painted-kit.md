# Swap the painted kit

The kit in the app is a single watercolour painting, cut into pieces as the app starts: each drum and cymbal becomes a layer of its own, so it can move, glow and sway when it's played. What's left over – the stands, the legs – stays still underneath. Swapping in your own picture is very possible, but it's the most hands-on change in this wiki, because the app has to be told where every drum is in your picture.

## 1. Prepare the picture
The app wants one **transparent** image of a whole kit, seen from the front, saved as `app/src/assets/kit-painted.webp`. A transparent PNG works too, if you change the import at the top of `app/src/kit.ts`.

- **From Canva:** an SVG exported from Canva usually holds two pictures, the painting and a cut-out mask. `python3 app/scripts/painted-kit.py your-kit.svg` puts them together and writes the WebP for you (it needs ffmpeg).
- **From anywhere else:** export a transparent PNG and convert it, for instance with `ffmpeg -i kit.png -c:v libwebp -lossless 0 -q:v 90 kit-painted.webp`.

The painting's size is set by `W` and `H` near the top of `app/src/kit.ts` (1084 × 742 for the original). Change them to your picture's size.

**The book prints the kit too.** `painted-kit.py` also writes a lossless copy to `src/assets/kit-painted.png`, which appears on page 3 and the back cover, and `pnpm book-props` (in `app/`) cuts the single instruments that stand above some page titles into `src/assets/props/`, using outlines of its own at the top of `app/scripts/book-props.mjs`. After swapping the painting, redo those outlines, run it, and rebuild the book.

Check what you're allowed to do with the picture before you share it. The original kit is outside the book's and the code's licences (see [Credits and licences for forks](Credits-and-licences-for-forks.md)), so a fork that's shared publicly may want its own anyway.

## 2. Tell it where everything is
Three tables in `app/src/kit.ts` describe the picture, all in the picture's own pixels (measure them in any image editor):

| Table | What it says |
|---|---|
| `GEO` | where each piece is struck: its centre and size, so a tap or a click finds the right drum |
| `PAINT` | the outline of each piece, made of ellipses and polygons added together (`+`) or cut away (`-`). This is what lifts the snare off the painting as a layer of its own. Cut each drum to its own shell: a rectangle that takes in a neighbour's rim will drag that rim along when the drum moves |
| `CLAIM` | which piece wins where two outlines overlap; nearer pieces go first |

There's also `PATCH`, which fills the holes left behind the moving parts (behind the beater, for instance) with nearby paint, and the label positions in `PAINT` that say where each drum's name appears.

The quickest way to work is to change one piece at a time: run `pnpm dev`, play that drum, and watch whether the right part of the painting moves. If a sliver of a neighbour moves with it, trim its outline in `PAINT`; if a gap opens, add the area to `PATCH`.

## 3. Pieces it doesn't have
The original painting has one crash cymbal, so the second crash sound plays on it too (look for `ghost` in `DEFS`). Use the same trick if your kit has no ride, or only one tom.

## Not up for all that?
You can keep the original kit and still make it yours: it glows in your palette's colours when struck (see [Change the colours and the type](Change-the-colours-and-the-type.md)).
