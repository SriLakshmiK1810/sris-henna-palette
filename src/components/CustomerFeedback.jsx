import { useState } from "react";
import { supabaseRequest } from "../lib/supabase";

const initial = { name: "", type: "website", comment: "" };

export default function CustomerFeedback() {
  const [form, setForm] = useState(initial);
  const [state, setState] = useState({ busy: false, message: "", error: false });
  async function submit(event) {
    event.preventDefault();
    setState({ busy: true, message: "", error: false });
    try {
      await supabaseRequest("customer_feedback", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ customer_name: form.name.trim() || null, feedback_type: form.type, comment: form.comment.trim() }) });
      setForm(initial); setState({ busy: false, message: "Thank you. Your feedback has been received.", error: false });
    } catch (error) { setState({ busy: false, message: error.message, error: true }); }
  }
  return <section className="feedback-section" aria-labelledby="feedback-title"><span className="eyebrow">YOUR THOUGHTS MATTER</span><h2 id="feedback-title">Share your feedback</h2><p>Tell us about your experience, our service, or an idea you would like to share.</p>
    <form className="customer-form feedback-form" onSubmit={submit}>
      <label>Your name (optional)<input value={form.name} maxLength={100} onChange={e => setForm({ ...form, name: e.target.value })} autoComplete="name" /></label>
      <label>Feedback type<select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}><option value="website">Website experience</option><option value="service">Service satisfaction</option><option value="suggestion">Suggestion</option><option value="general">General comment</option></select></label>
      <label className="full-field">Your feedback<textarea required minLength={5} maxLength={3000} rows={4} value={form.comment} onChange={e => setForm({ ...form, comment: e.target.value })} /></label>
      <button className="primary-button" disabled={state.busy}>{state.busy ? "Sending…" : "Send feedback"}</button>
      <p className={`form-status ${state.error ? "is-error" : ""}`} role="status" aria-live="polite">{state.message}</p>
    </form>
  </section>;
}
