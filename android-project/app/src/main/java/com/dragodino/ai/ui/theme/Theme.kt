package com.dragodino.ai.ui.theme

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
