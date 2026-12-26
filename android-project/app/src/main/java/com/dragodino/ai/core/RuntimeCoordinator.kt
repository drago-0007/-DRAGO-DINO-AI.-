package com.dragodino.ai.core

import android.content.Context
import com.dragodino.ai.vision.DetectionSnapshot
import com.dragodino.ai.vision.PlannedAction
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

object RuntimeCoordinator {

    private var settingsRepository: SettingsRepository? = null
    private var statsRepository: StatsRepository? = null

    private val _state = MutableStateFlow(ControllerUiSnapshot())
    val state: StateFlow<ControllerUiSnapshot> = _state.asStateFlow()

    fun init(context: Context) {
        if (settingsRepository == null) {
            settingsRepository = SettingsRepository(context.applicationContext)
            val savedSettings = settingsRepository!!.load()
            statsRepository = StatsRepository(context.applicationContext)
            val savedStats = statsRepository!!.load()
            _state.update { it.copy(settings = savedSettings, stats = savedStats) }
        }
    }

    fun selectBotMode(mode: BotMode) {
        updateSettings { current ->
            if (mode == BotMode.CUSTOM) {
                current.copy(botMode = BotMode.CUSTOM)
            } else {
                val p = mode.profile
                current.copy(
                    botMode = mode,
                    safetyMarginMs = p.safetyMarginMs,
                    estimatedGestureLatencyMs = p.estimatedGestureLatencyMs,
                    jumpLeadBaseMs = p.jumpLeadBaseMs,
                    duckLeadBaseMs = p.duckLeadBaseMs,
                    consecutiveBoostMs = p.consecutiveBoostMs,
                    maxJumpCooldownMs = p.minJumpCooldownMs,
                    targetFps = p.targetFps,
                    foregroundDeltaThreshold = p.foregroundDeltaThreshold,
                    minDetectionConfidence = p.minDetectionConfidence
                )
            }
        }
    }

    fun updateSettings(transform: (ControllerSettings) -> ControllerSettings) {
        val candidate = transform(_state.value.settings)
        val safeTop = candidate.roiTopFraction.coerceIn(0.05f, 0.45f)
        val safeBottom = candidate.roiBottomFraction.coerceIn(safeTop + 0.16f, 0.90f)
        val next = candidate.copy(
            safetyMarginMs = candidate.safetyMarginMs.coerceIn(10f, 180f),
            estimatedGestureLatencyMs = candidate.estimatedGestureLatencyMs.coerceIn(15f, 140f),
            jumpLeadBaseMs = candidate.jumpLeadBaseMs.coerceIn(120f, 260f),
            duckLeadBaseMs = candidate.duckLeadBaseMs.coerceIn(90f, 220f),
            consecutiveBoostMs = candidate.consecutiveBoostMs.coerceIn(0f, 60f),
            targetFps = candidate.targetFps.coerceIn(10, 30),
            maxJumpCooldownMs = candidate.maxJumpCooldownMs.coerceIn(120L, 480L),
            foregroundDeltaThreshold = candidate.foregroundDeltaThreshold.coerceIn(28, 90),
            minDetectionConfidence = candidate.minDetectionConfidence.coerceIn(0.25f, 0.90f),
            roiTopFraction = safeTop,
            roiBottomFraction = safeBottom
        )
        settingsRepository?.save(next)
        _state.update { it.copy(settings = next) }
    }

    fun setManualOverride(enabled: Boolean) {
        updateSettings { it.copy(manualOverrideActive = enabled) }
        if (enabled) {
            reportWarning("Manual override enabled: automatic taps are suppressed while vision keeps monitoring.")
        } else {
            _state.update {
                if (it.warningMessage?.startsWith("Manual override enabled") == true) {
                    it.copy(warningMessage = null)
                } else {
                    it
                }
            }
        }
    }

    fun markRequestingConsent() {
        _state.update {
            it.copy(
                phase = EnginePhase.REQUESTING_CONSENT,
                emergencyStopped = false,
                lastError = null,
                warningMessage = null
            )
        }
    }

    fun setPhase(phase: EnginePhase, warning: String? = null) {
        _state.update {
            it.copy(
                phase = phase,
                emergencyStopped = phase == EnginePhase.EMERGENCY_STOPPED,
                warningMessage = warning ?: if (phase == EnginePhase.RUNNING && !it.settings.manualOverrideActive) null else it.warningMessage
            )
        }
    }

    fun setAccessibilityConnected(connected: Boolean) {
        _state.update {
            it.copy(
                accessibilityConnected = connected,
                chromeInForeground = if (connected) it.chromeInForeground else false,
                foregroundPackage = if (connected) it.foregroundPackage else null
            )
        }
    }

    fun setForegroundApp(packageName: String?, isChrome: Boolean) {
        _state.update {
            it.copy(
                foregroundPackage = packageName,
                chromeInForeground = isChrome
            )
        }
    }

    fun setCaptureMetrics(width: Int, height: Int, powerSaveActive: Boolean) {
        _state.update {
            it.copy(
                captureWidth = width,
                captureHeight = height,
                powerSaveActive = powerSaveActive
            )
        }
    }

    fun updateSessionDuration(durationMs: Long) {
        _state.update { it.copy(sessionDurationMs = durationMs.coerceAtLeast(0L)) }
    }

