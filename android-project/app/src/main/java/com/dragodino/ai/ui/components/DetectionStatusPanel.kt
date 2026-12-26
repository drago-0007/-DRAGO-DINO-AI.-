package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dragodino.ai.core.ControllerUiSnapshot

@Composable
fun DetectionStatusPanel(state: ControllerUiSnapshot) {
    val det = state.detection

    Surface(
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("Detection & Score", style = MaterialTheme.typography.titleMedium)

            StatusRow("Current Score", state.lastScore?.toString() ?: "Unavailable")
            StatusRow("Theme Polarity", det?.polarity?.label ?: "—")
            StatusRow("Dino Posture", det?.dinoPosture?.label ?: "—")
            StatusRow("Ground Baseline", det?.groundY?.let { "$it px" } ?: "Not locked")
            StatusRow("Nearest Obstacle", det?.nearestObstacle?.kind?.label ?: "None")
            StatusRow(
                "Obstacle Distance",
                det?.nearestObstacle?.let { "${it.distanceFromDinoPx} px" } ?: "—"
            )
            StatusRow(
                "Estimated Speed",
                det?.let { "${it.estimatedSpeedPxPerSec.toInt()} px/s" } ?: "—"
            )
            StatusRow(
                "Time to Impact",
                det?.timeToImpactMs?.let { "${it.toInt()} ms" } ?: "—"
            )
            StatusRow("Planned Action", det?.plannedAction?.label ?: "—")

            HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))

            StatusRow(
                "Processing Time",
                if (state.lastProcessTimeMs > 0f) String.format(java.util.Locale.US, "%.1f ms / frame", state.lastProcessTimeMs) else "—"
            )
            StatusRow(
                "Capture Rate",
                if (state.effectiveFps > 0f) String.format(java.util.Locale.US, "%.1f FPS", state.effectiveFps) else "—"
            )
            StatusRow(
                "Capture Resolution",
                if (state.captureWidth > 0) "${state.captureWidth} x ${state.captureHeight}" else "Inactive"
            )
            StatusRow(
                "Battery Saver",
                if (state.powerSaveActive) "Active (FPS capped at 14)" else "Off"
            )
            StatusRow(
                "Dispatched Gestures",
                "${state.totalDispatchedJumps} jump / ${state.totalDispatchedDucks} duck"
            )

            if (det != null) {
                Text(
                    text = det.statusNote,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 4.dp)
                )
            }
        }
    }
}

@Composable
private fun StatusRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium
        )
    }
}
