package com.dragodino.ai.vision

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
        assertTrue("Expected ground near $expectedGround, got ${result.groundY}", kotlin.math.abs(result.groundY!! - expectedGround) <= 2)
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
        assertTrue("Expected thin ground near $expectedGround, got ${result.groundY}", kotlin.math.abs(result.groundY!! - expectedGround) <= 2)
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
