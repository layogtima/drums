#!/bin/sh
# Makes the file Play Console wants: app/build/outputs/bundle/release/app-release.aab
# It asks for the upload key's password, uses it once, and keeps it nowhere.
# Raise versionCode in app/build.gradle.kts first: Play takes each number only once.
set -e
cd "$(dirname "$0")"
DRUMS_KEYSTORE="${DRUMS_KEYSTORE:-$HOME/keys/drums-upload.keystore}"
[ -f "$DRUMS_KEYSTORE" ] || { echo "No key at $DRUMS_KEYSTORE. README.md says how to make one."; exit 1; }
# A password manager can hand the password over in DRUMS_KEY_PASSWORD instead.
if [ -z "$DRUMS_KEY_PASSWORD" ]; then
  printf 'Password for %s: ' "$DRUMS_KEYSTORE"
  trap 'stty echo' EXIT
  stty -echo; IFS= read -r DRUMS_KEY_PASSWORD; stty echo; echo
fi
export DRUMS_KEYSTORE DRUMS_KEY_PASSWORD
(cd ../app && pnpm -s export-android)
# No daemon: a background Gradle would go on remembering the password.
./gradlew --no-daemon -q :app:testDebugUnitTest :app:bundleRelease
echo "Ready: $(pwd)/app/build/outputs/bundle/release/app-release.aab"
