import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { COMPANY } from '../content';
import { SECTION_IDS, scrollToSection, type SectionId } from '../scroll';

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const onLanding = location.pathname === '/';
  const [active, setActive] = useState<SectionId>('home');
  const [open, setOpen] = useState(false);

  // On the home page, highlight Home or About Us depending on the scroll position.
  useEffect(() => {
    if (!onLanding) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = 72 + window.innerHeight * 0.33;
      let current: SectionId = 'home';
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
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [onLanding]);

  // Close the mobile menu on route change and with Escape.
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const go = (id: 'home' | 'about') => (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    if (onLanding) {
      scrollToSection(id);
      history.replaceState(null, '', id === 'home' ? '/' : `/#${id}`);
      setActive(id);
    } else {
      navigate(id === 'home' ? '/' : `/#${id}`);
    }
  };

  const homeActive = onLanding && active === 'home';
  const aboutActive = onLanding && active !== 'home';
  const workActive = location.pathname.startsWith('/work');
  const dashboardActive = location.pathname.startsWith('/dashboard') || location.pathname === '/login';

  return (
    <header className="site-header">
      <div className="header-inner">
        <a href="/" className="brand" onClick={go('home')}>
          {COMPANY.name}
        </a>
        <button
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
          <span className="menu-bars" aria-hidden="true" />
        </button>
        <nav id="main-nav" className={`main-nav ${open ? 'is-open' : ''}`} aria-label="Main">
          <a href="/" onClick={go('home')} aria-current={homeActive ? 'page' : undefined} className={homeActive ? 'is-active' : ''}>
            Home
          </a>
          <a href="/#about" onClick={go('about')} aria-current={aboutActive ? 'true' : undefined} className={aboutActive ? 'is-active' : ''}>
            About Us
          </a>
          <Link to="/work" aria-current={workActive ? 'page' : undefined} className={workActive ? 'is-active' : ''}>
            Our Work
          </Link>
          <Link to="/login" aria-current={dashboardActive ? 'page' : undefined} className={`nav-cta ${dashboardActive ? 'is-active' : ''}`}>
            Project Login
          </Link>
        </nav>
      </div>
    </header>
  );
}
