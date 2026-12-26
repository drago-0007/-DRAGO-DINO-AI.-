package com.dragodino.ai.decision

import com.dragodino.ai.vision.DetectedObstacle

/**
 * Estimates horizontal scrolling speed (px/s in the downscaled CV coordinate space)
 * by measuring frame-to-frame advancement of the nearest obstacle.
 */
class SpeedEstimator(
    private val defaultSpeedPxPerSec: Float = 290f,
    private val minSpeedPxPerSec: Float = 160f,
    private val maxSpeedPxPerSec: Float = 900f,
    private val smoothingAlpha: Float = 0.28f
) {
    private var previousObstacleLeft: Int? = null
    private var previousTimestampMs: Long? = null
    private var currentEstimate: Float = defaultSpeedPxPerSec

    fun reset() {
        previousObstacleLeft = null
        previousTimestampMs = null
        currentEstimate = defaultSpeedPxPerSec
    }

    fun update(nearestObstacle: DetectedObstacle?, timestampMs: Long): Float {
        if (nearestObstacle == null) {
            previousObstacleLeft = null
            previousTimestampMs = null
            return currentEstimate
        }

        val prevX = previousObstacleLeft
        val prevT = previousTimestampMs

        if (prevX != null && prevT != null) {
            val dtMs = timestampMs - prevT
            val dx = prevX - nearestObstacle.bounds.left
            // Only accept plausible forward motion (new obstacle spawning jumps dx negative)
            if (dtMs in 16L..350L && dx in 1..220) {
                val measured = (dx / (dtMs / 1000f)).coerceIn(minSpeedPxPerSec, maxSpeedPxPerSec)
                currentEstimate = currentEstimate * (1f - smoothingAlpha) + measured * smoothingAlpha
            }
        }

        previousObstacleLeft = nearestObstacle.bounds.left
        previousTimestampMs = timestampMs
        return currentEstimate
    }
}
