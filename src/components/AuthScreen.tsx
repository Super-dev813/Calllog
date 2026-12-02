import { type FormEvent, useState } from "react";
import { ApiError, api } from "../client";
import type { PublicUser } from "../shared/types";

type Mode = "signin" | "signup";

export function AuthScreen({ onSignedIn }: { onSignedIn: (user: PublicUser) => void }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
    setNotice("");
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signup") {
        const { user } = await api.signup(name, email, password, needsCode ? setupCode : undefined);
        if (user.status !== "approved") {
          setNotice("Request sent. You can sign in once the admin approves your account.");
          setMode("signin");
          setPassword("");
          return;
        }
      }
      const { user } = await api.login(email, password);
      onSignedIn(user);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Something went wrong.";
      if (e instanceof ApiError && e.accountStatus === "pending") setNotice(message);
      else setError(message);
      if (e instanceof ApiError && e.needsSetupCode) setNeedsCode(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth-panel">
        <h1 className="auth-title">Calllog</h1>
        <p className="auth-lede">Every interview your team has had, in one place.</p>

        <div className="segmented wide" role="tablist" aria-label="Account">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            onClick={() => switchMode("signin")}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => switchMode("signup")}
          >
            Create account
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <div className="field-group">
            {mode === "signup" && (
              <label className="field">
                <span>Name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </label>
            )}
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                minLength={mode === "signup" ? 8 : undefined}
                required
              />
            </label>
            {mode === "signup" && needsCode && (
              <label className="field">
                <span>Setup code</span>
                <input
                  value={setupCode}
                  onChange={(e) => setSetupCode(e.target.value)}
                  autoComplete="off"
                  required
                />
              </label>
            )}
          </div>

          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="primary" disabled={busy}>
            {mode === "signin" ? "Sign in" : "Request access"}
          </button>
          {mode === "signup" && (
            <p className="hint">The admin reviews every new account before it can see the log.</p>
          )}
        </form>
      </div>
    </main>
  );
}
