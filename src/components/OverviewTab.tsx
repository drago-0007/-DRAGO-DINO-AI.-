import { ArrowRight } from 'lucide-react';
import {
  ANDROID_PROJECT_FILES,
  getProjectStats,
  ProjectCategory,
} from '../androidProject';
import { ActiveTab } from './TopBar';

interface OverviewTabProps {
  onOpenCategory: (category: ProjectCategory) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onDownloadZip: () => void;
  isZipping: boolean;
}

const MODULE_SUMMARY: {
  category: ProjectCategory;
  packageName: string;
  role: string;
}[] = [
  {
    category: 'Build & Config',
    packageName: 'gradle / app / .github',
    role: 'AGP 8.7.3, Kotlin 2.0.21, Compose BOM, SDK 35, JDK 17, GitHub Actions APK workflow + failure summary',
  },
  {
    category: 'Manifest & Resources',
    packageName: 'res / xml',
    role: 'MediaProjection FGS type, gesture-enabled accessibility XML, backup rules, adaptive icons',
  },
  {
    category: 'Core',
    packageName: 'com.dragodino.ai.core',
    role: '6 BotMode profiles, StateFlow hub, permission evaluator, local stats & settings stores',
  },
  {
    category: 'Vision Engine',
    packageName: 'com.dragodino.ai.vision',
    role: 'Zero-alloc luma ROI, tunable sensitivity, tight dino lock, consecutive gaps, real confidence & score OCR',
  },
  {
    category: 'Timing & Decision',
    packageName: 'com.dragodino.ai.decision',
    role: 'EMA speed estimator, confidence-gated TTI, consecutive boosts & bounded rule-based adaptive tuner',
  },
  {
    category: 'Screen Capture',
    packageName: 'com.dragodino.ai.capture',
    role: 'Android 14–16 MediaProjection FGS, onTimeout shutdown, Emergency Stop & crash/session tracking',
  },
  {
    category: 'Accessibility Control',
    packageName: 'com.dragodino.ai.control',
    role: 'Cross-app exit auto-pause, Emergency Halt, Manual Override & WindowMetrics tap coordinates',
  },
  {
    category: 'Jetpack Compose UI',
    packageName: 'com.dragodino.ai.ui',
    role: '4-tab mobile UI (Dashboard, Modes, Stats, Setup), Emergency Stop, sliders & manual fallback tap',
  },
  {
    category: 'Tests',
    packageName: 'src/test/...',
    role: '8 JVM unit test suites: vision, timing, modes/tuner, permissions, lifecycle, score OCR, speed & Chrome guard',
  },
];

