import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, KeyRound, LogIn, Mail } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import ErrorMessage from "../components/ErrorMessage";
import LoadingSpinner from "../components/LoadingSpinner";
import { useToast } from "../components/ToastNotification";
import * as authService from "../services/authService";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const errors = {};
    if (!email.trim()) errors.email = "Email is required.";
    else if (!EMAIL_RE.test(email.trim())) errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Password is required.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      const user = await authService.login({ email, password });
      toast("success", `Welcome back, ${user.name.split(" ")[0]}`);
      navigate(location.state?.from || "/chat", { replace: true });
    } catch (err) {
      setFormError(err.message || "Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      kicker="Sign in"
      title="Welcome back"
      subtitle="Log in to continue asking questions across your uploaded documents."
      footer={
        <p>
          New to Corpus?{" "}
          <Link to="/register" className="font-semibold text-accent hover:underline underline-offset-2">
            Create an account
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="mb-4">
            <ErrorMessage title="Login failed" message={formError} compact />
          </div>
        )}

        <div>
          <label className="label" htmlFor="login-email">Email address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className={`input !pl-9 ${fieldErrors.email ? "input-error" : ""}`}
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? "login-email-err" : undefined}
            />
          </div>
          {fieldErrors.email && (
            <p id="login-email-err" className="mt-1.5 text-xs text-danger">{fieldErrors.email}</p>
          )}
        </div>

        <div className="mt-4">
          <label className="label" htmlFor="login-password">Password</label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className={`input !pl-9 !pr-10 ${fieldErrors.password ? "input-error" : ""}`}
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!fieldErrors.password}
              aria-describedby={fieldErrors.password ? "login-password-err" : undefined}
            />
            <button
              type="button"
              className="icon-btn absolute right-1.5 top-1/2 -translate-y-1/2"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="login-password-err" className="mt-1.5 text-xs text-danger">{fieldErrors.password}</p>
          )}
        </div>

        <button type="submit" className="btn btn-accent mt-6 w-full !py-2.5" disabled={loading}>
          {loading ? <LoadingSpinner size="sm" label="Verifying credentials…" /> : (
            <>
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Login
            </>
          )}
        </button>

        <p className="mt-4 text-center font-mono text-[10.5px] leading-relaxed text-faint">
          Secure authentication is provided by the backend.
          <br />
          Login works only with a registered account.
        </p>
      </form>
    </AuthLayout>
  );
}
