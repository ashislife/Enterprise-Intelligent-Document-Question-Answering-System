import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, KeyRound, Mail, UserPlus, UserRound } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import ErrorMessage from "../components/ErrorMessage";
import LoadingSpinner from "../components/LoadingSpinner";
import { useToast } from "../components/ToastNotification";
import * as authService from "../services/authService";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Register() {
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [loading, setLoading] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (fieldErrors[key]) setFieldErrors((fe) => ({ ...fe, [key]: null }));
    if (formError) setFormError(null);
  };

  const validate = () => {
    const errors = {};
    if (form.name.trim().length < 2) errors.name = "Enter your full name.";
    if (!form.email.trim()) errors.email = "Email is required.";
    else if (!EMAIL_RE.test(form.email.trim())) errors.email = "Enter a valid email address.";
    if (form.password.length < 8) errors.password = "Password must be at least 8 characters.";
    if (form.confirm !== form.password || !form.confirm)
      errors.confirm = "Passwords do not match.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      const user = await authService.register({
        name: form.name,
        email: form.email,
        password: form.password,
      });
      toast("success", `Account created — welcome, ${user.name.split(" ")[0]}`);
      navigate("/chat", { replace: true });
    } catch (err) {
      if (err.code === "EMAIL_TAKEN") {
        setFieldErrors((fe) => ({ ...fe, email: err.message }));
        setFormError("This email is already registered. Try logging in instead.");
      } else {
        setFormError(err.message || "Unable to create the account. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const passwordStrength = (() => {
    const p = form.password;
    if (!p) return null;
    let score = 0;
    if (p.length >= 8) score++;
    if (p.length >= 12) score++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score++;
    if (/\d/.test(p) || /[^A-Za-z0-9]/.test(p)) score++;
    const labels = ["Weak", "Fair", "Good", "Strong"];
    const tones = ["text-danger", "text-warn", "text-soft", "text-ok"];
    const bars = ["bg-danger", "bg-warn", "bg-soft", "bg-ok"];
    const idx = Math.max(0, Math.min(score, 4) - 1);
    return { label: labels[idx], tone: tones[idx], bar: bars[idx], score: idx + 1 };
  })();

  return (
    <AuthLayout
      kicker="Create account"
      title="Start asking your documents"
      subtitle="Register to get an isolated workspace — your documents, chats and starred conversations stay private to your account."
      footer={
        <p>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-accent hover:underline underline-offset-2">
            Log in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="mb-4">
            <ErrorMessage title="Registration failed" message={formError} compact />
          </div>
        )}

        <div>
          <label className="label" htmlFor="reg-name">Full name</label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              className={`input !pl-9 ${fieldErrors.name ? "input-error" : ""}`}
              placeholder="Ada Lovelace"
              value={form.name}
              onChange={set("name")}
              aria-invalid={!!fieldErrors.name}
            />
          </div>
          {fieldErrors.name && <p className="mt-1.5 text-xs text-danger">{fieldErrors.name}</p>}
        </div>

        <div className="mt-4">
          <label className="label" htmlFor="reg-email">Email address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              className={`input !pl-9 ${fieldErrors.email ? "input-error" : ""}`}
              placeholder="you@company.com"
              value={form.email}
              onChange={set("email")}
              aria-invalid={!!fieldErrors.email}
            />
          </div>
          {fieldErrors.email && <p className="mt-1.5 text-xs text-danger">{fieldErrors.email}</p>}
        </div>

        <div className="mt-4">
          <label className="label" htmlFor="reg-password">Password</label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              className={`input !pl-9 !pr-10 ${fieldErrors.password ? "input-error" : ""}`}
              placeholder="Minimum 8 characters"
              value={form.password}
              onChange={set("password")}
              aria-invalid={!!fieldErrors.password}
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
          {fieldErrors.password && <p className="mt-1.5 text-xs text-danger">{fieldErrors.password}</p>}
          {passwordStrength && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex flex-1 gap-1" aria-hidden="true">
                {[1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      i <= passwordStrength.score ? passwordStrength.bar : "bg-raised ring-1 ring-inset ring-line"
                    }`}
                  />
                ))}
              </div>
              <span className={`font-mono text-[10.5px] ${passwordStrength.tone}`}>{passwordStrength.label}</span>
            </div>
          )}
        </div>

        <div className="mt-4">
          <label className="label" htmlFor="reg-confirm">Confirm password</label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input
              id="reg-confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              className={`input !pl-9 ${fieldErrors.confirm ? "input-error" : ""}`}
              placeholder="Repeat your password"
              value={form.confirm}
              onChange={set("confirm")}
              aria-invalid={!!fieldErrors.confirm}
            />
          </div>
          {fieldErrors.confirm && <p className="mt-1.5 text-xs text-danger">{fieldErrors.confirm}</p>}
        </div>

        <button type="submit" className="btn btn-accent mt-6 w-full !py-2.5" disabled={loading}>
          {loading ? <LoadingSpinner size="sm" label="Creating your workspace…" /> : (
            <>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Create account
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
