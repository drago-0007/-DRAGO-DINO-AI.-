import { useState } from 'react';
import { downloadAndroidProjectZip, ProjectCategory } from './androidProject';
import { DeviceGuideTab } from './components/DeviceGuideTab';
import { OverviewTab } from './components/OverviewTab';
import { SourceBrowserTab } from './components/SourceBrowserTab';
import { ActiveTab, TopBar } from './components/TopBar';
import { VisionBenchTab } from './components/VisionBenchTab';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedCategory, setSelectedCategory] = useState<ProjectCategory | 'All'>('All');
  const [isZipping, setIsZipping] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);

  const handleOpenCategory = (category: ProjectCategory) => {
    setSelectedCategory(category);
    setActiveTab('sources');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadZip = async () => {
    setZipError(null);
    setIsZipping(true);
    try {
      await downloadAndroidProjectZip();
    } catch (err) {
      setZipError(err instanceof Error ? err.message : 'Failed to package ZIP archive.');
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onDownloadZip={handleDownloadZip}
        isZipping={isZipping}
      />

      {zipError && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-6">
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Could not generate ZIP: {zipError}
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'overview' && (
          <OverviewTab
            onOpenCategory={handleOpenCategory}
            onNavigateTab={setActiveTab}
            onDownloadZip={handleDownloadZip}
            isZipping={isZipping}
          />
        )}
        {activeTab === 'sources' && (
          <SourceBrowserTab
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
          />
        )}
        {activeTab === 'bench' && <VisionBenchTab />}
        {activeTab === 'guide' && <DeviceGuideTab />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500">
          <span>DRAGO DINO AI · Native Kotlin &amp; Jetpack Compose Android controller project</span>
          <span>Local computer vision · No cloud APIs · Source files also saved under /android-project/</span>
        </div>
      </footer>
    </div>
  );
}
