package com.dragodino.ai.control

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import com.dragodino.ai.core.ErrorReporter
import com.dragodino.ai.core.RuntimeCoordinator

class DinoAccessibilityService : AccessibilityService() {

    private var dispatcher: GestureDispatcher? = null

    @Volatile
    private var emergencyHalted: Boolean = false

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        emergencyHalted = false
        dispatcher = GestureDispatcher(this)
        RuntimeCoordinator.setAccessibilityConnected(true)
        ErrorReporter.logInfo(TAG, "AccessibilityService connected (Chrome-only gesture guard).")
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            val pkg = event.packageName?.toString()
            // Window content is never read (canRetrieveWindowContent=false). Only the foreground
            // package name is checked so control pauses immediately when leaving Chrome.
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

    fun dispatchEmergencyHalt() {
        emergencyHalted = true
        ErrorReporter.logWarn(TAG, "Emergency halt activated; automatic gestures blocked.")
    }

    fun clearEmergencyHalt() {
        emergencyHalted = false
    }

    fun dispatchTapJump(xFraction: Float, yFraction: Float): Boolean {
        val state = RuntimeCoordinator.state.value
        if (emergencyHalted || state.emergencyStopped) {
            return false
        }
        if (state.settings.manualOverrideActive || !state.chromeInForeground) {
            return false
        }
        return dispatcher?.dispatchTap(xFraction, yFraction) ?: false
    }

    fun dispatchHoldDuck(): Boolean {
        val state = RuntimeCoordinator.state.value
        if (emergencyHalted || state.emergencyStopped || state.settings.manualOverrideActive || !state.chromeInForeground) {
            return false
        }
        return dispatcher?.dispatchHoldDuck() ?: false
    }

    /**
     * Manual fallback test gesture triggered explicitly by the user.
     */
    fun dispatchManualTestTap(xFraction: Float, yFraction: Float, onResult: (Boolean) -> Unit): Boolean {
        emergencyHalted = false
        return dispatcher?.dispatchTap(xFraction, yFraction, onFinished = onResult) ?: false
    }

    companion object {
        private const val TAG = "DinoAccessibilityService"

        @Volatile
        var instance: DinoAccessibilityService? = null
            private set
    }
}
