package com.dragodino.ai.core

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
