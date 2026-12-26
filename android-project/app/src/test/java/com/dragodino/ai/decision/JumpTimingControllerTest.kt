package com.dragodino.ai.decision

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
