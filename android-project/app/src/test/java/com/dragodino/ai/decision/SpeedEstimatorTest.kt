package com.dragodino.ai.decision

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
