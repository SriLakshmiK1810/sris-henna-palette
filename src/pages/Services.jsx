
import { Link } from "react-router-dom";
import { ArrowUpRight, Sparkles } from "lucide-react";

const services = [
  ["Palm Mehendi", "Beautiful patterns created for the palms."],
  ["Half-Hand Mehendi", "Artistry extending across the hand."],
  ["Mini Mehendi", "Small, delicate and expressive designs."],
  ["Full-Hand Mehendi", "Detailed designs for special occasions."],
  ["Bridal Mehendi", "Custom bridal artistry for your wedding celebrations."],
  ["Leg Mehendi", "Traditional and contemporary feet designs."],
];

export default function Services() {
  return (
    <section className="inner-page">
      <span className="eyebrow">WHAT WE CREATE</span>
      <h1>Art for every <em>occasion.</em></h1>
      <p className="page-intro">
        Explore our design services. Every enquiry is an opportunity
        to create something personal.
      </p>

      <div className="services-grid">
        {services.map(([name, description], index) => (
          <article className="service-card" key={name}>
            <span className="service-number">
              {String(index + 1).padStart(2, "0")}
            </span>
            <Sparkles size={20} />
            <h2>{name}</h2>
            <p>{description}</p>
            <Link to="/contact">
              Enquire <ArrowUpRight size={15} />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