    fun publishDetection(
        snapshot: DetectionSnapshot,
        processTimeMs: Float,
        effectiveFps: Float,
        score: Int?
    ) {
        _state.update { current ->
            val effectiveScore = score ?: current.lastScore
            val updatedBest = when {
                effectiveScore == null -> current.stats.bestReadableScore
                current.stats.bestReadableScore == null -> effectiveScore
                effectiveScore > current.stats.bestReadableScore -> effectiveScore
                else -> current.stats.bestReadableScore
            }
            val nextStats = if (updatedBest != current.stats.bestReadableScore) {
                current.stats.copy(bestReadableScore = updatedBest).also { statsRepository?.save(it) }
            } else {
                current.stats
            }
            current.copy(
                detection = snapshot,
                lastProcessTimeMs = processTimeMs,
                effectiveFps = effectiveFps,
                lastScore = effectiveScore,
                stats = nextStats
            )
        }
    }

    fun clearSessionScore() {
        _state.update { it.copy(lastScore = null) }
    }

    fun recordAction(
        action: PlannedAction,
        wasCloseCall: Boolean = false,
        wasConsecutive: Boolean = false
    ) {
        _state.update { current ->
            val nextStats = current.stats.copy(
                totalJumps = if (action == PlannedAction.JUMP) current.stats.totalJumps + 1 else current.stats.totalJumps,
                totalDucks = if (action == PlannedAction.DUCK) current.stats.totalDucks + 1 else current.stats.totalDucks,
                consecutiveObstacleJumps = if (action == PlannedAction.JUMP && wasConsecutive) {
                    current.stats.consecutiveObstacleJumps + 1
                } else {
                    current.stats.consecutiveObstacleJumps
                },
                closeCallActions = if (wasCloseCall && (action == PlannedAction.JUMP || action == PlannedAction.DUCK)) {
                    current.stats.closeCallActions + 1
                } else {
                    current.stats.closeCallActions
                }
            )
            statsRepository?.save(nextStats)
            current.copy(
                lastAction = action,
                totalDispatchedJumps = if (action == PlannedAction.JUMP) current.totalDispatchedJumps + 1 else current.totalDispatchedJumps,
                totalDispatchedDucks = if (action == PlannedAction.DUCK) current.totalDispatchedDucks + 1 else current.totalDispatchedDucks,
                stats = nextStats
            )
        }
    }

    fun recordGameOver(newSafetyOffsetMs: Float?, newLeadOffsetMs: Float?, tuningNote: String?) {
        _state.update { current ->
            val nextStats = current.stats.copy(
                recordedGameOvers = current.stats.recordedGameOvers + 1,
                adaptiveSafetyOffsetMs = newSafetyOffsetMs ?: current.stats.adaptiveSafetyOffsetMs,
                adaptiveLeadOffsetMs = newLeadOffsetMs ?: current.stats.adaptiveLeadOffsetMs,
                lastTuningNote = tuningNote ?: current.stats.lastTuningNote
            )
            statsRepository?.save(nextStats)
            current.copy(stats = nextStats)
        }
    }

    fun applyAdaptiveTuning(safetyOffsetMs: Float, leadOffsetMs: Float, note: String) {
        _state.update { current ->
            val nextStats = current.stats.copy(
                adaptiveSafetyOffsetMs = safetyOffsetMs,
                adaptiveLeadOffsetMs = leadOffsetMs,
                lastTuningNote = note
            )
            statsRepository?.save(nextStats)
            current.copy(stats = nextStats)
        }
    }

    fun completeSession(elapsedActiveMs: Long) {
        if (elapsedActiveMs < 1_000L) return
        _state.update { current ->
            val nextStats = current.stats.copy(
                sessionsCompleted = current.stats.sessionsCompleted + 1,
                totalActiveMs = current.stats.totalActiveMs + elapsedActiveMs
            )
            statsRepository?.save(nextStats)
            current.copy(stats = nextStats)
        }
    }

    fun resetLearnedOffsets() {
        _state.update { current ->
            val nextStats = current.stats.copy(
                adaptiveSafetyOffsetMs = 0f,
                adaptiveLeadOffsetMs = 0f,
                lastTuningNote = "Learned timing offsets reset to 0 ms."
            )
            statsRepository?.save(nextStats)
            current.copy(stats = nextStats)
        }
    }

    fun resetAllStats() {
        statsRepository?.clearAll()
        _state.update { it.copy(stats = GameplayStats()) }
    }

    fun reportWarning(message: String) {
        _state.update { it.copy(warningMessage = message) }
    }

    fun reportError(code: String, message: String) {
        _state.update {
            it.copy(
                phase = EnginePhase.ERROR,
                lastError = RuntimeError(code = code, message = message)
            )
        }
    }

    fun clearError() {
        _state.update {
            it.copy(
                lastError = null,
                emergencyStopped = false,
                phase = if (it.phase == EnginePhase.ERROR || it.phase == EnginePhase.EMERGENCY_STOPPED) {
                    EnginePhase.IDLE
                } else {
                    it.phase
                }
            )
        }
    }

    fun resetOnStop(emergency: Boolean = false) {
        _state.update {
            it.copy(
                phase = if (emergency) EnginePhase.EMERGENCY_STOPPED else EnginePhase.IDLE,
                emergencyStopped = emergency,
                captureWidth = 0,
                captureHeight = 0,
                effectiveFps = 0f,
                lastProcessTimeMs = 0f,
                sessionDurationMs = 0L,
                detection = null,
                lastScore = null,
                lastAction = PlannedAction.NONE,
                warningMessage = if (emergency) {
                    "Emergency stop activated. Automatic capture and gesture dispatch are halted until you press Start."
                } else {
                    it.warningMessage
                }
            )
        }
    }
}
