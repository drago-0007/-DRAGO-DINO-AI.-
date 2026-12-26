package com.dragodino.ai.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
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
import com.dragodino.ai.ui.components.BotModeSection
import com.dragodino.ai.ui.components.CalibrationControlsCard
import com.dragodino.ai.ui.components.CalibrationSheet
import com.dragodino.ai.ui.components.ControlDeck
import com.dragodino.ai.ui.components.DetectionStatusPanel
import com.dragodino.ai.ui.components.LimitationsNotice
import com.dragodino.ai.ui.components.ManualFallbackPad
import com.dragodino.ai.ui.components.PermissionsSection
import com.dragodino.ai.ui.components.StatsSection

private enum class HomeTab(val label: String) {
    DASHBOARD("Dashboard"),
    MODES("Modes"),
    STATS("Stats"),
    SETUP("Setup")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DragoDinoScreen(
    viewModel: MainViewModel,
    onRequestStartCapture: () -> Unit,
    onPauseCapture: () -> Unit,
    onResumeCapture: () -> Unit,
    onStopCapture: () -> Unit,
    onEmergencyStop: () -> Unit,
    onOpenAccessibilitySettings: () -> Unit,
    onRequestNotificationPermission: () -> Unit,
    onOpenChrome: () -> Unit
) {
    val state by viewModel.controllerState.collectAsStateWithLifecycle()
    val perms by viewModel.permissions.collectAsStateWithLifecycle()
    val manualFeedback by viewModel.manualFeedback.collectAsStateWithLifecycle()
    var activeTab by remember { mutableStateOf(HomeTab.DASHBOARD) }
    var showCalibration by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("DRAGO DINO AI", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            text = "Mode: ${state.settings.botMode.displayName} · Local only",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                actions = {
                    TextButton(onClick = { showCalibration = true }) {
                        Text("Tune")
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = activeTab == HomeTab.DASHBOARD,
                    onClick = { activeTab = HomeTab.DASHBOARD },
                    icon = { Icon(Icons.Outlined.Dashboard, contentDescription = null) },
                    label = { Text(HomeTab.DASHBOARD.label) }
                )
                NavigationBarItem(
                    selected = activeTab == HomeTab.MODES,
                    onClick = { activeTab = HomeTab.MODES },
                    icon = { Icon(Icons.Outlined.Tune, contentDescription = null) },
                    label = { Text(HomeTab.MODES.label) }
                )
                NavigationBarItem(
                    selected = activeTab == HomeTab.STATS,
                    onClick = { activeTab = HomeTab.STATS },
                    icon = { Icon(Icons.Outlined.BarChart, contentDescription = null) },
                    label = { Text(HomeTab.STATS.label) }
                )
                NavigationBarItem(
                    selected = activeTab == HomeTab.SETUP,
                    onClick = { activeTab = HomeTab.SETUP },
                    icon = { Icon(Icons.Outlined.Settings, contentDescription = null) },
                    label = { Text(HomeTab.SETUP.label) }
                )
            }
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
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

            when (activeTab) {
                HomeTab.DASHBOARD -> {
                    item {
                        ControlDeck(
                            phase = state.phase,
                            canStart = perms.accessibilityEnabled,
                            manualOverrideActive = state.settings.manualOverrideActive,
                            onStart = onRequestStartCapture,
                            onPause = onPauseCapture,
                            onResume = onResumeCapture,
                            onStop = onStopCapture,
                            onEmergencyStop = onEmergencyStop,
                            onToggleManualOverride = viewModel::setManualOverride
                        )
                    }

                    item {
                        OutlinedButton(
                            onClick = onOpenChrome,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Open Google Chrome (chrome://dino)")
                        }
                    }

                    item {
                        DetectionStatusPanel(state = state)
                    }

                    item {
                        ManualFallbackPad(
                            feedback = manualFeedback,
                            onTestTap = viewModel::triggerManualTestTap
                        )
                    }
                }

                HomeTab.MODES -> {
                    item {
                        BotModeSection(
                            selectedMode = state.settings.botMode,
                            settings = state.settings,
                            stats = state.stats,
                            onSelectMode = viewModel::selectBotMode
                        )
                    }
                }

                HomeTab.STATS -> {
                    item {
                        StatsSection(
                            stats = state.stats,
                            onResetLearned = viewModel::resetLearnedOffsets,
                            onResetAll = viewModel::resetAllStats
                        )
                    }
                }

                HomeTab.SETUP -> {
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
                        CalibrationControlsCard(
                            settings = state.settings,
                            onUpdate = viewModel::updateSettings
                        )
                    }

                    item {
                        LimitationsNotice()
                    }
                }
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
