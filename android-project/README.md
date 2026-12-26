# DRAGO DINO AI

Native Android automatic player controller for Google Chrome's original Dinosaur game (`chrome://dino`), built with Kotlin, Jetpack Compose, Android `MediaProjection`, a zero-allocation local computer-vision engine, and a Chrome-scoped `AccessibilityService`.

No cloud APIs, no paid services, no `INTERNET` permission, and no game clone included.

## Honest Verification Notice

This project has been audited statically across every source file, manifest, Gradle config, and test suite. However, because this web workspace does **not** include the Android SDK, JDK, or Gradle daemon, `./gradlew assembleDebug` and physical-device tests have **not** been executed here. Run the included GitHub Actions workflow or open the project in Android Studio with JDK 17 to build the APK and run unit tests.

## Key Engineering Audit Fixes

1. **Accessibility Auto-Pause Fixed**: Removed `android:packageNames` from `accessibility_service_config.xml` so Android delivers `TYPE_WINDOW_STATE_CHANGED` events when the user switches *away* from Chrome. Gesture dispatch remains strictly gated in code by `ChromePresenceMonitor.isChromePackage()`, and `canRetrieveWindowContent` remains `false`.
2. **Jump Cooldown Bug Fixed**: `ScreenCaptureService` previously instantiated a new `JumpTimingController` on every frame, resetting `lastActionTimestampMs`. It now calls `updateParameters()` in place to preserve cooldown state.
3. **Thread Safety Hardened**: Moved `speedEstimator.reset()`, `timingController.reset()`, and `recreateVirtualDisplay()` onto `workerHandler` to eliminate main-thread/worker-thread races.
4. **Android 14+ Dialog Serialization**: `MainActivity` now serializes `POST_NOTIFICATIONS` and `MediaProjection` consent prompts so OEM skins never drop either dialog.
5. **Display Coordinate Alignment**: `GestureDispatcher` now uses `WindowManager.currentWindowMetrics.bounds` on API 30+ (matching `ScreenCaptureService`), and `VirtualDisplay` scales density proportionally for half-resolution capture.
6. **Vision & Score OCR Fixes**: `DinoVisionEngine` rejects thick solid bars (toolbars), filters stray dino-zone noise via column mass, and narrows the post-dino scan gap to 2 px. `ScoreDigitRecognizer` now parses the rightmost digit group so Chrome's `HI` high-score prefix no longer breaks OCR.
7. **GitHub Actions CI & Wrapper Note**: Added `.github/workflows/android-build.yml` (Temurin JDK 17 + Gradle 8.10.2) and `.gitignore`. Since binary `gradle-wrapper.jar` is not committed here, run `gradle wrapper --gradle-version 8.10.2` locally once (or open in Android Studio) if you want `./gradlew` scripts generated.

## Requirements

- Android Studio Ladybug (2024.2+) or newer
- JDK 17
- Android SDK 35 (`compileSdk = 35`, `targetSdk = 35`, `minSdk = 26`)
- Physical Android device running Google Chrome (`chrome://dino`)

## Build & Test Commands

```bash
# Optional: generate gradlew + gradle-wrapper.jar once locally
gradle wrapper --gradle-version 8.10.2

# Run pure Kotlin JVM unit tests
./gradlew testDebugUnitTest

# Build debug APK
./gradlew assembleDebug

# Install to connected physical device
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## GitHub Actions CI

Push this folder to a GitHub repository. The included `.github/workflows/android-build.yml` automatically sets up JDK 17 and Gradle 8.10.2, executes `testDebugUnitTest` and `assembleDebug`, and uploads `DragoDinoAI-debug-apk` as a workflow artifact.

## Physical Device Setup

1. Install the debug APK on your phone.
2. Open **DRAGO DINO AI**.
3. Tap **Open Settings** next to *Accessibility Service* and enable **DRAGO DINO AI Gesture Controller**.
4. Grant Notification permission so Pause / Resume / Stop buttons stay accessible in the shade.
5. Tap **Send Test Tap** inside *Manual Control Fallback* to verify `dispatchGesture` works on your device.
6. Press **Start** and explicitly approve Android's screen-capture consent prompt (you can pick **Entire screen** or **Chrome** on Android 14+).
7. Tap **Open Google Chrome**, navigate to `chrome://dino`, and tap once on the dinosaur to begin.

## Honest Android & Chrome Limitations

1. **Android 14+ Single-Use MediaProjection Consent**: Each capture session requires fresh user approval via `createScreenCaptureIntent()`.
2. **Ducking on Vanilla Chrome Android**: Mobile `chrome://dino` natively binds screen taps to **Jump** only. Default mode warns honestly on mid-height birds; an experimental short hold-swipe option is provided in **Tune**.
3. **Gesture Dispatch Latency**: `dispatchGesture()` adds roughly 35–100 ms of OS latency depending on device load. Adjust *Estimated Gesture Latency* and *Safety Margin* in **Tune**.
4. **No Window Content Reading**: `canRetrieveWindowContent` is `false`; only the foreground app package name is checked to auto-pause when leaving Chrome.
5. **Battery Saver Mode**: Processing caps at 14 FPS when Android Battery Saver is active.
