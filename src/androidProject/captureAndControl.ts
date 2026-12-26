import { ProjectFile } from './types';

export const CAPTURE_AND_CONTROL_FILES: ProjectFile[] = [
  {
    path: 'app/src/main/java/com/dragodino/ai/capture/ProjectionConsentManager.kt',
    language: 'kotlin',
    category: 'Screen Capture',
    summary: 'Helper creating the official Android MediaProjection screen-capture consent intent.',
    content: `package com.dragodino.ai.capture

import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager

object ProjectionConsentManager {

    fun createConsentIntent(context: Context): Intent {
        val manager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        return manager.createScreenCaptureIntent()
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/capture/CaptureNotifications.kt',
    language: 'kotlin',
    category: 'Screen Capture',
    summary: 'Creates the notification channel and builds the ongoing MediaProjection foreground notification with Pause, Resume, and Stop actions.',
    content: `package com.dragodino.ai.capture

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import com.dragodino.ai.MainActivity
import com.dragodino.ai.R

object CaptureNotifications {
    const val CHANNEL_ID = "drago_dino_capture"
    const val NOTIFICATION_ID = 4102

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.notification_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = context.getString(R.string.notification_channel_description)
                setShowBadge(false)
            }
            val manager = context.getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    fun build(
        context: Context,
        statusText: String,
        isPaused: Boolean
    ): Notification {
        val openAppIntent = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val toggleAction = if (isPaused) {
            NotificationCompat.Action.Builder(
                android.R.drawable.ic_media_play,
                context.getString(R.string.action_resume),
                serviceActionPendingIntent(context, ScreenCaptureService.ACTION_RESUME, 1)
            ).build()
        } else {
            NotificationCompat.Action.Builder(
                android.R.drawable.ic_media_pause,
                context.getString(R.string.action_pause),
                serviceActionPendingIntent(context, ScreenCaptureService.ACTION_PAUSE, 2)
            ).build()
        }

        val stopAction = NotificationCompat.Action.Builder(
            android.R.drawable.ic_menu_close_clear_cancel,
            context.getString(R.string.action_stop),
            serviceActionPendingIntent(context, ScreenCaptureService.ACTION_STOP, 3)
        ).build()

        return NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_dino)
            .setContentTitle(context.getString(R.string.app_name))
            .setContentText(statusText)
            .setContentIntent(openAppIntent)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .addAction(toggleAction)
            .addAction(stopAction)
            .build()
    }

    fun update(context: Context, statusText: String, isPaused: Boolean) {
        val manager = context.getSystemService(NotificationManager::class.java)
        if (!manager.areNotificationsEnabled()) return
        runCatching {
            manager.notify(NOTIFICATION_ID, build(context, statusText, isPaused))
        }
    }

    private fun serviceActionPendingIntent(
        context: Context,
        action: String,
        requestCode: Int
    ): PendingIntent {
        val intent = Intent(context, ScreenCaptureService::class.java).apply {
            this.action = action
        }
        return PendingIntent.getService(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/capture/ScreenCaptureService.kt',
    language: 'kotlin',
    category: 'Screen Capture',
    summary: 'Android 14/15-compliant MediaProjection foreground service running adaptive low-latency CV on a dedicated HandlerThread.',
    content: `package com.dragodino.ai.capture

import android.app.Activity
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.PowerManager
import android.os.Process
import android.os.SystemClock
import android.view.WindowManager
import com.dragodino.ai.control.DinoAccessibilityService
import com.dragodino.ai.core.DuckStrategy
import com.dragodino.ai.core.EnginePhase
import com.dragodino.ai.core.ErrorReporter
import com.dragodino.ai.core.RuntimeCoordinator
import com.dragodino.ai.decision.JumpTimingController
import com.dragodino.ai.decision.SpeedEstimator
import com.dragodino.ai.decision.TimingParameters
import com.dragodino.ai.vision.DinoVisionEngine
import com.dragodino.ai.vision.FrameBuffer
import com.dragodino.ai.vision.LumaPreprocessor
import com.dragodino.ai.vision.PlannedAction
import com.dragodino.ai.vision.ScoreDigitRecognizer

class ScreenCaptureService : Service() {

    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null

    private var workerThread: HandlerThread? = null
    private var workerHandler: Handler? = null

    private val frameBuffer = FrameBuffer()
    private val visionEngine = DinoVisionEngine()
    private val scoreRecognizer = ScoreDigitRecognizer()
    private val speedEstimator = SpeedEstimator()
    private val timingController = JumpTimingController()

    @Volatile
    private var isPausedByUser: Boolean = false

    @Volatile
    private var isShuttingDown: Boolean = false

    private var lastProcessedMs: Long = 0L
    private var lastScoreCheckMs: Long = 0L
    private var cachedScore: Int? = null
    private var lastFpsWindowMs: Long = 0L
    private var processedInWindow: Int = 0
    private var measuredFps: Float = 0f

    private var captureWidth: Int = 0
    private var captureHeight: Int = 0
    private var screenDensityDpi: Int = 320

    private val projectionCallback = object : MediaProjection.Callback() {
        override fun onStop() {
            ErrorReporter.logInfo(TAG, "MediaProjection stopped by system or user.")
            if (!isShuttingDown) {
                RuntimeCoordinator.reportWarning("Screen capture stopped by Android. Press Start to grant fresh consent.")
                shutdownAndStopSelf()
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        CaptureNotifications.ensureChannel(this)
        val thread = HandlerThread("DragoDinoVisionThread", Process.THREAD_PRIORITY_MORE_FAVORABLE)
        thread.start()
        workerThread = thread
        workerHandler = Handler(thread.looper)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> handleStart(intent)
            ACTION_PAUSE -> {
                isPausedByUser = true
                RuntimeCoordinator.setPhase(EnginePhase.PAUSED)
                CaptureNotifications.update(this, "Paused by user", isPaused = true)
            }
            ACTION_RESUME -> {
                isPausedByUser = false
                workerHandler?.post {
                    speedEstimator.reset()
                    timingController.reset()
                    lastScoreCheckMs = 0L
                }
                val nextPhase = if (RuntimeCoordinator.state.value.chromeInForeground) {
                    EnginePhase.RUNNING
                } else {
                    EnginePhase.WAITING_FOR_CHROME
                }
                RuntimeCoordinator.setPhase(nextPhase)
                CaptureNotifications.update(this, nextPhase.label, isPaused = false)
            }
            ACTION_STOP -> shutdownAndStopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (mediaProjection != null && !isShuttingDown) {
            ErrorReporter.logInfo(TAG, "Configuration changed; recreating VirtualDisplay.")
            workerHandler?.post {
                recreateVirtualDisplay()
            }
        }
    }

    private fun handleStart(intent: Intent) {
        val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
        val resultData: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(EXTRA_RESULT_DATA)
        }

        if (resultCode != Activity.RESULT_OK || resultData == null) {
            RuntimeCoordinator.reportError(
                code = "INVALID_PROJECTION_RESULT",
                message = "Missing MediaProjection consent token. Please press Start again."
            )
            stopSelf()
            return
        }

        // Android 14+ requires startForeground() with FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
        // BEFORE obtaining the MediaProjection token.
        val notification = CaptureNotifications.build(
            context = this,
            statusText = "Starting screen capture…",
            isPaused = false
        )
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    CaptureNotifications.NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                )
            } else {
                startForeground(CaptureNotifications.NOTIFICATION_ID, notification)
            }
        } catch (se: SecurityException) {
            ErrorReporter.logError(TAG, "startForeground rejected by system", se)
            RuntimeCoordinator.reportError(
                code = "FGS_DENIED",
                message = "Android rejected the MediaProjection foreground service: \${se.localizedMessage ?: "security restriction"}"
            )
            stopSelf()
            return
        }

        try {
            val manager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val projection = manager.getMediaProjection(resultCode, resultData)
            if (projection == null) {
                RuntimeCoordinator.reportError(
                    code = "PROJECTION_NULL",
                    message = "Android returned a null MediaProjection instance. Consent tokens can only be used once."
                )
                shutdownAndStopSelf()
                return
            }

            // Mandatory on Android 14+: register callback BEFORE createVirtualDisplay()
            projection.registerCallback(projectionCallback, workerHandler)
            mediaProjection = projection
            isPausedByUser = false
            workerHandler?.post {
                speedEstimator.reset()
                timingController.reset()
                lastScoreCheckMs = 0L
                cachedScore = null
                recreateVirtualDisplay()
            }

            val initialPhase = if (RuntimeCoordinator.state.value.chromeInForeground) {
                EnginePhase.RUNNING
            } else {
                EnginePhase.WAITING_FOR_CHROME
            }
            RuntimeCoordinator.setPhase(initialPhase)
            CaptureNotifications.update(this, initialPhase.label, isPaused = false)
        } catch (se: SecurityException) {
            ErrorReporter.logError(TAG, "SecurityException starting MediaProjection", se)
            RuntimeCoordinator.reportError(
                code = "SECURITY_EXCEPTION",
                message = "Android blocked screen capture: \${se.localizedMessage ?: "security restriction"}"
            )
            shutdownAndStopSelf()
        } catch (t: Throwable) {
            ErrorReporter.logError(TAG, "Unexpected error starting capture", t)
            RuntimeCoordinator.reportError(
                code = "CAPTURE_START_FAILED",
                message = "Could not start screen capture: \${t.localizedMessage ?: "unknown error"}"
            )
            shutdownAndStopSelf()
        }
    }

    private fun recreateVirtualDisplay() {
        virtualDisplay?.release()
        virtualDisplay = null
        imageReader?.setOnImageAvailableListener(null, null)
        imageReader?.close()
        imageReader = null

        val projection = mediaProjection ?: return
        val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val realWidth: Int
        val realHeight: Int

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val bounds = wm.currentWindowMetrics.bounds
            realWidth = bounds.width()
            realHeight = bounds.height()
        } else {
            val metrics = resources.displayMetrics
            realWidth = metrics.widthPixels
            realHeight = metrics.heightPixels
        }
        // Scale density proportionally with half-resolution capture to avoid virtual display distortion.
        screenDensityDpi = (resources.displayMetrics.densityDpi / 2).coerceAtLeast(120)

        // Half-resolution capture drastically cuts memory bandwidth and battery drain.
        captureWidth = (realWidth / 2).coerceAtLeast(360)
        captureHeight = (realHeight / 2).coerceAtLeast(240)

        val reader = ImageReader.newInstance(
            captureWidth,
            captureHeight,
            PixelFormat.RGBA_8888,
            2
        )
        reader.setOnImageAvailableListener(::onImageAvailable, workerHandler)
        imageReader = reader

        virtualDisplay = projection.createVirtualDisplay(
            "DragoDinoVirtualDisplay",
            captureWidth,
            captureHeight,
            screenDensityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            reader.surface,
            null,
            workerHandler
        )

        val powerSave = isPowerSaveActive()
        RuntimeCoordinator.setCaptureMetrics(captureWidth, captureHeight, powerSave)
    }

    private fun onImageAvailable(reader: ImageReader) {
        val image = try {
            reader.acquireLatestImage()
        } catch (t: Throwable) {
            ErrorReporter.logWarn(TAG, "acquireLatestImage failed: \${t.message}")
            null
        } ?: return

        try {
            if (isShuttingDown || isPausedByUser) return

            val state = RuntimeCoordinator.state.value
            val powerSave = isPowerSaveActive()
            val settings = state.settings

            // Automatically pause active analysis when user navigates away from Chrome
            if (!state.chromeInForeground) {
                if (state.phase != EnginePhase.WAITING_FOR_CHROME) {
                    RuntimeCoordinator.setPhase(
                        EnginePhase.WAITING_FOR_CHROME,
                        "Paused automatically: Google Chrome is not in the foreground."
                    )
                    CaptureNotifications.update(this, "Waiting for Chrome…", isPaused = false)
                }
                return
            } else if (state.phase == EnginePhase.WAITING_FOR_CHROME) {
                RuntimeCoordinator.setPhase(EnginePhase.RUNNING)
                CaptureNotifications.update(this, "Monitoring chrome://dino", isPaused = false)
            }

            val effectiveTargetFps = if (powerSave) settings.targetFps.coerceAtMost(14) else settings.targetFps
            val minFrameIntervalMs = (1000L / effectiveTargetFps.coerceAtLeast(10)).coerceAtLeast(30L)
            val nowMs = SystemClock.elapsedRealtime()
            if (nowMs - lastProcessedMs < minFrameIntervalMs) return
            lastProcessedMs = nowMs

            val startNs = SystemClock.elapsedRealtimeNanos()
            val plane = image.planes[0]
            LumaPreprocessor.copyRgbaRoiToLuma(
                buffer = plane.buffer,
                srcWidth = image.width,
                srcHeight = image.height,
                rowStride = plane.rowStride,
                pixelStride = plane.pixelStride,
                roiTopFraction = settings.roiTopFraction,
                roiBottomFraction = settings.roiBottomFraction,
                targetWidth = CV_TARGET_WIDTH,
                destination = frameBuffer
            )

            // Update tuning parameters in place so active jump cooldown state is preserved across frames.
            timingController.updateParameters(
                TimingParameters(
                    safetyMarginMs = settings.safetyMarginMs,
                    estimatedGestureLatencyMs = settings.estimatedGestureLatencyMs,
                    minJumpCooldownMs = settings.maxJumpCooldownMs
                )
            )

            val preliminary = visionEngine.analyze(frameBuffer, nowMs)
            val speed = if (preliminary.isGameOverScreen) {
                speedEstimator.reset()
                0f
            } else {
                speedEstimator.update(preliminary.nearestObstacle, nowMs)
            }

            val decision = timingController.decide(
                nearestObstacle = preliminary.nearestObstacle,
                estimatedSpeedPxPerSec = speed,
                dinoPosture = preliminary.dinoPosture,
                isGameOverScreen = preliminary.isGameOverScreen,
                nowMs = nowMs
            )

            // Score OCR runs at ~4 Hz to save CPU cycles
            if (nowMs - lastScoreCheckMs >= 250L) {
                lastScoreCheckMs = nowMs
                cachedScore = scoreRecognizer.readScore(frameBuffer, preliminary.backgroundLuma)
            }

            // Dispatch permitted gesture strictly inside Chrome via AccessibilityService
            val accessibility = DinoAccessibilityService.instance
            if (accessibility != null && !preliminary.isGameOverScreen) {
                when (decision.action) {
                    PlannedAction.JUMP -> {
                        accessibility.dispatchTapJump(
                            xFraction = settings.jumpTapXFraction,
                            yFraction = settings.jumpTapYFraction
                        )
                        RuntimeCoordinator.recordAction(PlannedAction.JUMP)
                    }
                    PlannedAction.DUCK -> {
                        if (settings.duckStrategy == DuckStrategy.HOLD_DOWN_SWIPE) {
                            accessibility.dispatchHoldDuck()
                            RuntimeCoordinator.recordAction(PlannedAction.DUCK)
                        } else {
                            RuntimeCoordinator.reportWarning(
                                "Mid-height bird detected. Vanilla Chrome Android touch mode has no native duck button."
                            )
                        }
                    }
                    else -> Unit
                }
            }

            val elapsedMs = (SystemClock.elapsedRealtimeNanos() - startNs) / 1_000_000f
            processedInWindow++
            if (lastFpsWindowMs == 0L) lastFpsWindowMs = nowMs
            val windowElapsed = nowMs - lastFpsWindowMs
            if (windowElapsed >= 1000L) {
                measuredFps = (processedInWindow * 1000f) / windowElapsed
                processedInWindow = 0
                lastFpsWindowMs = nowMs
            }

            val finalSnapshot = preliminary.copy(
                estimatedSpeedPxPerSec = speed,
                timeToImpactMs = decision.timeToImpactMs,
                plannedAction = decision.action,
                statusNote = decision.reason
            )

            RuntimeCoordinator.publishDetection(
                snapshot = finalSnapshot,
                processTimeMs = elapsedMs,
                effectiveFps = measuredFps,
                score = cachedScore
            )
            RuntimeCoordinator.setCaptureMetrics(captureWidth, captureHeight, powerSave)
        } catch (t: Throwable) {
            ErrorReporter.logError(TAG, "Frame processing failed", t)
            RuntimeCoordinator.reportWarning("Frame error: \${t.localizedMessage ?: "skipped frame"}")
        } finally {
            image.close()
        }
    }

    private fun isPowerSaveActive(): Boolean {
        val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
        return pm?.isPowerSaveMode == true
    }

    private fun shutdownAndStopSelf() {
        if (isShuttingDown) return
        isShuttingDown = true
        RuntimeCoordinator.setPhase(EnginePhase.STOPPING)

        try {
            virtualDisplay?.release()
            virtualDisplay = null
            imageReader?.setOnImageAvailableListener(null, null)
            imageReader?.close()
            imageReader = null
            mediaProjection?.unregisterCallback(projectionCallback)
            mediaProjection?.stop()
            mediaProjection = null
        } catch (t: Throwable) {
            ErrorReporter.logWarn(TAG, "Cleanup warning: \${t.message}")
        }

        stopForeground(STOP_FOREGROUND_REMOVE)
        RuntimeCoordinator.resetOnStop()
        stopSelf()
    }

    override fun onDestroy() {
        shutdownAndStopSelf()
        workerHandler?.removeCallbacksAndMessages(null)
        workerThread?.quitSafely()
        workerThread = null
        workerHandler = null
        super.onDestroy()
    }

    companion object {
        private const val TAG = "ScreenCaptureService"
        private const val CV_TARGET_WIDTH = 480

        const val ACTION_START = "com.dragodino.ai.action.START"
        const val ACTION_PAUSE = "com.dragodino.ai.action.PAUSE"
        const val ACTION_RESUME = "com.dragodino.ai.action.RESUME"
        const val ACTION_STOP = "com.dragodino.ai.action.STOP"

        private const val EXTRA_RESULT_CODE = "extra_result_code"
        private const val EXTRA_RESULT_DATA = "extra_result_data"

        fun start(context: Context, resultCode: Int, resultData: Intent) {
            if (resultCode != Activity.RESULT_OK) {
                RuntimeCoordinator.reportError(
                    code = "PROJECTION_DENIED",
                    message = "Cannot start screen capture without RESULT_OK consent token."
                )
                return
            }
            val intent = Intent(context, ScreenCaptureService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_RESULT_CODE, resultCode)
                putExtra(EXTRA_RESULT_DATA, resultData)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun pause(context: Context) {
            context.startService(
                Intent(context, ScreenCaptureService::class.java).apply { action = ACTION_PAUSE }
            )
        }

        fun resume(context: Context) {
            context.startService(
                Intent(context, ScreenCaptureService::class.java).apply { action = ACTION_RESUME }
            )
        }

        fun stop(context: Context) {
            context.startService(
                Intent(context, ScreenCaptureService::class.java).apply { action = ACTION_STOP }
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/control/ChromePresenceMonitor.kt',
    language: 'kotlin',
    category: 'Accessibility Control',
    summary: 'Allowlist validator ensuring gestures and monitoring pause immediately whenever the user leaves Google Chrome.',
    content: `package com.dragodino.ai.control

object ChromePresenceMonitor {

    val ALLOWED_CHROME_PACKAGES: Set<String> = setOf(
        "com.android.chrome",
        "com.chrome.beta",
        "com.chrome.dev",
        "com.chrome.canary"
    )

    fun isChromePackage(packageName: CharSequence?): Boolean {
        if (packageName == null) return false
        return packageName.toString() in ALLOWED_CHROME_PACKAGES
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/control/GestureDispatcher.kt',
    language: 'kotlin',
    category: 'Accessibility Control',
    summary: 'Builds clamped, permission-compliant AccessibilityService GestureDescriptions for jump taps and optional hold-duck swipes.',
    content: `package com.dragodino.ai.control

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.content.Context
import android.graphics.Path
import android.os.Build
import android.os.SystemClock
import android.view.WindowManager
import com.dragodino.ai.core.ErrorReporter

class GestureDispatcher(
    private val service: AccessibilityService
) {
    @Volatile
    private var lastDispatchMs: Long = 0L

    private fun screenBoundsPx(): Pair<Int, Int> {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val wm = service.getSystemService(Context.WINDOW_SERVICE) as WindowManager
            val bounds = wm.currentWindowMetrics.bounds
            bounds.width().coerceAtLeast(1) to bounds.height().coerceAtLeast(1)
        } else {
            val metrics = service.resources.displayMetrics
            metrics.widthPixels.coerceAtLeast(1) to metrics.heightPixels.coerceAtLeast(1)
        }
    }

    fun dispatchTap(
        xFraction: Float,
        yFraction: Float,
        durationMs: Long = 40L,
        onFinished: ((Boolean) -> Unit)? = null
    ): Boolean {
        val now = SystemClock.elapsedRealtime()
        if (now - lastDispatchMs < MIN_GESTURE_GAP_MS) {
            onFinished?.invoke(false)
            return false
        }

        val (widthPx, heightPx) = screenBoundsPx()
        val x = (widthPx * xFraction.coerceIn(0.10f, 0.92f)).coerceIn(8f, (widthPx - 8).coerceAtLeast(8).toFloat())
        val y = (heightPx * yFraction.coerceIn(0.18f, 0.86f)).coerceIn(8f, (heightPx - 8).coerceAtLeast(8).toFloat())

        val path = Path().apply { moveTo(x, y) }
        val stroke = GestureDescription.StrokeDescription(path, 0L, durationMs.coerceIn(25L, 120L))
        val gesture = GestureDescription.Builder().addStroke(stroke).build()

        lastDispatchMs = now
        return service.dispatchGesture(
            gesture,
            object : AccessibilityService.GestureResultCallback() {
                override fun onCompleted(gestureDescription: GestureDescription?) {
                    onFinished?.invoke(true)
                }

                override fun onCancelled(gestureDescription: GestureDescription?) {
                    ErrorReporter.logWarn(TAG, "Jump gesture cancelled by Android system.")
                    onFinished?.invoke(false)
                }
            },
            null
        )
    }

    /**
     * Experimental downward swipe/hold gesture.
     * Note: Vanilla Chrome Android does not expose a native touch duck action in chrome://dino.
     */
    fun dispatchHoldDuck(
        xFraction: Float = 0.50f,
        startYFraction: Float = 0.52f,
        endYFraction: Float = 0.68f,
        durationMs: Long = 240L,
        onFinished: ((Boolean) -> Unit)? = null
    ): Boolean {
        val now = SystemClock.elapsedRealtime()
        if (now - lastDispatchMs < MIN_GESTURE_GAP_MS) {
            onFinished?.invoke(false)
            return false
        }

        val (widthPx, heightPx) = screenBoundsPx()
        val x = (widthPx * xFraction.coerceIn(0.15f, 0.85f)).coerceIn(8f, (widthPx - 8).coerceAtLeast(8).toFloat())
        val y0 = (heightPx * startYFraction.coerceIn(0.25f, 0.70f))
        val y1 = (heightPx * endYFraction.coerceIn(startYFraction + 0.04f, 0.85f))

        val path = Path().apply {
            moveTo(x, y0)
            lineTo(x, y1)
        }
        val stroke = GestureDescription.StrokeDescription(path, 0L, durationMs.coerceIn(120L, 450L))
        val gesture = GestureDescription.Builder().addStroke(stroke).build()

        lastDispatchMs = now
        return service.dispatchGesture(
            gesture,
            object : AccessibilityService.GestureResultCallback() {
                override fun onCompleted(gestureDescription: GestureDescription?) {
                    onFinished?.invoke(true)
                }

                override fun onCancelled(gestureDescription: GestureDescription?) {
                    onFinished?.invoke(false)
                }
            },
            null
        )
    }

    companion object {
        private const val TAG = "GestureDispatcher"
        private const val MIN_GESTURE_GAP_MS = 90L
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/control/DinoAccessibilityService.kt',
    language: 'kotlin',
    category: 'Accessibility Control',
    summary: 'Chrome-scoped AccessibilityService that tracks foreground presence and dispatches permitted gestures without reading window content.',
    content: `package com.dragodino.ai.control

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import com.dragodino.ai.core.ErrorReporter
import com.dragodino.ai.core.RuntimeCoordinator

class DinoAccessibilityService : AccessibilityService() {

    private var dispatcher: GestureDispatcher? = null

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        dispatcher = GestureDispatcher(this)
        RuntimeCoordinator.setAccessibilityConnected(true)
        ErrorReporter.logInfo(TAG, "AccessibilityService connected (scoped to Chrome packages).")
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            val pkg = event.packageName?.toString()
            // Receive events across all apps (with canRetrieveWindowContent=false) solely to
            // detect when the user leaves Chrome and immediately pause gestures.
            if (pkg != null && pkg != "com.android.systemui") {
                val isChrome = ChromePresenceMonitor.isChromePackage(pkg)
                RuntimeCoordinator.setForegroundApp(pkg, isChrome)
            }
        }
    }

    override fun onInterrupt() {
        ErrorReporter.logWarn(TAG, "AccessibilityService interrupted by system.")
    }

    override fun onUnbind(intent: android.content.Intent?): Boolean {
        if (instance === this) {
            instance = null
            dispatcher = null
            RuntimeCoordinator.setAccessibilityConnected(false)
        }
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        if (instance === this) {
            instance = null
            dispatcher = null
            RuntimeCoordinator.setAccessibilityConnected(false)
        }
        super.onDestroy()
    }

    fun dispatchTapJump(xFraction: Float, yFraction: Float): Boolean {
        if (!RuntimeCoordinator.state.value.chromeInForeground) {
            ErrorReporter.logWarn(TAG, "Blocked tap: Chrome is not confirmed in foreground.")
            return false
        }
        return dispatcher?.dispatchTap(xFraction, yFraction) ?: false
    }

    fun dispatchHoldDuck(): Boolean {
        if (!RuntimeCoordinator.state.value.chromeInForeground) {
            return false
        }
        return dispatcher?.dispatchHoldDuck() ?: false
    }

    /**
     * Manual fallback test gesture triggered directly by the user.
     * Works safely inside this app's manual test area or after switching to Chrome.
     */
    fun dispatchManualTestTap(xFraction: Float, yFraction: Float, onResult: (Boolean) -> Unit): Boolean {
        return dispatcher?.dispatchTap(xFraction, yFraction, onFinished = onResult) ?: false
    }

    companion object {
        private const val TAG = "DinoAccessibilityService"

        @Volatile
        var instance: DinoAccessibilityService? = null
            private set
    }
}
`,
  },
];
