import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactElement } from "react";
import { useAuth } from "./auth";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Landing from "./pages/Landing";
import Work from "./pages/Work";
import ProjectDetail from "./pages/ProjectDetail";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import SitePage from "./pages/SitePage";
import SectionPage from "./pages/SectionPage";
import TrashPage from "./pages/TrashPage";

function RequireAuth({ children }: { children: ReactElement }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading)
    return (
      <main className="page">
        <p className="muted" role="status">
          Loading...
        </p>
      </main>
    );
  if (!user)
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  return children;
}

export default function App() {
  const base_url = import.meta.env.VITE_API_BASE_URL || "";
  console.log(base_url);
  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <div id="main">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/work" element={<Work />} />
          <Route path="/work/:id" element={<ProjectDetail />} />
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/dashboard/sites/:siteId"
            element={
              <RequireAuth>
                <SitePage />
              </RequireAuth>
            }
          />
          <Route
            path="/dashboard/sites/:siteId/sections/:sectionId"
            element={
              <RequireAuth>
                <SectionPage />
              </RequireAuth>
            }
          />
          <Route
            path="/dashboard/trash"
            element={
              <RequireAuth>
                <TrashPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}
