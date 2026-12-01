import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { COMPANY } from "../content";
import { SECTION_IDS, scrollToSection, type SectionId } from "../scroll";

const SECTION_LINKS: { id: SectionId; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "about", label: "About Us" },
  { id: "work", label: "Our Work" },
];

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const onLanding = location.pathname === "/";
  const [active, setActive] = useState<SectionId>("home");
  const [open, setOpen] = useState(false);

  // Highlight the section that is currently under the header while scrolling:
  // the last section whose top has passed a line a third of the way down the screen.
  useEffect(() => {
    if (!onLanding) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = 72 + window.innerHeight * 0.33;
      let current: SectionId = "home";
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [onLanding]);

  // Close the mobile menu on route change and with Escape.
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (id: SectionId) => (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    if (onLanding) {
      scrollToSection(id);
      history.replaceState(null, "", id === "home" ? "/" : `/#${id}`);
      setActive(id);
    } else {
      navigate(id === "home" ? "/" : `/#${id}`);
    }
  };

  const dashboardActive =
    location.pathname === "/dashboard" || location.pathname === "/login";

  return (
    <header className="site-header">
      <div className="header-inner">
        <a href="/" className="brand" onClick={go("home")}>
          {COMPANY.name}
        </a>
        <button
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <span className="menu-bars" aria-hidden="true" />
        </button>
        <nav
          id="main-nav"
          className={`main-nav ${open ? "is-open" : ""}`}
          aria-label="Main"
        >
          {SECTION_LINKS.map((l) => (
            <a
              key={l.id}
              href={l.id === "home" ? "/" : `/#${l.id}`}
              onClick={go(l.id)}
              aria-current={onLanding && active === l.id ? "true" : undefined}
              className={onLanding && active === l.id ? "is-active" : ""}
            >
              {l.label}
            </a>
          ))}
          <Link
            to="/dashboard"
            aria-current={dashboardActive ? "page" : undefined}
            className={dashboardActive ? "is-active" : ""}
          >
            Client Dashboard
          </Link>
        </nav>
      </div>
    </header>
  );
}
