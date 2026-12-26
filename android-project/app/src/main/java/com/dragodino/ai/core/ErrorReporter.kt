package com.dragodino.ai.core

import android.util.Log

object ErrorReporter {
    private const val TAG = "DragoDinoAI"

    fun logInfo(component: String, message: String) {
        Log.i(TAG, "[$component] $message")
    }

    fun logWarn(component: String, message: String) {
        Log.w(TAG, "[$component] $message")
    }

    fun logError(component: String, message: String, throwable: Throwable? = null) {
        if (throwable != null) {
            Log.e(TAG, "[$component] $message", throwable)
        } else {
            Log.e(TAG, "[$component] $message")
        }
    }
}
