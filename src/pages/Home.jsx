
import { Link } from "react-router-dom";
import { ArrowUpRight, Sparkles, Flower2 } from "lucide-react";
import { motion } from "framer-motion";
import usePortfolioData from "../data/usePortfolioData";

export default function Home() {
  const portfolioData = usePortfolioData();
  const featured = portfolioData.items.filter(item => item.featured);
  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow">
            <Sparkles size={14} /> THE ART OF HENNA
          </span>

          <motion.h1
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1 }}
          >
            Every detail
            <br />
            tells a <em>story.</em>
          </motion.h1>

          <p>
            An expression of art, tradition and creativity.
            Discover beautiful henna designs crafted with
            love, patience and attention to every detail.
          </p>

          <div className="hero-actions">
            <Link to="/portfolio" className="primary-button">
              Explore Our Art <ArrowUpRight size={17} />
            </Link>

            <Link to="/contact" className="secondary-button">
              Book an Appointment
            </Link>
          </div>

          <div className="hero-caption">
            <Flower2 size={16} />
            Every little detail, drawn with love.
          </div>
        </div>

        <div className="hero-visual">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="hero-decoration">
            <img
              src="/images/logo.png"
              alt="Sri's Henna Palette"
              className="hero-logo"
            />
            <div className="hero-logo-rule" />
            <p>Sri's Henna Palette</p>
          </div>
          <span className="floating-note">
            Artistry · Tradition · Elegance
          </span>
        </div>
      </section>

      <section className="welcome-section">
        <span className="eyebrow">WELCOME TO OUR WORLD</span>
        <h2>
          A little art.
          <br />
          A lot of <em>love.</em>
        </h2>
        <p>
          At Sri's Henna Palette, we believe every pattern
          has its own beauty. From delicate little details
          to expressive hand designs, our art celebrates
          individuality and creativity.
        </p>
        <Link to="/about" className="underlined-link">
          Discover our story <ArrowUpRight size={15} />
        </Link>
      </section>

      <section className="featured-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">A SELECTION OF OUR ART</span>
            <h2>Made with <em>intention.</em></h2>
          </div>
          <Link to="/portfolio" className="underlined-link">
            View all designs <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="featured-grid">
          {featured.map((item, index) => (
            <motion.article
              className="design-card"
              key={item.id}
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.15 }}
            >
              <div className="design-image">
                <img
                  src={item.galleryImages?.[0] ?? item.image}
                  alt={item.title}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    e.currentTarget.parentElement.classList.add("image-placeholder");
                  }}
                />
                <span>{String(index + 1).padStart(2, "0")}</span>
              </div>
                <p>{item.category} · {item.workType === "actual" ? "SRI'S WORK" : "INSPIRATION / CONCEPT"}</p>
              <h3>{item.title}</h3>
            </motion.article>
          ))}
        </div>
      </section>

      <section className="booking-banner">
        <Flower2 size={25} />
        <span className="eyebrow">LET'S CREATE SOMETHING BEAUTIFUL</span>
        <h2>Your next special moment<br />deserves a little <em>art.</em></h2>
        <Link to="/contact" className="light-button">
          Enquire Now <ArrowUpRight size={16} />
        </Link>
      </section>
    </>
  );
}
