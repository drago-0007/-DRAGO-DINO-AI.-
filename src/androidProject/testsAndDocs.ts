import { ProjectFile } from './types';

export const TESTS_AND_DOCS_FILES: ProjectFile[] = [
  {
    path: 'app/src/test/java/com/dragodino/ai/vision/DinoVisionEngineTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests validating ground detection, thick-bar rejection, Day/Night polarity, dino lock, close obstacles, consecutive obstacles, confidence, cacti, birds, and blank frames.',
    content: `package com.dragodino.ai.vision

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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
        frame.fillRect(10, groundY, 470, groundY + 2, fg)
        frame.fillRect(58, groundY - 40, 82, groundY - 2, fg)
        return frame to groundY
    }

    @Test
    fun detectsDayPolarityGroundDinoAndConfidence() {
        val (frame, expectedGround) = baseScene(bg = 247, fg = 83)
        val result = engine.analyze(frame, timestampMs = 1000L)

        assertEquals(Polarity.DAY, result.polarity)
        assertNotNull(result.groundY)
        assertTrue("Expected ground near $expectedGround, got \${result.groundY}", kotlin.math.abs(result.groundY!! - expectedGround) <= 2)
        assertNotNull(result.dinoBounds)
        assertEquals(DinoPosture.STANDING, result.dinoPosture)
        assertTrue(result.obstacles.isEmpty())
        assertTrue("Expected meaningful confidence, got \${result.confidence}", result.confidence >= 0.7f)
    }

    @Test
    fun ignoresThickSolidToolbarWhenLocatingGround() {
        val (frame, expectedGround) = baseScene(bg = 247, fg = 83)
        frame.fillRect(0, 158, 480, 178, 83)

        val result = engine.analyze(frame, timestampMs = 1000L)
        assertNotNull(result.groundY)
        assertTrue("Expected thin ground near $expectedGround, got \${result.groundY}", kotlin.math.abs(result.groundY!! - expectedGround) <= 2)
    }

    @Test
    fun detectsCloseObstacleNearDinosaurNose() {
        val (frame, groundY) = baseScene(bg = 247, fg = 80)
        frame.fillRect(86, groundY - 26, 98, groundY - 2, 80)

        val result = engine.analyze(frame, timestampMs = 1000L)
        assertNotNull(result.nearestObstacle)
        assertEquals(ObstacleKind.SMALL_CACTUS, result.nearestObstacle!!.kind)
        assertTrue("Expected distance <= 6, got \${result.nearestObstacle!!.distanceFromDinoPx}", result.nearestObstacle!!.distanceFromDinoPx <= 6)
    }

    @Test
    fun detectsConsecutiveObstaclesAndGap() {
        val (frame, groundY) = baseScene(bg = 247, fg = 75)
        frame.fillRect(190, groundY - 26, 204, groundY - 2, 75)
        frame.fillRect(252, groundY - 26, 266, groundY - 2, 75)

        val result = engine.analyze(frame, timestampMs = 1000L)
        assertEquals(2, result.obstacles.size)
        assertTrue(result.hasConsecutiveObstacle)
        assertNotNull(result.consecutiveGapPx)
        assertTrue(result.consecutiveGapPx!! in 40..55)
    }

    @Test
    fun detectsNightPolarityAndSmallCactus() {
        val (frame, groundY) = baseScene(bg = 18, fg = 230)
        frame.fillRect(240, groundY - 26, 252, groundY - 2, 230)

        val result = engine.analyze(frame, timestampMs = 1000L)
        assertEquals(Polarity.NIGHT, result.polarity)
        assertNotNull(result.nearestObstacle)
        assertEquals(ObstacleKind.SMALL_CACTUS, result.nearestObstacle!!.kind)
        assertTrue(result.nearestObstacle!!.distanceFromDinoPx > 140)
        assertFalse(result.hasConsecutiveObstacle)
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
        midFrame.fillRect(280, groundY - 54, 308, groundY - 32, 70)
        val midRes = engine.analyze(midFrame, timestampMs = 1000L)
        assertEquals(ObstacleKind.BIRD_MID, midRes.nearestObstacle?.kind)

        val (highFrame, highGround) = baseScene(bg = 247, fg = 70)
        highFrame.fillRect(280, highGround - 76, 308, highGround - 58, 70)
        val highRes = engine.analyze(highFrame, timestampMs = 1000L)
        assertEquals(ObstacleKind.BIRD_HIGH, highRes.nearestObstacle?.kind)
    }

    @Test
    fun returnsNullGroundAndZeroConfidenceOnBlankScreen() {
        val blank = FrameBuffer(480, 180)
        blank.fill(247)
        val result = engine.analyze(blank, timestampMs = 1000L)
        assertNull(result.groundY)
        assertNull(result.nearestObstacle)
        assertEquals(0f, result.confidence, 0.001f)
        assertEquals(PlannedAction.NONE, result.plannedAction)
    }
}
`,
  },
  {
    path: 'app/src/test/java/com/dragodino/ai/decision/JumpTimingControllerTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests validating jump/duck thresholds, confidence gating, consecutive obstacle boosts, cooldown preservation, game-over suppression, and NaN speed safety.',
    content: `package com.dragodino.ai.decision

import com.dragodino.ai.vision.Box
import com.dragodino.ai.vision.DetectedObstacle
import com.dragodino.ai.vision.DinoPosture
import com.dragodino.ai.vision.ObstacleKind
import com.dragodino.ai.vision.PlannedAction
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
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
    fun suppressesJumpWhenConfidenceIsTooLow() {
        val controller = JumpTimingController(TimingParameters(minConfidence = 0.60f))
        val decision = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 50),
            estimatedSpeedPxPerSec = 400f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1000L,
            confidence = 0.35f
        )
        assertEquals(PlannedAction.RUN, decision.action)
    }

    @Test
    fun appliesConsecutiveBoostForBackToBackObstacles() {
        val controller = JumpTimingController(
            TimingParameters(
                safetyMarginMs = 55f,
                estimatedGestureLatencyMs = 45f,
                jumpLeadBaseMs = 175f,
                consecutiveBoostMs = 30f
            )
        )
        // 116 px / 400 px/s = 290 ms (> 275 ms normal threshold, <= 305 ms consecutive threshold)
        val single = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 116),
            estimatedSpeedPxPerSec = 400f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1000L,
            hasConsecutiveObstacle = false
        )
        val consecutive = controller.decide(
            nearestObstacle = obstacle(ObstacleKind.SMALL_CACTUS, distancePx = 116),
            estimatedSpeedPxPerSec = 400f,
            dinoPosture = DinoPosture.STANDING,
            isGameOverScreen = false,
            nowMs = 1000L,
            hasConsecutiveObstacle = true
        )
        assertEquals(PlannedAction.RUN, single.action)
        assertEquals(PlannedAction.JUMP, consecutive.action)
        assertTrue(consecutive.wasConsecutive)
    }

    @Test
    fun staysRunningWhenObstacleIsStillFarAway() {
        val controller = JumpTimingController()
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
    path: 'app/src/test/java/com/dragodino/ai/decision/BotModeAndAdaptiveTunerTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests confirming bot modes carry distinct real parameters and AdaptiveTimingTuner stays strictly bounded and explainable.',
    content: `package com.dragodino.ai.decision

import com.dragodino.ai.core.BotMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BotModeAndAdaptiveTunerTest {

    @Test
    fun presetModesDefineProgressivelyFasterProfiles() {
        assertTrue(BotMode.BEGINNER.profile.safetyMarginMs > BotMode.NORMAL.profile.safetyMarginMs)
        assertTrue(BotMode.NORMAL.profile.safetyMarginMs > BotMode.ADVANCED.profile.safetyMarginMs)
        assertTrue(BotMode.ADVANCED.profile.safetyMarginMs > BotMode.EXPERT.profile.safetyMarginMs)
        assertTrue(BotMode.EXPERT.profile.targetFps > BotMode.BEGINNER.profile.targetFps)
        assertTrue(BotMode.BEGINNER.profile.minJumpCooldownMs > BotMode.EXPERT.profile.minJumpCooldownMs)
    }

    @Test
    fun adaptiveTunerNudgesUpOnCloseCallCrashAndClampsToMax() {
        val step1 = AdaptiveTimingTuner.adjustAfterGameOver(
            currentSafetyOffsetMs = 0f,
            currentLeadOffsetMs = 0f,
            lastSpeedPxPerSec = 350f,
            hadCloseCallRecently = true,
            lastActionWasJump = true
        )
        assertEquals(7f, step1.safetyOffsetMs, 0.01f)
        assertEquals(5f, step1.leadOffsetMs, 0.01f)
        assertTrue(step1.reason.contains("close call"))

        val clamped = AdaptiveTimingTuner.adjustAfterGameOver(
            currentSafetyOffsetMs = 43f,
            currentLeadOffsetMs = 39f,
            lastSpeedPxPerSec = 600f,
            hadCloseCallRecently = true,
            lastActionWasJump = true
        )
        assertEquals(AdaptiveTimingTuner.MAX_SAFETY_OFFSET_MS, clamped.safetyOffsetMs, 0.01f)
        assertEquals(AdaptiveTimingTuner.MAX_LEAD_OFFSET_MS, clamped.leadOffsetMs, 0.01f)
    }

    @Test
    fun adaptiveTunerTrimsGentlyAfterCleanRunOnly() {
        val shortRun = AdaptiveTimingTuner.adjustAfterLongCleanRun(10f, 6f, runJumps = 5L)
        assertEquals(10f, shortRun.safetyOffsetMs, 0.01f)

        val longRun = AdaptiveTimingTuner.adjustAfterLongCleanRun(10f, 6f, runJumps = 20L)
        assertEquals(8f, longRun.safetyOffsetMs, 0.01f)
        assertEquals(5f, longRun.leadOffsetMs, 0.01f)
    }
}
`,
  },
  {
    path: 'app/src/test/java/com/dragodino/ai/core/PermissionStateEvaluatorTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests validating permission blocking and recommended warning rules.',
    content: `package com.dragodino.ai.core

import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PermissionStateEvaluatorTest {

    @Test
    fun blocksStartWhenAccessibilityIsDisabled() {
        val res = PermissionStateEvaluator.evaluate(
            accessibilityEnabled = false,
            notificationsGranted = true,
            chromeInForeground = true
        )
        assertFalse(res.canStartCapture)
        assertNotNull(res.blockingReason)
    }

    @Test
    fun allowsStartWithWarningsWhenAccessibilityEnabledButChromeOrNotifMissing() {
        val res = PermissionStateEvaluator.evaluate(
            accessibilityEnabled = true,
            notificationsGranted = false,
            chromeInForeground = false
        )
        assertTrue(res.canStartCapture)
        assertNull(res.blockingReason)
        assertEqualsCount(2, res.recommendedWarnings.size)
    }

    @Test
    fun reportsCleanReadyStateWhenAllConditionsSatisfied() {
        val res = PermissionStateEvaluator.evaluate(
            accessibilityEnabled = true,
            notificationsGranted = true,
            chromeInForeground = true
        )
        assertTrue(res.canStartCapture)
        assertNull(res.blockingReason)
        assertTrue(res.recommendedWarnings.isEmpty())
    }

    private fun assertEqualsCount(expected: Int, actual: Int) {
        assertTrue("Expected $expected warnings, got $actual", expected == actual)
    }
}
`,
  },
  {
    path: 'app/src/test/java/com/dragodino/ai/core/RuntimeCoordinatorLifecycleTest.kt',
    language: 'kotlin',
    category: 'Tests',
    summary: 'JVM unit tests covering bot mode switching, Emergency Stop, Manual Override, stats reset, and score clearing lifecycle.',
    content: `package com.dragodino.ai.core

import com.dragodino.ai.vision.PlannedAction
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class RuntimeCoordinatorLifecycleTest {

    @Before
    fun setUp() {
        RuntimeCoordinator.resetAllStats()
        RuntimeCoordinator.selectBotMode(BotMode.NORMAL)
        RuntimeCoordinator.setManualOverride(false)
        RuntimeCoordinator.clearError()
        RuntimeCoordinator.resetOnStop(emergency = false)
    }

    @Test
    fun selectingBotModeUpdatesUnderlyingParameters() {
        RuntimeCoordinator.selectBotMode(BotMode.EXPERT)
        val expert = RuntimeCoordinator.state.value.settings
        assertEquals(BotMode.EXPERT, expert.botMode)
        assertEquals(30, expert.targetFps)
        assertEquals(24f, expert.safetyMarginMs, 0.01f)

        RuntimeCoordinator.selectBotMode(BotMode.BEGINNER)
        val beginner = RuntimeCoordinator.state.value.settings
        assertEquals(BotMode.BEGINNER, beginner.botMode)
        assertEquals(18, beginner.targetFps)
        assertEquals(82f, beginner.safetyMarginMs, 0.01f)
    }

    @Test
    fun emergencyStopTransitionsPhaseAndBlocksUntilCleared() {
        RuntimeCoordinator.setPhase(EnginePhase.RUNNING)
        RuntimeCoordinator.resetOnStop(emergency = true)

        val halted = RuntimeCoordinator.state.value
        assertEquals(EnginePhase.EMERGENCY_STOPPED, halted.phase)
        assertTrue(halted.emergencyStopped)
        assertNull(halted.lastScore)

        RuntimeCoordinator.clearError()
        val recovered = RuntimeCoordinator.state.value
        assertEquals(EnginePhase.IDLE, recovered.phase)
        assertFalse(recovered.emergencyStopped)
    }

    @Test
    fun manualOverrideAndStatsResetWorkCleanly() {
        RuntimeCoordinator.setManualOverride(true)
        assertTrue(RuntimeCoordinator.state.value.settings.manualOverrideActive)

        RuntimeCoordinator.recordAction(PlannedAction.JUMP, wasCloseCall = true, wasConsecutive = true)
        RuntimeCoordinator.applyAdaptiveTuning(12f, 8f, "Test nudge")
        val statsBefore = RuntimeCoordinator.state.value.stats
        assertEquals(1L, statsBefore.totalJumps)
        assertEquals(1L, statsBefore.closeCallActions)
        assertEquals(1L, statsBefore.consecutiveObstacleJumps)

        RuntimeCoordinator.resetLearnedOffsets()
        assertEquals(0f, RuntimeCoordinator.state.value.stats.adaptiveSafetyOffsetMs, 0.01f)
        assertEquals(1L, RuntimeCoordinator.state.value.stats.totalJumps)

        RuntimeCoordinator.resetAllStats()
        assertEquals(0L, RuntimeCoordinator.state.value.stats.totalJumps)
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
        var x = 340
        for (d in listOf(0, 9, 5)) {
            drawDigit(frame, d, x, 10, scale = 2, fg = 80)
            x += 12
        }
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
    summary: 'Complete setup instructions, advanced bot modes, rule-based tuning notes, audit fixes, Gradle/CI workflow guide, and honest Android 14-16 limitations.',
    content: `# DRAGO DINO AI

Native Android automatic player controller for Google Chrome's original Dinosaur game (\`chrome://dino\`), built with Kotlin, Jetpack Compose, Android \`MediaProjection\`, a zero-allocation local computer-vision engine, and a Chrome-scoped \`AccessibilityService\`.

No cloud APIs, no paid services, no ads, no \`INTERNET\` permission, and no game clone included.

## Honest Verification Notice

All source files, XML configs, Gradle version catalogs, and unit tests were audited statically and core CV/timing/score math was simulated in Node. However, this web workspace does **not** include JDK 17, Gradle, or the Android SDK, so \`./gradlew testDebugUnitTest\`, \`./gradlew assembleDebug\`, and physical-device tests have **not** been executed here. Run the included GitHub Actions workflow or open this project in Android Studio with JDK 17 to build the APK and verify tests.

## Advanced Bot Features

- **6 Real Operating Modes**: Beginner, Normal, Advanced, Expert, Adaptive AI, and Custom — each changes live reaction margins, jump/duck lead, cooldown, target FPS, contrast delta sensitivity, and minimum detection confidence.
- **Bounded Rule-Based Adaptive Tuning**: In Adaptive AI mode, \`AdaptiveTimingTuner\` adjusts \`safetyMarginOffsetMs\` (\`-25..+45 ms\`) and \`leadOffsetMs\` (\`-20..+40 ms\`) using transparent arithmetic rules derived from local crash/clean-run outcomes. This is **not** machine learning or a neural network. Both learned offsets and full stats can be reset anytime.
- **Real Detection Confidence**: Computed honestly from ground-line coverage, dinosaur lock presence, and foreground/background contrast delta. Frames below the user's confidence threshold never trigger automatic jumps.
- **Consecutive Obstacle Handling**: Measures spacing between the nearest and second obstacle and adds a tunable jump-lead boost when back-to-back obstacles appear closely.
- **Controls**: Start, Pause, Resume, Stop, **Emergency Stop** (halts service & blocks Accessibility gestures), **Manual Override** toggle, and a Manual Test Tap fallback.
- **4-Tab Compose UI**: Dashboard, Modes, Stats, and Setup (Permissions, Calibration, Sensitivity, Confidence, Privacy, About).

## Requirements

- Android Studio Ladybug (2024.2+) or newer
- JDK 17
- Android SDK 35 (\`compileSdk = 35\`, \`targetSdk = 35\`, \`minSdk = 26\`) — compatible at runtime with Android 14, 15, and 16 devices.
  *(Note: targeting API 36 requires upgrading to a newer AGP 8.9+/8.10+ toolchain; API 35 is retained for verified stability with AGP 8.7.3.)*
- Physical Android device running Google Chrome (\`chrome://dino\`)

## Build & Test Commands

\`\`\`bash
# Optional: generate gradlew + gradle-wrapper.jar once locally
gradle wrapper --gradle-version 8.10.2

# Run 8 pure-Kotlin JVM unit test suites
./gradlew testDebugUnitTest

# Build debug APK
./gradlew assembleDebug

# Install to connected physical device
adb install -r app/build/outputs/apk/debug/app-debug.apk
\`\`\`

## Honest Android 14–16 & Chrome Limitations

1. **Single-Use MediaProjection Consent**: Each session requires fresh user approval via \`createScreenCaptureIntent()\`.
2. **Android 15/16 Foreground Service Timeout**: \`ScreenCaptureService\` overrides \`onTimeout(startId, fgsType)\` to shut down cleanly if Android enforces an FGS timeout.
3. **Ducking on Vanilla Chrome Android**: Mobile \`chrome://dino\` natively binds screen taps to **Jump** only. Default mode warns honestly on mid-height birds; an experimental hold-swipe option is provided in Setup/Tune.
4. **No Window Content Reading**: \`canRetrieveWindowContent\` is \`false\`; only the foreground app package name is inspected to auto-pause when leaving Chrome.
`,
  },
];
