package com.dragodino.ai.decision

import com.dragodino.ai.vision.DetectedObstacle
import com.dragodino.ai.vision.DinoPosture
import com.dragodino.ai.vision.ObstacleKind
import com.dragodino.ai.vision.PlannedAction

data class TimingParameters(
    val safetyMarginMs: Float = 55f,
    val estimatedGestureLatencyMs: Float = 45f,
    val jumpLeadBaseMs: Float = 175f,
    val duckLeadBaseMs: Float = 140f,
    val consecutiveBoostMs: Float = 24f,
    val minJumpCooldownMs: Long = 220L,
    val minConfidence: Float = 0.50f
)

data class TimingDecision(
    val action: PlannedAction,
    val timeToImpactMs: Float?,
    val triggerThresholdMs: Float?,
    val reason: String,
    val wasCloseCall: Boolean = false,
    val wasConsecutive: Boolean = false
)

/**
 * Computes when to jump or duck based on obstacle class, pixel distance, detection confidence,
 * consecutive obstacle spacing, and estimated speed. Pure Kotlin for deterministic JVM unit tests.
 */
class JumpTimingController(
    private var params: TimingParameters = TimingParameters()
) {
    private var lastActionTimestampMs: Long = -10_000L

    fun updateParameters(newParams: TimingParameters) {
        params = newParams
    }

    fun reset() {
        lastActionTimestampMs = -10_000L
    }

    fun decide(
        nearestObstacle: DetectedObstacle?,
        estimatedSpeedPxPerSec: Float,
        dinoPosture: DinoPosture,
        isGameOverScreen: Boolean,
        nowMs: Long,
        confidence: Float = 1f,
        hasConsecutiveObstacle: Boolean = false
    ): TimingDecision {
        if (isGameOverScreen) {
            return TimingDecision(
                action = PlannedAction.RESTART_READY,
                timeToImpactMs = null,
                triggerThresholdMs = null,
                reason = "Game-over icon visible; automatic jumping paused."
            )
        }

        if (confidence < params.minConfidence) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = null,
                triggerThresholdMs = null,
                reason = "Detection confidence (${(confidence * 100).toInt()}%) below threshold (${(params.minConfidence * 100).toInt()}%)."
            )
        }

        if (nearestObstacle == null) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = null,
                triggerThresholdMs = null,
                reason = "No obstacle ahead."
            )
        }

        if (estimatedSpeedPxPerSec.isNaN() || estimatedSpeedPxPerSec.isInfinite() || estimatedSpeedPxPerSec <= 1f) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = null,
                triggerThresholdMs = null,
                reason = "Invalid speed estimate; waiting for motion samples."
            )
        }

        val ttiMs = (nearestObstacle.distanceFromDinoPx / estimatedSpeedPxPerSec) * 1000f

        if (nearestObstacle.kind == ObstacleKind.BIRD_HIGH) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = ttiMs,
                triggerThresholdMs = null,
                reason = "High bird clears standing dinosaur safely."
            )
        }

        if (nowMs - lastActionTimestampMs < params.minJumpCooldownMs) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = ttiMs,
                triggerThresholdMs = null,
                reason = "Cooldown active after previous action."
            )
        }

        val clusterExtraMs = when (nearestObstacle.kind) {
            ObstacleKind.CACTUS_CLUSTER -> 28f
            ObstacleKind.TALL_CACTUS -> 16f
            else -> 0f
        }
        val consecutiveExtraMs = if (hasConsecutiveObstacle) params.consecutiveBoostMs else 0f

        val totalLeadMs = when (nearestObstacle.kind) {
            ObstacleKind.BIRD_MID ->
                params.duckLeadBaseMs + params.estimatedGestureLatencyMs + params.safetyMarginMs
            else ->
                params.jumpLeadBaseMs + params.estimatedGestureLatencyMs + params.safetyMarginMs +
                    clusterExtraMs + consecutiveExtraMs
        }

        if (dinoPosture == DinoPosture.AIRBORNE && nearestObstacle.kind != ObstacleKind.BIRD_MID) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = ttiMs,
                triggerThresholdMs = totalLeadMs,
                reason = "Dinosaur is already airborne."
            )
        }

        if (ttiMs <= totalLeadMs) {
            lastActionTimestampMs = nowMs
            val action = if (nearestObstacle.kind == ObstacleKind.BIRD_MID) {
                PlannedAction.DUCK
            } else {
                PlannedAction.JUMP
            }
            val closeCall = ttiMs <= (params.estimatedGestureLatencyMs + 55f)
            val tag = when {
                closeCall && hasConsecutiveObstacle -> " [close + consecutive]"
                closeCall -> " [close call]"
                hasConsecutiveObstacle -> " [consecutive]"
                else -> ""
            }
            return TimingDecision(
                action = action,
                timeToImpactMs = ttiMs,
                triggerThresholdMs = totalLeadMs,
                reason = "TTI ${ttiMs.toInt()} ms <= threshold ${totalLeadMs.toInt()} ms for ${nearestObstacle.kind.label}$tag.",
                wasCloseCall = closeCall,
                wasConsecutive = hasConsecutiveObstacle
            )
        }

        return TimingDecision(
            action = PlannedAction.RUN,
            timeToImpactMs = ttiMs,
            triggerThresholdMs = totalLeadMs,
            reason = "Approaching ${nearestObstacle.kind.label} (${ttiMs.toInt()} ms away)."
        )
    }
}
