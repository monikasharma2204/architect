import { useEffect, useState } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth";
import { api } from "../api";
import DemoBanner from "../components/DemoBanner";

interface Persona {
  email: string;
  name: string;
  blurb: string;
}

const ERROR_TEXT: Record<string, string> = {
  no_access: "This Google account hasn't been granted project access.",
  oauth_failed: "Google sign-in did not complete. Please try again.",
  missing_code: "Google sign-in did not complete. Please try again.",
  demo_mode: "Google sign-in is not connected yet. Use the demo sign-in below.",
};

export default function Login() {
  const { user, demoMode, loading, refresh } = useAuth();
  const [params] = useSearchParams();
  const location = useLocation() as { state?: { from?: string } };
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [error, setError] = useState<string | null>(null);
  const errorCode = params.get("error");

  useEffect(() => {
    if (demoMode) {
      api
        .get<{ personas: Persona[] }>("/api/auth/personas")
        .then((d) => setPersonas(d.personas))
        .catch(() => {});
    }
  }, [demoMode]);

  if (!loading && user)
    return <Navigate to={location.state?.from || "/dashboard"} replace />;

  const demoLogin = async (email: string) => {
    setError(null);
    try {
      await api.post("/api/auth/demo-login", { email });
      await refresh();
    } catch {
      setError("Demo sign-in failed. Please try again.");
    }
  };

  return (
    <main className="page narrow">
      {demoMode && <DemoBanner />}
      <div className="panel login-panel">
        <p className="eyebrow">Project Login</p>
        <h1>Sign in</h1>
        <p>
          Use the Google account approved for your project access. Aditya
          Construction approves each account - you cannot choose your own role.
        </p>
        {errorCode && (
          <p className="form-error" role="alert">
            {ERROR_TEXT[errorCode] || ERROR_TEXT.oauth_failed}
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {demoMode ? (
          <div className="persona-list">
            <p className="muted">
              Demo sign-in (no Google account needed). Pick a sample account:
            </p>
            {personas.map((p) => (
              <button
                key={p.email}
                className="persona"
                onClick={() => demoLogin(p.email)}
              >
                <strong>{p.name}</strong>
                <span>{p.blurb}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="login-actions">
            <a className="btn btn-green" href="/api/auth/google?mode=signup">
              Sign up with Google
            </a>
            <a className="btn btn-outline" href="/api/auth/google?mode=signin">
              Sign in with Google
            </a>
            {errorCode === "no_access" && (
              <a
                className="btn btn-outline"
                href="/api/auth/google?mode=signin"
              >
                Switch Google account
              </a>
            )}
            <p className="muted">
              First time here? Use <strong>Sign up with Google</strong>. Only
              the pre-approved owner account can sign up as Admin; contractors
              use the Gmail the Admin approved for their section.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
