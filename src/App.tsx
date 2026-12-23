import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './pages/HomePage';
import { LayoutPage } from './pages/LayoutPage';
import type { CameraHandle } from './components/Masterplan3D';
import { InfoDrawerTab, MergedPlot } from './types';

const PlotDetailModal = lazy(() =>
  import('./components/PlotDetailModal').then((m) => ({ default: m.PlotDetailModal }))
);
const InfoDrawerModal = lazy(() =>
  import('./components/InfoDrawerModal').then((m) => ({ default: m.InfoDrawerModal }))
);
const AdminPortalModal = lazy(() =>
  import('./components/AdminPortalModal').then((m) => ({ default: m.AdminPortalModal }))
);

type AppRoute = 'home' | 'layout' | 'login';

function readRoute(): AppRoute {
  const hash = (window.location.hash || '#/').toLowerCase();
  if (hash.startsWith('#/layout')) return 'layout';
  if (hash.startsWith('#/login') || hash.startsWith('#/admin')) return 'login';
  return 'home';
}

function ModalFallback() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 text-xs text-slate-300">
      Loading...
    </div>
  );
}

function AppShell() {
  const { plots } = useApp();
  const [route, setRoute] = useState<AppRoute>(readRoute);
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

  const goLogin = () => {
    setAdminOpen(false);
    window.location.hash = '#/login';
    setRoute('login');
    window.scrollTo({ top: 0, behavior: 'auto' });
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

  if (route === 'login') {
    return (
      <Suspense fallback={<ModalFallback />}>
        <AdminPortalModal fullPage onGoHome={goHome} />
      </Suspense>
    );
  }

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
        <Suspense fallback={<ModalFallback />}>
          <PlotDetailModal
            plot={selectedPlot}
            onClose={() => setSelectedPlotId(null)}
          />
        </Suspense>
      )}

      {drawerTab && (
        <Suspense fallback={<ModalFallback />}>
          <InfoDrawerModal
            activeTab={drawerTab}
            onTabChange={setDrawerTab}
            onClose={() => setDrawerTab(null)}
            onFlyToPlot={handleFlyToPlot}
          />
        </Suspense>
      )}

      {adminOpen && (
        <Suspense fallback={<ModalFallback />}>
          <AdminPortalModal
            onClose={() => setAdminOpen(false)}
            onOpenFullPage={goLogin}
          />
        </Suspense>
      )}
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
