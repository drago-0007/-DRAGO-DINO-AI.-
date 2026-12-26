package com.dragodino.ai.core

import android.content.Context

class StatsRepository(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun load(): GameplayStats {
        val bestScoreRaw = prefs.getInt(KEY_BEST_SCORE, -1)
        return GameplayStats(
            sessionsCompleted = prefs.getInt(KEY_SESSIONS, 0).coerceAtLeast(0),
            totalJumps = prefs.getLong(KEY_JUMPS, 0L).coerceAtLeast(0L),
            totalDucks = prefs.getLong(KEY_DUCKS, 0L).coerceAtLeast(0L),
            consecutiveObstacleJumps = prefs.getLong(KEY_CONSECUTIVE_JUMPS, 0L).coerceAtLeast(0L),
            closeCallActions = prefs.getLong(KEY_CLOSE_CALLS, 0L).coerceAtLeast(0L),
            recordedGameOvers = prefs.getLong(KEY_GAME_OVERS, 0L).coerceAtLeast(0L),
            bestReadableScore = if (bestScoreRaw >= 0) bestScoreRaw else null,
            totalActiveMs = prefs.getLong(KEY_ACTIVE_MS, 0L).coerceAtLeast(0L),
            adaptiveSafetyOffsetMs = prefs.getFloat(KEY_ADAPTIVE_SAFETY_OFFSET, 0f).coerceIn(-25f, 45f),
            adaptiveLeadOffsetMs = prefs.getFloat(KEY_ADAPTIVE_LEAD_OFFSET, 0f).coerceIn(-20f, 40f),
            lastTuningNote = prefs.getString(
                KEY_LAST_TUNING_NOTE,
                "No adaptive adjustments yet. Run sessions in Adaptive AI mode to collect data."
            ) ?: "No adaptive adjustments yet."
        )
    }

    fun save(stats: GameplayStats) {
        prefs.edit()
            .putInt(KEY_SESSIONS, stats.sessionsCompleted)
            .putLong(KEY_JUMPS, stats.totalJumps)
            .putLong(KEY_DUCKS, stats.totalDucks)
            .putLong(KEY_CONSECUTIVE_JUMPS, stats.consecutiveObstacleJumps)
            .putLong(KEY_CLOSE_CALLS, stats.closeCallActions)
            .putLong(KEY_GAME_OVERS, stats.recordedGameOvers)
            .putInt(KEY_BEST_SCORE, stats.bestReadableScore ?: -1)
            .putLong(KEY_ACTIVE_MS, stats.totalActiveMs)
            .putFloat(KEY_ADAPTIVE_SAFETY_OFFSET, stats.adaptiveSafetyOffsetMs)
            .putFloat(KEY_ADAPTIVE_LEAD_OFFSET, stats.adaptiveLeadOffsetMs)
            .putString(KEY_LAST_TUNING_NOTE, stats.lastTuningNote)
            .apply()
    }

    fun clearAll() {
        prefs.edit().clear().apply()
    }

    companion object {
        private const val PREFS_NAME = "drago_dino_stats"
        private const val KEY_SESSIONS = "sessions"
        private const val KEY_JUMPS = "jumps"
        private const val KEY_DUCKS = "ducks"
        private const val KEY_CONSECUTIVE_JUMPS = "consecutive_jumps"
        private const val KEY_CLOSE_CALLS = "close_calls"
        private const val KEY_GAME_OVERS = "game_overs"
        private const val KEY_BEST_SCORE = "best_score"
        private const val KEY_ACTIVE_MS = "active_ms"
        private const val KEY_ADAPTIVE_SAFETY_OFFSET = "adaptive_safety_offset"
        private const val KEY_ADAPTIVE_LEAD_OFFSET = "adaptive_lead_offset"
        private const val KEY_LAST_TUNING_NOTE = "last_tuning_note"
    }
}
