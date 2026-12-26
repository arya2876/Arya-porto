import { lazy, Suspense, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { HelmetProvider } from 'react-helmet-async';
import { ThemeProvider } from './context/ThemeContext';
import { PortfolioDataProvider } from './context/PortfolioDataContext';
import Layout from './components/layout/Layout';
import ErrorBoundary from './components/ui/ErrorBoundary';
import VideoLoader from './components/ui/VideoLoader';
import { startSound } from './lib/sound';
import { closeTour, useTour } from './lib/voice';
import SmoothScrollProvider from './components/providers/SmoothScrollProvider';

// Import sections directly (no lazy loading to prevent double loading).
// Urutan render mengikuti NAV_ITEMS di src/data/navigation.js (01-08).
import { NAV_ITEMS } from './data/navigation';
import Hero from './components/sections/Hero';
import About from './components/sections/About';
import Experience from './components/sections/Experience';
import Portfolio from './components/sections/Portfolio';
import Services from './components/sections/Services';
import Achievements from './components/sections/Achievements';
import Playlist from './components/sections/Playlist';
import Contact from './components/sections/Contact';

// Peta id section -> komponen; urutannya ditentukan NAV_ITEMS (single source of truth)
const SECTION_COMPONENTS = {
  home: Hero,
  about: About,
  experience: Experience,
  portfolio: Portfolio,
  services: Services,
  achievements: Achievements,
  playlist: Playlist,
  contact: Contact,
};


import { LoadingProvider, useLoading } from './context/LoadingContext';

// Panel tur baru diunduh saat turnya dimulai.
const TeamRadio = lazy(() => import('./components/voice/TeamRadio'));

function AppContent() {
  const { isLoading, finishLoading } = useLoading();
  const touring = useTour();
  useEffect(startSound, []);

  return (
    <SmoothScrollProvider>
      {/* Minimalist Line Reveal Video Loading Screen */}
      <AnimatePresence>
        {isLoading && (
          <VideoLoader onFinish={finishLoading} />
        )}
      </AnimatePresence>

      {/* Di balik layar pembuka, halamannya belum boleh menerima fokus. */}
      <div {...(isLoading ? { inert: '' } : {})}>
        <Layout>
          {NAV_ITEMS.map(({ id }) => {
            const Section = SECTION_COMPONENTS[id];
            // Hero memasang <section id="home"> sendiri; section lain dibungkus
            // di sini supaya anchor id-nya selalu sama dengan NAV_ITEMS.
            if (id === 'home') return <Section key={id} />;
            return (
              <section key={id} id={id} className="relative">
                <Section />
              </section>
            );
          })}
        </Layout>
      </div>

      <AnimatePresence>
        {touring && (
          <ErrorBoundary key={touring} onError={closeTour}>
            <Suspense fallback={null}>
              <TeamRadio />
            </Suspense>
          </ErrorBoundary>
        )}
      </AnimatePresence>
    </SmoothScrollProvider>
  );
}

/**
 * Main App Component
 */
function App() {
  return (
    <HelmetProvider>
      <ThemeProvider>
        <PortfolioDataProvider>
          <LoadingProvider>
            <AppContent />
          </LoadingProvider>
        </PortfolioDataProvider>
      </ThemeProvider>
    </HelmetProvider>
  );
}

export default App;
