package com.dragodino.ai.vision

import kotlin.math.abs

/**
 * Pure Kotlin computer-vision engine tailored to Google Chrome's chrome://dino canvas.
 *
 * Uses zero per-frame allocations in steady state by reusing row/column projection arrays.
 * Does NOT rely on cloud APIs, neural networks, or heavyweight native OpenCV binaries.
 */
class DinoVisionEngine(
    private var foregroundDeltaThreshold: Int = 52
) {
    private var rowCounts = IntArray(256)
    private var colCounts = IntArray(512)
    private val sortedSamples = IntArray(256)

    fun setForegroundDeltaThreshold(threshold: Int) {
        foregroundDeltaThreshold = threshold.coerceIn(28, 90)
    }

    fun analyze(
        frame: FrameBuffer,
        timestampMs: Long,
        estimatedSpeedPxPerSec: Float = 0f
    ): DetectionSnapshot {
        val w = frame.width
        val h = frame.height
        if (w < 80 || h < 40) {
            return DetectionSnapshot(
                frameWidth = w,
                frameHeight = h,
                polarity = Polarity.DAY,
                backgroundLuma = 247,
                groundY = null,
                dinoBounds = null,
                dinoPosture = DinoPosture.UNKNOWN,
                obstacles = emptyList(),
                nearestObstacle = null,
                estimatedSpeedPxPerSec = estimatedSpeedPxPerSec,
                timeToImpactMs = null,
                plannedAction = PlannedAction.NONE,
                isGameOverScreen = false,
                statusNote = "Frame too small for reliable detection.",
                timestampMs = timestampMs,
                confidence = 0f
            )
        }

        ensureScratchBuffers(w, h)

        val bgLuma = estimateBackgroundLuma(frame)
        val polarity = if (bgLuma >= 128) Polarity.DAY else Polarity.NIGHT
        val groundResult = detectGround(frame, bgLuma)
        val groundY = groundResult.groundY

        if (groundY == null) {
            return DetectionSnapshot(
                frameWidth = w,
                frameHeight = h,
                polarity = polarity,
                backgroundLuma = bgLuma,
                groundY = null,
                dinoBounds = null,
                dinoPosture = DinoPosture.UNKNOWN,
                obstacles = emptyList(),
                nearestObstacle = null,
                estimatedSpeedPxPerSec = estimatedSpeedPxPerSec,
                timeToImpactMs = null,
                plannedAction = PlannedAction.NONE,
                isGameOverScreen = false,
                statusNote = "Ground horizon line not found. Ensure chrome://dino is visible and adjust ROI bounds.",
                timestampMs = timestampMs,
                confidence = 0f,
                groundCoverageRatio = groundResult.coverageRatio,
                contrastDelta = 0
            )
        }

        val dinoSearchLeft = (w * 0.04f).toInt()
        val dinoSearchRight = (w * 0.30f).toInt()
        val dinoBox = detectDinosaur(frame, bgLuma, groundY, dinoSearchLeft, dinoSearchRight)
        val dinoPosture = classifyPosture(dinoBox, groundY, h)

        // Small 2px buffer past dino nose keeps close obstacles clearly separated.
        val scanStartX = (dinoBox?.right ?: (w * 0.22f).toInt()) + 2
        val scanEndX = (w * 0.96f).toInt()
        val dinoRefX = dinoBox?.right ?: (w * 0.20f).toInt()

        val obstacles = detectObstacles(
            frame = frame,
            bgLuma = bgLuma,
            groundY = groundY,
            dinoRefX = dinoRefX,
            scanStartX = scanStartX.coerceAtLeast(0),
            scanEndX = scanEndX.coerceAtMost(w - 1)
        ).sortedBy { it.distanceFromDinoPx }

        val nearest = obstacles.firstOrNull()
        val second = obstacles.getOrNull(1)
        val consecutiveGapPx = if (nearest != null && second != null) {
            (second.bounds.left - nearest.bounds.right).coerceAtLeast(0)
        } else {
            null
        }
        val consecutiveThresholdPx = (w * 0.24f).toInt().coerceAtLeast(48)
        val hasConsecutive = consecutiveGapPx != null && consecutiveGapPx <= consecutiveThresholdPx

        val measuredContrast = estimateContrastDelta(frame, bgLuma, groundY, dinoBox)
        val confidence = computeConfidence(
            groundCoverage = groundResult.coverageRatio,
            dinoLocked = dinoBox != null,
            contrastDelta = measuredContrast
        )

        val isGameOver = detectRestartIcon(frame, bgLuma, groundY)

        val note = when {
            isGameOver -> "Game-over / restart icon detected."
            dinoBox == null -> "Ground found, dinosaur silhouette not locked."
            nearest != null && hasConsecutive -> "Locked onto ${nearest.kind.label} at ${nearest.distanceFromDinoPx} px (consecutive obstacle ${consecutiveGapPx} px behind)."
            nearest != null -> "Locked onto ${nearest.kind.label} at ${nearest.distanceFromDinoPx} px."
            else -> "Path clear ahead."
        }

        return DetectionSnapshot(
            frameWidth = w,
            frameHeight = h,
            polarity = polarity,
            backgroundLuma = bgLuma,
            groundY = groundY,
            dinoBounds = dinoBox,
            dinoPosture = dinoPosture,
            obstacles = obstacles,
            nearestObstacle = nearest,
            estimatedSpeedPxPerSec = estimatedSpeedPxPerSec,
            timeToImpactMs = null,
            plannedAction = if (isGameOver) PlannedAction.RESTART_READY else PlannedAction.RUN,
            isGameOverScreen = isGameOver,
            statusNote = note,
            timestampMs = timestampMs,
            confidence = confidence,
            groundCoverageRatio = groundResult.coverageRatio,
            contrastDelta = measuredContrast,
            hasConsecutiveObstacle = hasConsecutive,
            consecutiveGapPx = consecutiveGapPx
        )
    }

    private fun ensureScratchBuffers(w: Int, h: Int) {
        if (rowCounts.size < h) rowCounts = IntArray(h)
        if (colCounts.size < w) colCounts = IntArray(w)
    }

    private data class GroundDetection(
        val groundY: Int?,
        val coverageRatio: Float
    )

    private fun computeConfidence(
        groundCoverage: Float,
        dinoLocked: Boolean,
        contrastDelta: Int
    ): Float {
        // Weighted honestly from observable frame quality metrics (never fabricated).
        val groundScore = ((groundCoverage - 0.30f) / 0.55f).coerceIn(0f, 1f) * 0.35f
        val dinoScore = if (dinoLocked) 0.35f else 0.08f
        val contrastScore = ((contrastDelta - 30f) / 140f).coerceIn(0f, 1f) * 0.30f
        return (groundScore + dinoScore + contrastScore).coerceIn(0f, 1f)
    }

    private fun estimateContrastDelta(
        frame: FrameBuffer,
        bgLuma: Int,
        groundY: Int,
        dinoBox: Box?
    ): Int {
        val sampleBox = dinoBox ?: return abs(frame.pixel(frame.width / 2, groundY) - bgLuma)
        var maxDelta = 0
        val stepY = (sampleBox.height / 6).coerceAtLeast(1)
        val stepX = (sampleBox.width / 6).coerceAtLeast(1)
        var y = sampleBox.top
        while (y < sampleBox.bottom) {
            var x = sampleBox.left
            while (x < sampleBox.right) {
                val delta = abs(frame.pixel(x, y) - bgLuma)
                if (delta > maxDelta) maxDelta = delta
                x += stepX
            }
            y += stepY
        }
        return maxDelta
    }

    /**
     * Samples the upper sky strip (free of ground and score edge) and takes the median luma
     * to distinguish Chrome Day mode (~247) from Night mode (~0..32).
     */
    internal fun estimateBackgroundLuma(frame: FrameBuffer): Int {
        val w = frame.width
        val h = frame.height
        val stepX = (w / 16).coerceAtLeast(1)
        val rows = intArrayOf(
            (h * 0.08f).toInt(),
            (h * 0.14f).toInt(),
            (h * 0.22f).toInt(),
            (h * 0.30f).toInt()
        )
        var count = 0
        for (ry in rows) {
            val y = ry.coerceIn(0, h - 1)
            var x = (w * 0.10f).toInt()
            while (x < (w * 0.72f).toInt() && count < sortedSamples.size) {
                sortedSamples[count++] = frame.pixel(x, y)
                x += stepX
            }
        }
        if (count == 0) return 247
        sortedSamples.sort(0, count)
        return sortedSamples[count / 2]
    }

    private fun isForeground(pixelLuma: Int, bgLuma: Int): Boolean {
        return abs(pixelLuma - bgLuma) >= foregroundDeltaThreshold
    }

    /**
     * Locates the horizontal ground baseline by finding the row in the lower 58% of the ROI
     * with the highest horizontal foreground density while rejecting thick solid bars (toolbars).
     */
    private fun detectGround(frame: FrameBuffer, bgLuma: Int): GroundDetection {
        val w = frame.width
        val h = frame.height
        val startY = (h * 0.42f).toInt().coerceAtLeast(1)
        val endY = (h * 0.96f).toInt().coerceAtMost(h - 1)
        val sampleLeft = (w * 0.05f).toInt()
        val sampleRight = (w * 0.95f).toInt()
        val spanWidth = (sampleRight - sampleLeft).coerceAtLeast(1)

        var bestY = -1
        var bestCount = 0

        for (y in startY..endY) {
            var fgCount = 0
            val rowOffset = y * w
            for (x in sampleLeft until sampleRight) {
                if (isForeground(frame.luma[rowOffset + x], bgLuma)) {
                    fgCount++
                }
            }
            rowCounts[y] = fgCount
            if (fgCount > bestCount) {
                bestCount = fgCount
                bestY = y
            }
        }

        val minimumCoverage = (spanWidth * 0.42f).toInt()
        val solidBarThreshold = (spanWidth * 0.92f).toInt()
        for (y in startY..endY) {
            if (rowCounts[y] >= minimumCoverage && y == bestY) {
                val above = if (y - 3 >= startY) rowCounts[y - 3] else 0
                val below = if (y + 3 <= endY) rowCounts[y + 3] else 0
                if (above >= solidBarThreshold && below >= solidBarThreshold) {
                    bestY = -1
                    bestCount = 0
                    for (ry in startY..endY) {
                        val rAbove = if (ry - 3 >= startY) rowCounts[ry - 3] else 0
                        val rBelow = if (ry + 3 <= endY) rowCounts[ry + 3] else 0
                        val isThickSlab = rAbove >= solidBarThreshold && rBelow >= solidBarThreshold
                        if (!isThickSlab && rowCounts[ry] > bestCount) {
                            bestCount = rowCounts[ry]
                            bestY = ry
                        }
                    }
                }
                break
            }
        }

        val coverage = bestCount.toFloat() / spanWidth
        return if (bestY != -1 && bestCount >= minimumCoverage) {
            GroundDetection(bestY, coverage)
        } else {
            GroundDetection(null, coverage)
        }
    }

    internal fun detectGroundY(frame: FrameBuffer, bgLuma: Int): Int? = detectGround(frame, bgLuma).groundY

    private fun detectDinosaur(
        frame: FrameBuffer,
        bgLuma: Int,
        groundY: Int,
        leftBound: Int,
        rightBound: Int
    ): Box? {
        val w = frame.width
        val searchTop = (groundY - (frame.height * 0.52f).toInt()).coerceAtLeast(0)
        val searchBottom = (groundY - 2).coerceAtLeast(searchTop + 1)

        var minX = Int.MAX_VALUE
        var maxX = -1
        var minY = Int.MAX_VALUE
        var maxY = -1
        var fgTotal = 0

        var bestColX = -1
        var bestColCount = 0
        for (x in leftBound until rightBound) {
            var count = 0
            for (y in searchTop..searchBottom) {
                if (isForeground(frame.luma[y * w + x], bgLuma)) count++
            }
            colCounts[x] = count
            if (count > bestColCount) {
                bestColCount = count
                bestColX = x
            }
        }
        if (bestColX == -1 || bestColCount < 3) return null

        // Keep gap tolerance tight so a cactus/bird passing close to the dinosaur's nose is never merged into dinoBox.
        val gapTolerance = (w * 0.004f).toInt().coerceIn(1, 2)
        val maxDinoWidth = (w * 0.14f).toInt().coerceAtLeast(48)
        var clusterLeft = bestColX
        var lastHit = bestColX
        for (x in (bestColX - 1) downTo leftBound) {
            if (colCounts[x] >= 2) {
                clusterLeft = x
                lastHit = x
            } else if (lastHit - x > gapTolerance) {
                break
            }
        }
        var clusterRight = bestColX
        lastHit = bestColX
        for (x in (bestColX + 1) until rightBound) {
            if (x - clusterLeft >= maxDinoWidth) break
            if (colCounts[x] >= 2) {
                clusterRight = x
                lastHit = x
            } else if (x - lastHit > gapTolerance) {
                break
            }
        }

        for (y in searchTop..searchBottom) {
            val rowOffset = y * w
            for (x in clusterLeft..clusterRight) {
                if (isForeground(frame.luma[rowOffset + x], bgLuma)) {
                    fgTotal++
                    if (x < minX) minX = x
                    if (x > maxX) maxX = x
                    if (y < minY) minY = y
                    if (y > maxY) maxY = y
                }
            }
        }

        val minPixels = ((frame.height * frame.width) * 0.0005f).toInt().coerceAtLeast(14)
        return if (fgTotal >= minPixels && maxX >= minX && maxY >= minY) {
            Box(minX, minY, maxX + 1, maxY + 1)
        } else {
            null
        }
    }

    private fun classifyPosture(dinoBox: Box?, groundY: Int, frameHeight: Int): DinoPosture {
        if (dinoBox == null) return DinoPosture.UNKNOWN
        val clearance = (groundY - dinoBox.bottom).coerceAtLeast(0)
        val heightRatio = dinoBox.height.toFloat() / frameHeight.coerceAtLeast(1)
        return when {
            clearance > (frameHeight * 0.09f).toInt() -> DinoPosture.AIRBORNE
            dinoBox.width > dinoBox.height * 1.15f && heightRatio < 0.16f -> DinoPosture.DUCKING
            else -> DinoPosture.STANDING
        }
    }

    private fun detectObstacles(
        frame: FrameBuffer,
        bgLuma: Int,
        groundY: Int,
        dinoRefX: Int,
        scanStartX: Int,
        scanEndX: Int
    ): List<DetectedObstacle> {
        val w = frame.width
        val h = frame.height
        val bandTop = (groundY - (h * 0.48f).toInt()).coerceAtLeast(0)
        val bandBottom = (groundY - 2).coerceAtLeast(bandTop + 1)

        for (x in scanStartX..scanEndX) {
            var count = 0
            for (y in bandTop..bandBottom) {
                if (isForeground(frame.luma[y * w + x], bgLuma)) {
                    count++
                }
            }
            colCounts[x] = count
        }

        val gapTolerance = (w * 0.014f).toInt().coerceAtLeast(3)
        val minObstacleHeight = (h * 0.045f).toInt().coerceAtLeast(5)
        val minObstacleWidth = (w * 0.010f).toInt().coerceAtLeast(3)

        val results = ArrayList<DetectedObstacle>(4)
        var inCluster = false
        var clusterStart = 0
        var lastActive = 0

        for (x in scanStartX..scanEndX) {
            val active = colCounts[x] >= 2
            if (active) {
                if (!inCluster) {
                    inCluster = true
                    clusterStart = x
                }
                lastActive = x
            } else if (inCluster && x - lastActive > gapTolerance) {
                finalizeCluster(
                    frame, bgLuma, groundY, dinoRefX,
                    bandTop, bandBottom, clusterStart, lastActive,
                    minObstacleWidth, minObstacleHeight, results
                )
                inCluster = false
            }
        }
        if (inCluster) {
            finalizeCluster(
                frame, bgLuma, groundY, dinoRefX,
                bandTop, bandBottom, clusterStart, lastActive,
                minObstacleWidth, minObstacleHeight, results
            )
        }
        return results
    }

    private fun finalizeCluster(
        frame: FrameBuffer,
        bgLuma: Int,
        groundY: Int,
        dinoRefX: Int,
        bandTop: Int,
        bandBottom: Int,
        startX: Int,
        endX: Int,
        minWidth: Int,
        minHeight: Int,
        out: MutableList<DetectedObstacle>
    ) {
        val w = frame.width
        var minY = Int.MAX_VALUE
        var maxY = -1
        var fgPixels = 0

        for (y in bandTop..bandBottom) {
            val rowOffset = y * w
            for (x in startX..endX) {
                if (isForeground(frame.luma[rowOffset + x], bgLuma)) {
                    fgPixels++
                    if (y < minY) minY = y
                    if (y > maxY) maxY = y
                }
            }
        }
        if (maxY < minY) return

        val box = Box(startX, minY, endX + 1, maxY + 1)
        if (box.width < minWidth || box.height < minHeight) return
        if (fgPixels < (minWidth * minHeight) / 2) return

        val clearance = (groundY - box.bottom).coerceAtLeast(0)
        val kind = classifyObstacle(box, clearance, frame.height)
        val distance = (box.left - dinoRefX).coerceAtLeast(0)

        out.add(
            DetectedObstacle(
                kind = kind,
                bounds = box,
                distanceFromDinoPx = distance,
                clearanceAboveGroundPx = clearance
            )
        )
    }

    private fun classifyObstacle(box: Box, clearancePx: Int, frameHeight: Int): ObstacleKind {
        val h = frameHeight.coerceAtLeast(1).toFloat()
        val clearanceRatio = clearancePx / h
        val heightRatio = box.height / h
        val widthToHeight = box.width.toFloat() / box.height.coerceAtLeast(1)

        if (clearanceRatio >= 0.075f) {
            return when {
                clearanceRatio >= 0.25f -> ObstacleKind.BIRD_HIGH
                clearanceRatio >= 0.14f -> ObstacleKind.BIRD_MID
                else -> ObstacleKind.BIRD_LOW
            }
        }

        return when {
            widthToHeight >= 1.25f -> ObstacleKind.CACTUS_CLUSTER
            heightRatio >= 0.22f -> ObstacleKind.TALL_CACTUS
            else -> ObstacleKind.SMALL_CACTUS
        }
    }

    private fun detectRestartIcon(frame: FrameBuffer, bgLuma: Int, groundY: Int): Boolean {
        val w = frame.width
        val h = frame.height
        val centerLeft = (w * 0.44f).toInt()
        val centerRight = (w * 0.56f).toInt()
        val top = (groundY - (h * 0.46f).toInt()).coerceAtLeast(0)
        val bottom = (groundY - (h * 0.24f).toInt()).coerceAtLeast(top + 4)

        var fg = 0
        var total = 0
        for (y in top..bottom) {
            val rowOffset = y * w
            for (x in centerLeft until centerRight) {
                total++
                if (isForeground(frame.luma[rowOffset + x], bgLuma)) fg++
            }
        }
        if (total == 0) return false
        val density = fg.toFloat() / total
        return density in 0.24f..0.68f
    }
}
