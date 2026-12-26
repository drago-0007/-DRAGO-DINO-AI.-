import { useMemo, useState } from 'react';

type SimObstacleKind =
  | 'SMALL_CACTUS'
  | 'TALL_CACTUS'
  | 'CACTUS_CLUSTER'
  | 'BIRD_LOW'
  | 'BIRD_MID'
  | 'BIRD_HIGH';

const OBSTACLE_SPECS: Record<
  SimObstacleKind,
  { label: string; width: number; height: number; clearancePx: number }
> = {
  SMALL_CACTUS: { label: 'Small cactus', width: 14, height: 26, clearancePx: 0 },
  TALL_CACTUS: { label: 'Tall cactus', width: 16, height: 48, clearancePx: 0 },
  CACTUS_CLUSTER: { label: 'Cactus cluster', width: 46, height: 30, clearancePx: 0 },
  BIRD_LOW: { label: 'Low flying bird', width: 28, height: 20, clearancePx: 18 },
  BIRD_MID: { label: 'Mid-height bird', width: 28, height: 20, clearancePx: 32 },
  BIRD_HIGH: { label: 'High flying bird', width: 28, height: 20, clearancePx: 58 },
};

// Exact 5x7 matrices mirrored from ScoreDigitRecognizer.kt
const EXACT_5X7_DIGITS = [
  [' ### ', '#   #', '#  ##', '# # #', '##  #', '#   #', ' ### '],
  ['  #  ', ' ##  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
  [' ### ', '#   #', '    #', '  ## ', ' #   ', '#    ', '#####'],
  ['#### ', '    #', '    #', ' ### ', '    #', '    #', '#### '],
  ['   # ', '  ## ', ' # # ', '#  # ', '#####', '   # ', '   # '],
  ['#####', '#    ', '#### ', '    #', '    #', '#   #', ' ### '],
  [' ### ', '#    ', '#    ', '#### ', '#   #', '#   #', ' ### '],
  ['#####', '    #', '   # ', '  #  ', ' #   ', ' #   ', ' #   '],
  [' ### ', '#   #', '#   #', ' ### ', '#   #', '#   #', ' ### '],
  [' ### ', '#   #', '#   #', ' ####', '    #', '    #', ' ### '],
];

export function VisionBenchTab() {
  const [obstacleKind, setObstacleKind] = useState<SimObstacleKind>('SMALL_CACTUS');
  const [distancePx, setDistancePx] = useState<number>(115);
  const [speedPxPerSec, setSpeedPxPerSec] = useState<number>(400);
  const [safetyMarginMs, setSafetyMarginMs] = useState<number>(55);
  const [gestureLatencyMs, setGestureLatencyMs] = useState<number>(45);
  const [polarity, setPolarity] = useState<'DAY' | 'NIGHT'>('DAY');
  const [airborne, setAirborne] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  const frameW = 480;
  const frameH = 180;
  const groundY = 148;
  const dinoBox = { left: 58, right: 82, top: airborne ? groundY - 76 : groundY - 40, bottom: airborne ? groundY - 36 : groundY - 2 };

  const spec = OBSTACLE_SPECS[obstacleKind];
  const obsLeft = Math.min(frameW - 18 - spec.width, dinoBox.right + distancePx);
  const obsBottom = groundY - 2 - spec.clearancePx;
  const obsTop = obsBottom - spec.height;
  const obsRight = obsLeft + spec.width;

  // Exact mirror of JumpTimingController.kt math
  const analysis = useMemo(() => {
    const ttiMs = (distancePx / Math.max(speedPxPerSec, 1)) * 1000;
    const clusterExtraMs =
      obstacleKind === 'CACTUS_CLUSTER' ? 28 : obstacleKind === 'TALL_CACTUS' ? 16 : 0;
    const totalLeadMs =
      obstacleKind === 'BIRD_MID'
        ? 140 + gestureLatencyMs + safetyMarginMs
        : 175 + gestureLatencyMs + safetyMarginMs + clusterExtraMs;

    const triggerDistancePx = Math.round((totalLeadMs / 1000) * speedPxPerSec);

    let action: 'RUN' | 'JUMP' | 'DUCK' | 'RESTART_READY' = 'RUN';
    let reason = '';

    if (gameOver) {
      action = 'RESTART_READY';
      reason = 'Game-over icon visible; automatic jumping paused.';
    } else if (obstacleKind === 'BIRD_HIGH') {
      action = 'RUN';
      reason = 'High bird clears standing dinosaur safely.';
    } else if (airborne && obstacleKind !== 'BIRD_MID') {
      action = 'RUN';
      reason = 'Dinosaur is already airborne.';
    } else if (ttiMs <= totalLeadMs) {
      action = obstacleKind === 'BIRD_MID' ? 'DUCK' : 'JUMP';
      reason = `TTI ${Math.round(ttiMs)} ms <= threshold ${Math.round(totalLeadMs)} ms for ${spec.label}.`;
    } else {
      action = 'RUN';
      reason = `Approaching ${spec.label} (${Math.round(ttiMs)} ms away).`;
    }

    return {
      ttiMs,
      totalLeadMs,
      triggerDistancePx,
      action,
      reason,
    };
  }, [distancePx, speedPxPerSec, safetyMarginMs, gestureLatencyMs, obstacleKind, airborne, gameOver, spec.label]);

  const bgColor = polarity === 'DAY' ? '#f7f7f7' : '#18181b';
  const fgColor = polarity === 'DAY' ? '#535353' : '#e4e4e7';
  const triggerLineX = Math.min(frameW - 12, dinoBox.right + analysis.triggerDistancePx);

  return (
    <div className="mx-auto max-w-7xl px-6 py-10 space-y-10">
      <div className="max-w-3xl space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Vision &amp; timing calibration bench
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">
          Static diagnostic cross-section mirroring the exact 480×180 ROI geometry and timing
          equations in{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">
            DinoVisionEngine.kt
          </code>{' '}
          and{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">
            JumpTimingController.kt
          </code>
          . This is a mathematical calibration tool, not a game clone.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Controls */}
        <section className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <label htmlFor="obstacle-select" className="block text-xs font-medium text-slate-600">
              Obstacle class
            </label>
            <select
              id="obstacle-select"
              value={obstacleKind}
              onChange={(e) => setObstacleKind(e.target.value as SimObstacleKind)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
            >
              {Object.entries(OBSTACLE_SPECS).map(([key, val]) => (
                <option key={key} value={key}>
                  {val.label}
                </option>
              ))}
            </select>
          </div>

          <SliderRow
            label="Distance from dino"
            valueText={`${distancePx} px`}
            min={20}
            max={340}
            value={distancePx}
            onChange={setDistancePx}
          />
          <SliderRow
            label="Estimated speed"
            valueText={`${speedPxPerSec} px/s`}
            min={180}
            max={850}
            step={10}
            value={speedPxPerSec}
            onChange={setSpeedPxPerSec}
          />
          <SliderRow
            label="Safety margin"
            valueText={`${safetyMarginMs} ms`}
            min={10}
            max={160}
            value={safetyMarginMs}
            onChange={setSafetyMarginMs}
          />
          <SliderRow
            label="Estimated gesture latency"
            valueText={`${gestureLatencyMs} ms`}
            min={20}
            max={120}
            value={gestureLatencyMs}
            onChange={setGestureLatencyMs}
          />

          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">Chrome polarity</span>
              <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-medium">
                {(['DAY', 'NIGHT'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPolarity(p)}
                    className={`rounded-md px-3 py-1 transition-colors ${
                      polarity === p ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    {p === 'DAY' ? 'Day' : 'Night'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Dino already airborne</span>
              <input
                type="checkbox"
                checked={airborne}
                onChange={(e) => setAirborne(e.target.checked)}
                className="h-4 w-4 accent-teal-700"
              />
            </label>

            <label className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Restart icon visible (Game Over)</span>
              <input
                type="checkbox"
                checked={gameOver}
                onChange={(e) => setGameOver(e.target.checked)}
                className="h-4 w-4 accent-teal-700"
              />
            </label>
          </div>
        </section>

        {/* Static ROI diagnostic viewport + numeric output */}
        <section className="lg:col-span-8 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
              <span className="font-medium text-slate-900">Synthetic 480×180 ROI Frame</span>
              <span className="font-mono tabular-nums">
                {polarity === 'DAY' ? 'bgLuma 247 (Day)' : 'bgLuma 24 (Night)'} · groundY={groundY}
              </span>
            </div>

            <div className="p-4">
              <svg
                viewBox={`0 0 ${frameW} ${frameH}`}
                className="w-full h-auto rounded-lg border border-slate-200"
                role="img"
                aria-label="Static computer vision ROI bounding box diagram"
              >
                {/* Background */}
                <rect x="0" y="0" width={frameW} height={frameH} fill={bgColor} />

                {/* Dino search zone */}
                <rect
                  x={frameW * 0.04}
                  y={groundY - frameH * 0.52}
                  width={frameW * 0.26}
                  height={frameH * 0.52 - 2}
                  fill="none"
                  stroke="#94a3b8"
                  strokeDasharray="4 3"
                  strokeWidth="1"
                />

                {/* Ground baseline */}
                <line x1="10" y1={groundY} x2={frameW - 10} y2={groundY} stroke={fgColor} strokeWidth="2" />
                <line x1="0" y1={groundY} x2={frameW} y2={groundY} stroke="#0f766e" strokeWidth="1" strokeDasharray="3 3" opacity="0.65" />

                {/* Trigger threshold line */}
                {obstacleKind !== 'BIRD_HIGH' && !gameOver && (
                  <g>
                    <line
                      x1={triggerLineX}
                      y1="26"
                      x2={triggerLineX}
                      y2={groundY}
                      stroke="#d97706"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                    <text
                      x={triggerLineX}
                      y="20"
                      textAnchor="middle"
                      className="fill-amber-600 text-[9px] font-mono font-semibold"
                    >
                      Trigger {analysis.triggerDistancePx}px
                    </text>
                  </g>
                )}

                {/* Dino silhouette placeholder rectangle */}
                <rect
                  x={dinoBox.left}
                  y={dinoBox.top}
                  width={dinoBox.right - dinoBox.left}
                  height={dinoBox.bottom - dinoBox.top}
                  fill={fgColor}
                  opacity="0.88"
                />
                <rect
                  x={dinoBox.left - 1}
                  y={dinoBox.top - 1}
                  width={dinoBox.right - dinoBox.left + 2}
                  height={dinoBox.bottom - dinoBox.top + 2}
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="1.5"
                />

                {/* Obstacle silhouette */}
                <rect
                  x={obsLeft}
                  y={obsTop}
                  width={spec.width}
                  height={spec.height}
                  fill={fgColor}
                  opacity="0.88"
                />
                <rect
                  x={obsLeft - 1}
                  y={obsTop - 1}
                  width={spec.width + 2}
                  height={spec.height + 2}
                  fill="none"
                  stroke={
                    analysis.action === 'JUMP'
                      ? '#dc2626'
                      : analysis.action === 'DUCK'
                        ? '#d97706'
                        : '#0284c7'
                  }
                  strokeWidth="1.5"
                />

                {/* Distance arrow */}
                <line
                  x1={dinoBox.right + 2}
                  y1={groundY - 12}
                  x2={obsLeft - 2}
                  y2={groundY - 12}
                  stroke={polarity === 'DAY' ? '#334155' : '#cbd5e1'}
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <text
                  x={(dinoBox.right + obsLeft) / 2}
                  y={groundY - 16}
                  textAnchor="middle"
                  className={polarity === 'DAY' ? 'fill-slate-700 text-[9px] font-mono' : 'fill-slate-200 text-[9px] font-mono'}
                >
                  {distancePx}px
                </text>

                {/* Optional game over box */}
                {gameOver && (
                  <g>
                    <rect
                      x={frameW * 0.44}
                      y={groundY - frameH * 0.46}
                      width={frameW * 0.12}
                      height={frameH * 0.22}
                      fill={fgColor}
                      opacity="0.4"
                      stroke="#dc2626"
                      strokeDasharray="3 2"
                    />
                    <text
                      x={frameW * 0.5}
                      y={groundY - frameH * 0.34}
                      textAnchor="middle"
                      className="fill-red-700 text-[9px] font-semibold"
                    >
                      Restart ROI
                    </text>
                  </g>
                )}

                {/* Score ROI marker */}
                <rect
                  x={frameW * 0.70}
                  y={frameH * 0.02}
                  width={frameW * 0.28}
                  height={frameH * 0.20}
                  fill="none"
                  stroke="#94a3b8"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={frameW * 0.84}
                  y={frameH * 0.14}
                  textAnchor="middle"
                  className="fill-slate-400 text-[8px] font-mono"
                >
                  Score OCR ROI
                </text>
              </svg>
            </div>
          </div>

          {/* Decision readout */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Planned action</p>
              <p
                className={`mt-1 text-2xl font-semibold tracking-tight ${
                  analysis.action === 'JUMP'
                    ? 'text-teal-700'
                    : analysis.action === 'DUCK'
                      ? 'text-amber-700'
                      : analysis.action === 'RESTART_READY'
                        ? 'text-red-700'
                        : 'text-slate-900'
                }`}
              >
                {analysis.action}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Time to impact</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {Math.round(analysis.ttiMs)} ms
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Trigger threshold</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {Math.round(analysis.totalLeadMs)} ms
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4">
            <p className="text-xs text-slate-500">Exact Kotlin decision explanation</p>
            <p className="mt-1 font-mono text-sm text-slate-900">{analysis.reason}</p>
            {analysis.action === 'DUCK' && (
              <p className="mt-2 text-xs text-amber-800">
                Chrome Android caveat: vanilla touch mode has no native duck binding in chrome://dino.
                On touch-only devices, DRAGO DINO AI defaults to honest warning mode unless you enable
                the experimental short hold-swipe option.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Score template viewer */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            5×7 score digit template bank
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Exact binary templates used by{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              ScoreDigitRecognizer.kt
            </code>{' '}
            to read Chrome&apos;s top-right score offline. Returns{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">null</code> when
            match confidence drops below 72%.
          </p>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-3">
          {EXACT_5X7_DIGITS.map((rows, digit) => (
            <div
              key={digit}
              className="flex flex-col items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
            >
              <svg viewBox="0 0 5 7" className="w-8 h-11" aria-label={`5 by 7 matrix for digit ${digit}`}>
                {rows.map((row, y) =>
                  row.split('').map((ch, x) =>
                    ch === '#' ? (
                      <rect key={`${x}-${y}`} x={x} y={y} width="0.9" height="0.9" fill="#0f172a" />
                    ) : null
                  )
                )}
              </svg>
              <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                {digit}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

interface SliderRowProps {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
}

function SliderRow({ label, valueText, min, max, step = 1, value, onChange }: SliderRowProps) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-mono text-slate-900 tabular-nums">{valueText}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-teal-700"
      />
    </div>
  );
}
