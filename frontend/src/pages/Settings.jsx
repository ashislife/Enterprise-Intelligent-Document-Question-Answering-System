import { useState } from "react";
import { Check, KeyRound, Moon, Save, ShieldCheck, Sun, UserRound } from "lucide-react";
import * as authService from "../services/authService";
import LoadingSpinner from "../components/LoadingSpinner";
import { useToast } from "../components/ToastNotification";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Settings() {
  const user = authService.getCurrentUser();
  const toast = useToast();

  /* profile */
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  /* password */
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwErrors, setPwErrors] = useState({});
  const [savingPw, setSavingPw] = useState(false);

  /* theme */
  const [theme, setTheme] = useState(authService.getTheme());

  const saveProfile = async (e) => {
    e.preventDefault();
    const errors = {};
    if (name.trim().length < 2) errors.name = "Enter your full name.";
    if (!EMAIL_RE.test(email.trim())) errors.email = "Enter a valid email address.";
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSavingProfile(true);
    try {
      await authService.updateProfile(user.id, { name, email });
      toast("success", "Profile saved");
    } catch (err) {
      if (err.code === "EMAIL_TAKEN") setProfileErrors({ email: err.message });
      else toast("error", err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!pw.current) errors.current = "Enter your current password.";
    if (pw.next.length < 8) errors.next = "New password must be at least 8 characters.";
    if (pw.confirm !== pw.next || !pw.confirm) errors.confirm = "Passwords do not match.";
    setPwErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSavingPw(true);
    try {
      await authService.changePassword(user.id, pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      toast("success", "Password updated");
    } catch (err) {
      if (err.code === "WRONG_PASSWORD") setPwErrors({ current: err.message });
      else toast("error", err.message);
    } finally {
      setSavingPw(false);
    }
  };

  const pickTheme = (t) => {
    setTheme(t);
    authService.setTheme(user.id, t);
    toast("success", `Switched to ${t} theme`);
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="anim-fade-up">
        <p className="kicker">Account</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink">Settings</h1>
        <p className="mt-1 text-sm text-soft">
          Profile, password and appearance for {user.email}.
        </p>
      </div>

      {/* profile */}
      <section className="panel anim-fade-up mt-6 p-5 sm:p-6" style={{ animationDelay: "0.05s" }} aria-label="Profile">
        <div className="flex items-center gap-2.5">
          <UserRound className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-ink">Profile</h2>
        </div>
        <form onSubmit={saveProfile} className="mt-4 space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="settings-name">Full name</label>
            <input
              id="settings-name"
              className={`input ${profileErrors.name ? "input-error" : ""}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!profileErrors.name}
            />
            {profileErrors.name && <p className="mt-1.5 text-xs text-danger">{profileErrors.name}</p>}
          </div>
          <div>
            <label className="label" htmlFor="settings-email">Email address</label>
            <input
              id="settings-email"
              type="email"
              className={`input ${profileErrors.email ? "input-error" : ""}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!profileErrors.email}
            />
            {profileErrors.email && <p className="mt-1.5 text-xs text-danger">{profileErrors.email}</p>}
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn btn-accent" disabled={savingProfile}>
              {savingProfile ? <LoadingSpinner size="sm" label="Saving…" /> : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" /> Save changes
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* password */}
      <section className="panel anim-fade-up mt-4 p-5 sm:p-6" style={{ animationDelay: "0.1s" }} aria-label="Change password">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-ink">Change password</h2>
        </div>
        <form onSubmit={savePassword} className="mt-4 space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="pw-current">Current password</label>
            <input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              className={`input ${pwErrors.current ? "input-error" : ""}`}
              value={pw.current}
              onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))}
              aria-invalid={!!pwErrors.current}
            />
            {pwErrors.current && <p className="mt-1.5 text-xs text-danger">{pwErrors.current}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pw-next">New password</label>
              <input
                id="pw-next"
                type="password"
                autoComplete="new-password"
                className={`input ${pwErrors.next ? "input-error" : ""}`}
                placeholder="Min. 8 characters"
                value={pw.next}
                onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))}
                aria-invalid={!!pwErrors.next}
              />
              {pwErrors.next && <p className="mt-1.5 text-xs text-danger">{pwErrors.next}</p>}
            </div>
            <div>
              <label className="label" htmlFor="pw-confirm">Confirm new password</label>
              <input
                id="pw-confirm"
                type="password"
                autoComplete="new-password"
                className={`input ${pwErrors.confirm ? "input-error" : ""}`}
                value={pw.confirm}
                onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))}
                aria-invalid={!!pwErrors.confirm}
              />
              {pwErrors.confirm && <p className="mt-1.5 text-xs text-danger">{pwErrors.confirm}</p>}
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn btn-outline" disabled={savingPw}>
              {savingPw ? <LoadingSpinner size="sm" label="Updating…" /> : (
                <>
                  <KeyRound className="h-4 w-4" aria-hidden="true" /> Update password
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* appearance */}
      <section className="panel anim-fade-up mt-4 p-5 sm:p-6" style={{ animationDelay: "0.15s" }} aria-label="Appearance">
        <div className="flex items-center gap-2.5">
          <Sun className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-ink">Appearance</h2>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Theme">
          {[
            { id: "dark", label: "Dark", desc: "Default — easy on the eyes", Icon: Moon },
            { id: "light", label: "Light", desc: "Bright, high-contrast", Icon: Sun },
          ].map(({ id, label, desc, Icon }) => {
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => pickTheme(id)}
                className={`relative rounded-xl border p-4 text-left transition-all ${
                  active
                    ? "border-accent/60 bg-accent-soft shadow-[var(--shadow-soft)]"
                    : "border-line bg-raised hover:border-line-strong"
                }`}
              >
                {active && (
                  <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-ink">
                    <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                )}
                <Icon className={`h-5 w-5 ${active ? "text-accent" : "text-faint"}`} aria-hidden="true" />
                <p className="mt-2.5 text-sm font-semibold text-ink">{label}</p>
                <p className="mt-0.5 text-[11.5px] text-soft">{desc}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
