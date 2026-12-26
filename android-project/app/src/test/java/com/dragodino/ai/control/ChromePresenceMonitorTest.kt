package com.dragodino.ai.control

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ChromePresenceMonitorTest {

    @Test
    fun allowsOfficialChromePackagesOnly() {
        assertTrue(ChromePresenceMonitor.isChromePackage("com.android.chrome"))
        assertTrue(ChromePresenceMonitor.isChromePackage("com.chrome.beta"))
        assertTrue(ChromePresenceMonitor.isChromePackage("com.chrome.dev"))
        assertTrue(ChromePresenceMonitor.isChromePackage("com.chrome.canary"))
    }

    @Test
    fun rejectsNonChromeAndNullPackages() {
        assertFalse(ChromePresenceMonitor.isChromePackage(null))
        assertFalse(ChromePresenceMonitor.isChromePackage("com.android.settings"))
        assertFalse(ChromePresenceMonitor.isChromePackage("com.dragodino.ai"))
        assertFalse(ChromePresenceMonitor.isChromePackage("com.google.android.apps.messaging"))
    }
}
