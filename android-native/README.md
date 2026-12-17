# Hit things. On time. for Android

The native app, in Kotlin. The web wrapper that came before it is in `../android`.

## Build it

1. In `../app`, run `pnpm export-android`. It writes the book, its engraved music, the sounds, the painted kit and
   the light show into this app, from the same files the website uses. Run it again whenever the book changes.
2. Here, with JDK 17 and the Android SDK installed: `./gradlew :app:installPreview`. That one is as quick as the
   release. `installDebug` builds faster, but scrolls badly: never judge smoothness by it.

Both test builds are called `com.layogtima.drums.dev`, so they sit beside the one from Play.
`./gradlew :app:testDebugUnitTest :app:lintDebug` runs the checks; one of them compares the timing of all
104 exercises with the website's.

## Release it on Google Play

1. Make the upload key, once. You type its password yourself. Keep the file and the password safe outside this
   folder: every later version must be signed with them.

   ```sh
   mkdir -p ~/keys
   keytool -genkeypair -v -keystore ~/keys/drums-upload.keystore -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```

2. Raise `versionCode` in `app/build.gradle.kts`, then run `./release.sh`. It asks for the password and makes the
   `.aab` file.
3. Fill in Play Console from `store/listing.md`, and upload the file to Internal testing first.

## Where things are

- `book/`: the exercises, and an exercise laid out in time.
- `music/`: reads the engraved music and draws it.
- `kit/`: the painted kit: what is where, how it moves, how it is cut up and drawn. Every hit, whoever made it,
  passes through `Stage`.
- `phone/`: playing on with the screen off, the notification, the widget and the reminder.
- `sound/` and `cpp/`: the sound. The engine keeps time in C++, on the audio thread, and everything else asks it
  where the music is. `app/src/test/cpp/run.sh` plays it for ten minutes and checks where every click fell.
- `store/`: what the app remembers, on the phone only.
- `Practice.kt`: what is on the stand and what is playing. It belongs to the app, not to a screen.
- `ui/`: the screens, the colours and the painted shapes.

The light show is the website's own (`app/src/android-lights.ts`), as one page with no network, shown in a web
view and fed by the engine.

The app uses the internet for one thing: a drum machine's sounds are fetched from GitHub the first time it is picked,
then kept (`sound/Machines.kt`).

The typeface is Nunito Sans, under the SIL Open Font License (`app/src/main/assets/fonts`).
