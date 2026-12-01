import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  ABOUT_STORY,
  COMPANY,
  PROJECTS,
  QUOTE,
  SERVICES,
  WORK_ARCHITECT,
  type WorkProject,
} from "../content";
import { scrollToSection } from "../scroll";

interface Shot {
  src: string;
  caption: string;
  alt: string;
}

function shotsOf(p: WorkProject): Shot[] {
  return p.photos.map((name, i) => ({
    src: `/images/${name}.jpg`,
    caption: `${p.name}, ${p.location}`,
    alt: `${p.name}, ${p.kind}, photo ${i + 1} of ${p.photos.length}`,
  }));
}

function Lightbox({
  shots,
  index,
  onClose,
  onStep,
}: {
  shots: Shot[];
  index: number;
  onClose: () => void;
  onStep: (d: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onStep(1);
      if (e.key === "ArrowLeft") onStep(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onStep]);
  const shot = shots[index];
  return (
    <dialog
      ref={ref}
      className="lightbox"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label="Photo viewer"
    >
      <figure>
        <img src={shot.src} alt={shot.alt} />
        <figcaption>
          {shot.caption}{" "}
          <span className="lightbox-count">
            {index + 1} / {shots.length}
          </span>
        </figcaption>
      </figure>
      <div className="lightbox-controls">
        <button onClick={() => onStep(-1)} aria-label="Previous photo">
          &larr;
        </button>
        <button onClick={() => onStep(1)} aria-label="Next photo">
          &rarr;
        </button>
        <button onClick={onClose} aria-label="Close photo viewer">
          Close
        </button>
      </div>
    </dialog>
  );
}

export default function Landing() {
  const location = useLocation();
  const [viewer, setViewer] = useState<{ shots: Shot[]; index: number } | null>(
    null,
  );

  // Arriving from another route with /#about or /#work: jump to that section.
  useEffect(() => {
    const id = location.hash.replace("#", "");
    if (id) requestAnimationFrame(() => scrollToSection(id));
    else window.scrollTo(0, 0);
  }, [location.hash, location.key]);

  const step = (d: number) =>
    setViewer((v) =>
      v ? { ...v, index: (v.index + d + v.shots.length) % v.shots.length } : v,
    );

  return (
    <main>
      <section id="home" className="hero" tabIndex={-1} aria-label="Home">
        <img
          src="/images/hero.jpg"
          alt="A house built by Aditya Construction, with a stone-clad wall and a first-floor balcony"
          className="hero-image"
        />
        <div className="hero-shade" />
        <div className="hero-content">
          <p className="eyebrow">{COMPANY.tagline}</p>
          <h1>{COMPANY.name}</h1>
          <p className="hero-intro">
            Civil construction, interior execution and project management for
            homes, restaurants and showrooms, since 1996.
          </p>
          <a
            className="btn btn-solid"
            href="/#work"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("work");
            }}
          >
            View Our Work
          </a>
        </div>
      </section>

      <section
        id="about"
        className="section about"
        tabIndex={-1}
        aria-labelledby="about-title"
      >
        <div className="container about-grid">
          <div className="about-text">
            <p className="eyebrow">Since 1996</p>
            <h2 id="about-title">About Us</h2>
            {ABOUT_STORY.map((t) => (
              <p key={t}>{t}</p>
            ))}
            <blockquote>
              <p>&ldquo;{QUOTE.text}&rdquo;</p>
              <footer>{QUOTE.by}</footer>
            </blockquote>
          </div>
          <figure className="about-photo">
            <img
              src="/images/about.jpg"
              alt="A living room with a slatted timber wall and large windows, Rajat Agarwal House"
              loading="lazy"
            />
            <figcaption>Rajat Agarwal House, NRI Colony</figcaption>
          </figure>
        </div>
        <div className="container">
          <h3 className="services-title">Our Services</h3>
          <ul className="services">
            {SERVICES.map((s, i) => (
              <li key={s.name}>
                <span className="service-no">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="service-name">{s.name}</span>
                {s.note && <span className="service-note">{s.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        id="work"
        className="section work"
        tabIndex={-1}
        aria-labelledby="work-title"
      >
        <div className="container">
          <p className="eyebrow">Showcase Projects</p>
          <h2 id="work-title">Our Work</h2>
          {PROJECTS.map((p) => {
            const shots = shotsOf(p);
            return (
              <article key={p.id} className="project">
                <header className="project-head">
                  <div>
                    <h3>{p.name}</h3>
                    <p className="project-kind">{p.kind}</p>
                  </div>
                  <p className="project-tagline">&ldquo;{p.tagline}&rdquo;</p>
                </header>
                <div className="gallery">
                  {shots.map((s, i) => (
                    <figure
                      key={s.src}
                      className={i === 0 ? "gallery-lead" : undefined}
                    >
                      <button
                        className="photo-button"
                        onClick={() => setViewer({ shots, index: i })}
                        aria-label={`Enlarge photo: ${s.alt}`}
                      >
                        <img src={s.src} alt={s.alt} loading="lazy" />
                      </button>
                      <figcaption>{s.caption}</figcaption>
                    </figure>
                  ))}
                </div>
                <dl className="project-facts">
                  <div>
                    <dt>Location</dt>
                    <dd>{p.location}</dd>
                  </div>
                  <div>
                    <dt>Architect</dt>
                    <dd>{WORK_ARCHITECT}</dd>
                  </div>
                  <div>
                    <dt>Scope of work</dt>
                    <dd>{p.scope}</dd>
                  </div>
                  <div>
                    <dt>Duration</dt>
                    <dd>{p.duration}</dd>
                  </div>
                </dl>
              </article>
            );
          })}

          <div className="contact" id="contact">
            <h3>Get in touch with us</h3>
            <div className="contact-grid">
              <div>
                <p className="contact-label">Registered address</p>
                <p>{COMPANY.address}</p>
              </div>
              <div>
                <p className="contact-label">E-mail</p>
                <p>
                  <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
                </p>
              </div>
              <div>
                <p className="contact-label">Contact no</p>
                {COMPANY.phones.map((ph) => (
                  <p key={ph}>
                    <a href={`tel:${ph.replace(/\s/g, "")}`}>{ph}</a>
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {viewer && (
        <Lightbox
          shots={viewer.shots}
          index={viewer.index}
          onClose={() => setViewer(null)}
          onStep={step}
        />
      )}
    </main>
  );
}
