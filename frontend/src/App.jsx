import { useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./components/ToastNotification";
import ProtectedRoute from "./components/ProtectedRoute";
import AppShell from "./components/AppShell";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Chat from "./pages/Chat";
import Documents from "./pages/Documents";
import Settings from "./pages/Settings";
import LoadingSpinner from "./components/LoadingSpinner";
import { applyTheme, getTheme, initializeSession, isAuthenticated, logout } from "./services/authService";

/** Logged-in users are bounced away from the auth screens. */
function PublicOnly({ children }) {
  if (isAuthenticated()) return <Navigate to="/chat" replace />;
  return children;
}

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    applyTheme(getTheme());
    initializeSession().finally(() => setReady(true));
    const unauthorized = () => { logout(); setReady(true); };
    window.addEventListener("corpus:unauthorized", unauthorized);
    return () => window.removeEventListener("corpus:unauthorized", unauthorized);
  }, []);

  if (!ready) return <div className="flex h-dvh items-center justify-center"><LoadingSpinner label="Restoring session…" /></div>;

  return (
    <ToastProvider>
      <HashRouter>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnly>
                <Login />
              </PublicOnly>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnly>
                <Register />
              </PublicOnly>
            }
          />

          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route path="/chat" element={<Chat />} />
            <Route path="/chat/:chatId" element={<Chat />} />
            <Route path="/documents" element={<Documents />} />
            <Route path="/settings" element={<Settings />} />
          </Route>

          <Route path="/" element={<Navigate to="/chat" replace />} />
          <Route path="*" element={<Navigate to="/chat" replace />} />
        </Routes>
      </HashRouter>
    </ToastProvider>
  );
}
