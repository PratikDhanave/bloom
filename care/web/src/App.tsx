import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { lazy, Suspense } from 'react';
import Layout from './components/Layout';
import { isAuthenticated } from './hooks/useAuth';
import { AnimatedPage } from './components/Animations';
import { Skeleton } from './components/Animations';

// Lazy-loaded page components for code splitting
const VisionBoard = lazy(() => import('./pages/VisionBoard'));
const Affirmations = lazy(() => import('./pages/Affirmations'));
const Gratitude = lazy(() => import('./pages/Gratitude'));
const DreamGoals = lazy(() => import('./pages/DreamGoals'));
const Settings = lazy(() => import('./pages/Settings'));
const About = lazy(() => import('./pages/About'));
const Login = lazy(() => import('./pages/Login'));

// Loading skeleton for lazy components
function PageSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <Skeleton className="h-8 w-48 rounded" />
      <Skeleton className="h-4 w-64 rounded" />
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    </div>
  );
}

// AuthedLayout is used as the route element for all protected routes.
// If the user is not authenticated it redirects to /login; otherwise
// it renders the Layout (which contains <Outlet /> for child routes).
function AuthedLayout() {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  return <Layout />;
}

// AnimatedRoutes wraps routes with AnimatePresence for page transitions
function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Public route — no auth required */}
        <Route path="/login" element={
          <Suspense fallback={<PageSkeleton />}>
            <Login />
          </Suspense>
        } />

        {/* Protected routes — wrapped in auth guard via AuthedLayout */}
        <Route element={<AuthedLayout />}>
          <Route path="/" element={
            <Suspense fallback={<PageSkeleton />}>
              <AnimatedPage><VisionBoard /></AnimatedPage>
            </Suspense>
          } />
          <Route path="/vision-board" element={
            <Suspense fallback={<PageSkeleton />}>
              <AnimatedPage><VisionBoard /></AnimatedPage>
            </Suspense>
          } />
          <Route path="/affirmations" element={
            <Suspense fallback={<PageSkeleton />}>
              <AnimatedPage><Affirmations /></AnimatedPage>
            </Suspense>
          } />
          <Route path="/gratitude" element={
            <Suspense fallback={<PageSkeleton />}>
              <AnimatedPage><Gratitude /></AnimatedPage>
            </Suspense>
          } />
          <Route path="/dream-goals" element={
            <Suspense fallback={<PageSkeleton />}>
              <AnimatedPage><DreamGoals /></AnimatedPage>
            </Suspense>
          } />
          <Route path="/settings" element={
            <Suspense fallback={<PageSkeleton />}>
              <AnimatedPage><Settings /></AnimatedPage>
            </Suspense>
          } />
          <Route path="/about" element={
            <Suspense fallback={<PageSkeleton />}>
              <AnimatedPage><About /></AnimatedPage>
            </Suspense>
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return <AnimatedRoutes />;
}