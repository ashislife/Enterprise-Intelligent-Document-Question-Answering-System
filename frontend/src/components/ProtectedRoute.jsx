import { Navigate, useLocation } from "react-router-dom";
import { isAuthenticated } from "../services/authService";

/**
 * Guards authenticated routes. When the FastAPI backend arrives this
 * becomes a JWT check (valid token + not expired) instead of a local
 * session lookup — the component contract stays the same.
 */
export default function ProtectedRoute({ children }) {
  const location = useLocation();

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
