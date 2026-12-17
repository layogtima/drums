# Google Play listing, for the native app

Paste these into Play Console. Each field's limit is in brackets.

## App name (30)
Hit things. On time.

Under the icon on the phone it says **Drums**.

## Short description (80)
Drum practice: music that plays along, a painted kit and a steady click.

## Full description (4000)
Hit things. On time. is a free practice room for the drum kit. Put your phone on the music stand, press play, and the page follows along at whatever tempo you pick.

THE BOOK
• 66 original exercises: warm-ups, drills, grooves to go wild on, and a lab of things to try.
• 38 show-off pieces, from four on the floor to the big finish.
• Proper drum notation, with a line that follows the music. Switch it off once you don't need it.
• Just the notes: hide everything else and prop the phone up.

A CLICK YOU CAN TRUST
• Keeps playing with the screen off, with stop, slower and faster on the lock screen.
• Feel each beat as a tap, for when you can't hear it.
• Ands, count-in and tap tempo.

YOU'RE THE JUDGE
• Pick a tempo, play it until it sounds right, then mark it done and climb to the next.
• A practice log keeps what you played, how fast and for how long.
• A note to self on any page, for what your teacher said.
• A daily reminder if you want one, and never on a day you've already played.
• A widget with your days in a row and a play button.

THE KIT
• A watercolour drum kit that moves when you play it: use all your fingers.
• A wooden kit, a classic electronic one, and 60 drum machines to fetch when you want them.
• Plug in an electronic kit over USB and it plays at once.
• Switch on the microphone and the painted kit answers your real drums.

ENDLESS
Four new bars at a time, for as long as you keep playing. Switch on the demo and it plays grooves and fills forever.

THE LIGHT SHOW
Every hit as light: a living, breathing shape that answers your playing.

FREE, AND YOURS
No account, no ads, no tracking. Your tempos, notes and log stay on your phone. The app works offline, and uses the internet only to fetch a drum machine's sounds the first time you pick it.

It goes with a free printed practice book of the same name. The book, the music and the code are copyleft and open source: print them, change them, share them.
Source: github.com/layogtima/drums

Made by Amit (layogtima), dedicated to Rahul, the teacher whose lessons started every page.

## Release notes (500)
Hello, drummers! This is the first release.

• 66 exercises and 38 show-off pieces, with music that follows along
• A click that keeps going with the screen off
• A painted kit to play, with 60 drum machines to try
• Endless: new bars for as long as you keep playing
• A light show for every hit
• Plug in a USB kit, or let the app hear your real drums
• A practice log and a home screen widget

Free, with no ads and no account. Now go and hit things.

## Category and details
- App or game: **App**. Category: **Music & Audio**. Price: **Free**.
- Email: your choice. It is shown publicly on the listing.
- Website: https://drums.layogtima.com
- Privacy policy: https://drums.layogtima.com/privacy.html (the new wording has to be published first)

## Pictures (in this folder)
- `phone-1` to `phone-6`, `tablet-1.png` and `tablet-2.png`: taken from the app itself.
- The icon and the wide feature graphic are the ones in `../../android/store/`.

## App content (the policy forms)
- **Ads:** no. **App access:** everything works without an account.
- **Content rating:** category *All other app types*; **Yes** to "News or Educational" (it teaches drumming), **No** to the rest. Expected: everyone.
- **Target audience:** **13 and over**. Younger groups bring the Families policy, which restricts the links out to GitHub and Instagram.
- **Data safety:** collects or shares user data: **No**. The microphone is used on the phone as it happens and never kept or sent, and the only use of the internet is downloading drum machine sounds from GitHub, which sends nothing about the user.
- **Foreground service permission:** type **media playback**. What to write: "Plays a metronome and practice music the user starts. It continues with the screen off so they can practise, and shows a media notification with stop and tempo controls. Stopping the music ends the service." Play also asks for a link to a short video: press play, lock the phone, then stop it from the lock screen.
- **News, government, finance, health:** no to all.

## Permissions, and why
| Permission | Why |
|---|---|
| Foreground service (media playback), wake lock | The click goes on with the screen off |
| Notifications | The daily reminder. Asked for only when one is set |
| Microphone | The kit and light show answer real drums. Asked for only when that is switched on |
| Run at startup | Puts the reminder back after the phone restarts |
| Internet | Fetches a drum machine's sounds from GitHub the first time it is picked. Nothing else uses it |
| Vibrate | Feeling the beat |
