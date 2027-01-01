import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import VisionBoard from './pages/VisionBoard';
import Affirmations from './pages/Affirmations';
import Gratitude from './pages/Gratitude';
import DreamGoals from './pages/DreamGoals';
import Settings from './pages/Settings';
import About from './pages/About';
import Login from './pages/Login';
import { isAuthenticated } from './hooks/useAuth';

// AuthedLayout is used as the route element for all protected routes.
// If the user is not authenticated it redirects to /login; otherwise
// it renders the Layout (which contains <Outlet /> for child routes).
function AuthedLayout() {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  return <Layout />;
}

export default function App() {
  return (
    <Routes>
      {/* Public route — no auth required */}
      <Route path="/login" element={<Login />} />

      {/* Protected routes — wrapped in auth guard via AuthedLayout */}
      <Route element={<AuthedLayout />}>
        <Route path="/" element={<VisionBoard />} />
        <Route path="/vision-board" element={<VisionBoard />} />
        <Route path="/affirmations" element={<Affirmations />} />
        <Route path="/gratitude" element={<Gratitude />} />
        <Route path="/dream-goals" element={<DreamGoals />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}