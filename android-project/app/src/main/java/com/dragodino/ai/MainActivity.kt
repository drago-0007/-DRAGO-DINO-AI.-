package com.dragodino.ai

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
                message = "Could not open Android screen-capture consent dialog: ${err.localizedMessage ?: "system error"}"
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
