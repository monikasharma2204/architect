import { Link } from "react-router-dom";

export default function Home() {
  return (
    <main>
      <section className="hero">
        <img
          src="/images/hero.jpg"
          alt="Landscaped courtyard of a residence built by Aditya Construction"
          className="hero-image"
        />
        <div className="hero-overlay" />
        <div className="hero-content">
          <p className="eyebrow light">Construction &amp; Interior Execution</p>
          <h1>Aditya Constructions</h1>
          <p className="hero-intro">
            Always dedicated and devoted. We started in 1996 as project
            coordinator in various factory constructions, and are known for
            completing projects on time and within budget.
          </p>
        </div>
      </section>

      <section className="section featured">
        <div className="section-text">
          <p className="eyebrow">Featured project</p>
          <h2>Vijay Lodha House</h2>
          <p className="location">Tilak Nagar</p>
          <p>
            &ldquo;A House for a Jeweller with Modern Architecture.&rdquo; Civil
            work with Interiors &amp; Landscape, 2012-14. Architect: Sanjay
            Kothari (Kaleido Studios).
          </p>
          <Link to="/work" className="btn btn-outline">
            View selected work
          </Link>
        </div>
        <div className="section-image">
          <img
            src="/images/fjord-house.jpg"
            alt="Vijay Lodha House (placeholder photo)"
            loading="lazy"
          />
        </div>
      </section>

      <section className="section philosophy">
        <p className="philosophy-line">
          “The journey of our professional life is very simple, we flow as life
          wants, we accept all ups and downs as natural essences.”
        </p>
        <p className="philosophy-attribution">Ravi Jain</p>
      </section>
    </main>
  );
}
