import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import Layout from './components/Layout';
import VisionBoard from './pages/VisionBoard';
import Affirmations from './pages/Affirmations';
import Gratitude from './pages/Gratitude';
import DreamGoals from './pages/DreamGoals';
import Settings from './pages/Settings';
import About from './pages/About';
import Login from './pages/Login';
import { isAuthenticated } from './hooks/useAuth';
import { AnimatedPage } from './components/Animations';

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
        <Route path="/login" element={<Login />} />

        {/* Protected routes — wrapped in auth guard via AuthedLayout */}
        <Route element={<AuthedLayout />}>
          <Route path="/" element={<AnimatedPage><VisionBoard /></AnimatedPage>} />
          <Route path="/vision-board" element={<AnimatedPage><VisionBoard /></AnimatedPage>} />
          <Route path="/affirmations" element={<AnimatedPage><Affirmations /></AnimatedPage>} />
          <Route path="/gratitude" element={<AnimatedPage><Gratitude /></AnimatedPage>} />
          <Route path="/dream-goals" element={<AnimatedPage><DreamGoals /></AnimatedPage>} />
          <Route path="/settings" element={<AnimatedPage><Settings /></AnimatedPage>} />
          <Route path="/about" element={<AnimatedPage><About /></AnimatedPage>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return <AnimatedRoutes />;
}