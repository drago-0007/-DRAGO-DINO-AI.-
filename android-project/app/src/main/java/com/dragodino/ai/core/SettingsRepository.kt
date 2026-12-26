package com.dragodino.ai.core

import android.content.Context

class SettingsRepository(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun load(): ControllerSettings {
        val duckName = prefs.getString(KEY_DUCK_STRATEGY, DuckStrategy.SKIP_UNSUPPORTED_TOUCH.name)
        val duckStrategy = runCatching { DuckStrategy.valueOf(duckName ?: "") }
            .getOrDefault(DuckStrategy.SKIP_UNSUPPORTED_TOUCH)

        val roiTop = prefs.getFloat(KEY_ROI_TOP, 0.16f).coerceIn(0.05f, 0.45f)
        val roiBottom = prefs.getFloat(KEY_ROI_BOTTOM, 0.62f).coerceIn(roiTop + 0.16f, 0.90f)

        return ControllerSettings(
            safetyMarginMs = prefs.getFloat(KEY_SAFETY_MARGIN_MS, 55f).coerceIn(10f, 180f),
            estimatedGestureLatencyMs = prefs.getFloat(KEY_GESTURE_LATENCY_MS, 45f).coerceIn(15f, 140f),
            targetFps = prefs.getInt(KEY_TARGET_FPS, 24).coerceIn(10, 30),
            jumpTapXFraction = prefs.getFloat(KEY_TAP_X, 0.78f).coerceIn(0.15f, 0.92f),
            jumpTapYFraction = prefs.getFloat(KEY_TAP_Y, 0.56f).coerceIn(0.20f, 0.85f),
            duckStrategy = duckStrategy,
            roiTopFraction = roiTop,
            roiBottomFraction = roiBottom,
            maxJumpCooldownMs = prefs.getLong(KEY_COOLDOWN_MS, 220L).coerceIn(120L, 480L)
        )
    }

    fun save(settings: ControllerSettings) {
        prefs.edit()
            .putFloat(KEY_SAFETY_MARGIN_MS, settings.safetyMarginMs)
            .putFloat(KEY_GESTURE_LATENCY_MS, settings.estimatedGestureLatencyMs)
            .putInt(KEY_TARGET_FPS, settings.targetFps)
            .putFloat(KEY_TAP_X, settings.jumpTapXFraction)
            .putFloat(KEY_TAP_Y, settings.jumpTapYFraction)
            .putString(KEY_DUCK_STRATEGY, settings.duckStrategy.name)
            .putFloat(KEY_ROI_TOP, settings.roiTopFraction)
            .putFloat(KEY_ROI_BOTTOM, settings.roiBottomFraction)
            .putLong(KEY_COOLDOWN_MS, settings.maxJumpCooldownMs)
            .apply()
    }

    companion object {
        private const val PREFS_NAME = "drago_dino_settings"
        private const val KEY_SAFETY_MARGIN_MS = "safety_margin_ms"
        private const val KEY_GESTURE_LATENCY_MS = "gesture_latency_ms"
        private const val KEY_TARGET_FPS = "target_fps"
        private const val KEY_TAP_X = "tap_x"
        private const val KEY_TAP_Y = "tap_y"
        private const val KEY_DUCK_STRATEGY = "duck_strategy"
        private const val KEY_ROI_TOP = "roi_top"
        private const val KEY_ROI_BOTTOM = "roi_bottom"
        private const val KEY_COOLDOWN_MS = "cooldown_ms"
    }
}
