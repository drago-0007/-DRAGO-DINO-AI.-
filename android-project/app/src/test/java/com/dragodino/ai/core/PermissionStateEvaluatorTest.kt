package com.dragodino.ai.core

import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PermissionStateEvaluatorTest {

    @Test
    fun blocksStartWhenAccessibilityIsDisabled() {
        val res = PermissionStateEvaluator.evaluate(
            accessibilityEnabled = false,
            notificationsGranted = true,
            chromeInForeground = true
        )
        assertFalse(res.canStartCapture)
        assertNotNull(res.blockingReason)
    }

    @Test
    fun allowsStartWithWarningsWhenAccessibilityEnabledButChromeOrNotifMissing() {
        val res = PermissionStateEvaluator.evaluate(
            accessibilityEnabled = true,
            notificationsGranted = false,
            chromeInForeground = false
        )
        assertTrue(res.canStartCapture)
        assertNull(res.blockingReason)
        assertEqualsCount(2, res.recommendedWarnings.size)
    }

    @Test
    fun reportsCleanReadyStateWhenAllConditionsSatisfied() {
        val res = PermissionStateEvaluator.evaluate(
            accessibilityEnabled = true,
            notificationsGranted = true,
            chromeInForeground = true
        )
        assertTrue(res.canStartCapture)
        assertNull(res.blockingReason)
        assertTrue(res.recommendedWarnings.isEmpty())
    }

    private fun assertEqualsCount(expected: Int, actual: Int) {
        assertTrue("Expected $expected warnings, got $actual", expected == actual)
    }
}
