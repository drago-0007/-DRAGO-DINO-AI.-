package com.dragodino.ai.vision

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
        assertTrue("Expected ground near $expectedGround, got ${result.groundY}", kotlin.math.abs(result.groundY!! - expectedGround) <= 2)
        assertNotNull(result.dinoBounds)
        assertEquals(DinoPosture.STANDING, result.dinoPosture)
        assertTrue(result.obstacles.isEmpty())
        assertTrue("Expected meaningful confidence, got ${result.confidence}", result.confidence >= 0.7f)
    }

    @Test
    fun ignoresThickSolidToolbarWhenLocatingGround() {
        val (frame, expectedGround) = baseScene(bg = 247, fg = 83)
        frame.fillRect(0, 158, 480, 178, 83)

        val result = engine.analyze(frame, timestampMs = 1000L)
        assertNotNull(result.groundY)
        assertTrue("Expected thin ground near $expectedGround, got ${result.groundY}", kotlin.math.abs(result.groundY!! - expectedGround) <= 2)
    }

    @Test
    fun detectsCloseObstacleNearDinosaurNose() {
        val (frame, groundY) = baseScene(bg = 247, fg = 80)
        frame.fillRect(86, groundY - 26, 98, groundY - 2, 80)

        val result = engine.analyze(frame, timestampMs = 1000L)
        assertNotNull(result.nearestObstacle)
        assertEquals(ObstacleKind.SMALL_CACTUS, result.nearestObstacle!!.kind)
        assertTrue("Expected distance <= 6, got ${result.nearestObstacle!!.distanceFromDinoPx}", result.nearestObstacle!!.distanceFromDinoPx <= 6)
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
