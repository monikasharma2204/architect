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

export default function Login() {
  const { user, demoMode, loading, refresh } = useAuth();
  const [params] = useSearchParams();
  const location = useLocation() as { state?: { from?: string } };
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [error, setError] = useState<string | null>(
    params.get("error")
      ? "Google sign-in did not complete. Please try again."
      : null,
  );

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
        <p className="eyebrow">Client Dashboard</p>
        <h1>Sign in</h1>
        <p>
          Sign in with the Google account Aditya Construction shared your
          project with.
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {demoMode ? (
          <div className="persona-list">
            <p className="muted">Demo sign-in. Pick a sample client:</p>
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
          <a className="btn btn-solid" href="/api/auth/google">
            Continue with Google
          </a>
        )}
      </div>
    </main>
  );
}
