package com.dragodino.ai.ui

import android.Manifest
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.view.accessibility.AccessibilityManager
import androidx.core.content.ContextCompat
import androidx.lifecycle.ViewModel
import com.dragodino.ai.control.DinoAccessibilityService
import com.dragodino.ai.core.BotMode
import com.dragodino.ai.core.ControllerSettings
import com.dragodino.ai.core.ControllerUiSnapshot
import com.dragodino.ai.core.RuntimeCoordinator
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class PermissionSnapshot(
    val accessibilityEnabled: Boolean = false,
    val notificationsGranted: Boolean = true
)

class MainViewModel : ViewModel() {

    val controllerState: StateFlow<ControllerUiSnapshot> = RuntimeCoordinator.state

    private val _permissions = MutableStateFlow(PermissionSnapshot())
    val permissions: StateFlow<PermissionSnapshot> = _permissions.asStateFlow()

    private val _manualFeedback = MutableStateFlow<String?>(null)
    val manualFeedback: StateFlow<String?> = _manualFeedback.asStateFlow()

    fun refreshPermissions(context: Context) {
        val acc = isAccessibilityEnabled(context)
        val notif = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        _permissions.value = PermissionSnapshot(
            accessibilityEnabled = acc,
            notificationsGranted = notif
        )
    }

    fun isAccessibilityEnabled(context: Context): Boolean {
        if (DinoAccessibilityService.instance != null) return true
        val am = context.getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager
            ?: return false
        val enabled = am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_GENERIC)
        return enabled.any {
            it.resolveInfo?.serviceInfo?.packageName == context.packageName
        }
    }

    fun selectBotMode(mode: BotMode) {
        RuntimeCoordinator.selectBotMode(mode)
    }

    fun updateSettings(transform: (ControllerSettings) -> ControllerSettings) {
        RuntimeCoordinator.updateSettings(transform)
    }

    fun setManualOverride(enabled: Boolean) {
        RuntimeCoordinator.setManualOverride(enabled)
    }

    fun resetLearnedOffsets() {
        RuntimeCoordinator.resetLearnedOffsets()
    }

    fun resetAllStats() {
        RuntimeCoordinator.resetAllStats()
    }

    fun dismissError() {
        RuntimeCoordinator.clearError()
    }

    fun triggerManualTestTap() {
        val service = DinoAccessibilityService.instance
        if (service == null) {
            _manualFeedback.value = "AccessibilityService is not connected. Enable it in Settings first."
            return
        }
        val settings = controllerState.value.settings
        val started = service.dispatchManualTestTap(
            xFraction = settings.jumpTapXFraction,
            yFraction = settings.jumpTapYFraction
        ) { success ->
            _manualFeedback.value = if (success) {
                "Manual test tap completed via AccessibilityService."
            } else {
                "Gesture was cancelled or rate-limited by Android."
            }
        }
        if (!started) {
            _manualFeedback.value = "Could not queue gesture (rate limit or service busy)."
        }
    }
}
