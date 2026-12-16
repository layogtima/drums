# Android

The Play Store app is a thin Android wrapper (a Trusted Web Activity, made with [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap)) that opens https://drums.layogtima.com full screen in Chrome. All the app itself lives in `../app`: publish the website and the Android app has the new version too, with no new upload.

- `twa-manifest.json`: the wrapper's settings (package `com.layogtima.drums`, name, colours, icon, version). Change it, then run `npx @bubblewrap/cli update`.
- `app/`, `gradle*`, `build.gradle`, `settings.gradle`: the Android project Bubblewrap generates from it. Don't edit by hand.
- `store/`: the Play listing's text (`listing.md`) and pictures.
- Signing keys (`*.keystore`) are never committed.

## Set up once

Java 17 and the Android SDK, with Bubblewrap pointed at them in `~/.bubblewrap/config.json`. The SDK needs `build-tools;36.1.0`, `platforms;android-36` and `platform-tools`.

## Test on your phone (USB)

1. On the phone: Settings → About phone → tap **Build number** seven times. Then Settings → System → Developer options → turn on **USB debugging**.
2. Plug it in and allow the computer when the phone asks.
3. Build and install:

```sh
BUBBLEWRAP_KEYSTORE_PASSWORD=android BUBBLEWRAP_KEY_PASSWORD=android npx @bubblewrap/cli build --skipPwaValidation
~/Library/Android/sdk/platform-tools/adb install -r app-release-signed.apk
```

This uses `dev.keystore`, a throwaway test key (password `android`). The website's `/.well-known/assetlinks.json` lists its fingerprint, so once that is published the test app opens without a browser bar. Until then it opens with a thin address bar at the top: that's expected, not a bug.

## Release to Google Play

1. **Make the upload key** (once, and keep it forever: back it up somewhere safe outside this folder). You type the password yourself:

   ```sh
   keytool -genkeypair -v -keystore ~/keys/drums-upload.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

2. In `twa-manifest.json`, set `signingKey` to `{"path": "/Users/<you>/keys/drums-upload.keystore", "alias": "upload"}`, raise `appVersionCode` by one for every upload, then `npx @bubblewrap/cli update` and `npx @bubblewrap/cli build` (it asks for the passwords).
3. Add the upload key's fingerprint to `app/public/.well-known/assetlinks.json`:

   ```sh
   keytool -list -v -keystore ~/keys/drums-upload.keystore -alias upload | grep SHA256
   ```

4. In Play Console: create the app, fill in the listing from `store/listing.md`, and upload `app-release-bundle.aab` to **Internal testing** first. Play signs the app with its own key (Play App Signing).
5. Copy **that** key's SHA-256 fingerprint from Play Console → Test and release → App integrity → App signing, add it to `assetlinks.json` too, and publish the website. Without it, the version installed from Play opens with an address bar.
6. When internal testing looks right, promote the release to production. At the time of writing, new personal developer accounts need a closed test with at least 12 testers for 14 days before production is allowed; Play Console tells you if this applies.
