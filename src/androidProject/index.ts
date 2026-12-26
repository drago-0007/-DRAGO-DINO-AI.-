import JSZip from 'jszip';
import { CAPTURE_AND_CONTROL_FILES } from './captureAndControl';
import { COMPOSE_UI_FILES } from './composeUi';
import { CORE_SOURCES } from './coreSources';
import { GRADLE_AND_MANIFEST_FILES } from './gradleAndManifest';
import { TESTS_AND_DOCS_FILES } from './testsAndDocs';
import { ProjectCategory, ProjectFile } from './types';
import { VISION_AND_DECISION_FILES } from './visionAndDecision';

export type { ProjectCategory, ProjectFile } from './types';

export const ANDROID_PROJECT_NAME = 'DragoDinoAI';

export const ANDROID_PROJECT_FILES: ProjectFile[] = [
  ...GRADLE_AND_MANIFEST_FILES,
  ...CORE_SOURCES,
  ...VISION_AND_DECISION_FILES,
  ...CAPTURE_AND_CONTROL_FILES,
  ...COMPOSE_UI_FILES,
  ...TESTS_AND_DOCS_FILES,
];

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Build & Config',
  'Manifest & Resources',
  'Core',
  'Vision Engine',
  'Timing & Decision',
  'Screen Capture',
  'Accessibility Control',
  'Jetpack Compose UI',
  'Tests',
  'Documentation',
];

export function getProjectStats(files: ProjectFile[]) {
  const totalLines = files.reduce((sum, f) => sum + f.content.split('\n').length, 0);
  const kotlinFiles = files.filter((f) => f.language === 'kotlin').length;
  const testFiles = files.filter((f) => f.category === 'Tests').length;
  return {
    totalFiles: files.length,
    kotlinFiles,
    testFiles,
    totalLines,
  };
}

export async function downloadAndroidProjectZip(): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder(ANDROID_PROJECT_NAME);
  if (!root) {
    throw new Error('Could not initialize ZIP archive folder.');
  }

  for (const file of ANDROID_PROJECT_FILES) {
    root.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${ANDROID_PROJECT_NAME}-AndroidProject.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
