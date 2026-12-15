# Change the sounds

The kit's sound is chosen in the row of names under the kit. It starts as **Wood**, **909**, **808**, **Linn** and **Classic**, and turns into your five most played as you play. **More** slides up a list of every kit: those five, then the drum machines from Strudel's library, sixty of them, by maker. A tap tries one, and the list stays open for the next. **I** and **U** step through them all from the keyboard. They're all listed in `app/src/kits.ts`, and adding your own is mostly a matter of adding a line there.

## Add another drum machine
The drum machines aren't stored in the app at all. They come from the large shared collection that the [Strudel](https://strudel.cc) project keeps on GitHub, and they're fetched the moment someone chooses one. Dozens of classic machines are in there. To add one:

1. Open the [collection's list](https://raw.githubusercontent.com/felixroos/dough-samples/main/tidal-drum-machines.json) and find the machine's bank name – names like `RolandTR707` or `AkaiLinn`. Each bank has sounds named `bd`, `sd`, `hh` and so on.
2. If it isn't under **More** already, add a line to `MACHINE_LIST` in `app/src/kits.ts`: the bank name, the maker and the model.
3. To make it one of the kits the row starts with, add it to `KITS` (copy the `909` entry and change the `id`, `name`, `blurb` and `bank`) and its id to `KIT_ORDER`. It then also leads the **More** list, with the others in `KIT_ORDER`.

That's all; the app works out how many versions of each sound the machine has, and **shuffle** picks among them. If the machine has no ride, no toms or no crash, the nearest sound it has stands in, so you don't need to do anything about it.

## Add your own recorded kit
Sounds that come with the app live in `app/public/sounds/`. The **Wood** kit there shows the whole idea: several recordings of each drum at different loudnesses, so a harder stroke is a different recording, not just a louder one.

- `app/scripts/wood-kit.py` is the recipe that built it from a free sample library. It downloads the recordings, trims each one to its attack, levels them and writes the folder. Point it at different recordings to make a kit of your own.
- To add a third kit alongside Wood and Classic, add it to `KITS` and teach `localBank()` in `app/src/kits.ts` where its files are; then, in `choose()` in `app/src/kitbar.ts`, add it next to `'classic'` and `'wood'`, where the bank is picked.

Use only recordings you're allowed to share. The Wood kit is public domain (CC0), which is why it can travel with the app.

## Balance and room
Each kit has a `room` (how much of the short reverb it gets) and the drums each have a gain in `kits.ts`. If your snare drowns the hi-hat, that's where to look.
