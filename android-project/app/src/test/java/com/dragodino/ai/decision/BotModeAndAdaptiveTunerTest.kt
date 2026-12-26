package com.dragodino.ai.decision

import com.dragodino.ai.core.BotMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BotModeAndAdaptiveTunerTest {

    @Test
    fun presetModesDefineProgressivelyFasterProfiles() {
        assertTrue(BotMode.BEGINNER.profile.safetyMarginMs > BotMode.NORMAL.profile.safetyMarginMs)
        assertTrue(BotMode.NORMAL.profile.safetyMarginMs > BotMode.ADVANCED.profile.safetyMarginMs)
        assertTrue(BotMode.ADVANCED.profile.safetyMarginMs > BotMode.EXPERT.profile.safetyMarginMs)
        assertTrue(BotMode.EXPERT.profile.targetFps > BotMode.BEGINNER.profile.targetFps)
        assertTrue(BotMode.BEGINNER.profile.minJumpCooldownMs > BotMode.EXPERT.profile.minJumpCooldownMs)
    }

    @Test
    fun adaptiveTunerNudgesUpOnCloseCallCrashAndClampsToMax() {
        val step1 = AdaptiveTimingTuner.adjustAfterGameOver(
            currentSafetyOffsetMs = 0f,
            currentLeadOffsetMs = 0f,
            lastSpeedPxPerSec = 350f,
            hadCloseCallRecently = true,
            lastActionWasJump = true
        )
        assertEquals(7f, step1.safetyOffsetMs, 0.01f)
        assertEquals(5f, step1.leadOffsetMs, 0.01f)
        assertTrue(step1.reason.contains("close call"))

        val clamped = AdaptiveTimingTuner.adjustAfterGameOver(
            currentSafetyOffsetMs = 43f,
            currentLeadOffsetMs = 39f,
            lastSpeedPxPerSec = 600f,
            hadCloseCallRecently = true,
            lastActionWasJump = true
        )
        assertEquals(AdaptiveTimingTuner.MAX_SAFETY_OFFSET_MS, clamped.safetyOffsetMs, 0.01f)
        assertEquals(AdaptiveTimingTuner.MAX_LEAD_OFFSET_MS, clamped.leadOffsetMs, 0.01f)
    }

    @Test
    fun adaptiveTunerTrimsGentlyAfterCleanRunOnly() {
        val shortRun = AdaptiveTimingTuner.adjustAfterLongCleanRun(10f, 6f, runJumps = 5L)
        assertEquals(10f, shortRun.safetyOffsetMs, 0.01f)

        val longRun = AdaptiveTimingTuner.adjustAfterLongCleanRun(10f, 6f, runJumps = 20L)
        assertEquals(8f, longRun.safetyOffsetMs, 0.01f)
        assertEquals(5f, longRun.leadOffsetMs, 0.01f)
    }
}
