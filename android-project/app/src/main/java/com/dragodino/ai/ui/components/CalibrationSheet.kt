package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dragodino.ai.core.BotMode
import com.dragodino.ai.core.ControllerSettings
import com.dragodino.ai.core.DuckStrategy

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CalibrationSheet(
    settings: ControllerSettings,
    onDismiss: () -> Unit,
    onUpdate: ((ControllerSettings) -> ControllerSettings) -> Unit
) {
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            CalibrationContent(settings = settings, onUpdate = onUpdate)
        }
    }
}

@Composable
fun CalibrationControlsCard(
    settings: ControllerSettings,
    onUpdate: ((ControllerSettings) -> ControllerSettings) -> Unit
) {
    Surface(
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            CalibrationContent(settings = settings, onUpdate = onUpdate)
        }
    }
}

@Composable
private fun CalibrationContent(
    settings: ControllerSettings,
    onUpdate: ((ControllerSettings) -> ControllerSettings) -> Unit
) {
    Text("Calibration & Sensitivity", style = MaterialTheme.typography.titleMedium)

    CalibrationSlider(
        label = "Safety Margin",
        valueText = "${settings.safetyMarginMs.toInt()} ms",
        value = settings.safetyMarginMs,
        range = 10f..160f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, safetyMarginMs = v) } }
    )

    CalibrationSlider(
        label = "Estimated Gesture Latency",
        valueText = "${settings.estimatedGestureLatencyMs.toInt()} ms",
        value = settings.estimatedGestureLatencyMs,
        range = 20f..120f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, estimatedGestureLatencyMs = v) } }
    )

    CalibrationSlider(
        label = "Contrast Sensitivity Delta",
        valueText = "${settings.foregroundDeltaThreshold}",
        value = settings.foregroundDeltaThreshold.toFloat(),
        range = 28f..90f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, foregroundDeltaThreshold = v.toInt()) } }
    )

    CalibrationSlider(
        label = "Minimum Detection Confidence",
        valueText = "${(settings.minDetectionConfidence * 100).toInt()}%",
        value = settings.minDetectionConfidence,
        range = 0.25f..0.90f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, minDetectionConfidence = v) } }
    )

    CalibrationSlider(
        label = "Target Capture Rate",
        valueText = "${settings.targetFps} FPS",
        value = settings.targetFps.toFloat(),
        range = 10f..30f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, targetFps = v.toInt()) } }
    )

    CalibrationSlider(
        label = "ROI Top Boundary",
        valueText = "${(settings.roiTopFraction * 100).toInt()}%",
        value = settings.roiTopFraction,
        range = 0.05f..0.42f,
        onChange = { v ->
            onUpdate {
                val safeTop = v.coerceAtMost(it.roiBottomFraction - 0.16f)
                it.copy(roiTopFraction = safeTop)
            }
        }
    )

    CalibrationSlider(
        label = "ROI Bottom Boundary",
        valueText = "${(settings.roiBottomFraction * 100).toInt()}%",
        value = settings.roiBottomFraction,
        range = 0.45f..0.88f,
        onChange = { v ->
            onUpdate {
                val safeBottom = v.coerceAtLeast(it.roiTopFraction + 0.16f)
                it.copy(roiBottomFraction = safeBottom)
            }
        }
    )

    Text("Mid-height Bird Handling", style = MaterialTheme.typography.titleMedium)
    DuckStrategy.entries.forEach { strategy ->
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            RadioButton(
                selected = settings.duckStrategy == strategy,
                onClick = { onUpdate { it.copy(duckStrategy = strategy) } }
            )
            Column {
                Text(strategy.label, style = MaterialTheme.typography.bodyMedium)
                Text(
                    strategy.note,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

@Composable
private fun CalibrationSlider(
    label: String,
    valueText: String,
    value: Float,
    range: ClosedFloatingPointRange<Float>,
    onChange: (Float) -> Unit
) {
    Column {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(label, style = MaterialTheme.typography.bodySmall)
            Text(valueText, style = MaterialTheme.typography.labelMedium)
        }
        Slider(value = value, valueRange = range, onValueChange = onChange)
    }
}
