import { Link } from "react-router-dom";
import { ArrowUpRight, Flower2, Heart, Sparkles } from "lucide-react";
import usePortfolioData from "../data/usePortfolioData";

export default function About() {
  const portfolioData = usePortfolioData();
  const actualWork = portfolioData.items.filter(item => item.workType === "actual");
  return (
    <section className="inner-page about-page">
      <header className="about-heading">
        <span className="eyebrow">THE STORY BEHIND THE ART</span>
        <h1>About Sri&apos;s Henna Palette</h1>
        <p className="page-intro">
          A welcoming space for thoughtful mehendi design, made personal through
          the occasion, placement and ideas you bring.
        </p>
      </header>

      <section className="about-artist-panel" aria-labelledby="meet-sri-heading">
        <div className="about-artist-mark">
          <Flower2 className="about-artist-flower" size={42} strokeWidth={1} aria-hidden="true" />
          <img src="/images/logo.png" alt="Sri's Henna Palette original logo" />
          <span>The Artist Behind the Art</span>
        </div>
        <div className="about-copy">
          <span className="eyebrow">MEET THE ARTIST</span>
          <h2 id="meet-sri-heading">Hello, I&apos;m Sri.</h2>
          <p>
            I&apos;m the artist behind Sri&apos;s Henna Palette. I created this space
            to share mehendi designs and make it easy to talk through an idea
            for your next occasion.
          </p>
          <p>
            Every design can be shaped around the person wearing it, from a
            small detail to a longer composition.
          </p>
          <div className="about-values">
            <span><Heart size={19} /> Created with care</span>
            <span><Sparkles size={19} /> Made personal to you</span>
          </div>
        </div>
      </section>

      <section className="about-story-grid" aria-label="About the artist and her work">
        <article className="about-story-card">
          <span className="about-story-number">01</span>
          <h2>My journey in mehendi art</h2>
          <p>
            My journey with mehendi is still unfolding. This space can grow to
            share the moments, ideas and lessons that shape the art over time.
          </p>
        </article>
        <article className="about-story-card">
          <span className="about-story-number">02</span>
          <h2>Style and inspirations</h2>
          <p>
            Floral accents, flowing lines and traditional motifs can all find a
            place in mehendi art. The final direction is guided by your
            preferences and the details you would like to include.
          </p>
        </article>
        <article className="about-story-card">
          <span className="about-story-number">03</span>
          <h2>A thoughtful approach</h2>
          <p>
            We can begin with your occasion, preferred length and design ideas,
            then talk through placement and details together. Bookings and
            availability are confirmed through direct communication.
          </p>
        </article>
      </section>

      <section className="about-selected-work">
        <div className="section-heading">
          <div>
            <span className="eyebrow">A PERSONAL SELECTION</span>
            <h2>Selected <em>work.</em></h2>
          </div>
          <Link to="/portfolio" className="underlined-link">
            Browse the henna gallery <ArrowUpRight size={18} />
          </Link>
        </div>

        {actualWork.length ? (
          <div className="about-work-grid">
            {actualWork.slice(0, 3).map(item => (
              <Link
                className="about-work-card"
                to={`/portfolio/${item.id}`}
                key={item.id}
              >
                <img src={item.galleryImages?.[0] ?? item.image} alt={item.title} loading="lazy" />
                <span className="work-type work-type-actual">Sri&apos;s work</span>
                <h3>{item.title}</h3>
                <p>{item.caption}</p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="about-work-empty">
            Sri&apos;s completed designs will appear here as they are added to the gallery.
          </p>
        )}
      </section>

      <section className="about-invitation">
        <Flower2 size={24} aria-hidden="true" />
        <h2>Have an idea in mind?</h2>
        <p>Share your occasion and the kind of mehendi you have in mind. We&apos;d love to hear from you.</p>
        <Link to="/contact" className="primary-button">
          Get in touch <ArrowUpRight size={18} />
        </Link>
      </section>
    </section>
  );
}
