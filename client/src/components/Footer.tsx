export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div>
          <p className="footer-brand">Aditya Construction</p>
          <p className="footer-note">Construction &amp; Interior Execution — Jaipur, India</p>
        </div>
        <div className="footer-contact">
          <p>jainravi39@gmail.com</p>
          <p>+91 98280 89058</p>
        </div>
      </div>
      <p className="footer-legal">© {new Date().getFullYear()} Aditya Construction. All drawings remain private to project members.</p>
    </footer>
  );
}
