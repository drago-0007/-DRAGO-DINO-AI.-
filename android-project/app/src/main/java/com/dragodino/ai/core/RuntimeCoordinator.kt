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

    private val _state = MutableStateFlow(ControllerUiSnapshot())
    val state: StateFlow<ControllerUiSnapshot> = _state.asStateFlow()

    fun init(context: Context) {
        if (settingsRepository == null) {
            settingsRepository = SettingsRepository(context.applicationContext)
            val saved = settingsRepository!!.load()
            _state.update { it.copy(settings = saved) }
        }
    }

    fun updateSettings(transform: (ControllerSettings) -> ControllerSettings) {
        val candidate = transform(_state.value.settings)
        val safeTop = candidate.roiTopFraction.coerceIn(0.05f, 0.45f)
        val safeBottom = candidate.roiBottomFraction.coerceIn(safeTop + 0.16f, 0.90f)
        val next = candidate.copy(roiTopFraction = safeTop, roiBottomFraction = safeBottom)
        settingsRepository?.save(next)
        _state.update { it.copy(settings = next) }
    }

    fun markRequestingConsent() {
        _state.update {
            it.copy(
                phase = EnginePhase.REQUESTING_CONSENT,
                lastError = null,
                warningMessage = null
            )
        }
    }

    fun setPhase(phase: EnginePhase, warning: String? = null) {
        _state.update {
            it.copy(
                phase = phase,
                warningMessage = warning ?: if (phase == EnginePhase.RUNNING) null else it.warningMessage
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

    fun publishDetection(
        snapshot: DetectionSnapshot,
        processTimeMs: Float,
        effectiveFps: Float,
        score: Int?
    ) {
        _state.update {
            it.copy(
                detection = snapshot,
                lastProcessTimeMs = processTimeMs,
                effectiveFps = effectiveFps,
                lastScore = score ?: it.lastScore
            )
        }
    }

    fun recordAction(action: PlannedAction) {
        _state.update { current ->
            current.copy(
                lastAction = action,
                totalDispatchedJumps = if (action == PlannedAction.JUMP) current.totalDispatchedJumps + 1 else current.totalDispatchedJumps,
                totalDispatchedDucks = if (action == PlannedAction.DUCK) current.totalDispatchedDucks + 1 else current.totalDispatchedDucks
            )
        }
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
                phase = if (it.phase == EnginePhase.ERROR) EnginePhase.IDLE else it.phase
            )
        }
    }

    fun resetOnStop() {
        _state.update {
            it.copy(
                phase = EnginePhase.IDLE,
                captureWidth = 0,
                captureHeight = 0,
                effectiveFps = 0f,
                lastProcessTimeMs = 0f,
                detection = null,
                lastScore = null,
                lastAction = PlannedAction.NONE
            )
        }
    }
}
