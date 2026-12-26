package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dragodino.ai.core.BotMode
import com.dragodino.ai.core.ControllerSettings
import com.dragodino.ai.core.GameplayStats

@Composable
fun BotModeSection(
    selectedMode: BotMode,
    settings: ControllerSettings,
    stats: GameplayStats,
    onSelectMode: (BotMode) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Bot Operating Modes", style = MaterialTheme.typography.titleMedium)
        Text(
            text = "Each mode updates live timing thresholds, capture FPS, contrast sensitivity, and confidence gating.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        BotMode.entries.forEach { mode ->
            val selected = mode == selectedMode
            val p = if (mode == BotMode.CUSTOM) null else mode.profile
            Surface(
                shape = MaterialTheme.shapes.medium,
                border = BorderStroke(
                    width = if (selected) 2.dp else 1.dp,
                    color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSelectMode(mode) }
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    RadioButton(
                        selected = selected,
                        onClick = { onSelectMode(mode) }
                    )
                    Column(
                        modifier = Modifier.padding(start = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(mode.displayName, style = MaterialTheme.typography.titleMedium)
                        Text(
                            mode.shortDescription,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        val summaryText = if (p != null) {
                            "Safety ${p.safetyMarginMs.toInt()} ms · Lead ${p.jumpLeadBaseMs.toInt()} ms · ${p.targetFps} FPS · Delta ${p.foregroundDeltaThreshold} · Conf ${(p.minDetectionConfidence * 100).toInt()}%"
                        } else {
                            "Current: Safety ${settings.safetyMarginMs.toInt()} ms · Lead ${settings.jumpLeadBaseMs.toInt()} ms · ${settings.targetFps} FPS · Conf ${(settings.minDetectionConfidence * 100).toInt()}%"
                        }
                        Text(
                            summaryText,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                        if (mode == BotMode.ADAPTIVE) {
                            Text(
                                "Active adaptive offsets: safety ${stats.adaptiveSafetyOffsetMs.toInt()} ms, lead ${stats.adaptiveLeadOffsetMs.toInt()} ms (rule-based, not ML).",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }
}
