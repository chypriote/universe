# Loupe app

The Android app that sorts the photos of the phone and moves them to the NAS. Read `GLOSSARY.md` and `docs/adr/` first. The build spec is issue #802.

## Build and test

You need JDK 17 or newer and the Android SDK (platform 36). Set `ANDROID_HOME`, or write `sdk.dir` in `local.properties`. GitHub CI does not build this app. Run these from `apps/loupe-app`:

- Tests: `./gradlew :core:test :app:testDebugUnitTest`
- APK: `./gradlew :app:assembleDebug`. The file is `app/build/outputs/apk/debug/app-debug.apk`.

An APK installs over the old one only when the same computer built both.

## Set up the phone

1. Install the APK and allow access to all photos.
2. In Settings, enter the Loupe address and token (on the phone, the Loupe Send page shows it), the NAS login and the folder rules (on the first start the app offers a starter set).
3. On the PC, set the Small copy root in Loupe web.

## Parts

- `core`: the Days, the folder paths, the Move and Delete rules and the Loupe client. Plain Kotlin with JVM tests.
- `app`: the screens, the photo access, the SMB copy and the secrets.
