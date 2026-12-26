package com.dragodino.ai.control

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.content.Context
import android.graphics.Path
import android.os.Build
import android.os.SystemClock
import android.view.WindowManager
import com.dragodino.ai.core.ErrorReporter

class GestureDispatcher(
    private val service: AccessibilityService
) {
    @Volatile
    private var lastDispatchMs: Long = 0L

    private fun screenBoundsPx(): Pair<Int, Int> {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val wm = service.getSystemService(Context.WINDOW_SERVICE) as WindowManager
            val bounds = wm.currentWindowMetrics.bounds
            bounds.width().coerceAtLeast(1) to bounds.height().coerceAtLeast(1)
        } else {
            val metrics = service.resources.displayMetrics
            metrics.widthPixels.coerceAtLeast(1) to metrics.heightPixels.coerceAtLeast(1)
        }
    }

    fun dispatchTap(
        xFraction: Float,
        yFraction: Float,
        durationMs: Long = 40L,
        onFinished: ((Boolean) -> Unit)? = null
    ): Boolean {
        val now = SystemClock.elapsedRealtime()
        if (now - lastDispatchMs < MIN_GESTURE_GAP_MS) {
            onFinished?.invoke(false)
            return false
        }

        val (widthPx, heightPx) = screenBoundsPx()
        val x = (widthPx * xFraction.coerceIn(0.10f, 0.92f)).coerceIn(8f, (widthPx - 8).coerceAtLeast(8).toFloat())
        val y = (heightPx * yFraction.coerceIn(0.18f, 0.86f)).coerceIn(8f, (heightPx - 8).coerceAtLeast(8).toFloat())

        val path = Path().apply { moveTo(x, y) }
        val stroke = GestureDescription.StrokeDescription(path, 0L, durationMs.coerceIn(25L, 120L))
        val gesture = GestureDescription.Builder().addStroke(stroke).build()

        lastDispatchMs = now
        return service.dispatchGesture(
            gesture,
            object : AccessibilityService.GestureResultCallback() {
                override fun onCompleted(gestureDescription: GestureDescription?) {
                    onFinished?.invoke(true)
                }

                override fun onCancelled(gestureDescription: GestureDescription?) {
                    ErrorReporter.logWarn(TAG, "Jump gesture cancelled by Android system.")
                    onFinished?.invoke(false)
                }
            },
            null
        )
    }

    /**
     * Experimental downward swipe/hold gesture.
     * Note: Vanilla Chrome Android does not expose a native touch duck action in chrome://dino.
     */
    fun dispatchHoldDuck(
        xFraction: Float = 0.50f,
        startYFraction: Float = 0.52f,
        endYFraction: Float = 0.68f,
        durationMs: Long = 240L,
        onFinished: ((Boolean) -> Unit)? = null
    ): Boolean {
        val now = SystemClock.elapsedRealtime()
        if (now - lastDispatchMs < MIN_GESTURE_GAP_MS) {
            onFinished?.invoke(false)
            return false
        }

        val (widthPx, heightPx) = screenBoundsPx()
        val x = (widthPx * xFraction.coerceIn(0.15f, 0.85f)).coerceIn(8f, (widthPx - 8).coerceAtLeast(8).toFloat())
        val y0 = (heightPx * startYFraction.coerceIn(0.25f, 0.70f))
        val y1 = (heightPx * endYFraction.coerceIn(startYFraction + 0.04f, 0.85f))

        val path = Path().apply {
            moveTo(x, y0)
            lineTo(x, y1)
        }
        val stroke = GestureDescription.StrokeDescription(path, 0L, durationMs.coerceIn(120L, 450L))
        val gesture = GestureDescription.Builder().addStroke(stroke).build()

        lastDispatchMs = now
        return service.dispatchGesture(
            gesture,
            object : AccessibilityService.GestureResultCallback() {
                override fun onCompleted(gestureDescription: GestureDescription?) {
                    onFinished?.invoke(true)
                }

                override fun onCancelled(gestureDescription: GestureDescription?) {
                    onFinished?.invoke(false)
                }
            },
            null
        )
    }

    companion object {
        private const val TAG = "GestureDispatcher"
        private const val MIN_GESTURE_GAP_MS = 90L
    }
}
