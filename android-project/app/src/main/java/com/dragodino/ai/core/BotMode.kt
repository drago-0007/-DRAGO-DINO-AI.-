package com.dragodino.ai.core

data class BotModeProfile(
    val safetyMarginMs: Float,
    val estimatedGestureLatencyMs: Float,
    val jumpLeadBaseMs: Float,
    val duckLeadBaseMs: Float,
    val minJumpCooldownMs: Long,
    val targetFps: Int,
    val foregroundDeltaThreshold: Int,
    val minDetectionConfidence: Float,
    val consecutiveBoostMs: Float
)

enum class BotMode(
    val displayName: String,
    val shortDescription: String,
    val profile: BotModeProfile
) {
    BEGINNER(
        displayName = "Beginner",
        shortDescription = "Conservative early jumps, higher safety buffer, gentler 18 FPS for lower battery use.",
        profile = BotModeProfile(
            safetyMarginMs = 82f,
            estimatedGestureLatencyMs = 55f,
            jumpLeadBaseMs = 195f,
            duckLeadBaseMs = 160f,
            minJumpCooldownMs = 280L,
            targetFps = 18,
            foregroundDeltaThreshold = 58,
            minDetectionConfidence = 0.62f,
            consecutiveBoostMs = 18f
        )
    ),
    NORMAL(
        displayName = "Normal",
        shortDescription = "Balanced timing and 24 FPS capture tuned for typical mid-range Android devices.",
        profile = BotModeProfile(
            safetyMarginMs = 55f,
            estimatedGestureLatencyMs = 45f,
            jumpLeadBaseMs = 175f,
            duckLeadBaseMs = 140f,
            minJumpCooldownMs = 220L,
            targetFps = 24,
            foregroundDeltaThreshold = 52,
            minDetectionConfidence = 0.55f,
            consecutiveBoostMs = 24f
        )
    ),
    ADVANCED(
        displayName = "Advanced",
        shortDescription = "Tighter reaction lead and faster 28 FPS polling for quicker obstacle streams.",
        profile = BotModeProfile(
            safetyMarginMs = 38f,
            estimatedGestureLatencyMs = 40f,
            jumpLeadBaseMs = 162f,
            duckLeadBaseMs = 132f,
            minJumpCooldownMs = 185L,
            targetFps = 28,
            foregroundDeltaThreshold = 48,
            minDetectionConfidence = 0.52f,
            consecutiveBoostMs = 30f
        )
    ),
    EXPERT(
        displayName = "Expert",
        shortDescription = "Maximum 30 FPS responsiveness and crisp late-jump margins. Best on fast OLED screens.",
        profile = BotModeProfile(
            safetyMarginMs = 24f,
            estimatedGestureLatencyMs = 34f,
            jumpLeadBaseMs = 152f,
            duckLeadBaseMs = 122f,
            minJumpCooldownMs = 150L,
            targetFps = 30,
            foregroundDeltaThreshold = 45,
            minDetectionConfidence = 0.50f,
            consecutiveBoostMs = 34f
        )
    ),
    ADAPTIVE(
        displayName = "Adaptive AI",
        shortDescription = "Applies bounded, explainable rule-based timing offsets from your local session stats (not ML).",
        profile = BotModeProfile(
            safetyMarginMs = 52f,
            estimatedGestureLatencyMs = 44f,
            jumpLeadBaseMs = 172f,
            duckLeadBaseMs = 138f,
            minJumpCooldownMs = 205L,
            targetFps = 26,
            foregroundDeltaThreshold = 50,
            minDetectionConfidence = 0.54f,
            consecutiveBoostMs = 28f
        )
    ),
    CUSTOM(
        displayName = "Custom",
        shortDescription = "Uses your exact manual calibration sliders for timing, FPS, sensitivity, and confidence.",
        profile = BotModeProfile(
            safetyMarginMs = 55f,
            estimatedGestureLatencyMs = 45f,
            jumpLeadBaseMs = 175f,
            duckLeadBaseMs = 140f,
            minJumpCooldownMs = 220L,
            targetFps = 24,
            foregroundDeltaThreshold = 52,
            minDetectionConfidence = 0.55f,
            consecutiveBoostMs = 24f
        )
    )
}
