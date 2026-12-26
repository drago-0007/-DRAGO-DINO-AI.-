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
        fontSize = 22.sp,
        lineHeight = 28.sp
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
    summary: 'ViewModel exposing RuntimeCoordinator StateFlow, permission checks, calibration updates, and manual fallback gestures.',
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

    fun updateSettings(transform: (ControllerSettings) -> ControllerSettings) {
        RuntimeCoordinator.updateSettings(transform)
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
    summary: 'Primary scrollable Jetpack Compose dashboard combining controls, live CV telemetry, permissions, manual fallback, and honest limitations.',
    content: `package com.dragodino.ai.ui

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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/ControlDeck.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Explicit Start, Pause, Resume, and Stop buttons mapped strictly to EnginePhase.',
    content: `package com.dragodino.ai.ui.components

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
                text = "Controller Status: \${phase.label}",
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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/ui/components/DetectionStatusPanel.kt',
    language: 'kotlin',
    category: 'Jetpack Compose UI',
    summary: 'Displays live obstacle class, distance, TTI, polarity, dino posture, frame latency, FPS, and score when available.',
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
            StatusRow("Ground Baseline", det?.groundY?.let { "\$it px" } ?: "Not locked")
            StatusRow("Nearest Obstacle", det?.nearestObstacle?.kind?.label ?: "None")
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
                if (state.captureWidth > 0) "\${state.captureWidth} x \${state.captureHeight}" else "Inactive"
            )
            StatusRow(
                "Battery Saver",
                if (state.powerSaveActive) "Active (FPS capped at 14)" else "Off"
            )
            StatusRow(
                "Dispatched Gestures",
                "\${state.totalDispatchedJumps} jump / \${state.totalDispatchedDucks} duck"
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
    summary: 'ModalBottomSheet letting users tune safety margin, latency compensation, ROI crop, target FPS, and duck strategy.',
    content: `package com.dragodino.ai.ui.components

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
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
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
            Text("Vision & Timing Calibration", style = MaterialTheme.typography.titleMedium)

            CalibrationSlider(
                label = "Safety Margin",
                valueText = "\${settings.safetyMarginMs.toInt()} ms",
                value = settings.safetyMarginMs,
                range = 10f..160f,
                onChange = { v -> onUpdate { it.copy(safetyMarginMs = v) } }
            )

            CalibrationSlider(
                label = "Estimated Gesture Latency",
                valueText = "\${settings.estimatedGestureLatencyMs.toInt()} ms",
                value = settings.estimatedGestureLatencyMs,
                range = 20f..120f,
                onChange = { v -> onUpdate { it.copy(estimatedGestureLatencyMs = v) } }
            )

            CalibrationSlider(
                label = "Target Capture Rate",
                valueText = "\${settings.targetFps} FPS",
                value = settings.targetFps.toFloat(),
                range = 10f..30f,
                onChange = { v -> onUpdate { it.copy(targetFps = v.toInt()) } }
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
    summary: 'Transparent in-app notice documenting real Android 14/15 restrictions and Chrome mobile ducking limits.',
    content: `package com.dragodino.ai.ui.components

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
        text = "• \$text",
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}
`,
  },
];
