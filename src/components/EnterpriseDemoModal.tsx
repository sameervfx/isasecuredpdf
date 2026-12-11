import React, { useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';

interface EnterpriseDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  source?: string;
}

export const EnterpriseDemoModal: React.FC<EnterpriseDemoModalProps> = ({
  isOpen,
  onClose,
  source = 'web_landing',
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [seats, setSeats] = useState('10–50 seats');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setSent(false);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const resp = await fetch('/api/enterprise-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, company, seats, notes, source }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setError(data.error || 'Could not send request. Please email support@isasecuredpdf.com directly.');
        return;
      }
      setSent(true);
    } catch {
      setError('Network error. Please email support@isasecuredpdf.com directly.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg rounded-3xl border border-emerald-500/35 bg-[#090e1c] p-6 sm:p-8 shadow-2xl text-slate-100"
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close Enterprise Inquiry"
          className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-5">
          <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 mb-2">
            Enterprise &amp; Regulated Teams
          </span>
          <h3 className="text-2xl font-extrabold text-white">Let&apos;s Discuss Your Deployment</h3>
          <p className="text-xs text-slate-400 mt-1.5">
            Air-gapped Windows &amp; Mac offline installers, site-wide ISA Sign™ licensing, and dedicated IT security review.
          </p>
        </div>

        {sent ? (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-5 text-center space-y-2.5">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <p className="text-sm font-bold text-white">Demo &amp; Pricing Request Received!</p>
            <p className="text-xs text-slate-300">
              Our team received your details and will reply to <strong className="text-emerald-300">{email}</strong> within 1 business day.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Your Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
              <input
                type="email"
                required
                placeholder="Work Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Company / Organization"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
              <select
                value={seats}
                onChange={(e) => setSeats(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:border-emerald-400 focus:outline-none"
              >
                <option value="3–10 seats (Pilot)">3–10 seats (Pilot)</option>
                <option value="10–50 seats">10–50 seats</option>
                <option value="50–250 seats">50–250 seats</option>
                <option value="250+ seats (Site-Wide)">250+ seats (Site-Wide)</option>
              </select>
            </div>
            <textarea
              rows={3}
              placeholder="Tell us about your team, offline/air-gapped desktop needs, or monthly volume..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:border-emerald-400 focus:outline-none resize-none"
            />
            {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg transition"
            >
              {submitting ? 'Sending Request...' : 'Send Enterprise Inquiry →'}
            </button>
            <p className="text-[11px] text-slate-400 text-center">
              Direct contact:{' '}
              <a href="mailto:support@isasecuredpdf.com" className="text-emerald-300 underline font-medium">
                support@isasecuredpdf.com
              </a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};
