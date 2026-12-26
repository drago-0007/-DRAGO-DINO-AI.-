import { ProjectFile } from './types';

export const VISION_AND_DECISION_FILES: ProjectFile[] = [
  {
    path: 'app/src/main/java/com/dragodino/ai/vision/VisionModels.kt',
    language: 'kotlin',
    category: 'Vision Engine',
    summary: 'Pure Kotlin data models for grayscale frames, bounding boxes, obstacle classes, confidence signals, consecutive gaps, and planned actions.',
    content: `package com.dragodino.ai.vision

data class Box(
    val left: Int,
    val top: Int,
    val right: Int,
    val bottom: Int
) {
    val width: Int get() = (right - left).coerceAtLeast(0)
    val height: Int get() = (bottom - top).coerceAtLeast(0)
    val centerX: Int get() = (left + right) / 2
    val centerY: Int get() = (top + bottom) / 2
}

enum class Polarity(val label: String) {
    DAY("Day (Light background)"),
    NIGHT("Night (Dark background)")
}

enum class DinoPosture(val label: String) {
    STANDING("Standing"),
    DUCKING("Ducking"),
    AIRBORNE("Airborne"),
    UNKNOWN("Not detected")
}

enum class ObstacleKind(val label: String) {
    SMALL_CACTUS("Small cactus"),
    TALL_CACTUS("Tall cactus"),
    CACTUS_CLUSTER("Cactus cluster"),
    BIRD_LOW("Low flying bird"),
    BIRD_MID("Mid-height bird"),
    BIRD_HIGH("High flying bird"),
    UNKNOWN("Unknown obstacle")
}

enum class PlannedAction(val label: String) {
    NONE("No action"),
    RUN("Run"),
    JUMP("Jump"),
    DUCK("Duck (requires supported input)"),
    RESTART_READY("Restart screen detected")
}

data class DetectedObstacle(
    val kind: ObstacleKind,
    val bounds: Box,
    val distanceFromDinoPx: Int,
    val clearanceAboveGroundPx: Int
)

data class DetectionSnapshot(
    val frameWidth: Int,
    val frameHeight: Int,
    val polarity: Polarity,
    val backgroundLuma: Int,
    val groundY: Int?,
    val dinoBounds: Box?,
    val dinoPosture: DinoPosture,
    val obstacles: List<DetectedObstacle>,
    val nearestObstacle: DetectedObstacle?,
    val estimatedSpeedPxPerSec: Float,
    val timeToImpactMs: Float?,
    val plannedAction: PlannedAction,
    val isGameOverScreen: Boolean,
    val statusNote: String,
    val timestampMs: Long,
    val confidence: Float = 0f,
    val groundCoverageRatio: Float = 0f,
    val contrastDelta: Int = 0,
    val hasConsecutiveObstacle: Boolean = false,
    val consecutiveGapPx: Int? = null
)
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/vision/FrameBuffer.kt',
    language: 'kotlin',
    category: 'Vision Engine',
    summary: 'Zero-allocation reusable grayscale luma buffer with bounds-safe pixel access for battery-efficient CV.',
    content: `package com.dragodino.ai.vision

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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/vision/LumaPreprocessor.kt',
    language: 'kotlin',
    category: 'Vision Engine',
    summary: 'Converts RGBA_8888 ImageReader plane bytes directly into a downscaled grayscale ROI respecting rowStride and pixelStride.',
    content: `package com.dragodino.ai.vision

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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/vision/DinoVisionEngine.kt',
    language: 'kotlin',
    category: 'Vision Engine',
    summary: 'Zero-allocation local CV engine with tunable sensitivity, Day/Night polarity, ground lock, tight dino silhouette lock, consecutive obstacle tracking, and honest detection confidence.',
    content: `package com.dragodino.ai.vision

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
            nearest != null && hasConsecutive -> "Locked onto \${nearest.kind.label} at \${nearest.distanceFromDinoPx} px (consecutive obstacle \${consecutiveGapPx} px behind)."
            nearest != null -> "Locked onto \${nearest.kind.label} at \${nearest.distanceFromDinoPx} px."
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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/vision/ScoreDigitRecognizer.kt',
    language: 'kotlin',
    category: 'Vision Engine',
    summary: 'Lightweight 5x7 pixel-template score reader for Chrome Dino top-right HUD digits; returns null honestly if unreadable.',
    content: `package com.dragodino.ai.vision

import kotlin.math.abs

/**
 * Reads Chrome Dino's top-right numeric score using compact 5x7 binary templates.
 * Returns null whenever contrast or confidence is too low rather than inventing a score.
 */
class ScoreDigitRecognizer(
    private val foregroundDeltaThreshold: Int = 55,
    private val minMatchScore: Float = 0.72f
) {
    fun readScore(frame: FrameBuffer, bgLuma: Int): Int? {
        val w = frame.width
        val h = frame.height
        val roiLeft = (w * 0.70f).toInt()
        val roiRight = (w * 0.98f).toInt()
        val roiTop = (h * 0.02f).toInt()
        val roiBottom = (h * 0.22f).toInt()
        if (roiRight - roiLeft < 20 || roiBottom - roiTop < 7) return null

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
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/decision/SpeedEstimator.kt',
    language: 'kotlin',
    category: 'Timing & Decision',
    summary: 'Tracks leading obstacle displacement across frames using EMA smoothing to estimate live horizontal scroll speed.',
    content: `package com.dragodino.ai.decision

import com.dragodino.ai.vision.DetectedObstacle

/**
 * Estimates horizontal scrolling speed (px/s in the downscaled CV coordinate space)
 * by measuring frame-to-frame advancement of the nearest obstacle.
 */
class SpeedEstimator(
    private val defaultSpeedPxPerSec: Float = 290f,
    private val minSpeedPxPerSec: Float = 160f,
    private val maxSpeedPxPerSec: Float = 900f,
    private val smoothingAlpha: Float = 0.28f
) {
    private var previousObstacleLeft: Int? = null
    private var previousTimestampMs: Long? = null
    private var currentEstimate: Float = defaultSpeedPxPerSec

    fun reset() {
        previousObstacleLeft = null
        previousTimestampMs = null
        currentEstimate = defaultSpeedPxPerSec
    }

    fun update(nearestObstacle: DetectedObstacle?, timestampMs: Long): Float {
        if (nearestObstacle == null) {
            previousObstacleLeft = null
            previousTimestampMs = null
            return currentEstimate
        }

        val prevX = previousObstacleLeft
        val prevT = previousTimestampMs

        if (prevX != null && prevT != null) {
            val dtMs = timestampMs - prevT
            val dx = prevX - nearestObstacle.bounds.left
            if (dtMs in 16L..350L && dx in 1..220) {
                val measured = (dx / (dtMs / 1000f)).coerceIn(minSpeedPxPerSec, maxSpeedPxPerSec)
                currentEstimate = currentEstimate * (1f - smoothingAlpha) + measured * smoothingAlpha
            }
        }

        previousObstacleLeft = nearestObstacle.bounds.left
        previousTimestampMs = timestampMs
        return currentEstimate
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/decision/AdaptiveTimingTuner.kt',
    language: 'kotlin',
    category: 'Timing & Decision',
    summary: 'Bounded, explainable rule-based heuristic tuner adjusting reaction offsets from local gameplay outcomes. Explicitly not machine learning.',
    content: `package com.dragodino.ai.decision

/**
 * Bounded, explainable rule-based timing adjuster for Adaptive AI mode.
 *
 * NOTE: This is NOT machine learning or a neural network. It uses simple, transparent
 * arithmetic rules constrained to strict millisecond safety bounds.
 */
data class AdaptiveAdjustment(
    val safetyOffsetMs: Float,
    val leadOffsetMs: Float,
    val reason: String
)

object AdaptiveTimingTuner {

    const val MIN_SAFETY_OFFSET_MS = -25f
    const val MAX_SAFETY_OFFSET_MS = 45f
    const val MIN_LEAD_OFFSET_MS = -20f
    const val MAX_LEAD_OFFSET_MS = 40f

    fun adjustAfterGameOver(
        currentSafetyOffsetMs: Float,
        currentLeadOffsetMs: Float,
        lastSpeedPxPerSec: Float,
        hadCloseCallRecently: Boolean,
        lastActionWasJump: Boolean
    ): AdaptiveAdjustment {
        val nextSafety: Float
        val nextLead: Float
        val reason: String

        when {
            hadCloseCallRecently -> {
                nextSafety = (currentSafetyOffsetMs + 7f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
                nextLead = (currentLeadOffsetMs + 5f).coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
                reason = "Crash followed a close call: increased safety margin (+7 ms) and lead (+5 ms)."
            }
            lastSpeedPxPerSec >= 480f -> {
                nextSafety = (currentSafetyOffsetMs + 5f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
                nextLead = (currentLeadOffsetMs + 4f).coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
                reason = "High-speed crash (\${lastSpeedPxPerSec.toInt()} px/s): added early-jump bias (+5/+4 ms)."
            }
            !lastActionWasJump -> {
                nextSafety = (currentSafetyOffsetMs + 6f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
                nextLead = (currentLeadOffsetMs + 2f).coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
                reason = "Crash without recent jump trigger: nudged safety buffer (+6 ms) earlier."
            }
            else -> {
                nextSafety = (currentSafetyOffsetMs + 3f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
                nextLead = currentLeadOffsetMs.coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
                reason = "Standard crash recovery: gentle safety margin nudge (+3 ms)."
            }
        }

        return AdaptiveAdjustment(nextSafety, nextLead, reason)
    }

    fun adjustAfterLongCleanRun(
        currentSafetyOffsetMs: Float,
        currentLeadOffsetMs: Float,
        runJumps: Long
    ): AdaptiveAdjustment {
        if (runJumps < 12L) {
            return AdaptiveAdjustment(
                safetyOffsetMs = currentSafetyOffsetMs.coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS),
                leadOffsetMs = currentLeadOffsetMs.coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS),
                reason = "Run had fewer than 12 jumps; offsets unchanged."
            )
        }
        val nextSafety = (currentSafetyOffsetMs - 2f).coerceIn(MIN_SAFETY_OFFSET_MS, MAX_SAFETY_OFFSET_MS)
        val nextLead = (currentLeadOffsetMs - 1f).coerceIn(MIN_LEAD_OFFSET_MS, MAX_LEAD_OFFSET_MS)
        return AdaptiveAdjustment(
            safetyOffsetMs = nextSafety,
            leadOffsetMs = nextLead,
            reason = "Clean run ($runJumps jumps): trimmed excess buffer (-2/-1 ms) to stay crisp."
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/dragodino/ai/decision/JumpTimingController.kt',
    language: 'kotlin',
    category: 'Timing & Decision',
    summary: 'Pure Kotlin decision engine computing TTI, confidence gating, consecutive-obstacle boosts, close-call tagging, and preserved cooldowns.',
    content: `package com.dragodino.ai.decision

import com.dragodino.ai.vision.DetectedObstacle
import com.dragodino.ai.vision.DinoPosture
import com.dragodino.ai.vision.ObstacleKind
import com.dragodino.ai.vision.PlannedAction

data class TimingParameters(
    val safetyMarginMs: Float = 55f,
    val estimatedGestureLatencyMs: Float = 45f,
    val jumpLeadBaseMs: Float = 175f,
    val duckLeadBaseMs: Float = 140f,
    val consecutiveBoostMs: Float = 24f,
    val minJumpCooldownMs: Long = 220L,
    val minConfidence: Float = 0.50f
)

data class TimingDecision(
    val action: PlannedAction,
    val timeToImpactMs: Float?,
    val triggerThresholdMs: Float?,
    val reason: String,
    val wasCloseCall: Boolean = false,
    val wasConsecutive: Boolean = false
)

/**
 * Computes when to jump or duck based on obstacle class, pixel distance, detection confidence,
 * consecutive obstacle spacing, and estimated speed. Pure Kotlin for deterministic JVM unit tests.
 */
class JumpTimingController(
    private var params: TimingParameters = TimingParameters()
) {
    private var lastActionTimestampMs: Long = -10_000L

    fun updateParameters(newParams: TimingParameters) {
        params = newParams
    }

    fun reset() {
        lastActionTimestampMs = -10_000L
    }

    fun decide(
        nearestObstacle: DetectedObstacle?,
        estimatedSpeedPxPerSec: Float,
        dinoPosture: DinoPosture,
        isGameOverScreen: Boolean,
        nowMs: Long,
        confidence: Float = 1f,
        hasConsecutiveObstacle: Boolean = false
    ): TimingDecision {
        if (isGameOverScreen) {
            return TimingDecision(
                action = PlannedAction.RESTART_READY,
                timeToImpactMs = null,
                triggerThresholdMs = null,
                reason = "Game-over icon visible; automatic jumping paused."
            )
        }

        if (confidence < params.minConfidence) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = null,
                triggerThresholdMs = null,
                reason = "Detection confidence (\${(confidence * 100).toInt()}%) below threshold (\${(params.minConfidence * 100).toInt()}%)."
            )
        }

        if (nearestObstacle == null) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = null,
                triggerThresholdMs = null,
                reason = "No obstacle ahead."
            )
        }

        if (estimatedSpeedPxPerSec.isNaN() || estimatedSpeedPxPerSec.isInfinite() || estimatedSpeedPxPerSec <= 1f) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = null,
                triggerThresholdMs = null,
                reason = "Invalid speed estimate; waiting for motion samples."
            )
        }

        val ttiMs = (nearestObstacle.distanceFromDinoPx / estimatedSpeedPxPerSec) * 1000f

        if (nearestObstacle.kind == ObstacleKind.BIRD_HIGH) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = ttiMs,
                triggerThresholdMs = null,
                reason = "High bird clears standing dinosaur safely."
            )
        }

        if (nowMs - lastActionTimestampMs < params.minJumpCooldownMs) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = ttiMs,
                triggerThresholdMs = null,
                reason = "Cooldown active after previous action."
            )
        }

        val clusterExtraMs = when (nearestObstacle.kind) {
            ObstacleKind.CACTUS_CLUSTER -> 28f
            ObstacleKind.TALL_CACTUS -> 16f
            else -> 0f
        }
        val consecutiveExtraMs = if (hasConsecutiveObstacle) params.consecutiveBoostMs else 0f

        val totalLeadMs = when (nearestObstacle.kind) {
            ObstacleKind.BIRD_MID ->
                params.duckLeadBaseMs + params.estimatedGestureLatencyMs + params.safetyMarginMs
            else ->
                params.jumpLeadBaseMs + params.estimatedGestureLatencyMs + params.safetyMarginMs +
                    clusterExtraMs + consecutiveExtraMs
        }

        if (dinoPosture == DinoPosture.AIRBORNE && nearestObstacle.kind != ObstacleKind.BIRD_MID) {
            return TimingDecision(
                action = PlannedAction.RUN,
                timeToImpactMs = ttiMs,
                triggerThresholdMs = totalLeadMs,
                reason = "Dinosaur is already airborne."
            )
        }

        if (ttiMs <= totalLeadMs) {
            lastActionTimestampMs = nowMs
            val action = if (nearestObstacle.kind == ObstacleKind.BIRD_MID) {
                PlannedAction.DUCK
            } else {
                PlannedAction.JUMP
            }
            val closeCall = ttiMs <= (params.estimatedGestureLatencyMs + 55f)
            val tag = when {
                closeCall && hasConsecutiveObstacle -> " [close + consecutive]"
                closeCall -> " [close call]"
                hasConsecutiveObstacle -> " [consecutive]"
                else -> ""
            }
            return TimingDecision(
                action = action,
                timeToImpactMs = ttiMs,
                triggerThresholdMs = totalLeadMs,
                reason = "TTI \${ttiMs.toInt()} ms <= threshold \${totalLeadMs.toInt()} ms for \${nearestObstacle.kind.label}\$tag.",
                wasCloseCall = closeCall,
                wasConsecutive = hasConsecutiveObstacle
            )
        }

        return TimingDecision(
            action = PlannedAction.RUN,
            timeToImpactMs = ttiMs,
            triggerThresholdMs = totalLeadMs,
            reason = "Approaching \${nearestObstacle.kind.label} (\${ttiMs.toInt()} ms away)."
        )
    }
}
`,
  },
];
