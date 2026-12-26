package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun LimitationsNotice() {
    Surface(
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text("About & Privacy", style = MaterialTheme.typography.titleMedium)
            Bullet("DRAGO DINO AI controls the original Google Chrome chrome://dino game. No clone is bundled.")
            Bullet("Strictly local on-device processing. Zero INTERNET permission, zero ads, zero cloud APIs.")
            Bullet("Accessibility window text reading is disabled (canRetrieveWindowContent=false).")

            HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))

            Text("Known Android 14–16 & Chrome Limits", style = MaterialTheme.typography.titleMedium)
            Bullet("MediaProjection consent tokens are single-use on Android 14+. Each session requires fresh user approval.")
            Bullet("Android 15/16 may invoke foreground-service timeouts; the service shuts down cleanly and asks you to restart.")
            Bullet("Vanilla Chrome Android chrome://dino does not map a native touch gesture to duck; only jump taps are guaranteed.")
            Bullet("AccessibilityService dispatchGesture() adds ~35–100 ms system dispatch latency depending on device load.")
            Bullet("Real-device calibration is required for ROI bounds, sensitivity, and tap anchors across screen sizes.")
        }
    }
}

@Composable
private fun Bullet(text: String) {
    Text(
        text = "• $text",
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}
