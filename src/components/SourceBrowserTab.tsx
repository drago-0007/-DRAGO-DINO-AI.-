import { Check, Copy, Download, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ANDROID_PROJECT_FILES,
  PROJECT_CATEGORIES,
  ProjectCategory,
  ProjectFile,
} from '../androidProject';
import { CodeViewer } from './CodeViewer';

interface SourceBrowserTabProps {
  selectedCategory: ProjectCategory | 'All';
  onCategoryChange: (cat: ProjectCategory | 'All') => void;
}

export function SourceBrowserTab({
  selectedCategory,
  onCategoryChange,
}: SourceBrowserTabProps) {
  const [query, setQuery] = useState('');
  const [activePath, setActivePath] = useState<string>(
    () =>
      ANDROID_PROJECT_FILES.find((f) => f.path.endsWith('DinoVisionEngine.kt'))?.path ??
      ANDROID_PROJECT_FILES[0].path
  );
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ANDROID_PROJECT_FILES.filter((file) => {
      if (selectedCategory !== 'All' && file.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        file.path.toLowerCase().includes(q) ||
        file.summary.toLowerCase().includes(q) ||
        file.category.toLowerCase().includes(q)
      );
    });
  }, [query, selectedCategory]);

  const activeFile: ProjectFile | undefined = useMemo(() => {
    return (
      filteredFiles.find((f) => f.path === activePath) ??
      ANDROID_PROJECT_FILES.find((f) => f.path === activePath) ??
      filteredFiles[0]
    );
  }, [filteredFiles, activePath]);

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadSingle = () => {
    if (!activeFile) return;
    const filename = activeFile.path.split('/').pop() ?? 'file.txt';
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left explorer sidebar */}
        <aside className="lg:col-span-4 xl:col-span-3 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 p-4 space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter files..."
                aria-label="Filter Android project files"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
            <label className="block">
              <span className="sr-only">Filter by module category</span>
              <select
                value={selectedCategory}
                onChange={(e) => onCategoryChange(e.target.value as ProjectCategory | 'All')}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              >
                <option value="All">All modules ({ANDROID_PROJECT_FILES.length})</option>
                {PROJECT_CATEGORIES.map((cat) => {
                  const count = ANDROID_PROJECT_FILES.filter((f) => f.category === cat).length;
                  return (
                    <option key={cat} value={cat}>
                      {cat} ({count})
                    </option>
                  );
                })}
              </select>
            </label>
          </div>

          <div className="max-h-[640px] overflow-y-auto divide-y divide-slate-100">
            {filteredFiles.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No files match "{query}".
              </div>
            ) : (
              filteredFiles.map((file) => {
                const name = file.path.split('/').pop() ?? file.path;
                const dir = file.path.slice(0, file.path.length - name.length);
                const selected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setActivePath(file.path)}
                    className={`w-full px-4 py-2.5 text-left transition-colors ${
                      selected
                        ? 'bg-teal-50 text-teal-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <p className="truncate text-sm font-medium">{name}</p>
                    <p className="truncate font-mono text-[11px] text-slate-400">
                      {dir || 'root/'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Main code viewer */}
        <section className="lg:col-span-8 xl:col-span-9 rounded-xl border border-slate-200 bg-white overflow-hidden">
          {activeFile ? (
            <>
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-4 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate font-mono text-xs font-medium text-slate-800">
                    DragoDinoAI/{activeFile.path}
                  </p>
                  <p className="text-sm text-slate-600">{activeFile.summary}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {activeFile.category} · {activeFile.language} ·{' '}
                    {activeFile.content.split('\n').length} lines
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    {copied ? (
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
                  <button
                    type="button"
                    onClick={handleDownloadSingle}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>File</span>
                  </button>
                </div>
              </div>

              <div className="max-h-[640px] overflow-auto">
                <CodeViewer code={activeFile.content} language={activeFile.language} />
              </div>
            </>
          ) : (
            <div className="p-10 text-center text-sm text-slate-500">
              Select a file from the left sidebar to inspect its source code.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
