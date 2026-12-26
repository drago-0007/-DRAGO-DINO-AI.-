import { ProjectFile } from './types';

export const TESTS_AND_DOCS_FILES: ProjectFile[] = [
  {
    path: 'app/src/test/java/com/dragodino/ai/vision/DinoVisionEngineTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests validating ground detection, thick-bar rejection, Day/Night polarity, dino lock, close obstacles, cacti, birds, and blank frames.',
    content: `package com.dragodino.ai.vision

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DinoVisionEngineTest {

    private val engine = DinoVisionEngine()

    private fun baseScene(bg: Int, fg: Int): Pair<FrameBuffer, Int> {
        val frame = FrameBuffer(480, 180)
        frame.fill(bg)
        val groundY = 148
        // Continuous horizontal ground line
        frame.fillRect(10, groundY, 470, groundY + 2, fg)
        // Standing dinosaur silhouette in left zone
        frame.fillRect(58, groundY - 40, 82, groundY - 2, fg)
        return frame to groundY
    }

    @Test
    fun detectsDayPolarityGroundAndDino() {
        val (frame, expectedGround) = baseScene(bg = 247, fg = 83)
        val result = engine.analyze(frame, timestampMs = 1000L)

        assertEquals(Polarity.DAY, result.polarity)
        assertNotNull(result.groundY)
        assertTrue("Expected ground near $expectedGround, got \${result.groundY}", kotlin.math.abs(result.groundY!! - expectedGround) <= 2)
        assertNotNull(result.dinoBounds)
        assertEquals(DinoPosture.STANDING, result.dinoPosture)
        assertTrue(result.obstacles.isEmpty())
    }

    @Test
    fun ignoresThickSolidToolbarWhenLocatingGround() {
        val (frame, expectedGround) = baseScene(bg = 247, fg = 83)
        // Thick solid toolbar band below ground (should be rejected as a slab)
        frame.fillRect(0, 158, 480, 178, 83)

        val result = engine.analyze(frame, timestampMs = 1000L)
        assertNotNull(result.groundY)
        assertTrue("Expected thin ground near $expectedGround, got \${result.groundY}", kotlin.math.abs(result.groundY!! - expectedGround) <= 2)
    }

    @Test
    fun detectsCloseObstacleNearDinosaurNose() {
        val (frame, groundY) = baseScene(bg = 247, fg = 80)
        // Small cactus only 4 pixels ahead of dino right edge (x = 82)
        frame.fillRect(86, groundY - 26, 98, groundY - 2, 80)

        val result = engine.analyze(frame, timestampMs = 1000L)
        assertNotNull(result.nearestObstacle)
        assertEquals(ObstacleKind.SMALL_CACTUS, result.nearestObstacle!!.kind)
        assertTrue(result.nearestObstacle!!.distanceFromDinoPx <= 6)
    }

    @Test
    fun detectsNightPolarityAndSmallCactus() {
        val (frame, groundY) = baseScene(bg = 18, fg = 230)
        // Small grounded cactus ahead of the dinosaur
        frame.fillRect(240, groundY - 26, 252, groundY - 2, 230)

        val result = engine.analyze(frame, timestampMs = 1000L)
        assertEquals(Polarity.NIGHT, result.polarity)
        assertNotNull(result.nearestObstacle)
        assertEquals(ObstacleKind.SMALL_CACTUS, result.nearestObstacle!!.kind)
        assertTrue(result.nearestObstacle!!.distanceFromDinoPx > 140)
    }

    @Test
    fun classifiesTallCactusAndCactusCluster() {
        val (tallFrame, groundY) = baseScene(bg = 247, fg = 60)
        tallFrame.fillRect(260, groundY - 50, 276, groundY - 2, 60)
        val tallRes = engine.analyze(tallFrame, timestampMs = 1000L)
        assertEquals(ObstacleKind.TALL_CACTUS, tallRes.nearestObstacle?.kind)

        val (clusterFrame, clusterGround) = baseScene(bg = 247, fg = 60)
        clusterFrame.fillRect(260, clusterGround - 30, 310, clusterGround - 2, 60)
        val clusterRes = engine.analyze(clusterFrame, timestampMs = 1000L)
        assertEquals(ObstacleKind.CACTUS_CLUSTER, clusterRes.nearestObstacle?.kind)
    }

    @Test
    fun distinguishesMidHeightBirdFromHighBird() {
        val (midFrame, groundY) = baseScene(bg = 247, fg = 70)
        // Mid-height bird floating ~32 px above ground (18% of 180px height)
        midFrame.fillRect(280, groundY - 54, 308, groundY - 32, 70)
        val midRes = engine.analyze(midFrame, timestampMs = 1000L)
        assertEquals(ObstacleKind.BIRD_MID, midRes.nearestObstacle?.kind)

        val (highFrame, highGround) = baseScene(bg = 247, fg = 70)
        // High bird floating ~58 px above ground (32% of 180px height)
        highFrame.fillRect(280, highGround - 76, 308, highGround - 58, 70)
        val highRes = engine.analyze(highFrame, timestampMs = 1000L)
        assertEquals(ObstacleKind.BIRD_HIGH, highRes.nearestObstacle?.kind)
    }

    @Test
    fun returnsNullGroundOnBlankScreen() {
        val blank = FrameBuffer(480, 180)
        blank.fill(247)
        val result = engine.analyze(blank, timestampMs = 1000L)
        assertNull(result.groundY)
        assertNull(result.nearestObstacle)
        assertEquals(PlannedAction.NONE, result.plannedAction)
    }
}
`,
  },
  {
    path: 'app/src/test/java/com/dragodino/ai/decision/JumpTimingControllerTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests validating jump/duck thresholds, cooldown preservation across parameter updates, high birds, game-over suppression, and NaN speed safety.',
    content: `package com.dragodino.ai.decision

import com.dragodino.ai.vision.Box
import com.dragodino.ai.vision.DetectedObstacle
import com.dragodino.ai.vision.DinoPosture
import com.dragodino.ai.vision.ObstacleKind
import com.dragodino.ai.vision.PlannedAction
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Test

class JumpTimingControllerTest {

    private fun obstacle(kind: ObstacleKind, distancePx: Int): DetectedObstacle {
        return DetectedObstacle(
            kind = kind,
            bounds = Box(100 + distancePx, 100, 120 + distancePx, 140),
            distanceFromDinoPx = distancePx,
            clearanceAboveGroundPx = if (kind.name.startsWith("BIRD")) 30 else 0
        )
    }

    @Test
    fun triggersJumpWhenTimeToImpactEntersThreshold() {
        val controller = JumpTimingController(
            TimingParameters(
                safetyMarginMs = 55f,
                estimatedGestureLatencyMs = 45f,
                jumpLeadBaseMs = 175f,
                minJumpCooldownMs = 220L
            )
        )
        // Threshold = 275 ms. At 400 px/s, 96 px => 240 ms (<= 275 ms)
        val decision = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 96),
            estimatedSpeedPxPerSec = 400f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1000L
        )
        assertEquals(PlannedAction.JUMP, decision.action)
        assertNotNull(decision.timeToImpactMs)
    }

    @Test
    fun staysRunningWhenObstacleIsStillFarAway() {
        val controller = JumpTimingController()
        // At 300 px/s, 220 px => 733 ms
        val decision = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 220),
            estimatedSpeedPxPerSec = 300f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1000L
        )
        assertEquals(PlannedAction.RUN, decision.action)
    }

    @Test
    fun choosesDuckForMidBirdAndIgnoresHighBird() {
        val controller = JumpTimingController()
        val midDecision = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.BIRD_MID, distancePx = 80),
            estimatedSpeedPxPerSec = 400f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1000L
        )
        assertEquals(PlannedAction.DUCK, midDecision.action)

        controller.reset()
        val highDecision = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.BIRD_HIGH, distancePx = 30),
            estimatedSpeedPxPerSec = 500f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 2000L
        )
        assertEquals(PlannedAction.RUN, highDecision.action)
    }

    @Test
    fun preservesCooldownWhenUpdatingParameters() {
        val controller = JumpTimingController(TimingParameters(minJumpCooldownMs = 250L))
        val first = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 60),
            estimatedSpeedPxPerSec = 350f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1000L
        )
        // Updating parameters in place must NOT reset lastActionTimestampMs
        controller.updateParameters(TimingParameters(safetyMarginMs = 65f, minJumpCooldownMs = 250L))
        val second = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 50),
            estimatedSpeedPxPerSec = 350f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1120L
        )
        assertEquals(PlannedAction.JUMP, first.action)
        assertEquals(PlannedAction.RUN, second.action)
    }

    @Test
    fun suppressesActionsOnGameOverZeroOrNaNSpeed() {
        val controller = JumpTimingController()
        val gameOver = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 20),
            estimatedSpeedPxPerSec = 400f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = true,
            nowMs = 1000L
        )
        assertEquals(PlannedAction.RESTART_READY, gameOver.action)

        val zeroSpeed = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 20),
            estimatedSpeedPxPerSec = 0f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1000L
        )
        assertEquals(PlannedAction.RUN, zeroSpeed.action)

        val nanSpeed = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 20),
            estimatedSpeedPxPerSec = Float.NaN,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1000L
        )
        assertEquals(PlannedAction.RUN, nanSpeed.action)
    }
}
`,
  },
  {
    path: 'app/src/test/java/com/dragodino/ai/vision/ScoreDigitRecognizerTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests verifying multi-digit score reading, Chrome dual high-score/current-score group parsing, and null return on blank sky.',
    content: `package com.dragodino.ai.vision

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ScoreDigitRecognizerTest {

    private val recognizer = ScoreDigitRecognizer()

    private fun drawDigit(frame: FrameBuffer, digit: Int, startX: Int, startY: Int, scale: Int, fg: Int) {
        val tmpl = ScoreDigitRecognizer.TEMPLATES[digit]
        for (ty in 0 until ScoreDigitRecognizer.TEMPLATE_H) {
            for (tx in 0 until ScoreDigitRecognizer.TEMPLATE_W) {
                if (tmpl[ty * ScoreDigitRecognizer.TEMPLATE_W + tx] == '#') {
                    frame.fillRect(
                        startX + tx * scale,
                        startY + ty * scale,
                        startX + (tx + 1) * scale,
                        startY + (ty + 1) * scale,
                        fg
                    )
                }
            }
        }
    }

    @Test
    fun readsRenderedMultiDigitScore() {
        val frame = FrameBuffer(480, 180)
        frame.fill(247)
        val digits = listOf(0, 1, 4, 7)
        var x = 380
        for (d in digits) {
            drawDigit(frame, d, x, 10, scale = 2, fg = 80)
            x += 14
        }
        assertEquals(147, recognizer.readScore(frame, bgLuma = 247))
    }

    @Test
    fun readsRightmostScoreGroupWhenHighScoreIsPresent() {
        val frame = FrameBuffer(480, 180)
        frame.fill(247)
        // High score group (ignored) on left of score ROI
        var x = 340
        for (d in listOf(0, 9, 5)) {
            drawDigit(frame, d, x, 10, scale = 2, fg = 80)
            x += 12
        }
        // Wide gap separating high score from active score
        x += 22
        for (d in listOf(0, 0, 8, 9)) {
            drawDigit(frame, d, x, 10, scale = 2, fg = 80)
            x += 12
        }
        assertEquals(89, recognizer.readScore(frame, bgLuma = 247))
    }

    @Test
    fun returnsNullOnEmptySky() {
        val frame = FrameBuffer(480, 180)
        frame.fill(247)
        assertNull(recognizer.readScore(frame, bgLuma = 247))
    }
}
`,
  },
  {
    path: 'app/src/test/java/com/dragodino/ai/decision/SpeedEstimatorTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests verifying EMA scroll speed convergence, obstacle spawn jump rejection, and reset.',
    content: `package com.dragodino.ai.decision

import com.dragodino.ai.vision.Box
import com.dragodino.ai.vision.DetectedObstacle
import com.dragodino.ai.vision.ObstacleKind
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SpeedEstimatorTest {

    private fun obsAt(left: Int): DetectedObstacle {
        return DetectedObstacle(
            kind = ObstacleKind.SMALL_CACTUS,
            bounds = Box(left, 120, left + 12, 146),
            distanceFromDinoPx = left - 80,
            clearanceAboveGroundPx = 0
        )
    }

    @Test
    fun convergesTowardMeasuredHorizontalSpeed() {
        val estimator = SpeedEstimator(defaultSpeedPxPerSec = 250f)
        var t = 1000L
        var x = 400
        var last = 250f
        // Moving left at 500 px/s => 25 px per 50 ms frame
        repeat(10) {
            last = estimator.update(obsAt(x), t)
            x -= 25
            t += 50L
        }
        assertTrue("Expected estimate near 500 px/s, got $last", last in 440f..520f)
    }

    @Test
    fun ignoresNegativeJumpWhenNewObstacleSpawns() {
        val estimator = SpeedEstimator(defaultSpeedPxPerSec = 300f)
        estimator.update(obsAt(110), 1000L)
        // Old obstacle cleared; next obstacle jumps right to x = 410
        val afterSpawn = estimator.update(obsAt(410), 1050L)
        assertEquals(300f, afterSpawn, 0.01f)
    }
}
`,
  },
  {
    path: 'app/src/test/java/com/dragodino/ai/control/ChromePresenceMonitorTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests confirming only official Chrome packages are permitted and non-Chrome apps trigger pause.',
    content: `package com.dragodino.ai.control

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ChromePresenceMonitorTest {

    @Test
    fun allowsOfficialChromePackagesOnly() {
        assertTrue(ChromePresenceMonitor.isChromePackage("com.android.chrome"))
        assertTrue(ChromePresenceMonitor.isChromePackage("com.chrome.beta"))
        assertTrue(ChromePresenceMonitor.isChromePackage("com.chrome.dev"))
        assertTrue(ChromePresenceMonitor.isChromePackage("com.chrome.canary"))
    }

    @Test
    fun rejectsNonChromeAndNullPackages() {
        assertFalse(ChromePresenceMonitor.isChromePackage(null))
        assertFalse(ChromePresenceMonitor.isChromePackage("com.android.settings"))
        assertFalse(ChromePresenceMonitor.isChromePackage("com.dragodino.ai"))
        assertFalse(ChromePresenceMonitor.isChromePackage("com.google.android.apps.messaging"))
    }
}
`,
  },
  {
    path: 'README.md',
    language: 'markdown',
    category: 'Documentation',
    summary: 'Complete setup instructions, audit fixes summary, Gradle/CI workflow guide, and honest Android limitations.',
    content: `# DRAGO DINO AI

Native Android automatic player controller for Google Chrome's original Dinosaur game (\`chrome://dino\`), built with Kotlin, Jetpack Compose, Android \`MediaProjection\`, a zero-allocation local computer-vision engine, and a Chrome-scoped \`AccessibilityService\`.

No cloud APIs, no paid services, no \`INTERNET\` permission, and no game clone included.

## Honest Verification Notice

This project has been audited statically across every source file, manifest, Gradle config, and test suite. However, because this web workspace does **not** include the Android SDK, JDK, or Gradle daemon, \`./gradlew assembleDebug\` and physical-device tests have **not** been executed here. Run the included GitHub Actions workflow or open the project in Android Studio with JDK 17 to build the APK and run unit tests.

## Key Engineering Audit Fixes

1. **Accessibility Auto-Pause Fixed**: Removed \`android:packageNames\` from \`accessibility_service_config.xml\` so Android delivers \`TYPE_WINDOW_STATE_CHANGED\` events when the user switches *away* from Chrome. Gesture dispatch remains strictly gated in code by \`ChromePresenceMonitor.isChromePackage()\`, and \`canRetrieveWindowContent\` remains \`false\`.
2. **Jump Cooldown Bug Fixed**: \`ScreenCaptureService\` previously instantiated a new \`JumpTimingController\` on every frame, resetting \`lastActionTimestampMs\`. It now calls \`updateParameters()\` in place to preserve cooldown state.
3. **Thread Safety Hardened**: Moved \`speedEstimator.reset()\`, \`timingController.reset()\`, and \`recreateVirtualDisplay()\` onto \`workerHandler\` to eliminate main-thread/worker-thread races.
4. **Android 14+ Dialog Serialization**: \`MainActivity\` now serializes \`POST_NOTIFICATIONS\` and \`MediaProjection\` consent prompts so OEM skins never drop either dialog.
5. **Display Coordinate Alignment**: \`GestureDispatcher\` now uses \`WindowManager.currentWindowMetrics.bounds\` on API 30+ (matching \`ScreenCaptureService\`), and \`VirtualDisplay\` scales density proportionally for half-resolution capture.
6. **Vision & Score OCR Fixes**: \`DinoVisionEngine\` rejects thick solid bars (toolbars), filters stray dino-zone noise via column mass, and narrows the post-dino scan gap to 2 px. \`ScoreDigitRecognizer\` now parses the rightmost digit group so Chrome's \`HI\` high-score prefix no longer breaks OCR.
7. **GitHub Actions CI & Wrapper Note**: Added \`.github/workflows/android-build.yml\` (Temurin JDK 17 + Gradle 8.10.2) and \`.gitignore\`. Since binary \`gradle-wrapper.jar\` is not committed here, run \`gradle wrapper --gradle-version 8.10.2\` locally once (or open in Android Studio) if you want \`./gradlew\` scripts generated.

## Requirements

- Android Studio Ladybug (2024.2+) or newer
- JDK 17
- Android SDK 35 (\`compileSdk = 35\`, \`targetSdk = 35\`, \`minSdk = 26\`)
- Physical Android device running Google Chrome (\`chrome://dino\`)

## Build & Test Commands

\`\`\`bash
# Optional: generate gradlew + gradle-wrapper.jar once locally
gradle wrapper --gradle-version 8.10.2

# Run pure Kotlin JVM unit tests
./gradlew testDebugUnitTest

# Build debug APK
./gradlew assembleDebug

# Install to connected physical device
adb install -r app/build/outputs/apk/debug/app-debug.apk
\`\`\`

## GitHub Actions CI

Push this folder to a GitHub repository. The included \`.github/workflows/android-build.yml\` automatically sets up JDK 17 and Gradle 8.10.2, executes \`testDebugUnitTest\` and \`assembleDebug\`, and uploads \`DragoDinoAI-debug-apk\` as a workflow artifact.

## Physical Device Setup

1. Install the debug APK on your phone.
2. Open **DRAGO DINO AI**.
3. Tap **Open Settings** next to *Accessibility Service* and enable **DRAGO DINO AI Gesture Controller**.
4. Grant Notification permission so Pause / Resume / Stop buttons stay accessible in the shade.
5. Tap **Send Test Tap** inside *Manual Control Fallback* to verify \`dispatchGesture\` works on your device.
6. Press **Start** and explicitly approve Android's screen-capture consent prompt (you can pick **Entire screen** or **Chrome** on Android 14+).
7. Tap **Open Google Chrome**, navigate to \`chrome://dino\`, and tap once on the dinosaur to begin.

## Honest Android & Chrome Limitations

1. **Android 14+ Single-Use MediaProjection Consent**: Each capture session requires fresh user approval via \`createScreenCaptureIntent()\`.
2. **Ducking on Vanilla Chrome Android**: Mobile \`chrome://dino\` natively binds screen taps to **Jump** only. Default mode warns honestly on mid-height birds; an experimental short hold-swipe option is provided in **Tune**.
3. **Gesture Dispatch Latency**: \`dispatchGesture()\` adds roughly 35–100 ms of OS latency depending on device load. Adjust *Estimated Gesture Latency* and *Safety Margin* in **Tune**.
4. **No Window Content Reading**: \`canRetrieveWindowContent\` is \`false\`; only the foreground app package name is checked to auto-pause when leaving Chrome.
5. **Battery Saver Mode**: Processing caps at 14 FPS when Android Battery Saver is active.
`,
  },
];
