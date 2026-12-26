import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'drago_dino_device_checklist_v1';

const CHECKLIST_STEPS = [
  {
    id: 'import',
    title: 'Extract ZIP and open DragoDinoAI in Android Studio Ladybug (2024.2+)',
    detail: 'Confirm JDK 17 is selected under Settings > Build, Execution, Deployment > Gradle.',
  },
  {
    id: 'tests',
    title: 'Run JVM unit tests via ./gradlew testDebugUnitTest',
    detail: 'Verifies obstacle classification, Day/Night polarity, timing thresholds, and 5×7 score OCR.',
  },
  {
    id: 'install',
    title: 'Install debug APK onto a physical Android phone running Google Chrome',
    detail: 'Avoid emulators for timing calibration — software rendering skews dispatchGesture latency.',
  },
  {
    id: 'accessibility',
    title: 'Enable DRAGO DINO AI Gesture Controller in Android Accessibility Settings',
    detail: 'Gestures are gated strictly to Chrome; canRetrieveWindowContent is false. Only the foreground package name is observed so control pauses on leaving Chrome.',
  },
  {
    id: 'manual_tap',
    title: 'Verify gesture injection with Send Test Tap inside Manual Control Fallback',
    detail: 'Confirms Android permits AccessibilityService taps before turning on automated monitoring.',
  },
  {
    id: 'consent',
    title: 'Press Start and explicitly approve Android MediaProjection consent',
    detail: 'On Android 14+, each new session requires fresh consent; background auto-restart is blocked.',
  },
  {
    id: 'chrome_guard',
    title: 'Confirm auto-pause when switching away from Chrome',
    detail: 'Verify status changes to Waiting for Chrome whenever Home, Settings, or another app opens.',
  },
  {
    id: 'polarity',
    title: 'Test both Day and Night modes in chrome://dino',
    detail: 'Confirm groundY locks accurately and tune ROI Top/Bottom if your notch or toolbar offsets the canvas.',
  },
];

const LIMITATIONS = [
  {
    area: 'Android 14+ MediaProjection',
    impact: 'Single-use consent token per session',
    mitigation: 'Service calls startForeground() with FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION first, registers MediaProjection.Callback before createVirtualDisplay(), and prompts again after stop.',
  },
  {
    area: 'Chrome Mobile Ducking',
    impact: 'Vanilla chrome://dino touch only maps to Jump',
    mitigation: 'Default mode uses Jump-only with honest warnings on mid-height birds. An experimental short hold-swipe toggle exists in Tune.',
  },
  {
    area: 'Accessibility Gesture Latency',
    impact: '~35–100 ms OS dispatch overhead',
    mitigation: 'JumpTimingController explicitly adds estimatedGestureLatencyMs + safetyMarginMs to time-to-impact lead thresholds.',
  },
  {
    area: 'Canvas Opacity / No DOM',
    impact: 'Chrome exposes no game nodes via accessibility tree',
    mitigation: 'Uses local luma pixel projection instead of hierarchy scraping; canRetrieveWindowContent stays false for privacy.',
  },
  {
    area: 'Battery & Thermals',
    impact: 'Continuous screen capture drains power',
    mitigation: 'Captures at half resolution, processes a 480px-wide ROI with zero steady-state allocations, and caps at 14 FPS under Battery Saver.',
  },
];

const CLI_COMMANDS = `# Optional once locally if gradle-wrapper.jar is not generated yet
gradle wrapper --gradle-version 8.10.2

./gradlew testDebugUnitTest
./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb logcat -s DragoDinoAI:V`;

export function DeviceGuideTab() {
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [copiedCmd, setCopiedCmd] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // Ignore storage quota errors
    }
  }, [checked]);

  const completedCount = CHECKLIST_STEPS.filter((s) => checked[s.id]).length;

  const copyCommands = async () => {
    await navigator.clipboard.writeText(CLI_COMMANDS);
    setCopiedCmd(true);
    window.setTimeout(() => setCopiedCmd(false), 1600);
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-10 space-y-10">
      <div className="max-w-3xl space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Physical device guide &amp; Android limits
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">
          Honest engineering notes covering platform restrictions enforced by Android 14/15 and
          Google Chrome, plus a step-by-step verification checklist for your phone.
        </p>
      </div>

      {/* Build & ADB Commands */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Gradle &amp; ADB commands</h2>
          <button
            type="button"
            onClick={copyCommands}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {copiedCmd ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
        <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-relaxed text-slate-800">
          {CLI_COMMANDS}
        </pre>
      </section>

      {/* Honest limitations matrix */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">
          Known Android &amp; Chrome limitations
        </h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Constraint</th>
                <th className="px-5 py-3">Real-world behavior</th>
                <th className="px-5 py-3">How DRAGO DINO AI handles it</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {LIMITATIONS.map((row) => (
                <tr key={row.area}>
                  <td className="px-5 py-4 font-medium text-slate-900 whitespace-nowrap align-top">
                    {row.area}
                  </td>
                  <td className="px-5 py-4 text-slate-700 align-top">{row.impact}</td>
                  <td className="px-5 py-4 text-slate-600 align-top">{row.mitigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Physical device checklist */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              Physical device test checklist
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Progress saves locally in your browser.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
            {completedCount} / {CHECKLIST_STEPS.length} complete
          </span>
        </div>

        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {CHECKLIST_STEPS.map((step) => {
            const done = !!checked[step.id];
            return (
              <label
                key={step.id}
                className="flex cursor-pointer items-start gap-4 px-5 py-4 transition-colors hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() =>
                    setChecked((prev) => ({ ...prev, [step.id]: !prev[step.id] }))
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-teal-700"
                />
                <div className="space-y-0.5">
                  <p className={`text-sm font-medium ${done ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                    {step.title}
                  </p>
                  <p className="text-xs text-slate-500">{step.detail}</p>
                </div>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}
