package com.dragodino.ai.vision

import kotlin.math.abs

/**
 * Reads Chrome Dino's top-right numeric score using compact 5x7 binary templates.
 * Returns null whenever contrast or confidence is too low rather than inventing a score.
 */
class ScoreDigitRecognizer(
    private val foregroundDeltaThreshold: Int = 55,
    private val minMatchScore: Float = 0.72f
) {
    /**
     * Reads up to 6 contiguous digits inside the top-right score band.
     */
    fun readScore(frame: FrameBuffer, bgLuma: Int): Int? {
        val w = frame.width
        val h = frame.height
        val roiLeft = (w * 0.70f).toInt()
        val roiRight = (w * 0.98f).toInt()
        val roiTop = (h * 0.02f).toInt()
        val roiBottom = (h * 0.22f).toInt()
        if (roiRight - roiLeft < 20 || roiBottom - roiTop < 7) return null

        // Segment vertical runs representing individual characters
        val segments = ArrayList<Pair<Int, Int>>(6)
        var inDigit = false
        var startX = 0
        for (x in roiLeft until roiRight) {
            var active = false
            for (y in roiTop until roiBottom) {
                if (abs(frame.pixel(x, y) - bgLuma) >= foregroundDeltaThreshold) {
                    active = true
                    break
                }
            }
            if (active && !inDigit) {
                inDigit = true
                startX = x
            } else if (!active && inDigit) {
                if (x - startX >= 2) segments.add(startX to x)
                inDigit = false
            }
        }
        if (inDigit && roiRight - startX >= 2) {
            segments.add(startX to roiRight)
        }

        if (segments.isEmpty()) return null

        // Chrome renders "HI 00142  00089" once a high score exists.
        // Extract only the rightmost contiguous group of up to 6 digits.
        val rightGroup = ArrayList<Pair<Int, Int>>(6)
        var nextLeftEdge: Int? = null
        val avgWidth = segments.map { it.second - it.first }.average().toFloat().coerceAtLeast(2f)
        val groupGapThreshold = (avgWidth * 1.4f).toInt().coerceAtLeast(5)

        for (i in segments.lastIndex downTo 0) {
            val seg = segments[i]
            if (nextLeftEdge != null && (nextLeftEdge - seg.second) > groupGapThreshold) {
                break
            }
            rightGroup.add(seg)
            nextLeftEdge = seg.first
            if (rightGroup.size == 6) break
        }
        rightGroup.reverse()

        if (rightGroup.isEmpty()) return null

        val sb = StringBuilder(rightGroup.size)
        for ((x0, x1) in rightGroup) {
            var y0 = Int.MAX_VALUE
            var y1 = -1
            for (y in roiTop until roiBottom) {
                for (x in x0 until x1) {
                    if (abs(frame.pixel(x, y) - bgLuma) >= foregroundDeltaThreshold) {
                        if (y < y0) y0 = y
                        if (y > y1) y1 = y
                    }
                }
            }
            if (y1 <= y0 || (y1 - y0) < 4) return null
            val digit = matchSingleDigit(frame, bgLuma, x0, y0, x1, y1 + 1) ?: return null
            sb.append(digit)
        }

        return sb.toString().toIntOrNull()
    }

    private fun matchSingleDigit(
        frame: FrameBuffer,
        bgLuma: Int,
        left: Int,
        top: Int,
        right: Int,
        bottom: Int
    ): Char? {
        val sample = BooleanArray(TEMPLATE_W * TEMPLATE_H)
        val bw = (right - left).coerceAtLeast(1)
        val bh = (bottom - top).coerceAtLeast(1)

        for (ty in 0 until TEMPLATE_H) {
            val sy = top + ((ty + 0.5f) * bh / TEMPLATE_H).toInt().coerceIn(0, bh - 1)
            for (tx in 0 until TEMPLATE_W) {
                val sx = left + ((tx + 0.5f) * bw / TEMPLATE_W).toInt().coerceIn(0, bw - 1)
                sample[ty * TEMPLATE_W + tx] =
                    abs(frame.pixel(sx, sy) - bgLuma) >= foregroundDeltaThreshold
            }
        }

        var bestDigit = -1
        var bestRatio = 0f

        for (d in 0..9) {
            val tmpl = TEMPLATES[d]
            var matches = 0
            for (i in sample.indices) {
                val expected = tmpl[i] == '#'
                if (sample[i] == expected) matches++
            }
            val ratio = matches.toFloat() / sample.size
            if (ratio > bestRatio) {
                bestRatio = ratio
                bestDigit = d
            }
        }

        return if (bestDigit != -1 && bestRatio >= minMatchScore) ('0' + bestDigit) else null
    }

    companion object {
        const val TEMPLATE_W = 5
        const val TEMPLATE_H = 7

        // Compact 5x7 monospaced pixel-font digit templates matching Press Start 2P / Dino HUD
        val TEMPLATES: Array<String> = arrayOf(
            " ### " + "#   #" + "#  ##" + "# # #" + "##  #" + "#   #" + " ### ", // 0
            "  #  " + " ##  " + "  #  " + "  #  " + "  #  " + "  #  " + " ### ", // 1
            " ### " + "#   #" + "    #" + "  ## " + " #   " + "#    " + "#####", // 2
            "#### " + "    #" + "    #" + " ### " + "    #" + "    #" + "#### ", // 3
            "   # " + "  ## " + " # # " + "#  # " + "#####" + "   # " + "   # ", // 4
            "#####" + "#    " + "#### " + "    #" + "    #" + "#   #" + " ### ", // 5
            " ### " + "#    " + "#    " + "#### " + "#   #" + "#   #" + " ### ", // 6
            "#####" + "    #" + "   # " + "  #  " + " #   " + " #   " + " #   ", // 7
            " ### " + "#   #" + "#   #" + " ### " + "#   #" + "#   #" + " ### ", // 8
            " ### " + "#   #" + "#   #" + " ####" + "    #" + "    #" + " ### "  // 9
        )
    }
}
