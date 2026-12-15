# Change the sounds

The kit's sound can be changed in the row of names under the kit: **Wood**, **909**, **808**, **Linn** and **Classic**. They're all listed in `app/src/kits.ts`, and adding your own is mostly a matter of adding a line there.

## Add another drum machine
The drum machines aren't stored in the app at all. They come from the large shared collection that the [Strudel](https://strudel.cc) project keeps on GitHub, and they're fetched the moment someone chooses one. Dozens of classic machines are in there. To add one:

1. Open the [collection's list](https://raw.githubusercontent.com/felixroos/dough-samples/main/tidal-drum-machines.json) and find the machine's bank name – names like `RolandTR707` or `AkaiLinn`. Each bank has sounds named `bd`, `sd`, `hh` and so on.
2. In `app/src/kits.ts`, add its id to `KitId`, give it an entry in `KITS` (copy the `909` line and change the `name`, `blurb` and `bank`), and add the id to `KIT_ORDER` where you'd like it to appear.

That's all; the app works out how many versions of each sound the machine has, and **shuffle** picks among them. If the machine has no ride or no tom, look at how the `808` borrows its cowbell for the ride.

## Add your own recorded kit
Sounds that come with the app live in `app/public/sounds/`. The **Wood** kit there shows the whole idea: several recordings of each drum at different loudnesses, so a harder stroke is a different recording, not just a louder one.

- `app/scripts/wood-kit.py` is the recipe that built it from a free sample library. It downloads the recordings, trims each one to its attack, levels them and writes the folder. Point it at different recordings to make a kit of your own.
- To add a third kit alongside Wood and Classic, add it to `KITS` and teach `localBank()` in `app/src/kits.ts` where its files are; then, in `chooseKit()` in `app/src/main.ts`, add it next to `'classic'` and `'wood'`.

Use only recordings you're allowed to share. The Wood kit is public domain (CC0), which is why it can travel with the app.

## Balance and room
Each kit has a `room` (how much of the short reverb it gets) and the drums each have a gain in `kits.ts`. If your snare drowns the hi-hat, that's where to look.
