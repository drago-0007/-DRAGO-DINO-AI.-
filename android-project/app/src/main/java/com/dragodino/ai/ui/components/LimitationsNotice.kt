package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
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
            Text("Known Android & Chrome Limits", style = MaterialTheme.typography.titleMedium)
            Bullet("MediaProjection consent tokens are single-use on Android 14+. Each new session requires fresh user approval.")
            Bullet("Vanilla Chrome Android chrome://dino does not map a native touch gesture to duck; only jump taps are guaranteed.")
            Bullet("AccessibilityService dispatchGesture() has ~35–100 ms system dispatch latency that increases at high game speeds.")
            Bullet("Real-device verification is required: ROI bounds and tap anchors vary across display sizes, notches, and Chrome toolbars.")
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
