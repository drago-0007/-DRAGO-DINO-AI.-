import { ProjectFile } from './types';

export const COMPOSE_UI_FILES: ProjectFile[] = [
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/theme/Color.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Calm, high-contrast Material 3 palette inspired by technical developer tooling.',
    content: `package com.dragodino.ai.ui.theme

import androidx.compose.ui.graphics.Color

val TealPrimary = Color(0xFF0F766E)
val TealOnPrimary = Color(0xFFFFFFFF)
val TealContainer = Color(0xFFCCFBF1)
val TealOnContainer = Color(0xFF134E4A)

val SlateSurfaceLight = Color(0xFFF8FAFC)
val SlateCardLight = Color(0xFFFFFFFF)
val SlateBorderLight = Color(0xFFE2E8F0)
val SlateTextLight = Color(0xFF0F172A)
val SlateMutedLight = Color(0xFF475569)

val SlateSurfaceDark = Color(0xFF0B1120)
val SlateCardDark = Color(0xFF111827)
val SlateBorderDark = Color(0xFF1E293B)
val SlateTextDark = Color(0xFFF1F5F9)
val SlateMutedDark = Color(0xFF94A3B8)

val AmberWarn = Color(0xFFB45309)
val CrimsonError = Color(0xFFB91C1C)
val EmeraldNominal = Color(0xFF15803D)
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/theme/Type.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Typography hierarchy using crisp sans-serif titles and tabular monospace numbers.',
    content: `package com.dragodino.ai.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val DragoTypography = Typography(
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 21.sp,
        lineHeight = 27.sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        lineHeight = 22.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 18.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp
    )
)
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/theme/Theme.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Material 3 light and dark theme wrapper.',
    content: `package com.dragodino.ai.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val LightColors = lightColorScheme(
    primary = TealPrimary,
    onPrimary = TealOnPrimary,
    primaryContainer = TealContainer,
    onPrimaryContainer = TealOnContainer,
    background = SlateSurfaceLight,
    surface = SlateCardLight,
    outlineVariant = SlateBorderLight,
    onBackground = SlateTextLight,
    onSurface = SlateTextLight,
    onSurfaceVariant = SlateMutedLight,
    error = CrimsonError
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF2DD4BF),
    onPrimary = Color(0xFF042F2E),
    primaryContainer = Color(0xFF115E59),
    onPrimaryContainer = Color(0xFFCCFBF1),
    background = SlateSurfaceDark,
    surface = SlateCardDark,
    outlineVariant = SlateBorderDark,
    onBackground = SlateTextDark,
    onSurface = SlateTextDark,
    onSurfaceVariant = SlateMutedDark,
    error = Color(0xFFF87171)
)

@Composable
fun DragoDinoTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = DragoTypography,
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/MainViewModel.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'ViewModel exposing RuntimeCoordinator StateFlow, bot modes, manual override, stats reset, permissions, and manual fallback gestures.',
    content: `package com.dragodino.ai.ui

import android.Manifest
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.view.accessibility.AccessibilityManager
import androidx.core.content.ContextCompat
import androidx.lifecycle.ViewModel
import com.dragodino.ai.control.DinoAccessibilityService
import com.dragodino.ai.core.BotMode
import com.dragodino.ai.core.ControllerSettings
import com.dragodino.ai.core.ControllerUiSnapshot
import com.dragodino.ai.core.RuntimeCoordinator
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class PermissionSnapshot(
    val accessibilityEnabled: Boolean = false,
    val notificationsGranted: Boolean = true
)

class MainViewModel : ViewModel() {

    val controllerState: StateFlow<ControllerUiSnapshot> = RuntimeCoordinator.state

    private val _permissions = MutableStateFlow(PermissionSnapshot())
    val permissions: StateFlow<PermissionSnapshot> = _permissions.asStateFlow()

    private val _manualFeedback = MutableStateFlow<String?>(null)
    val manualFeedback: StateFlow<String?> = _manualFeedback.asStateFlow()

    fun refreshPermissions(context: Context) {
        val acc = isAccessibilityEnabled(context)
        val notif = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        _permissions.value = PermissionSnapshot(
            accessibilityEnabled = acc,
            notificationsGranted = notif
        )
    }

