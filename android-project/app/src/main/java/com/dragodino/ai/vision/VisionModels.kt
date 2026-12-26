package com.dragodino.ai.vision

data class Box(
    val left: Int,
    val top: Int,
    val right: Int,
    val bottom: Int
) {
    val width: Int get() = (right - left).coerceAtLeast(0)
    val height: Int get() = (bottom - top).coerceAtLeast(0)
    val centerX: Int get() = (left + right) / 2
    val centerY: Int get() = (top + bottom) / 2
}

enum class Polarity(val label: String) {
    DAY("Day (Light background)"),
    NIGHT("Night (Dark background)")
}

enum class DinoPosture(val label: String) {
    STANDING("Standing"),
    DUCKING("Ducking"),
    AIRBORNE("Airborne"),
    UNKNOWN("Not detected")
}

enum class ObstacleKind(val label: String) {
    SMALL_CACTUS("Small cactus"),
    TALL_CACTUS("Tall cactus"),
    CACTUS_CLUSTER("Cactus cluster"),
    BIRD_LOW("Low flying bird"),
    BIRD_MID("Mid-height bird"),
    BIRD_HIGH("High flying bird"),
    UNKNOWN("Unknown obstacle")
}

enum class PlannedAction(val label: String) {
    NONE("No action"),
    RUN("Run"),
    JUMP("Jump"),
    DUCK("Duck (requires supported input)"),
    RESTART_READY("Restart screen detected")
}

data class DetectedObstacle(
    val kind: ObstacleKind,
    val bounds: Box,
    val distanceFromDinoPx: Int,
    val clearanceAboveGroundPx: Int
)

data class DetectionSnapshot(
    val frameWidth: Int,
    val frameHeight: Int,
    val polarity: Polarity,
    val backgroundLuma: Int,
    val groundY: Int?,
    val dinoBounds: Box?,
    val dinoPosture: DinoPosture,
    val obstacles: List<DetectedObstacle>,
    val nearestObstacle: DetectedObstacle?,
    val estimatedSpeedPxPerSec: Float,
    val timeToImpactMs: Float?,
    val plannedAction: PlannedAction,
    val isGameOverScreen: Boolean,
    val statusNote: String,
    val timestampMs: Long,
    val confidence: Float = 0f,
    val groundCoverageRatio: Float = 0f,
    val contrastDelta: Int = 0,
    val hasConsecutiveObstacle: Boolean = false,
    val consecutiveGapPx: Int? = null
)
