package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dragodino.ai.core.EnginePhase

@Composable
fun ControlDeck(
    phase: EnginePhase,
    canStart: Boolean,
    onStart: () -> Unit,
    onPause: () -> Unit,
    onResume: () -> Unit,
    onStop: () -> Unit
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
                    EnginePhase.IDLE, EnginePhase.ERROR -> {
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
        }
    }
}