    fun isAccessibilityEnabled(context: Context): Boolean {
        if (DinoAccessibilityService.instance != null) return true
        val am = context.getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager
            ?: return false
        val enabled = am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_GENERIC)
        return enabled.any {
            it.resolveInfo?.serviceInfo?.packageName == context.packageName
        }
    }

    fun selectBotMode(mode: BotMode) {
        RuntimeCoordinator.selectBotMode(mode)
    }

    fun updateSettings(transform: (ControllerSettings) -> ControllerSettings) {
        RuntimeCoordinator.updateSettings(transform)
    }

    fun setManualOverride(enabled: Boolean) {
        RuntimeCoordinator.setManualOverride(enabled)
    }

    fun resetLearnedOffsets() {
        RuntimeCoordinator.resetLearnedOffsets()
    }

    fun resetAllStats() {
        RuntimeCoordinator.resetAllStats()
    }

    fun dismissError() {
        RuntimeCoordinator.clearError()
    }

    fun triggerManualTestTap() {
        val service = DinoAccessibilityService.instance
        if (service == null) {
            _manualFeedback.value = "AccessibilityService is not connected. Enable it in Settings first."
            return
        }
        val settings = controllerState.value.settings
        val started = service.dispatchManualTestTap(
            xFraction = settings.jumpTapXFraction,
            yFraction = settings.jumpTapYFraction
        ) { success ->
            _manualFeedback.value = if (success) {
                "Manual test tap completed via AccessibilityService."
            } else {
                "Gesture was cancelled or rate-limited by Android."
            }
        }
        if (!started) {
            _manualFeedback.value = "Could not queue gesture (rate limit or service busy)."
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/DragoDinoScreen.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Responsive 4-tab Jetpack Compose shell covering Dashboard, Modes, Stats, and Setup/Permissions/About.',
    content: `package com.dragodino.ai.ui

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
                            text = "Mode: \${state.settings.botMode.displayName} · Local only",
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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/ControlDeck.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Start, Pause, Resume, Stop, Emergency Stop, and Manual Override controls mapped to EnginePhase.',
    content: `package com.dragodino.ai.ui.components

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
                text = "Controller Status: \${phase.label}",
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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/DetectionStatusPanel.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Displays live obstacle class, distance, TTI, real confidence percentage, consecutive spacing, speed, action, jump count, score, and session duration.',
    content: `package com.dragodino.ai.ui.components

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
import java.util.Locale

@Composable
fun DetectionStatusPanel(state: ControllerUiSnapshot) {
    val det = state.detection
    val durationSec = (state.sessionDurationMs / 1000L).coerceAtLeast(0L)
    val durationFormatted = String.format(Locale.US, "%02d:%02d", durationSec / 60L, durationSec % 60L)

    Surface(
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("Live Detection & Telemetry", style = MaterialTheme.typography.titleMedium)

            StatusRow("Bot Mode", state.settings.botMode.displayName)
            StatusRow("Session Duration", durationFormatted)
            StatusRow("Current Score", state.lastScore?.toString() ?: "Unavailable")
            StatusRow("Jump / Duck Count", "\${state.totalDispatchedJumps} / \${state.totalDispatchedDucks}")
            StatusRow(
                "Detection Confidence",
                det?.let { "\${(it.confidence * 100).toInt()}%" } ?: "—"
            )
            StatusRow("Theme Polarity", det?.polarity?.label ?: "—")
            StatusRow("Dino Posture", det?.dinoPosture?.label ?: "—")
            StatusRow("Ground Baseline", det?.groundY?.let { "\$it px" } ?: "Not locked")
            StatusRow("Nearest Obstacle", det?.nearestObstacle?.kind?.label ?: "None")
            StatusRow(
                "Consecutive Gap",
                if (det?.hasConsecutiveObstacle == true) "\${det.consecutiveGapPx ?: 0} px (tight)" else "Clear"
            )
            StatusRow(
                "Obstacle Distance",
                det?.nearestObstacle?.let { "\${it.distanceFromDinoPx} px" } ?: "—"
            )
            StatusRow(
                "Estimated Speed",
                det?.let { "\${it.estimatedSpeedPxPerSec.toInt()} px/s" } ?: "—"
            )
            StatusRow(
                "Time to Impact",
                det?.timeToImpactMs?.let { "\${it.toInt()} ms" } ?: "—"
            )
            StatusRow("Last Action", state.lastAction.label)

            HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))

            StatusRow(
                "Processing Time",
                if (state.lastProcessTimeMs > 0f) String.format(Locale.US, "%.1f ms / frame", state.lastProcessTimeMs) else "—"
            )
            StatusRow(
                "Capture Rate",
                if (state.effectiveFps > 0f) String.format(Locale.US, "%.1f FPS", state.effectiveFps) else "—"
            )
            StatusRow(
                "Capture Resolution",
                if (state.captureWidth > 0) "\${state.captureWidth} x \${state.captureHeight}" else "Inactive"
            )
            StatusRow(
                "Battery Saver",
                if (state.powerSaveActive) "Active (FPS capped at 14)" else "Off"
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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/BotModeSection.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Interactive selector for all 6 bot modes showing the exact underlying reaction, FPS, sensitivity, and confidence parameters.',
    content: `package com.dragodino.ai.ui.components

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
                            "Safety \${p.safetyMarginMs.toInt()} ms · Lead \${p.jumpLeadBaseMs.toInt()} ms · \${p.targetFps} FPS · Delta \${p.foregroundDeltaThreshold} · Conf \${(p.minDetectionConfidence * 100).toInt()}%"
                        } else {
                            "Current: Safety \${settings.safetyMarginMs.toInt()} ms · Lead \${settings.jumpLeadBaseMs.toInt()} ms · \${settings.targetFps} FPS · Conf \${(settings.minDetectionConfidence * 100).toInt()}%"
                        }
                        Text(
                            summaryText,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                        if (mode == BotMode.ADAPTIVE) {
                            Text(
                                "Active adaptive offsets: safety \${stats.adaptiveSafetyOffsetMs.toInt()} ms, lead \${stats.adaptiveLeadOffsetMs.toInt()} ms (rule-based, not ML).",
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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/StatsSection.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Local gameplay statistics and bounded adaptive rule tuner panel with reset buttons.',
    content: `package com.dragodino.ai.ui.components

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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/PermissionsSection.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Shows real Android permission status with direct actions to open Accessibility Settings and grant Notifications.',
    content: `package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun PermissionsSection(
    accessibilityEnabled: Boolean,
    notificationsGranted: Boolean,
    chromeInForeground: Boolean,
    onOpenAccessibilitySettings: () -> Unit,
    onRequestNotificationPermission: () -> Unit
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
            Text("Required Consent & Permissions", style = MaterialTheme.typography.titleMedium)

            PermissionItem(
                title = "Accessibility Service (Chrome only)",
                status = if (accessibilityEnabled) "Enabled" else "Required",
                actionLabel = if (accessibilityEnabled) "Manage" else "Open Settings",
                onAction = onOpenAccessibilitySettings
            )

            PermissionItem(
                title = "Foreground Notification Controls",
                status = if (notificationsGranted) "Granted" else "Recommended",
                actionLabel = if (notificationsGranted) "Granted" else "Allow",
                enabled = !notificationsGranted,
                onAction = onRequestNotificationPermission
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    "Google Chrome Foreground",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    if (chromeInForeground) "Detected" else "Not active",
                    style = MaterialTheme.typography.labelMedium
                )
            }
        }
    }
}

@Composable
private fun PermissionItem(
    title: String,
    status: String,
    actionLabel: String,
    enabled: Boolean = true,
    onAction: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyMedium)
            Text(
                status,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        OutlinedButton(onClick = onAction, enabled = enabled) {
            Text(actionLabel)
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/ManualFallbackPad.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Manual gesture fallback so users can verify AccessibilityService dispatch independently of computer vision.',
    content: `package com.dragodino.ai.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun ManualFallbackPad(
    feedback: String?,
    onTestTap: () -> Unit
) {
    Surface(
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("Manual Control Fallback", style = MaterialTheme.typography.titleMedium)
            Text(
                "Verify AccessibilityService tap injection manually before starting automatic monitoring.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            OutlinedButton(
                onClick = onTestTap,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Send Test Tap")
            }
            if (feedback != null) {
                Text(
                    text = feedback,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary
                )
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/CalibrationSheet.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Reusable calibration sliders (Timing, Sensitivity, Confidence, ROI, Duck Strategy) shared by both the Setup tab and quick-tune ModalBottomSheet.',
    content: `package com.dragodino.ai.ui.components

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
        valueText = "\${settings.safetyMarginMs.toInt()} ms",
        value = settings.safetyMarginMs,
        range = 10f..160f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, safetyMarginMs = v) } }
    )

    CalibrationSlider(
        label = "Estimated Gesture Latency",
        valueText = "\${settings.estimatedGestureLatencyMs.toInt()} ms",
        value = settings.estimatedGestureLatencyMs,
        range = 20f..120f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, estimatedGestureLatencyMs = v) } }
    )

    CalibrationSlider(
        label = "Contrast Sensitivity Delta",
        valueText = "\${settings.foregroundDeltaThreshold}",
        value = settings.foregroundDeltaThreshold.toFloat(),
        range = 28f..90f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, foregroundDeltaThreshold = v.toInt()) } }
    )

    CalibrationSlider(
        label = "Minimum Detection Confidence",
        valueText = "\${(settings.minDetectionConfidence * 100).toInt()}%",
        value = settings.minDetectionConfidence,
        range = 0.25f..0.90f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, minDetectionConfidence = v) } }
    )

    CalibrationSlider(
        label = "Target Capture Rate",
        valueText = "\${settings.targetFps} FPS",
        value = settings.targetFps.toFloat(),
        range = 10f..30f,
        onChange = { v -> onUpdate { it.copy(botMode = BotMode.CUSTOM, targetFps = v.toInt()) } }
    )

    CalibrationSlider(
        label = "ROI Top Boundary",
        valueText = "\${(settings.roiTopFraction * 100).toInt()}%",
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
        valueText = "\${(settings.roiBottomFraction * 100).toInt()}%",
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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/LimitationsNotice.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Transparent About, Privacy & Security, and Android 14/15/16 compatibility notice.',
    content: `package com.dragodino.ai.ui.components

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
        text = "• \$text",
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}
`,
  },
];

