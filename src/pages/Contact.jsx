import { useState } from "react";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import CustomerFeedback from "../components/CustomerFeedback";
import usePortfolioData from "../data/usePortfolioData";

const initialForm = {
  name: "",
  phone: "",
  occasion: "",
  length: "",
  date: "",
  location: "",
  preferences: "",
};

export default function Contact() {
  const portfolioData = usePortfolioData();
  const lengths = portfolioData.categories.filter(category => !["Bridal", "Decorative"].includes(category));
  const [form, setForm] = useState(initialForm);

  const update = event => {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  };

  function submit(event) {
    event.preventDefault();

    const message = `Hello Sri's Henna Palette!\n\nName: ${form.name}\nContact number: ${form.phone}\nOccasion: ${form.occasion}\nPreferred mehendi length: ${form.length}\nEvent date: ${form.date || "Not specified"}\nLocation: ${form.location || "Not specified"}\nDesign preferences: ${form.preferences || "Not specified"}`;
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <section className="inner-page contact-page">
      <header className="contact-heading">
        <span className="eyebrow">LET&apos;S TALK ABOUT YOUR DESIGN</span>
        <h1>Let&apos;s create something <em>beautiful.</em></h1>
        <p className="page-intro">
          Tell us a little about your occasion and the mehendi you have in mind.
          We&apos;ll continue the conversation with you directly.
        </p>
      </header>

      <div className="contact-layout">
        <div className="contact-form-panel">
          <h2>Send an enquiry</h2>
          <p className="contact-panel-intro">Share what you know so far. It&apos;s okay if some details are still undecided.</p>

          <form className="contact-form" onSubmit={submit}>
            <label>
              Your name
              <input name="name" value={form.name} onChange={update} autoComplete="name" required />
            </label>

            <label>
              Contact number
              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={update}
                autoComplete="tel"
                required
              />
            </label>

            <label>
              Occasion
              <select name="occasion" value={form.occasion} onChange={update} required>
                <option value="" disabled>Select an occasion</option>
                <option>Wedding</option>
                <option>Engagement</option>
                <option>Festival or celebration</option>
                <option>Other</option>
              </select>
            </label>

            <label>
              Preferred mehendi length
              <select name="length" value={form.length} onChange={update} required>
                <option value="" disabled>Select a length</option>
                {lengths.map(length => <option key={length}>{length}</option>)}
                <option>Not sure yet</option>
              </select>
            </label>

            <label>
              Event date
              <input name="date" type="date" value={form.date} onChange={update} />
            </label>

            <label>
              Location
              <input name="location" value={form.location} onChange={update} autoComplete="street-address" />
            </label>

            <label className="full-field">
              Design preferences
              <textarea
                name="preferences"
                rows="5"
                value={form.preferences}
                onChange={update}
                placeholder="Share any patterns, placement or details you have in mind."
              />
            </label>

            <button type="submit" className="primary-button contact-submit full-field">
              <MessageCircle size={20} /> Send enquiry on WhatsApp <ArrowUpRight size={17} />
            </button>
          </form>
          <p className="reference-note">
            To share an inspiration or reference image, attach it in the WhatsApp chat after it opens.
          </p>
        </div>

        <aside className="contact-aside">
          <div className="contact-aside-ornament"><MessageCircle size={25} /></div>
          <span className="eyebrow">A PERSONAL CONVERSATION</span>
          <h2>Let&apos;s find the right design for you.</h2>
          <p>
            Your occasion, preferred length and ideas are a good place to begin.
            We can talk through the details together.
          </p>
          <a
            href="https://www.instagram.com/"
            className="contact-instagram"
            target="_blank"
            rel="noreferrer"
            aria-label="Visit Sri's Henna Palette on Instagram"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle className="instagram-dot" cx="17.7" cy="6.5" r="1" />
            </svg>
            Find us on Instagram <ArrowUpRight size={17} />
          </a>
        </aside>
      </div>

      <p className="booking-confirmation-note">
        Submitting an enquiry starts a conversation; bookings and availability are confirmed through direct communication.
      </p>
      <CustomerFeedback />
    </section>
  );
}
