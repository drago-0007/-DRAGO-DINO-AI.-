package com.dragodino.ai.capture

import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager

object ProjectionConsentManager {

    fun createConsentIntent(context: Context): Intent {
        val manager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        return manager.createScreenCaptureIntent()
    }
}
