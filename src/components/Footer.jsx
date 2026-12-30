
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div className="footer-brand-block">
          <Link to="/" className="footer-brand" aria-label="Sri's Henna Palette home">
            <img
              src="/images/logo-footer.png"
              alt="Sri's Henna Palette"
              className="footer-brand-logo"
            />
          </Link>
          <p>Where art meets elegance.</p>
          <span className="footer-signature">Sri | Mehendi Artist</span>
        </div>

        <div className="footer-links">
          <Link to="/">Home</Link>
          <Link to="/portfolio">Henna Gallery</Link>
          <Link to="/services">Services</Link>
          <Link to="/contact">Contact</Link>
        </div>

        <a
          href="https://www.instagram.com/"
          target="_blank"
          rel="noreferrer"
          className="instagram-link"
          aria-label="Visit Sri's Henna Palette on Instagram"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle className="instagram-dot" cx="17.7" cy="6.5" r="1" />
          </svg>
        </a>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Sri's Henna Palette</span>
        <span>Made with <Heart size={16} /> and creativity</span>
      </div>
    </footer>
  );
}
