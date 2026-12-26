package com.dragodino.ai.control

object ChromePresenceMonitor {

    val ALLOWED_CHROME_PACKAGES: Set<String> = setOf(
        "com.android.chrome",
        "com.chrome.beta",
        "com.chrome.dev",
        "com.chrome.canary"
    )

    fun isChromePackage(packageName: CharSequence?): Boolean {
        if (packageName == null) return false
        return packageName.toString() in ALLOWED_CHROME_PACKAGES
    }
}
