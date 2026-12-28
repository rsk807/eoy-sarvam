# Builds

Every APK we have shipped, how updates reach phones, and how to make a new build.

## Download

| App | For | Link |
|---|---|---|
| **Dopify** | Everyone | [stop-procrastinating.apk](https://github.com/yashraj-n/dopify/releases/latest/download/stop-procrastinating.apk) |
| **Dopify Dev** | Our team. It loads the code from your computer | [dopify-dev.apk](https://github.com/yashraj-n/dopify/releases/latest/download/dopify-dev.apk) |

Both can be installed side by side. They run on 64-bit and 32-bit phones, and on 64-bit emulators on Windows, Linux and Mac.

## Releases

| Version | Date | What is new |
|---|---|---|
| [0.3.0](https://github.com/yashraj-n/dopify/releases/tag/v0.3.0) | 28 December 2026 | The name Dopify, new logo and splash, home screen widget, exact reminders, emulator support |
| [0.2.0](https://github.com/yashraj-n/dopify/releases/tag/v0.2.0) | 25 December 2026 | See the release |
| [0.1.0](https://github.com/yashraj-n/dopify/releases/tag/v0.1.0) | 25 December 2026 | See the release |

The fingerprint of the current Main APK is in [main-apk-fingerprint.txt](apps/app/main-apk-fingerprint.txt).

## Update or new APK?

| What changed | What to do |
|---|---|
| Screens, texts, colours, pictures in the code | Merge to `main`. Phones get it by OTA, about 2 minutes later, the next time the app opens |
| Native packages, permissions, `app.json`, `app.config.ts`, `eas.json` | Build a new APK |
| Anything in `patches/` that changes native code | Build a new APK. **The OTA check does not notice this one** |

OTA updates only reach Main APKs with the same fingerprint. Dopify Dev does not get them.

## Make a new build

Only when Yashraj asks. It runs on your own computer and does not use up our free Expo builds. You need JDK 17, the Android SDK and a login to the `playcosi` Expo account, which holds the signing keys.

From `apps/app`:

```sh
export EAS_NO_VCS=1 EAS_PROJECT_ROOT=../..
bunx eas-cli build --local --platform android --profile main --output dopify.apk
bunx eas-cli build --local --platform android --profile development --output dopify-dev.apk
```

Each one takes 10 to 15 minutes with 16 cores and 32 GB of memory. Run them one after the other.

## Release it

1. Open the new APK once on a phone or emulator.
2. Put its fingerprint in `apps/app/main-apk-fingerprint.txt`, and merge that. Read it with `unzip -p dopify.apk assets/fingerprint`.
3. Rename `dopify.apk` to `stop-procrastinating.apk`. The website and README link to that name.
4. Publish both, and add a row to the table above:

```sh
gh release create v0.4.0 stop-procrastinating.apk dopify-dev.apk --latest --title "Dopify 0.4.0"
```
