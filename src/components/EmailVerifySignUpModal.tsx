import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck, X } from 'lucide-react';

export const ISA_VERIFIED_USER_KEY = 'isa_sign_verified_user';

export interface VerifiedWebUser {
  name: string;
  email: string;
  verified: boolean;
  verifiedAt: number;
}

export function readVerifiedWebUser(): VerifiedWebUser | null {
  try {
    const raw = localStorage.getItem(ISA_VERIFIED_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.verified === true && typeof parsed.email === 'string') {
      return parsed as VerifiedWebUser;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function clearVerifiedWebUser(): void {
  try {
    localStorage.removeItem(ISA_VERIFIED_USER_KEY);
  } catch {
    // ignore
  }
}

interface EmailVerifySignUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: (user: VerifiedWebUser) => void;
  title?: string;
  subtitle?: string;
  source?: string;
}

export const EmailVerifySignUpModal: React.FC<EmailVerifySignUpModalProps> = ({
  isOpen,
  onClose,
  onVerified: _onVerified,
  title = 'Create Your Free ISA Sign™ Account',
  subtitle = 'Start with 3 free documents — no credit card required.',
  source = 'web_starter',
}) => {
  const [step, setStep] = useState<'form' | 'check_inbox'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const passwordScore =
    (password.length >= 8 ? 1 : 0) +
    (/[A-Z]/.test(password) ? 1 : 0) +
    (/[0-9]/.test(password) ? 1 : 0);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError('Please enter a valid work or personal email address.');
      return;
    }
    if (password.length < 6) {
      setError('Please create a password of at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.isasecuredpdf.com';
      const resp = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_link',
          name: cleanName,
          email: cleanEmail,
          origin,
          source,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setError(data.error || 'Unable to send verification email. Please double-check your address.');
        return;
      }
      setStep('check_inbox');
    } catch {
      setError('Network error while sending verification email. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-[#090e1c] border border-emerald-500/40 shadow-2xl p-6 space-y-5 text-slate-100"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
              {step === 'check_inbox' ? <Mail className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div>
              <span className="inline-block text-[9.5px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/35 mb-1">
                No Credit Card Required
              </span>
              <h3 className="text-base font-extrabold text-white">
                {step === 'check_inbox' ? 'Please Confirm Your Email' : title}
              </h3>
              <p className="text-xs text-slate-400">
                {step === 'check_inbox' ? 'One click in your inbox activates your account' : subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sign Up Modal"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 'form' ? (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Work or Personal Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Create Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5 text-[10.5px] text-slate-400">
                <Lock className="w-3 h-3" />
                <span>
                  Password strength:{' '}
                  <strong className={passwordScore >= 3 ? 'text-emerald-400' : passwordScore === 2 ? 'text-cyan-300' : 'text-amber-300'}>
                    {password.length === 0 ? '—' : passwordScore >= 3 ? 'Strong' : passwordScore === 2 ? 'Good' : 'Fair'}
                  </strong>
                </span>
              </div>
            </div>

            {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-60 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg transition flex items-center justify-center space-x-1.5 whitespace-nowrap"
            >
              <span>{loading ? 'Sending Confirmation Email...' : 'Start Free (3 ISA Sign™ Docs)'}</span>
              {!loading && <ArrowRight className="w-4 h-4 shrink-0" />}
            </button>

            <p className="text-[11px] text-slate-400 text-center leading-relaxed">
              We&apos;ll send a 1-click confirmation link to your email so you can start signing right away.
            </p>
          </form>
        ) : (
          <div className="space-y-4 text-center py-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-white">Confirmation email sent to:</p>
              <p className="text-sm font-extrabold text-emerald-300 break-all">{email}</p>
              <p className="text-xs text-slate-400 leading-relaxed pt-1">
                Open your inbox and click <strong className="text-white">&ldquo;Verify your email&rdquo;</strong> to automatically unlock your 3 Free ISA Sign™ documents and set up your signature.
              </p>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setError(null);
                }}
                className="hover:text-white underline"
              >
                ← Change email
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSubmit()}
                className="text-cyan-300 hover:text-cyan-200 underline font-semibold"
              >
                {loading ? 'Resending...' : 'Resend confirmation email'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