export function OverviewTab({
  onOpenCategory,
  onNavigateTab,
  onDownloadZip,
  isZipping,
}: OverviewTabProps) {
  const stats = getProjectStats(ANDROID_PROJECT_FILES);

  return (
    <div className="mx-auto max-w-7xl px-6 py-10 space-y-12">
      {/* Hero section */}
      <section className="grid gap-10 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
          <p className="text-xs font-medium text-teal-700 tracking-wide">
            Native Android project · Kotlin &amp; Jetpack Compose · Zero cloud APIs
          </p>
          <h1
            className="text-4xl font-bold tracking-tight text-slate-900 sm:text-[2.75rem] leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Automatic controller for original Chrome Dino
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-600">
            DRAGO DINO AI is a complete Android Studio project that observes{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[13px] text-slate-800">
              chrome://dino
            </code>{' '}
            via consented MediaProjection capture, classifies obstacles with a lightweight
            local computer-vision pipeline, and dispatches permitted gestures through a
            Chrome-scoped AccessibilityService. No game clone is included.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={onDownloadZip}
              disabled={isZipping}
              className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
            >
              {isZipping ? 'Packaging archive...' : 'Download Android Project'}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('sources')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <span>Browse source files</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('bench')}
              className="text-sm font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline whitespace-nowrap"
            >
              Open Vision Bench
            </button>
          </div>
        </div>

        {/* Clean architecture diagram */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">On-device pipeline</h2>
            <p className="mt-1 text-xs text-slate-500">
              All frame analysis runs locally on a dedicated HandlerThread. No INTERNET permission declared.
            </p>
          </div>
          <svg
            viewBox="0 0 420 270"
            className="mt-5 w-full h-auto"
            role="img"
            aria-label="DRAGO DINO AI local Android architecture flow"
          >
            <defs>
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
              </marker>
            </defs>

            {/* Row 1 */}
            <rect x="8" y="16" width="176" height="52" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
            <text x="96" y="38" textAnchor="middle" className="fill-slate-900 text-[12px] font-semibold">
              Google Chrome
            </text>
            <text x="96" y="55" textAnchor="middle" className="fill-slate-500 text-[10px]">
              chrome://dino canvas
            </text>

            <line x1="184" y1="42" x2="228" y2="42" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#arrow)" />

            <rect x="234" y="16" width="178" height="52" rx="8" fill="#f0fdfa" stroke="#0f766e" />
            <text x="323" y="38" textAnchor="middle" className="fill-slate-900 text-[12px] font-semibold">
              MediaProjection
            </text>
            <text x="323" y="55" textAnchor="middle" className="fill-teal-800 text-[10px]">
              User consent + FGS capture
            </text>

            {/* Connector down */}
            <line x1="323" y1="68" x2="323" y2="102" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#arrow)" />

            {/* Row 2 */}
            <rect x="234" y="108" width="178" height="52" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
            <text x="323" y="130" textAnchor="middle" className="fill-slate-900 text-[12px] font-semibold">
              DinoVisionEngine
            </text>
            <text x="323" y="147" textAnchor="middle" className="fill-slate-500 text-[10px]">
              Luma ROI · zero heap alloc
            </text>

            <line x1="234" y1="134" x2="190" y2="134" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#arrow)" />

            <rect x="8" y="108" width="176" height="52" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
            <text x="96" y="130" textAnchor="middle" className="fill-slate-900 text-[12px] font-semibold">
              JumpTimingController
            </text>
            <text x="96" y="147" textAnchor="middle" className="fill-slate-500 text-[10px]">
              EMA speed + TTI lead math
            </text>

            {/* Connector down */}
            <line x1="96" y1="160" x2="96" y2="194" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#arrow)" />

            {/* Row 3 */}
            <rect x="8" y="200" width="176" height="52" rx="8" fill="#f0fdfa" stroke="#0f766e" />
            <text x="96" y="222" textAnchor="middle" className="fill-slate-900 text-[12px] font-semibold">
              AccessibilityService
            </text>
            <text x="96" y="239" textAnchor="middle" className="fill-teal-800 text-[10px]">
              Chrome-only dispatchGesture
            </text>

            <line x1="184" y1="226" x2="228" y2="226" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#arrow)" />

            <rect x="234" y="200" width="178" height="52" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
            <text x="323" y="222" textAnchor="middle" className="fill-slate-900 text-[12px] font-semibold">
              Compose Dashboard
            </text>
            <text x="323" y="239" textAnchor="middle" className="fill-slate-500 text-[10px]">
              Status · Score · Fallback tap
            </text>
          </svg>
        </div>
      </section>

      {/* Honest verification notice */}
      <section className="rounded-xl border border-amber-200 bg-amber-50/60 px-6 py-4">
        <p className="text-sm text-amber-950">
          <strong className="font-semibold">Verification honesty:</strong> This Android project has not
          been compiled with Gradle or executed on a physical Android phone inside this browser workspace.
          Import the downloaded folder into Android Studio, run{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">./gradlew testDebugUnitTest</code>,
          and verify ROI boundaries and gesture latency on your physical device.
        </p>
      </section>

      {/* Project metrics row */}
      <section className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
        <div className="p-6">
          <p className="text-xs text-slate-500">Project files</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {stats.totalFiles}
          </p>
          <p className="mt-1 text-xs text-slate-500">Gradle, XML, Kotlin &amp; tests</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-slate-500">Total project lines</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {stats.totalLines.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">{stats.kotlinFiles} Kotlin files</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-slate-500">JVM unit test suites</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {stats.testFiles}
          </p>
          <p className="mt-1 text-xs text-slate-500">Vision, timing &amp; score OCR</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-slate-500">External AI / Cloud APIs</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            0
          </p>
          <p className="mt-1 text-xs text-slate-500">No INTERNET permission</p>
        </div>
      </section>

      {/* Module index table */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              Module breakdown
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Select any module row to inspect its source files.
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
            Target SDK 35 · Min SDK 26 · Java 17
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Module</th>
                <th className="px-5 py-3">Package / Path</th>
                <th className="px-5 py-3">Responsibility</th>
                <th className="px-5 py-3 text-right">Files</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MODULE_SUMMARY.map((mod) => {
                const count = ANDROID_PROJECT_FILES.filter((f) => f.category === mod.category).length;
                return (
                  <tr
                    key={mod.category}
                    onClick={() => onOpenCategory(mod.category)}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                      {mod.category}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {mod.packageName}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{mod.role}</td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {count}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
