package com.dragodino.ai.core

import com.dragodino.ai.vision.PlannedAction
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class RuntimeCoordinatorLifecycleTest {

    @Before
    fun setUp() {
        RuntimeCoordinator.resetAllStats()
        RuntimeCoordinator.selectBotMode(BotMode.NORMAL)
        RuntimeCoordinator.setManualOverride(false)
        RuntimeCoordinator.clearError()
        RuntimeCoordinator.resetOnStop(emergency = false)
    }

    @Test
    fun selectingBotModeUpdatesUnderlyingParameters() {
        RuntimeCoordinator.selectBotMode(BotMode.EXPERT)
        val expert = RuntimeCoordinator.state.value.settings
        assertEquals(BotMode.EXPERT, expert.botMode)
        assertEquals(30, expert.targetFps)
        assertEquals(24f, expert.safetyMarginMs, 0.01f)

        RuntimeCoordinator.selectBotMode(BotMode.BEGINNER)
        val beginner = RuntimeCoordinator.state.value.settings
        assertEquals(BotMode.BEGINNER, beginner.botMode)
        assertEquals(18, beginner.targetFps)
        assertEquals(82f, beginner.safetyMarginMs, 0.01f)
    }

    @Test
    fun emergencyStopTransitionsPhaseAndBlocksUntilCleared() {
        RuntimeCoordinator.setPhase(EnginePhase.RUNNING)
        RuntimeCoordinator.resetOnStop(emergency = true)

        val halted = RuntimeCoordinator.state.value
        assertEquals(EnginePhase.EMERGENCY_STOPPED, halted.phase)
        assertTrue(halted.emergencyStopped)
        assertNull(halted.lastScore)

        RuntimeCoordinator.clearError()
        val recovered = RuntimeCoordinator.state.value
        assertEquals(EnginePhase.IDLE, recovered.phase)
        assertFalse(recovered.emergencyStopped)
    }

    @Test
    fun manualOverrideAndStatsResetWorkCleanly() {
        RuntimeCoordinator.setManualOverride(true)
        assertTrue(RuntimeCoordinator.state.value.settings.manualOverrideActive)

        RuntimeCoordinator.recordAction(PlannedAction.JUMP, wasCloseCall = true, wasConsecutive = true)
        RuntimeCoordinator.applyAdaptiveTuning(12f, 8f, "Test nudge")
        val statsBefore = RuntimeCoordinator.state.value.stats
        assertEquals(1L, statsBefore.totalJumps)
        assertEquals(1L, statsBefore.closeCallActions)
        assertEquals(1L, statsBefore.consecutiveObstacleJumps)

        RuntimeCoordinator.resetLearnedOffsets()
        assertEquals(0f, RuntimeCoordinator.state.value.stats.adaptiveSafetyOffsetMs, 0.01f)
        assertEquals(1L, RuntimeCoordinator.state.value.stats.totalJumps)

        RuntimeCoordinator.resetAllStats()
        assertEquals(0L, RuntimeCoordinator.state.value.stats.totalJumps)
    }
}
