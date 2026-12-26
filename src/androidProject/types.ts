export type ProjectCategory =
  | 'Build & Config'
  | 'Manifest & Resources'
  | 'Core'
  | 'Vision Engine'
  | 'Timing & Decision'
  | 'Screen Capture'
  | 'Accessibility Control'
  | 'Jetpack Compose UI'
  | 'Tests'
  | 'Documentation';

export interface ProjectFile {
  /** Path relative to the DragoDinoAI project root, using forward slashes */
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'toml' | 'properties' | 'proguard' | 'markdown';
  category: ProjectCategory;
  summary: string;
  content: string;
}
