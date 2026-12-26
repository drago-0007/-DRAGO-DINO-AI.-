package com.dragodino.ai.vision

import java.nio.ByteBuffer

/**
 * Downscales and extracts integer luma directly from an RGBA_8888 ByteBuffer
 * without creating intermediate Bitmap objects.
 */
object LumaPreprocessor {

    fun copyRgbaRoiToLuma(
        buffer: ByteBuffer,
        srcWidth: Int,
        srcHeight: Int,
        rowStride: Int,
        pixelStride: Int,
        roiTopFraction: Float,
        roiBottomFraction: Float,
        targetWidth: Int,
        destination: FrameBuffer
    ) {
        val safeTop = (srcHeight * roiTopFraction.coerceIn(0f, 0.8f)).toInt()
        val safeBottom = (srcHeight * roiBottomFraction.coerceIn(0.2f, 1f)).toInt()
            .coerceAtLeast(safeTop + 16)
        val roiHeight = (safeBottom - safeTop).coerceAtLeast(1)

        val scale = (srcWidth.toFloat() / targetWidth.coerceAtLeast(120)).coerceAtLeast(1f)
        val outWidth = (srcWidth / scale).toInt().coerceAtLeast(1)
        val outHeight = (roiHeight / scale).toInt().coerceAtLeast(1)

        destination.ensureSize(outWidth, outHeight)
        val capacity = buffer.capacity()
        val out = destination.luma

        for (oy in 0 until outHeight) {
            val sy = (safeTop + (oy * scale).toInt()).coerceIn(0, srcHeight - 1)
            val srcRowOffset = sy * rowStride
            val dstRowOffset = oy * outWidth

            for (ox in 0 until outWidth) {
                val sx = (ox * scale).toInt().coerceIn(0, srcWidth - 1)
                val idx = srcRowOffset + sx * pixelStride
                if (idx + 2 < capacity) {
                    val r = buffer.get(idx).toInt() and 0xFF
                    val g = buffer.get(idx + 1).toInt() and 0xFF
                    val b = buffer.get(idx + 2).toInt() and 0xFF
                    // Fast integer approximation of Rec. 601 luma
                    out[dstRowOffset + ox] = (r * 77 + g * 150 + b * 29) shr 8
                } else {
                    out[dstRowOffset + ox] = 247
                }
            }
        }
    }
}
