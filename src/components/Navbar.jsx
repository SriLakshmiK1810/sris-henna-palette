
import { Link, NavLink } from "react-router-dom";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { useState } from "react";

export default function Navbar() {
  const [open, setOpen] = useState(false);

  const closeMenu = () => setOpen(false);

  return (
    <header className="navbar">
      <Link
        to="/"
        className="brand"
        onClick={closeMenu}
        aria-label="Sri's Henna Palette home"
      >
        <img
          src="/images/logo.png"
          alt="Sri's Henna Palette"
          className="brand-logo"
        />
      </Link>

      <button
        className="menu-toggle"
        onClick={() => setOpen(!open)}
        aria-label="Toggle navigation"
      >
        {open ? <X /> : <Menu />}
      </button>

      <nav className={open ? "nav-links open" : "nav-links"}>
        {[
          ["Home", "/"],
          ["Henna Gallery", "/portfolio"],
          ["Services", "/services"],
          ["About", "/about"],
          ["Contact", "/contact"],
        ].map(([label, path]) => (
          <NavLink key={path} to={path} onClick={closeMenu}>
            {label}
          </NavLink>
        ))}
      </nav>

      <Link to="/contact" className="nav-button">
        Book an Appointment <ArrowUpRight size={15} />
      </Link>
    </header>
  );
}
