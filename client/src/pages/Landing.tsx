import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ABOUT_STORY, COMPANY, PROJECTS, QUOTE, SERVICES } from "../content";
import { scrollToSection } from "../scroll";
import Photo from "../components/Photo";
import ProjectCard from "../components/ProjectCard";

// Photos shown beside each service. Where the PDF has no matching photo,
// the Photo component's labeled illustrative placeholder is used instead.
const SERVICE_PHOTOS: Record<string, { src: string; alt: string }> = {
  "Project Management": {
    src: "/images/totuka-5.jpg",
    alt: "An office interior executed for P C Totuka and Son’s",
  },
  "Civil Construction": {
    src: "/images/alok-1.jpg",
    alt: "Civil work at the Alok Agarwal House",
  },
  "Interior Execution": {
    src: "/images/tapri-1.jpg",
    alt: "Interior execution at The Tapri restaurant",
  },
  "Supply of Raw Material": {
    src: "/images/raw-material.jpg",
    alt: "Illustration of raw construction material, from the company profile",
  },
};

// The banner tries hero-home.jpg first. If that file is missing or was saved with a
// different extension, it tries the other common ones, then a project photo, so the
// banner is never an empty box.
const HERO_SOURCES = [
  "/images/hero-home.jpg?v=2",
  "/images/hero-home.jpeg",
  "/images/hero-home.png",
  "/images/hero-home.webp",
  "/images/hero-home.jfif",
  "/images/alok-2.jpg",
];

function HeroImage() {
  const [i, setI] = useState(0);
  return (
    <img
      src={HERO_SOURCES[i]}
      alt="A modern timber and glass house at dusk, framed by a large eucalyptus tree"
      className="hero-image"
      fetchPriority="high"
      onError={() => setI((n) => Math.min(n + 1, HERO_SOURCES.length - 1))}
    />
  );
}

export default function Landing() {
  const location = useLocation();
  const featured = PROJECTS.filter((p) => p.featured);

  // Arriving from another route with /#about: jump to that section.
  useEffect(() => {
    const id = location.hash.replace("#", "");
    if (id) requestAnimationFrame(() => scrollToSection(id));
    else window.scrollTo(0, 0);
  }, [location.hash, location.key]);

  return (
    <main>
      <section id="home" className="hero" tabIndex={-1} aria-label="Home">
        <HeroImage />
        <div className="hero-shade" />
        <p className="hero-credit">Illustrative image</p>
        <div className="hero-content fade-in">
          <p className="eyebrow">{COMPANY.tagline}</p>
          <h1>{COMPANY.name}</h1>
          <p className="hero-intro">
            Civil construction, interior execution and project management for
            homes, restaurants and showrooms, since 1996.
          </p>
          <Link className="btn btn-solid btn-lg" to="/work">
            View Our Work
          </Link>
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
            {ABOUT_STORY.map((t, i) => (
              <p key={t} className={i === 0 ? "lead" : undefined}>
                {t}
              </p>
            ))}
          </div>
          <figure className="about-photo">
            <Photo
              src="/images/about.jpg"
              alt="A living room with a slatted timber wall and large windows, Rajat Agarwal House"
            />
            <figcaption>Rajat Agarwal House, NRI Colony</figcaption>
          </figure>
        </div>
        <div className="container">
          <blockquote className="pull-quote">
            <p>&ldquo;{QUOTE.text}&rdquo;</p>
            <footer>{QUOTE.by}</footer>
          </blockquote>
        </div>
        <div className="container">
          <p className="eyebrow">What we do</p>
          <h3 className="services-title">Our Services</h3>
          <ul className="services">
            {SERVICES.map((s, i) => {
              const ph = SERVICE_PHOTOS[s.name];
              return (
                <li key={s.name}>
                  {ph && (
                    <div className="service-photo">
                      <Photo src={ph.src} alt={ph.alt} />
                    </div>
                  )}
                  <div className="service-body">
                    <span className="service-no">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="service-name">{s.name}</span>
                    {s.note && <span className="service-note">{s.note}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section
        id="featured"
        className="section featured"
        tabIndex={-1}
        aria-labelledby="featured-title"
      >
        <div className="container">
          <div className="featured-head">
            <div>
              <p className="eyebrow">Showcase Projects</p>
              <h2 id="featured-title">Featured Work</h2>
            </div>
            <Link className="btn btn-outline" to="/work">
              View all projects
            </Link>
          </div>
          <div className="card-grid">
            {featured.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        </div>
      </section>

      <section
        id="contact"
        className="section contact-section"
        tabIndex={-1}
        aria-labelledby="contact-title"
      >
        <div className="container">
          <div className="contact">
            <h3 id="contact-title">Get in touch with us</h3>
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
    </main>
  );
}
