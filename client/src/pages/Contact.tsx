export default function Contact() {
  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">Contact</p>
        <h1>Get in touch with us...</h1>
      </header>
      <div className="contact-grid">
        <div className="contact-card">
          <h2>Registered Address</h2>
          <p>Aditya Construction</p>
          <p>101H, A Block Extension, Mahal Yojna</p>
          <p>Jagatpura, Jaipur</p>
        </div>
        <div className="contact-card">
          <h2>E-mail</h2>
          <p>
            <a href="mailto:jainravi39@gmail.com">jainravi39@gmail.com</a>
          </p>
          <h2>Contact No</h2>
          <p>
            <a href="tel:+919828089058">+91 98280 89058</a>
          </p>
          <p>
            <a href="tel:+917342660434">+91 73426 60434</a>
          </p>
        </div>
        <div className="contact-card">
          <h2>Project members</h2>
          <p>
            Contractors and consultants on an active project can sign in with
            Project Login to reach their drawing dashboard.
          </p>
        </div>
      </div>
    </main>
  );
}
