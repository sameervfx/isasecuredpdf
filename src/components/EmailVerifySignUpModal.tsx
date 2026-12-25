import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, ShieldCheck, X } from 'lucide-react';

export const ISA_VERIFIED_USER_KEY = 'isa_sign_verified_user';

export interface VerifiedWebUser {
  name: string;
  email: string;
  verified: boolean;
  verifiedAt: number;
  sessionToken?: string;
  isPro?: boolean;
  plan?: string;
}

export async function syncProStatusToServer(plan: string = 'Pro', expiresAt?: number | null): Promise<void> {
  try {
    const user = readVerifiedWebUser();
    if (!user?.email || !user?.sessionToken) return;
    await fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'sync_pro',
        email: user.email,
        name: user.name,
        sessionToken: user.sessionToken,
        plan,
        expiresAt: expiresAt ?? null,
      }),
    });
    const updated: VerifiedWebUser = { ...user, isPro: true, plan };
    localStorage.setItem(ISA_VERIFIED_USER_KEY, JSON.stringify(updated));
  } catch {
    // Non-blocking background sync
  }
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
  mode?: 'signup' | 'signin';
  title?: string;
  subtitle?: string;
  source?: string;
}

export const EmailVerifySignUpModal: React.FC<EmailVerifySignUpModalProps> = ({
  isOpen,
  onClose,
  onVerified: _onVerified,
  mode = 'signup',
  title,
  subtitle,
  source,
}) => {
  const isSignIn = mode === 'signin';
  const resolvedTitle = title || (isSignIn ? 'Sign In to ISA Secured PDF' : 'Create Your Free ISA Sign™ Account');
  const resolvedSubtitle =
    subtitle ||
    (isSignIn
      ? 'Enter your email to sync your Pro plan & ISA Sign™ account on this device.'
      : 'Start with 3 free documents — no credit card required.');
  const resolvedSource = source || (isSignIn ? 'web_signin' : 'web_starter');
  const [step, setStep] = useState<'form' | 'check_inbox'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!isSignIn && cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError('Please enter a valid work or personal email address.');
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
          mode,
          name: cleanName,
          email: cleanEmail,
          origin,
          source: resolvedSource,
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
                {isSignIn ? 'Passwordless Multi-Device Sign In' : 'No Credit Card Required'}
              </span>
              <h3 className="text-base font-extrabold text-white">
                {step === 'check_inbox' ? (isSignIn ? 'Check Your Inbox to Sign In' : 'Please Confirm Your Email') : resolvedTitle}
              </h3>
              <p className="text-xs text-slate-400">
                {step === 'check_inbox' ? 'One click in your inbox signs you in on this device' : resolvedSubtitle}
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
            {!isSignIn && (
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
            )}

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

            {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-60 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg transition flex items-center justify-center space-x-1.5 whitespace-nowrap"
            >
              <span>
                {loading
                  ? (isSignIn ? 'Sending Sign-In Link...' : 'Sending Confirmation Link...')
                  : (isSignIn ? 'Send 1-Click Sign-In Link' : 'Start Free (3 ISA Sign™ Docs)')}
              </span>
              {!loading && <ArrowRight className="w-4 h-4 shrink-0" />}
            </button>

            <p className="text-[11px] text-slate-400 text-center leading-relaxed">
              Passwordless 1-click sign-in — we&apos;ll email a verification link so you can start signing in seconds.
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
