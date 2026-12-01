import { COMPANY } from '../content';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <p className="footer-brand">{COMPANY.name}</p>
        <p>© {new Date().getFullYear()} {COMPANY.name}</p>
      </div>
    </footer>
  );
}
