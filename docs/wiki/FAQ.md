# FAQ

### Is it really free?
Yes, the book and the app both. There are no accounts and no adverts, and nothing you play ever leaves your device.

### Can I print the book, and give copies away, or even sell them?
Yes to all three. The words and music are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), which lets anyone print, share and sell them as long as they credit the book and keep their version under the same licence. The PDFs are in [`out/`](https://github.com/layogtima/drums/tree/main/out), in A4 and US Letter, with 3 mm of bleed for a print shop. Ask for a 24-page stapled booklet.

### Which edition is my copy?
Look at the bottom right of the back cover: from the second edition on, it says the edition number and when the file was made, to the minute. A copy with nothing there is the first edition. The app's book list ends with "On paper.", which says which edition the downloads are and what changed in each one.

### Can I use the exercises with my own students?
Please do – that's exactly what they're for. Print them, hand them out, project them on a wall. If you change them and share the result, keep the credit and the licence (see [Credits and licences for forks](Credits-and-licences-for-forks.md)).

### Where does my progress go?
Into your browser's own storage on that device: your circled tempos, your notes and your practice log. That means two things. Nobody else can see it, and clearing the site's data in your browser erases it. A phone and a laptop each keep their own.

### Can I zoom in?
Yes. Pinch to zoom on the book, a page of music or the log, as on any web page. The kit itself doesn't zoom, so two fingers drumming on it can't send the page flying.

### Can I use it with just a keyboard?
Yes. Tab reaches every button, Space plays and stops, and the letters play the drums. The full list of keys is in [How it works](https://github.com/layogtima/drums/blob/main/docs/how-it-works.md#keys). It hasn't been tried with a screen reader yet; if you use one and something is in your way, please [open an issue](https://github.com/layogtima/drums/issues).

### Does it work offline?
Not yet. It needs to load from the internet each time you open it. The drum machine sounds are fetched only when you choose one, so those need a connection too.

### Why does listening need a secure (https) address?
Because browsers only lend out the microphone to secure pages. The published site is https, so it just works. If you're running your own copy on your home network, `pnpm phone` starts it with a certificate for exactly this reason.

### Does it tell me whether I'm in time?
No. You're the judge: when a tempo sounds right, press the tick over the music and that tempo is circled. Press it again to rub the circle out. An earlier version did mark your timing through the microphone, but next to a real kit it was more distracting than right, so it went.

### Does it hear which drum I hit?
No, only when you hit, and it uses that for one thing: with the microphone on (the icon over the kit), the painted kit and the visualiser light up with your own drums. Two limbs landing together sound like one hit to it, and a rough guess at low, middle and high is as far as it goes.

### Can I plug in my electronic kit?
Yes, over MIDI, in Chrome and Edge. Firefox asks you to allow it first. Safari doesn't support MIDI in web pages at all, so on an iPhone or a Mac with Safari, tap the kit or use the keyboard instead.

### Which browsers does it work in?
Any current Chrome, Edge, Firefox or Safari, on a phone or a computer. The visualiser needs WebGL 2, which they all have; where it's missing, a simpler flat one takes its place. On an iPhone there's no full-screen button, so use Share, then Add to Home Screen.

### I play left-handed. Can I flip it?
Not with a switch, yet. The stickings are written with the right hand leading, so a left-handed player reads every R as L and every L as R. If you'd like to make a left-handed edition of the book, everything lives in `src/content.py` (see [Add exercises, pages and pieces](Add-exercises-pages-and-pieces.md)) – and a pull request would be very welcome.

### It feels slow on my old phone.
The kit lowers its own drawing resolution when a device can't keep up, then raises it again when it can. If it still stutters, turn on your phone's reduce motion setting: the kit stops drifting between hits and the room keeps still.

### Who made it, and how?
Amit (layogtima) made it, and it's dedicated to Rahul, a drum teacher. AI tools helped write the code, draft the words and paint the kit, all to Amit's direction. Amit plays every exercise and reads every page before it goes in. The full credits are in [LICENSE.md](https://github.com/layogtima/drums/blob/main/LICENSE.md).

### I found a wrong note.
Thank you! [Open an issue](https://github.com/layogtima/drums/issues) and say which page and which bar. A photo of the page helps.
