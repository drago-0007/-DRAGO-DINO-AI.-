package com.dragodino.ai.control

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
