package com.dragodino.ai.decision

/**
 * Bounded, explainable rule-based timing adjuster for Adaptive AI mode.
 *
 * NOTE: This is NOT machine learning or a neural network. It uses simple, transparent
 * arithmetic rules constrained to strict millisecond safety bounds.
 */
data class AdaptiveAdjustment(
    val safetyOffsetMs: Float,
    val leadOffsetMs: Float,
    val reason: String
)

object AdaptiveTimingTuner {

    const val MIN_SAFETY_OFFSET_MS = -25f
    const val MAX_SAFETY_OFFSET_MS = 45f
    const val MIN_LEAD_OFFSET_MS = -20f
    const val MAX_LEAD_OFFSET_MS = 40f

    fun adjustAfterGameOver(
        currentSafetyOffsetMs: Float,
        currentLeadOffsetMs: Float,
        lastSpeedPxPerSec: Float,
        hadCloseCallRecently: Boolean,
        lastActionWasJump: Boolean
    ): AdaptiveAdjustment {
        val nextSafety: Float
        val nextLead: Float
        val reason: String

        when {
            hadCloseCallRecently -> {
                nextSafety = (currentSafetyOffsetMs + 7f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
                nextLead = (currentLeadOffsetMs + 5f).coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
                reason = "Crash followed a close call: increased safety margin (+7 ms) and lead (+5 ms)."
            }
            lastSpeedPxPerSec >= 480f -> {
                nextSafety = (currentSafetyOffsetMs + 5f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
                nextLead = (currentLeadOffsetMs + 4f).coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
                reason = "High-speed crash (${lastSpeedPxPerSec.toInt()} px/s): added early-jump bias (+5/+4 ms)."
            }
            !lastActionWasJump -> {
                nextSafety = (currentSafetyOffsetMs + 6f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
                nextLead = (currentLeadOffsetMs + 2f).coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
                reason = "Crash without recent jump trigger: nudged safety buffer (+6 ms) earlier."
            }
            else -> {
                nextSafety = (currentSafetyOffsetMs + 3f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
                nextLead = currentLeadOffsetMs.coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
                reason = "Standard crash recovery: gentle safety margin nudge (+3 ms)."
            }
        }

        return AdaptiveAdjustment(nextSafety, nextLead, reason)
    }

    fun adjustAfterLongCleanRun(
        currentSafetyOffsetMs: Float,
        currentLeadOffsetMs: Float,
        runJumps: Long
    ): AdaptiveAdjustment {
        if (runJumps < 12L) {
            return AdaptiveAdjustment(
                safetyOffsetMs = currentSafetyOffsetMs.coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS),
                leadOffsetMs = currentLeadOffsetMs.coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS),
                reason = "Run had fewer than 12 jumps; offsets unchanged."
            )
        }
        val nextSafety = (currentSafetyOffsetMs - 2f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
        val nextLead = (currentLeadOffsetMs - 1f).coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
        return AdaptiveAdjustment(
            safetyOffsetMs = nextSafety,
            leadOffsetMs = nextLead,
            reason = "Clean run ($runJumps jumps): trimmed excess buffer (-2/-1 ms) to stay crisp."
        )
    }
}
