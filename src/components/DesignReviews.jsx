import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { supabaseRequest } from "../lib/supabase";

export default function DesignReviews({ designId, designTitle }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: "", rating: 5, comment: "" });
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    supabaseRequest(`design_reviews?design_id=eq.${encodeURIComponent(designId)}&status=eq.approved&select=id,customer_name,rating,comment,created_at&order=created_at.desc`).then(data => { if (active) setReviews(data); }).catch(err => { if (active) { setError(true); setMessage(err.message); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [designId]);
  const average = reviews.length ? reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length : 0;
  async function submit(event) {
    event.preventDefault(); setSending(true); setError(false); setMessage("");
    try {
      await supabaseRequest("design_reviews", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ design_id: designId, customer_name: form.name.trim() || null, rating: Number(form.rating), comment: form.comment.trim() }) });
      setForm({ name: "", rating: 5, comment: "" }); setMessage("Thank you. Your review is awaiting approval.");
    } catch (err) { setError(true); setMessage(err.message); } finally { setSending(false); }
  }
  return <section className="reviews-section" aria-labelledby="reviews-heading">
    <div className="reviews-heading"><div><span className="eyebrow">CUSTOMER NOTES</span><h2 id="reviews-heading">Reviews for {designTitle}</h2></div><div className="rating-summary" aria-label={`${average.toFixed(1)} out of 5, ${reviews.length} reviews`}><strong>{average ? average.toFixed(1) : "—"}</strong><span className="stars" aria-hidden="true">★★★★★</span><small>{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</small></div></div>
    {loading ? <p role="status">Loading approved reviews…</p> : reviews.length ? <div className="review-list">{reviews.map(review => <article className="review-card" key={review.id}><div className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</div><p>{review.comment}</p><small>{review.customer_name || "A customer"}</small></article>)}</div> : <p className="review-empty">No approved reviews yet. You can be the first to share your thoughts.</p>}
    <form className="customer-form review-form" onSubmit={submit}><h3>Leave a review</h3><label>Your name (optional)<input value={form.name} maxLength={100} onChange={e => setForm({ ...form, name: e.target.value })} autoComplete="name" /></label><label>Your rating<select required value={form.rating} onChange={e => setForm({ ...form, rating: e.target.value })}>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} {n === 1 ? "star" : "stars"}</option>)}</select></label><label className="full-field">Your review<textarea required minLength={5} maxLength={2000} rows={4} value={form.comment} onChange={e => setForm({ ...form, comment: e.target.value })} /></label><button className="primary-button" disabled={sending}><Star size={16} />{sending ? "Sending…" : "Submit review"}</button><p className={`form-status ${error ? "is-error" : ""}`} role="status" aria-live="polite">{message}</p></form>
  </section>;
}
