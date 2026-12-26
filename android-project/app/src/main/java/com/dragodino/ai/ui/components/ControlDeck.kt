package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dragodino.ai.core.EnginePhase

@Composable
fun ControlDeck(
    phase: EnginePhase,
    canStart: Boolean,
    manualOverrideActive: Boolean,
    onStart: () -> Unit,
    onPause: () -> Unit,
    onResume: () -> Unit,
    onStop: () -> Unit,
    onEmergencyStop: () -> Unit,
    onToggleManualOverride: (Boolean) -> Unit
) {
    Surface(
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Controller Status: ${phase.label}",
                style = MaterialTheme.typography.titleMedium
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                when (phase) {
                    EnginePhase.IDLE, EnginePhase.ERROR, EnginePhase.EMERGENCY_STOPPED -> {
                        Button(
                            onClick = onStart,
                            enabled = canStart,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Start")
                        }
                    }
                    EnginePhase.PAUSED -> {
                        Button(
                            onClick = onResume,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Resume")
                        }
                        OutlinedButton(
                            onClick = onStop,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Stop")
                        }
                    }
                    EnginePhase.RUNNING, EnginePhase.WAITING_FOR_CHROME -> {
                        Button(
                            onClick = onPause,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Pause")
                        }
                        OutlinedButton(
                            onClick = onStop,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Stop")
                        }
                    }
                    EnginePhase.REQUESTING_CONSENT, EnginePhase.STOPPING -> {
                        OutlinedButton(
                            onClick = onStop,
                            enabled = false,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(phase.label)
                        }
                    }
                }
            }

            if (phase == EnginePhase.RUNNING || phase == EnginePhase.PAUSED || phase == EnginePhase.WAITING_FOR_CHROME) {
                Button(
                    onClick = onEmergencyStop,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.error,
                        contentColor = MaterialTheme.colorScheme.onError
                    ),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Emergency Stop")
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Manual Override", style = MaterialTheme.typography.bodyMedium)
                    Text(
                        "Keep vision running while blocking automatic taps.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(
                    checked = manualOverrideActive,
                    onCheckedChange = onToggleManualOverride
                )
            }
        }
    }
}
