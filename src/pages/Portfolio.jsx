
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import usePortfolioData from "../data/usePortfolioData";

export default function Portfolio() {
  const portfolioData = usePortfolioData();
  const portfolioItems = portfolioData.items;
  const portfolioCategories = portfolioData.categories;
  const [filter, setFilter] = useState("All");

  const categories = ["All", ...portfolioCategories];
  const visible = portfolioItems.filter(
    item => filter === "All" || item.category === filter,
  );

  return (
    <section className="inner-page">
      <span className="eyebrow">HENNA GALLERY</span>
      <h1>Henna <em>Gallery.</em></h1>
      <p className="page-intro">
        A growing collection of henna artistry and inspiration.
      </p>

      <div className="filter-list">
        {categories.map(category => (
          <button
            key={category}
            className={filter === category ? "filter active" : "filter"}
            onClick={() => setFilter(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="portfolio-grid">
        {visible.map(item => {
          const designImage = (
            <img
              src={item.galleryImages?.[0] ?? item.image}
              alt={item.title}
              loading="lazy"
              onError={e => {
                e.currentTarget.style.display = "none";
                e.currentTarget.parentElement.classList.add("image-placeholder");
              }}
            />
          );

          return (
            <article className="design-card portfolio-card" key={item.id}>
            <Link
              to={`/portfolio/${item.id}`}
              className="design-image design-image-link"
              aria-label={`View ${item.title} design`}
            >
              {designImage}
              <span className="image-open-hint">
                View Design <ArrowUpRight size={16} aria-hidden="true" />
              </span>
            </Link>
              <div className="portfolio-card-labels">
                <p>{item.category}</p>
                <span className={`work-type work-type-${item.workType}`}>
                  {item.workType === "actual" ? "Sri's work" : "Inspiration / concept"}
                </span>
              </div>
              <h3>{item.title}</h3>
              <p className="portfolio-caption">{item.caption}</p>
              <p className="portfolio-description">{item.description}</p>
              <p className="portfolio-details">
                <span>{item.style}</span>
                <span>{item.occasion}</span>
              </p>
            </article>
          );
        })}
      </div>

      {visible.length === 0 && (
        <div className="portfolio-empty-state">
          <span className="eyebrow">A PLACE FOR WHAT'S NEXT</span>
          <h2>{filter === "Bridal" ? "The bridal gallery is awaiting its first design." : `${filter} designs will appear here.`}</h2>
          <p>Genuine completed work and its photos can be added here when they are ready to share.</p>
        </div>
      )}

      <p className="portfolio-note">
        Gallery designs are labeled as Sri's work or inspiration / concept.
      </p>
    </section>
  );
}
