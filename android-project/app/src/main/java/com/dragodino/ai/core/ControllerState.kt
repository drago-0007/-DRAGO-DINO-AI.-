package com.dragodino.ai.core

import com.dragodino.ai.vision.DetectionSnapshot
import com.dragodino.ai.vision.PlannedAction

enum class EnginePhase(val label: String) {
    IDLE("Idle"),
    REQUESTING_CONSENT("Waiting for screen capture consent"),
    WAITING_FOR_CHROME("Waiting for Chrome in foreground"),
    RUNNING("Active monitoring"),
    PAUSED("Paused"),
    STOPPING("Stopping"),
    EMERGENCY_STOPPED("Emergency stopped"),
    ERROR("Error")
}

enum class DuckStrategy(val label: String, val note: String) {
    SKIP_UNSUPPORTED_TOUCH(
        label = "Jump-only on touch Chrome",
        note = "Vanilla Chrome Android does not bind touch gestures to duck in chrome://dino. Mid-height birds are flagged honestly."
    ),
    HOLD_DOWN_SWIPE(
        label = "Experimental short hold-swipe",
        note = "Attempts a vertical hold gesture near the bottom of the game canvas. Verify on your specific Chrome version before relying on it."
    )
}

data class ControllerSettings(
    val botMode: BotMode = BotMode.NORMAL,
    val safetyMarginMs: Float = 55f,
    val estimatedGestureLatencyMs: Float = 45f,
    val jumpLeadBaseMs: Float = 175f,
    val duckLeadBaseMs: Float = 140f,
    val consecutiveBoostMs: Float = 24f,
    val targetFps: Int = 24,
    val jumpTapXFraction: Float = 0.78f,
    val jumpTapYFraction: Float = 0.56f,
    val duckStrategy: DuckStrategy = DuckStrategy.SKIP_UNSUPPORTED_TOUCH,
    val roiTopFraction: Float = 0.16f,
    val roiBottomFraction: Float = 0.62f,
    val maxJumpCooldownMs: Long = 220L,
    val foregroundDeltaThreshold: Int = 52,
    val minDetectionConfidence: Float = 0.55f,
    val manualOverrideActive: Boolean = false
)

data class GameplayStats(
    val sessionsCompleted: Int = 0,
    val totalJumps: Long = 0L,
    val totalDucks: Long = 0L,
    val consecutiveObstacleJumps: Long = 0L,
    val closeCallActions: Long = 0L,
    val recordedGameOvers: Long = 0L,
    val bestReadableScore: Int? = null,
    val totalActiveMs: Long = 0L,
    val adaptiveSafetyOffsetMs: Float = 0f,
    val adaptiveLeadOffsetMs: Float = 0f,
    val lastTuningNote: String = "No adaptive adjustments yet. Run sessions in Adaptive AI mode to collect data."
)

data class RuntimeError(
    val code: String,
    val message: String,
    val timestampMs: Long = System.currentTimeMillis()
)

data class ControllerUiSnapshot(
    val phase: EnginePhase = EnginePhase.IDLE,
    val accessibilityConnected: Boolean = false,
    val chromeInForeground: Boolean = false,
    val foregroundPackage: String? = null,
    val powerSaveActive: Boolean = false,
    val emergencyStopped: Boolean = false,
    val captureWidth: Int = 0,
    val captureHeight: Int = 0,
    val effectiveFps: Float = 0f,
    val lastProcessTimeMs: Float = 0f,
    val sessionDurationMs: Long = 0L,
    val lastAction: PlannedAction = PlannedAction.NONE,
    val totalDispatchedJumps: Long = 0L,
    val totalDispatchedDucks: Long = 0L,
    val lastScore: Int? = null,
    val detection: DetectionSnapshot? = null,
    val warningMessage: String? = null,
    val lastError: RuntimeError? = null,
    val settings: ControllerSettings = ControllerSettings(),
    val stats: GameplayStats = GameplayStats()
)
