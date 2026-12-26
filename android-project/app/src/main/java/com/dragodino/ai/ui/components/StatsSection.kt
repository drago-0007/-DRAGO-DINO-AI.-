package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dragodino.ai.core.GameplayStats
import java.util.Locale

@Composable
fun StatsSection(
    stats: GameplayStats,
    onResetLearned: () -> Unit,
    onResetAll: () -> Unit
) {
    val totalSec = (stats.totalActiveMs / 1000L).coerceAtLeast(0L)
    val duration = String.format(Locale.US, "%dm %02ds", totalSec / 60L, totalSec % 60L)

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Surface(
            shape = MaterialTheme.shapes.medium,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Local Gameplay Statistics", style = MaterialTheme.typography.titleMedium)
                StatLine("Completed Sessions", stats.sessionsCompleted.toString())
                StatLine("Total Active Time", duration)
                StatLine("Best Readable Score", stats.bestReadableScore?.toString() ?: "Unavailable")
                StatLine("Total Jumps Dispatched", stats.totalJumps.toString())
                StatLine("Total Ducks Dispatched", stats.totalDucks.toString())
                StatLine("Consecutive Obstacle Jumps", stats.consecutiveObstacleJumps.toString())
                StatLine("Close-Call Triggers", stats.closeCallActions.toString())
                StatLine("Recorded Game-Overs", stats.recordedGameOvers.toString())

                HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))

                Text("Rule-Based Adaptive Tuning", style = MaterialTheme.typography.titleMedium)
                StatLine("Adaptive Safety Offset", String.format(Locale.US, "%+.0f ms", stats.adaptiveSafetyOffsetMs))
                StatLine("Adaptive Lead Offset", String.format(Locale.US, "%+.0f ms", stats.adaptiveLeadOffsetMs))
                Text(
                    text = stats.lastTuningNote,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = "Stored strictly on this device. Uses bounded arithmetic rules (not machine learning).",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Row(
                    modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onResetLearned,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Reset Tuning")
                    }
                    OutlinedButton(
                        onClick = onResetAll,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Reset All")
                    }
                }
            }
        }
    }
}

@Composable
private fun StatLine(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            label,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(value, style = MaterialTheme.typography.labelMedium)
    }
}
