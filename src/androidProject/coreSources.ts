import { ProjectFile } from './types';

export const CORE_SOURCES: ProjectFile[] = [
  {
    path: 'app/src/main/java/com/dragodino/ai/DragoDinoApp.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Application entry point creating the notification channel and initializing shared runtime state.',
    content: `package com.dragodino.ai

import android.app.Application
import com.dragodino.ai.capture.CaptureNotifications
import com.dragodino.ai.core.RuntimeCoordinator

class DragoDinoApp : Application() {
    override fun onCreate() {
        super.onCreate()
        CaptureNotifications.ensureChannel(this)
        RuntimeCoordinator.init(this)
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/MainActivity.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Main Compose host handling MediaProjection consent intent, POST_NOTIFICATIONS runtime request, and Accessibility settings deep link.',
    content: `package com.dragodino.ai

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.core.content.ContextCompat
import com.dragodino.ai.capture.ProjectionConsentManager
import com.dragodino.ai.capture.ScreenCaptureService
import com.dragodino.ai.core.RuntimeCoordinator
import com.dragodino.ai.ui.DragoDinoScreen
import com.dragodino.ai.ui.MainViewModel
import com.dragodino.ai.ui.theme.DragoDinoTheme

class MainActivity : ComponentActivity() {

    private val viewModel: MainViewModel by viewModels()

    private var pendingProjectionAfterNotificationResult = false

    private val mediaProjectionLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            if (result.resultCode == RESULT_OK && result.data != null) {
                ScreenCaptureService.start(
                    context = this,
                    resultCode = result.resultCode,
                    resultData = result.data!!
                )
            } else {
                RuntimeCoordinator.reportError(
                    code = "PROJECTION_DENIED",
                    message = "Screen capture permission was canceled. Explicit user consent is required to read frames."
                )
            }
        }

    private val notificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            viewModel.refreshPermissions(this)
            if (!granted) {
                RuntimeCoordinator.reportWarning(
                    "Notifications are denied. Ongoing Pause/Resume/Stop controls will only be visible inside this app."
                )
            }
            if (pendingProjectionAfterNotificationResult) {
                pendingProjectionAfterNotificationResult = false
                launchMediaProjectionPrompt()
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            DragoDinoTheme {
                DragoDinoScreen(
                    viewModel = viewModel,
                    onRequestStartCapture = ::requestMediaProjectionConsent,
                    onPauseCapture = { ScreenCaptureService.pause(this) },
                    onResumeCapture = { ScreenCaptureService.resume(this) },
                    onStopCapture = { ScreenCaptureService.stop(this) },
                    onOpenAccessibilitySettings = ::openAccessibilitySettings,
                    onRequestNotificationPermission = ::requestNotificationPermissionOnly,
                    onOpenChrome = ::openChrome
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        viewModel.refreshPermissions(this)
    }

    private fun requestMediaProjectionConsent() {
        if (!viewModel.isAccessibilityEnabled(this)) {
            RuntimeCoordinator.reportError(
                code = "ACCESSIBILITY_REQUIRED",
                message = "Enable DRAGO DINO AI in Android Accessibility Settings before starting automatic control."
            )
            return
        }
        // Serialize POST_NOTIFICATIONS and MediaProjection dialogs so OEM skins do not drop either prompt.
        if (needsNotificationPermission()) {
            pendingProjectionAfterNotificationResult = true
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            return
        }
        launchMediaProjectionPrompt()
    }

    private fun launchMediaProjectionPrompt() {
        RuntimeCoordinator.markRequestingConsent()
        val intent = ProjectionConsentManager.createConsentIntent(this)
        mediaProjectionLauncher.launch(intent)
    }

    private fun needsNotificationPermission(): Boolean {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
    }

    private fun requestNotificationPermissionOnly() {
        if (needsNotificationPermission()) {
            pendingProjectionAfterNotificationResult = false
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    private fun openAccessibilitySettings() {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(intent)
    }

    private fun openChrome() {
        val chromePackages = listOf(
            "com.android.chrome",
            "com.chrome.beta",
            "com.chrome.dev",
            "com.chrome.canary"
        )
        for (pkg in chromePackages) {
            val launchIntent = packageManager.getLaunchIntentForPackage(pkg)
            if (launchIntent != null) {
                startActivity(launchIntent)
                return
            }
        }
        RuntimeCoordinator.reportError(
            code = "CHROME_NOT_FOUND",
            message = "Google Chrome was not found on this device. Install Chrome and navigate to chrome://dino."
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/core/ControllerState.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Immutable state model covering engine lifecycle, vision status, score, permissions, and user settings.',
    content: `package com.dragodino.ai.core

import com.dragodino.ai.vision.DetectionSnapshot
import com.dragodino.ai.vision.PlannedAction

enum class EnginePhase(val label: String) {
    IDLE("Idle"),
    REQUESTING_CONSENT("Waiting for screen capture consent"),
    WAITING_FOR_CHROME("Waiting for Chrome in foreground"),
    RUNNING("Active monitoring"),
    PAUSED("Paused"),
    STOPPING("Stopping"),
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
    val safetyMarginMs: Float = 55f,
    val estimatedGestureLatencyMs: Float = 45f,
    val targetFps: Int = 24,
    val jumpTapXFraction: Float = 0.78f,
    val jumpTapYFraction: Float = 0.56f,
    val duckStrategy: DuckStrategy = DuckStrategy.SKIP_UNSUPPORTED_TOUCH,
    val roiTopFraction: Float = 0.16f,
    val roiBottomFraction: Float = 0.62f,
    val maxJumpCooldownMs: Long = 220L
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
    val captureWidth: Int = 0,
    val captureHeight: Int = 0,
    val effectiveFps: Float = 0f,
    val lastProcessTimeMs: Float = 0f,
    val lastAction: PlannedAction = PlannedAction.NONE,
    val totalDispatchedJumps: Long = 0L,
    val totalDispatchedDucks: Long = 0L,
    val lastScore: Int? = null,
    val detection: DetectionSnapshot? = null,
    val warningMessage: String? = null,
    val lastError: RuntimeError? = null,
    val settings: ControllerSettings = ControllerSettings()
)
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/core/RuntimeCoordinator.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Process-wide StateFlow hub connecting ScreenCaptureService, DinoAccessibilityService, and Compose UI cleanly.',
    content: `package com.dragodino.ai.core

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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/core/ErrorReporter.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Centralized Android Logcat tag helper and user-friendly error message mapper.',
    content: `package com.dragodino.ai.core

import android.util.Log

object ErrorReporter {
    private const val TAG = "DragoDinoAI"

    fun logInfo(component: String, message: String) {
        Log.i(TAG, "[$component] $message")
    }

    fun logWarn(component: String, message: String) {
        Log.w(TAG, "[$component] $message")
    }

    fun logError(component: String, message: String, throwable: Throwable? = null) {
        if (throwable != null) {
            Log.e(TAG, "[$component] $message", throwable)
        } else {
            Log.e(TAG, "[$component] $message")
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/core/SettingsRepository.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'SharedPreferences persistence for timing margins, target FPS, tap anchor, and ROI bounds.',
    content: `package com.dragodino.ai.core

import android.content.Context

class SettingsRepository(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun load(): ControllerSettings {
        val duckName = prefs.getString(KEY_DUCK_STRATEGY, DuckStrategy.SKIP_UNSUPPORTED_TOUCH.name)
        val duckStrategy = runCatching { DuckStrategy.valueOf(duckName ?: "") }
            .getOrDefault(DuckStrategy.SKIP_UNSUPPORTED_TOUCH)

        val roiTop = prefs.getFloat(KEY_ROI_TOP, 0.16f).coerceIn(0.05f, 0.45f)
        val roiBottom = prefs.getFloat(KEY_ROI_BOTTOM, 0.62f).coerceIn(roiTop + 0.16f, 0.90f)

        return ControllerSettings(
            safetyMarginMs = prefs.getFloat(KEY_SAFETY_MARGIN_MS, 55f).coerceIn(10f, 180f),
            estimatedGestureLatencyMs = prefs.getFloat(KEY_GESTURE_LATENCY_MS, 45f).coerceIn(15f, 140f),
            targetFps = prefs.getInt(KEY_TARGET_FPS, 24).coerceIn(10, 30),
            jumpTapXFraction = prefs.getFloat(KEY_TAP_X, 0.78f).coerceIn(0.15f, 0.92f),
            jumpTapYFraction = prefs.getFloat(KEY_TAP_Y, 0.56f).coerceIn(0.20f, 0.85f),
            duckStrategy = duckStrategy,
            roiTopFraction = roiTop,
            roiBottomFraction = roiBottom,
            maxJumpCooldownMs = prefs.getLong(KEY_COOLDOWN_MS, 220L).coerceIn(120L, 480L)
        )
    }

    fun save(settings: ControllerSettings) {
        prefs.edit()
            .putFloat(KEY_SAFETY_MARGIN_MS, settings.safetyMarginMs)
            .putFloat(KEY_GESTURE_LATENCY_MS, settings.estimatedGestureLatencyMs)
            .putInt(KEY_TARGET_FPS, settings.targetFps)
            .putFloat(KEY_TAP_X, settings.jumpTapXFraction)
            .putFloat(KEY_TAP_Y, settings.jumpTapYFraction)
            .putString(KEY_DUCK_STRATEGY, settings.duckStrategy.name)
            .putFloat(KEY_ROI_TOP, settings.roiTopFraction)
            .putFloat(KEY_ROI_BOTTOM, settings.roiBottomFraction)
            .putLong(KEY_COOLDOWN_MS, settings.maxJumpCooldownMs)
            .apply()
    }

    companion object {
        private const val PREFS_NAME = "drago_dino_settings"
        private const val KEY_SAFETY_MARGIN_MS = "safety_margin_ms"
        private const val KEY_GESTURE_LATENCY_MS = "gesture_latency_ms"
        private const val KEY_TARGET_FPS = "target_fps"
        private const val KEY_TAP_X = "tap_x"
        private const val KEY_TAP_Y = "tap_y"
        private const val KEY_DUCK_STRATEGY = "duck_strategy"
        private const val KEY_ROI_TOP = "roi_top"
        private const val KEY_ROI_BOTTOM = "roi_bottom"
        private const val KEY_COOLDOWN_MS = "cooldown_ms"
    }
}
`,
  },
];
