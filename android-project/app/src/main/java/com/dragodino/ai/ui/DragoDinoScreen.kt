package com.dragodino.ai.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dragodino.ai.ui.components.CalibrationSheet
import com.dragodino.ai.ui.components.ControlDeck
import com.dragodino.ai.ui.components.DetectionStatusPanel
import com.dragodino.ai.ui.components.LimitationsNotice
import com.dragodino.ai.ui.components.ManualFallbackPad
import com.dragodino.ai.ui.components.PermissionsSection

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DragoDinoScreen(
    viewModel: MainViewModel,
    onRequestStartCapture: () -> Unit,
    onPauseCapture: () -> Unit,
    onResumeCapture: () -> Unit,
    onStopCapture: () -> Unit,
    onOpenAccessibilitySettings: () -> Unit,
    onRequestNotificationPermission: () -> Unit,
    onOpenChrome: () -> Unit
) {
    val state by viewModel.controllerState.collectAsStateWithLifecycle()
    val perms by viewModel.permissions.collectAsStateWithLifecycle()
    val manualFeedback by viewModel.manualFeedback.collectAsStateWithLifecycle()
    var showCalibration by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("DRAGO DINO AI", style = MaterialTheme.typography.headlineSmall) },
                actions = {
                    TextButton(onClick = { showCalibration = true }) {
                        Text("Tune")
                    }
                }
            )
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                Text(
                    text = "Local on-device controller for Google Chrome chrome://dino. Zero cloud APIs.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            if (state.lastError != null) {
                item {
                    Surface(
                        color = MaterialTheme.colorScheme.error.copy(alpha = 0.08f),
                        shape = MaterialTheme.shapes.medium,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = state.lastError!!.code,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.error
                            )
                            Text(
                                text = state.lastError!!.message,
                                style = MaterialTheme.typography.bodySmall
                            )
                            TextButton(onClick = viewModel::dismissError) {
                                Text("Dismiss")
                            }
                        }
                    }
                }
            }

            if (state.warningMessage != null) {
                item {
                    Surface(
                        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f),
                        shape = MaterialTheme.shapes.medium,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = state.warningMessage!!,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                }
            }

            item {
                ControlDeck(
                    phase = state.phase,
                    canStart = perms.accessibilityEnabled,
                    onStart = onRequestStartCapture,
                    onPause = onPauseCapture,
                    onResume = onResumeCapture,
                    onStop = onStopCapture
                )
            }

            item {
                OutlinedButton(
                    onClick = onOpenChrome,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Open Google Chrome (navigate to chrome://dino)")
                }
            }

            item {
                DetectionStatusPanel(state = state)
            }

            item {
                PermissionsSection(
                    accessibilityEnabled = perms.accessibilityEnabled,
                    notificationsGranted = perms.notificationsGranted,
                    chromeInForeground = state.chromeInForeground,
                    onOpenAccessibilitySettings = onOpenAccessibilitySettings,
                    onRequestNotificationPermission = onRequestNotificationPermission
                )
            }

            item {
                ManualFallbackPad(
                    feedback = manualFeedback,
                    onTestTap = viewModel::triggerManualTestTap
                )
            }

            item {
                LimitationsNotice()
            }
        }
    }

    if (showCalibration) {
        CalibrationSheet(
            settings = state.settings,
            onDismiss = { showCalibration = false },
            onUpdate = viewModel::updateSettings
        )
    }
}
