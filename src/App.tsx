import type { ReactElement } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import './App.css';
import ChatHelper from './components/chat/ChatHelper';
import TwoTapOnboarding from './components/onboarding/TwoTapOnboarding';
import { PortalProvider, usePortal } from './context/PortalContext';
import { ThemeProvider } from './context/ThemeContext';
import AdminDashboard from './pages/AdminDashboard';
import CategoriesPage from './pages/CategoriesPage';
import CategoryDetailPage from './pages/CategoryDetailPage';
import Home from './pages/Home';
import LoginPage from './pages/LoginPage';
import OpportunityDetailPage from './pages/OpportunityDetailPage';
import OpportunitySelection from './pages/OpportunitySelection';
import Recommendations from './pages/Recommendations';
import SavedOpportunities from './pages/SavedOpportunities';
import UserProfile from './pages/UserProfile';

function RequireLoginRoute({ children }: { children: ReactElement }) {
  const {
    currentUser,
    authChecking,
    onboardingCompleted,
    profileData,
    setOpportunityType,
    updateProfileField,
    completeOnboarding,
  } = usePortal();
  const location = useLocation();
  const navigate = useNavigate();

  if (authChecking) {
    return (
      <div className="portal-backdrop flex min-h-screen items-center justify-center text-[#123B2A] dark:text-white">
        <div className="flex flex-col items-center gap-3">
          <div
            className="h-9 w-9 animate-spin rounded-full border-3 border-[#198754]/25 border-t-[#198754]"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[#355E4B] dark:text-[#FAF8F0]/80">
            Checking your session...
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (!onboardingCompleted) {
    return (
      <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
        <TwoTapOnboarding
          userName={currentUser.name}
          onComplete={({ opportunityType: pickedTrack, suggestedQualification }) => {
            setOpportunityType(pickedTrack);
            if (!profileData.highestQualification) {
              updateProfileField('highestQualification', suggestedQualification);
            }
            completeOnboarding();
            if (location.pathname !== '/profile') {
              navigate(`/profile?type=${encodeURIComponent(pickedTrack)}`, {
                replace: true,
              });
            }
          }}
          onSkip={() => {
            completeOnboarding();
          }}
        />
      </div>
    );
  }

  return children;
}

function AnimatedRoutes() {
  const location = useLocation();
  const { currentUser, onboardingCompleted } = usePortal();

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          <Routes location={location}>
            <Route
              path="/"
              element={
                <RequireLoginRoute>
                  <Home />
                </RequireLoginRoute>
              }
            />
            <Route
              path="/home"
              element={
                <RequireLoginRoute>
                  <Home />
                </RequireLoginRoute>
              }
            />
            <Route
              path="/select"
              element={
                <RequireLoginRoute>
                  <OpportunitySelection />
                </RequireLoginRoute>
              }
            />
            <Route
              path="/categories"
              element={
                <RequireLoginRoute>
                  <CategoriesPage />
                </RequireLoginRoute>
              }
            />
            <Route
              path="/category/:slug"
              element={
                <RequireLoginRoute>
                  <CategoryDetailPage />
                </RequireLoginRoute>
              }
            />
            <Route
              path="/categories/:slug"
              element={
                <RequireLoginRoute>
                  <CategoryDetailPage />
                </RequireLoginRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireLoginRoute>
                  <UserProfile />
                </RequireLoginRoute>
              }
            />
            <Route
              path="/recommendations"
              element={
                <RequireLoginRoute>
                  <Recommendations />
                </RequireLoginRoute>
              }
            />
            <Route
              path="/opportunity/:id"
              element={
                <RequireLoginRoute>
                  <OpportunityDetailPage />
                </RequireLoginRoute>
              }
            />
            <Route
              path="/saved"
              element={
                <RequireLoginRoute>
                  <SavedOpportunities />
                </RequireLoginRoute>
              }
            />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
      {currentUser && onboardingCompleted && <ChatHelper />}
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <PortalProvider>
          <BrowserRouter>
            <AnimatedRoutes />
          </BrowserRouter>
          <Toaster position="bottom-right" richColors closeButton />
        </PortalProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
