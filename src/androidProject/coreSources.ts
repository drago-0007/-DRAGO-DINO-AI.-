import { ProjectFile } from './types';

export const CORE_SOURCES: ProjectFile[] = [
  {
    path: 'app/src/main/java/com/dragodino/ai/DragoDinoApp.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Application entry point creating the notification channel and initializing shared runtime state and local stats.',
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
    summary: 'Main Compose host handling MediaProjection consent intent, POST_NOTIFICATIONS runtime request, Accessibility settings link, and safe Emergency Stop.',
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
                    onEmergencyStop = { ScreenCaptureService.emergencyStop(this) },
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
        runCatching {
            val intent = ProjectionConsentManager.createConsentIntent(this)
            mediaProjectionLauncher.launch(intent)
        }.onFailure { err ->
            RuntimeCoordinator.reportError(
                code = "PROJECTION_LAUNCH_FAILED",
                message = "Could not open Android screen-capture consent dialog: \${err.localizedMessage ?: "system error"}"
            )
        }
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
        runCatching {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        }.onFailure {
            RuntimeCoordinator.reportError(
                code = "SETTINGS_UNAVAILABLE",
                message = "Could not open Android Accessibility Settings on this device."
            )
        }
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
                runCatching { startActivity(launchIntent) }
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
    path: 'app/src/main/java/com/dragodino/ai/core/BotMode.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Six bot profiles (Beginner, Normal, Advanced, Expert, Adaptive AI, Custom) defining real timing, FPS, contrast sensitivity, and confidence thresholds.',
    content: `package com.dragodino.ai.core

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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/core/ControllerState.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Immutable state model covering engine lifecycle, bot modes, adaptive rule stats, confidence, score, permissions, and user settings.',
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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/core/PermissionStateEvaluator.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Pure Kotlin evaluator for permission readiness and actionable messages, directly unit-tested on the JVM.',
    content: `package com.dragodino.ai.core

data class PermissionReadiness(
    val canStartCapture: Boolean,
    val blockingReason: String?,
    val recommendedWarnings: List<String>
)

object PermissionStateEvaluator {

    fun evaluate(
        accessibilityEnabled: Boolean,
        notificationsGranted: Boolean,
        chromeInForeground: Boolean
    ): PermissionReadiness {
        val warnings = ArrayList<String>(2)
        if (!notificationsGranted) {
            warnings.add("Notification permission is recommended so Pause/Stop controls stay accessible over Chrome.")
        }
        if (!chromeInForeground) {
            warnings.add("Open Google Chrome to chrome://dino after starting so monitoring activates automatically.")
        }

        return if (!accessibilityEnabled) {
            PermissionReadiness(
                canStartCapture = false,
                blockingReason = "Enable DRAGO DINO AI in Android Accessibility Settings first.",
                recommendedWarnings = warnings
            )
        } else {
            PermissionReadiness(
                canStartCapture = true,
                blockingReason = null,
                recommendedWarnings = warnings
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/core/StatsRepository.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Local SharedPreferences persistence for gameplay statistics and bounded adaptive timing offsets.',
    content: `package com.dragodino.ai.core

import android.content.Context

class StatsRepository(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun load(): GameplayStats {
        val bestScoreRaw = prefs.getInt(KEY_BEST_SCORE, -1)
        return GameplayStats(
            sessionsCompleted = prefs.getInt(KEY_SESSIONS, 0).coerceAtLeast(0),
            totalJumps = prefs.getLong(KEY_JUMPS, 0L).coerceAtLeast(0L),
            totalDucks = prefs.getLong(KEY_DUCKS, 0L).coerceAtLeast(0L),
            consecutiveObstacleJumps = prefs.getLong(KEY_CONSECUTIVE_JUMPS, 0L).coerceAtLeast(0L),
            closeCallActions = prefs.getLong(KEY_CLOSE_CALLS, 0L).coerceAtLeast(0L),
            recordedGameOvers = prefs.getLong(KEY_GAME_OVERS, 0L).coerceAtLeast(0L),
            bestReadableScore = if (bestScoreRaw >= 0) bestScoreRaw else null,
            totalActiveMs = prefs.getLong(KEY_ACTIVE_MS, 0L).coerceAtLeast(0L),
            adaptiveSafetyOffsetMs = prefs.getFloat(KEY_ADAPTIVE_SAFETY_OFFSET, 0f).coerceIn(-25f, 45f),
            adaptiveLeadOffsetMs = prefs.getFloat(KEY_ADAPTIVE_LEAD_OFFSET, 0f).coerceIn(-20f, 40f),
            lastTuningNote = prefs.getString(
                KEY_LAST_TUNING_NOTE,
                "No adaptive adjustments yet. Run sessions in Adaptive AI mode to collect data."
            ) ?: "No adaptive adjustments yet."
        )
    }

    fun save(stats: GameplayStats) {
        prefs.edit()
            .putInt(KEY_SESSIONS, stats.sessionsCompleted)
            .putLong(KEY_JUMPS, stats.totalJumps)
            .putLong(KEY_DUCKS, stats.totalDucks)
            .putLong(KEY_CONSECUTIVE_JUMPS, stats.consecutiveObstacleJumps)
            .putLong(KEY_CLOSE_CALLS, stats.closeCallActions)
            .putLong(KEY_GAME_OVERS, stats.recordedGameOvers)
            .putInt(KEY_BEST_SCORE, stats.bestReadableScore ?: -1)
            .putLong(KEY_ACTIVE_MS, stats.totalActiveMs)
            .putFloat(KEY_ADAPTIVE_SAFETY_OFFSET, stats.adaptiveSafetyOffsetMs)
            .putFloat(KEY_ADAPTIVE_LEAD_OFFSET, stats.adaptiveLeadOffsetMs)
            .putString(KEY_LAST_TUNING_NOTE, stats.lastTuningNote)
            .apply()
    }

    fun clearAll() {
        prefs.edit().clear().apply()
    }

    companion object {
        private const val PREFS_NAME = "drago_dino_stats"
        private const val KEY_SESSIONS = "sessions"
        private const val KEY_JUMPS = "jumps"
        private const val KEY_DUCKS = "ducks"
        private const val KEY_CONSECUTIVE_JUMPS = "consecutive_jumps"
        private const val KEY_CLOSE_CALLS = "close_calls"
        private const val KEY_GAME_OVERS = "game_overs"
        private const val KEY_BEST_SCORE = "best_score"
        private const val KEY_ACTIVE_MS = "active_ms"
        private const val KEY_ADAPTIVE_SAFETY_OFFSET = "adaptive_safety_offset"
        private const val KEY_ADAPTIVE_LEAD_OFFSET = "adaptive_lead_offset"
        private const val KEY_LAST_TUNING_NOTE = "last_tuning_note"
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/core/RuntimeCoordinator.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Process-wide StateFlow hub connecting ScreenCaptureService, DinoAccessibilityService, BotMode profiles, local stats, and Compose UI.',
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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/core/ErrorReporter.kt',
    language: 'kotlin',
    category: 'Core',
    summary: 'Centralized Android Logcat tag helper and user-friendly error logging wrapper.',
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
    summary: 'SharedPreferences persistence for bot mode, timing margins, sensitivity, confidence, target FPS, tap anchor, and ROI bounds.',
    content: `package com.dragodino.ai.core

import android.content.Context

class SettingsRepository(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun load(): ControllerSettings {
        val duckName = prefs.getString(KEY_DUCK_STRATEGY, DuckStrategy.SKIP_UNSUPPORTED_TOUCH.name)
        val duckStrategy = runCatching { DuckStrategy.valueOf(duckName ?: "") }
            .getOrDefault(DuckStrategy.SKIP_UNSUPPORTED_TOUCH)

        val modeName = prefs.getString(KEY_BOT_MODE, BotMode.NORMAL.name)
        val botMode = runCatching { BotMode.valueOf(modeName ?: "") }
            .getOrDefault(BotMode.NORMAL)

        val roiTop = prefs.getFloat(KEY_ROI_TOP, 0.16f).coerceIn(0.05f, 0.45f)
        val roiBottom = prefs.getFloat(KEY_ROI_BOTTOM, 0.62f).coerceIn(roiTop + 0.16f, 0.90f)

        return ControllerSettings(
            botMode = botMode,
            safetyMarginMs = prefs.getFloat(KEY_SAFETY_MARGIN_MS, 55f).coerceIn(10f, 180f),
            estimatedGestureLatencyMs = prefs.getFloat(KEY_GESTURE_LATENCY_MS, 45f).coerceIn(15f, 140f),
            jumpLeadBaseMs = prefs.getFloat(KEY_JUMP_LEAD_MS, 175f).coerceIn(120f, 260f),
            duckLeadBaseMs = prefs.getFloat(KEY_DUCK_LEAD_MS, 140f).coerceIn(90f, 220f),
            consecutiveBoostMs = prefs.getFloat(KEY_CONSECUTIVE_BOOST_MS, 24f).coerceIn(0f, 60f),
            targetFps = prefs.getInt(KEY_TARGET_FPS, 24).coerceIn(10, 30),
            jumpTapXFraction = prefs.getFloat(KEY_TAP_X, 0.78f).coerceIn(0.15f, 0.92f),
            jumpTapYFraction = prefs.getFloat(KEY_TAP_Y, 0.56f).coerceIn(0.20f, 0.85f),
            duckStrategy = duckStrategy,
            roiTopFraction = roiTop,
            roiBottomFraction = roiBottom,
            maxJumpCooldownMs = prefs.getLong(KEY_COOLDOWN_MS, 220L).coerceIn(120L, 480L),
            foregroundDeltaThreshold = prefs.getInt(KEY_DELTA_THRESHOLD, 52).coerceIn(28, 90),
            minDetectionConfidence = prefs.getFloat(KEY_MIN_CONFIDENCE, 0.55f).coerceIn(0.25f, 0.90f),
            manualOverrideActive = prefs.getBoolean(KEY_MANUAL_OVERRIDE, false)
        )
    }

    fun save(settings: ControllerSettings) {
        prefs.edit()
            .putString(KEY_BOT_MODE, settings.botMode.name)
            .putFloat(KEY_SAFETY_MARGIN_MS, settings.safetyMarginMs)
            .putFloat(KEY_GESTURE_LATENCY_MS, settings.estimatedGestureLatencyMs)
            .putFloat(KEY_JUMP_LEAD_MS, settings.jumpLeadBaseMs)
            .putFloat(KEY_DUCK_LEAD_MS, settings.duckLeadBaseMs)
            .putFloat(KEY_CONSECUTIVE_BOOST_MS, settings.consecutiveBoostMs)
            .putInt(KEY_TARGET_FPS, settings.targetFps)
            .putFloat(KEY_TAP_X, settings.jumpTapXFraction)
            .putFloat(KEY_TAP_Y, settings.jumpTapYFraction)
            .putString(KEY_DUCK_STRATEGY, settings.duckStrategy.name)
            .putFloat(KEY_ROI_TOP, settings.roiTopFraction)
            .putFloat(KEY_ROI_BOTTOM, settings.roiBottomFraction)
            .putLong(KEY_COOLDOWN_MS, settings.maxJumpCooldownMs)
            .putInt(KEY_DELTA_THRESHOLD, settings.foregroundDeltaThreshold)
            .putFloat(KEY_MIN_CONFIDENCE, settings.minDetectionConfidence)
            .putBoolean(KEY_MANUAL_OVERRIDE, settings.manualOverrideActive)
            .apply()
    }

    companion object {
        private const val PREFS_NAME = "drago_dino_settings"
        private const val KEY_BOT_MODE = "bot_mode"
        private const val KEY_SAFETY_MARGIN_MS = "safety_margin_ms"
        private const val KEY_GESTURE_LATENCY_MS = "gesture_latency_ms"
        private const val KEY_JUMP_LEAD_MS = "jump_lead_ms"
        private const val KEY_DUCK_LEAD_MS = "duck_lead_ms"
        private const val KEY_CONSECUTIVE_BOOST_MS = "consecutive_boost_ms"
        private const val KEY_TARGET_FPS = "target_fps"
        private const val KEY_TAP_X = "tap_x"
        private const val KEY_TAP_Y = "tap_y"
        private const val KEY_DUCK_STRATEGY = "duck_strategy"
        private const val KEY_ROI_TOP = "roi_top"
        private const val KEY_ROI_BOTTOM = "roi_bottom"
        private const val KEY_COOLDOWN_MS = "cooldown_ms"
        private const val KEY_DELTA_THRESHOLD = "delta_threshold"
        private const val KEY_MIN_CONFIDENCE = "min_confidence"
        private const val KEY_MANUAL_OVERRIDE = "manual_override"
    }
}
`,
  },
];

