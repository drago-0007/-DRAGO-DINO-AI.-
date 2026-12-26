package com.dragodino.ai.vision

/**
 * Reusable single-channel luma frame (0..255 per pixel).
 * Pure Kotlin so computer-vision tests run directly on the JVM.
 */
class FrameBuffer(
    width: Int = 1,
    height: Int = 1
) {
    var width: Int = width.coerceAtLeast(1)
        private set
    var height: Int = height.coerceAtLeast(1)
        private set

    var luma: IntArray = IntArray(this.width * this.height)
        private set

    fun ensureSize(newWidth: Int, newHeight: Int) {
        val safeW = newWidth.coerceAtLeast(1)
        val safeH = newHeight.coerceAtLeast(1)
        val required = safeW * safeH
        if (luma.size < required) {
            luma = IntArray(required)
        }
        width = safeW
        height = safeH
    }

    fun pixel(x: Int, y: Int): Int {
        if (x < 0 || x >= width || y < 0 || y >= height) return 0
        return luma[y * width + x]
    }

    fun setPixel(x: Int, y: Int, value: Int) {
        if (x < 0 || x >= width || y < 0 || y >= height) return
        luma[y * width + x] = value.coerceIn(0, 255)
    }

    fun fill(value: Int) {
        val clamped = value.coerceIn(0, 255)
        luma.fill(clamped, 0, width * height)
    }

    fun fillRect(left: Int, top: Int, right: Int, bottom: Int, value: Int) {
        val x0 = left.coerceIn(0, width)
        val x1 = right.coerceIn(0, width)
        val y0 = top.coerceIn(0, height)
        val y1 = bottom.coerceIn(0, height)
        val clamped = value.coerceIn(0, 255)
        for (y in y0 until y1) {
            val rowOffset = y * width
            for (x in x0 until x1) {
                luma[rowOffset + x] = clamped
            }
        }
    }
}
