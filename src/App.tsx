import { useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './pages/HomePage';
import { LayoutPage } from './pages/LayoutPage';
import { PlotDetailModal } from './components/PlotDetailModal';
import { InfoDrawerModal } from './components/InfoDrawerModal';
import { AdminPortalModal } from './components/AdminPortalModal';
import { CameraHandle } from './components/Masterplan3D';
import { InfoDrawerTab, MergedPlot } from './types';

function readRoute(): 'home' | 'layout' {
  const hash = window.location.hash || '#/';
  return hash.startsWith('#/layout') ? 'layout' : 'home';
}

function AppShell() {
  const { plots } = useApp();
  const [route, setRoute] = useState<'home' | 'layout'>(readRoute);
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<InfoDrawerTab | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);

  const cameraRef = useRef<CameraHandle | null>(null);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const goLayout = () => {
    window.location.hash = '#/layout';
    setRoute('layout');
  };

  const goHome = () => {
    window.location.hash = '#/';
    setRoute('home');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const selectedPlot: MergedPlot | null = selectedPlotId
    ? plots.find((p) => p.id === selectedPlotId) ?? null
    : null;

  const handleSelectPlot = (plot: MergedPlot) => {
    setSelectedPlotId(plot.id);
    cameraRef.current?.flyToPlot(plot);
  };

  const handleFlyToPlot = (plot: MergedPlot) => {
    setSelectedPlotId(plot.id);
    setTimeout(() => {
      cameraRef.current?.flyToPlot(plot);
    }, 60);
    if (route === 'home') {
      document.getElementById('interactive-map')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      {route === 'layout' ? (
        <LayoutPage
          onGoHome={goHome}
          onSelectPlot={handleSelectPlot}
          selectedPlotId={selectedPlotId}
          onOpenDrawer={(tab) => setDrawerTab(tab)}
          onOpenAdmin={() => setAdminOpen(true)}
          cameraRef={cameraRef}
        />
      ) : (
        <HomePage
          onGoLayout={goLayout}
          onSelectPlot={handleSelectPlot}
          selectedPlotId={selectedPlotId}
          onOpenDrawer={(tab) => setDrawerTab(tab)}
          onOpenAdmin={() => setAdminOpen(true)}
          cameraRef={cameraRef}
        />
      )}

      {selectedPlot && (
        <PlotDetailModal
          plot={selectedPlot}
          onClose={() => setSelectedPlotId(null)}
        />
      )}

      {drawerTab && (
        <InfoDrawerModal
          activeTab={drawerTab}
          onTabChange={setDrawerTab}
          onClose={() => setDrawerTab(null)}
          onFlyToPlot={handleFlyToPlot}
        />
      )}

      {adminOpen && <AdminPortalModal onClose={() => setAdminOpen(false)} />}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
