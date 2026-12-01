const SERVICES = [
  { name: "Project Management" },
  { name: "Civil Construction" },
  { name: "Interior Execution" },
  { name: "Supply of Raw Material" },
];

export default function Services() {
  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">Aditya Construction</p>
        <h1>Our Services</h1>
      </header>
      <div className="service-list">
        {SERVICES.map((s, i) => (
          <div className="service-row" key={s.name}>
            <span className="service-index">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <h2>{s.name}</h2>
            </div>
          </div>
        ))}
      </div>
      <section className="section image-break">
        <img
          src="/images/kitchen-detail.jpg"
          alt="Detailed joinery and natural materials executed by Aditya Construction (placeholder photo)"
          loading="lazy"
        />
      </section>
    </main>
  );
}
