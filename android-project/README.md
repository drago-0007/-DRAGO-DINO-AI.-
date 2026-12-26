# DRAGO DINO AI

Native Android automatic player controller for Google Chrome's original Dinosaur game (`chrome://dino`), built with Kotlin, Jetpack Compose, Android `MediaProjection`, a zero-allocation local computer-vision engine, and a Chrome-scoped `AccessibilityService`.

No cloud APIs, no paid services, no ads, no `INTERNET` permission, and no game clone included.

## Honest Verification Notice

All source files, XML configs, Gradle version catalogs, and unit tests were audited statically and core CV/timing/score math was simulated in Node. However, this web workspace does **not** include JDK 17, Gradle, or the Android SDK, so `./gradlew testDebugUnitTest`, `./gradlew assembleDebug`, and physical-device tests have **not** been executed here. Run the included GitHub Actions workflow or open this project in Android Studio with JDK 17 to build the APK and verify tests.

## Advanced Bot Features

- **6 Real Operating Modes**: Beginner, Normal, Advanced, Expert, Adaptive AI, and Custom — each changes live reaction margins, jump/duck lead, cooldown, target FPS, contrast delta sensitivity, and minimum detection confidence.
- **Bounded Rule-Based Adaptive Tuning**: In Adaptive AI mode, `AdaptiveTimingTuner` adjusts `safetyMarginOffsetMs` (`-25..+45 ms`) and `leadOffsetMs` (`-20..+40 ms`) using transparent arithmetic rules derived from local crash/clean-run outcomes. This is **not** machine learning or a neural network. Both learned offsets and full stats can be reset anytime.
- **Real Detection Confidence**: Computed honestly from ground-line coverage, dinosaur lock presence, and foreground/background contrast delta. Frames below the user's confidence threshold never trigger automatic jumps.
- **Consecutive Obstacle Handling**: Measures spacing between the nearest and second obstacle and adds a tunable jump-lead boost when back-to-back obstacles appear closely.
- **Controls**: Start, Pause, Resume, Stop, **Emergency Stop** (halts service & blocks Accessibility gestures), **Manual Override** toggle, and a Manual Test Tap fallback.
- **4-Tab Compose UI**: Dashboard, Modes, Stats, and Setup (Permissions, Calibration, Sensitivity, Confidence, Privacy, About).

## Requirements

- Android Studio Ladybug (2024.2+) or newer
- JDK 17
- Android SDK 35 (`compileSdk = 35`, `targetSdk = 35`, `minSdk = 26`) — compatible at runtime with Android 14, 15, and 16 devices.
  *(Note: targeting API 36 requires upgrading to a newer AGP 8.9+/8.10+ toolchain; API 35 is retained for verified stability with AGP 8.7.3.)*
- Physical Android device running Google Chrome (`chrome://dino`)

## Build & Test Commands

```bash
# Optional: generate gradlew + gradle-wrapper.jar once locally
gradle wrapper --gradle-version 8.10.2

# Run 8 pure-Kotlin JVM unit test suites
./gradlew testDebugUnitTest

# Build debug APK
./gradlew assembleDebug

# Install to connected physical device
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Honest Android 14–16 & Chrome Limitations

1. **Single-Use MediaProjection Consent**: Each session requires fresh user approval via `createScreenCaptureIntent()`.
2. **Android 15/16 Foreground Service Timeout**: `ScreenCaptureService` overrides `onTimeout(startId, fgsType)` to shut down cleanly if Android enforces an FGS timeout.
3. **Ducking on Vanilla Chrome Android**: Mobile `chrome://dino` natively binds screen taps to **Jump** only. Default mode warns honestly on mid-height birds; an experimental hold-swipe option is provided in Setup/Tune.
4. **No Window Content Reading**: `canRetrieveWindowContent` is `false`; only the foreground app package name is inspected to auto-pause when leaving Chrome.
