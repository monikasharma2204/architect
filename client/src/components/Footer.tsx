import { COMPANY } from '../content';
import BrandName from './BrandName';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <p className="footer-brand"><BrandName /></p>
        <p>© {new Date().getFullYear()} {COMPANY.name}</p>
      </div>
    </footer>
  );
}
