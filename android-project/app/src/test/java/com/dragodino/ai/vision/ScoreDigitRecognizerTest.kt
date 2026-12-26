package com.dragodino.ai.vision

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ScoreDigitRecognizerTest {

    private val recognizer = ScoreDigitRecognizer()

    private fun drawDigit(frame: FrameBuffer, digit: Int, startX: Int, startY: Int, scale: Int, fg: Int) {
        val tmpl = ScoreDigitRecognizer.TEMPLATES[digit]
        for (ty in 0 until ScoreDigitRecognizer.TEMPLATE_H) {
            for (tx in 0 until ScoreDigitRecognizer.TEMPLATE_W) {
                if (tmpl[ty * ScoreDigitRecognizer.TEMPLATE_W + tx] == '#') {
                    frame.fillRect(
                        startX + tx * scale,
                        startY + ty * scale,
                        startX + (tx + 1) * scale,
                        startY + (ty + 1) * scale,
                        fg
                    )
                }
            }
        }
    }

    @Test
    fun readsRenderedMultiDigitScore() {
        val frame = FrameBuffer(480, 180)
        frame.fill(247)
        val digits = listOf(0, 1, 4, 7)
        var x = 380
        for (d in digits) {
            drawDigit(frame, d, x, 10, scale = 2, fg = 80)
            x += 14
        }
        assertEquals(147, recognizer.readScore(frame, bgLuma = 247))
    }

    @Test
    fun readsRightmostScoreGroupWhenHighScoreIsPresent() {
        val frame = FrameBuffer(480, 180)
        frame.fill(247)
        // High score group (ignored) on left of score ROI
        var x = 340
        for (d in listOf(0, 9, 5)) {
            drawDigit(frame, d, x, 10, scale = 2, fg = 80)
            x += 12
        }
        // Wide gap separating high score from active score
        x += 22
        for (d in listOf(0, 0, 8, 9)) {
            drawDigit(frame, d, x, 10, scale = 2, fg = 80)
            x += 12
        }
        assertEquals(89, recognizer.readScore(frame, bgLuma = 247))
    }

    @Test
    fun returnsNullOnEmptySky() {
        val frame = FrameBuffer(480, 180)
        frame.fill(247)
        assertNull(recognizer.readScore(frame, bgLuma = 247))
    }
}
