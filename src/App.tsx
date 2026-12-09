import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Header';
import AnalyticsTracker from './components/AnalyticsTracker';
import Footer from './components/Footer';
import ErrorBoundary from './components/ErrorBoundary';

// Code-splitting por ruta para carga móvil ultrarrápida (Fase P1)
const Home = lazy(() => import('./pages/Home'));
const CouplesLanding = lazy(() => import('./pages/CouplesLanding'));
const CreateSong = lazy(() => import('./pages/CreateSong'));
const MySongs = lazy(() => import('./pages/MySongs'));
const MyMemories = lazy(() => import('./pages/MyMemories'));
const MemoryGallery = lazy(() => import('./pages/MemoryGallery'));
const MemoryCustomizer = lazy(() => import('./pages/MemoryCustomizer'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const SongPlayer = lazy(() => import('./pages/SongPlayer'));
const FatherLanding = lazy(() => import('./pages/FatherLanding'));
const PublicGiftPlayer = lazy(() => import('./pages/PublicGiftPlayer'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const TermsOfService = lazy(() => import('./pages/TermsOfService'));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-10 h-10 border-4 border-naranja-200 border-t-naranja-500 rounded-full animate-spin mb-3" />
      <p className="text-xs font-bold uppercase tracking-widest text-ink-600/50">Cargando...</p>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <Router>
      <AnalyticsTracker />
      <div className="min-h-screen relative overflow-hidden bg-[#FDF7F8]">
        <Header />
        
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/parejas" element={<CouplesLanding />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/crear-cancion" element={<CreateSong />} />
            <Route path="/regalo-papa" element={<FatherLanding />} />
            <Route path="/cancion-para-papa" element={<FatherLanding />} />
            <Route path="/mis-canciones" element={<MySongs />} />
            <Route path="/cancion/:id" element={<SongPlayer />} />

            <Route path="/mis-recuerdos" element={<MyMemories />} />
            <Route path="/galeria-recuerdos" element={<MemoryGallery />} />
            <Route path="/personalizar-cuadro" element={<MemoryCustomizer />} />
            <Route path="/personalizar-cuadro/:id" element={<MemoryCustomizer />} />
            <Route path="/escuchar/:id" element={<PublicGiftPlayer />} />
            <Route path="/loveflix/:id" element={<PublicGiftPlayer />} />
            <Route path="/privacidad" element={<PrivacyPolicy />} />
            <Route path="/terminos" element={<TermsOfService />} />
            
            {/* Catch-all route para evitar pantallas en blanco si la URL (ej. por Meta Ads) viene rota */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <Footer />
      </div>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
