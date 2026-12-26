package com.dragodino.ai

import android.app.Application
import com.dragodino.ai.capture.CaptureNotifications
import com.dragodino.ai.core.RuntimeCoordinator

class DragoDinoApp : Application() {
    override fun onCreate() {
        super.onCreate()
        CaptureNotifications.ensureChannel(this)
        RuntimeCoordinator.init(this)
    }
}
