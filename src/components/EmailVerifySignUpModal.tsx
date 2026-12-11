import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, ShieldCheck, X } from 'lucide-react';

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
  onVerified,
  title = 'Start with 3 Free ISA Sign™ Docs',
  subtitle = 'Verify your email once — no credit card required.',
  source = 'web_starter',
}) => {
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSendCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setInfoMsg(null);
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
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_code', name: cleanName, email: cleanEmail, source }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok || !data.token) {
        setError(data.error || 'Unable to send verification code. Please check your email and try again.');
        return;
      }
      setChallengeToken(data.token);
      setStep('otp');
      setInfoMsg(`We sent a 6-digit code to ${cleanEmail}. Check your inbox (and spam folder).`);
    } catch {
      setError('Network error while sending code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanCode = code.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    setLoading(true);
    try {
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      const resp = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_code',
          name: cleanName,
          email: cleanEmail,
          code: cleanCode,
          token: challengeToken,
          source,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.verified) {
        setError(data.error || 'Invalid or expired 6-digit code. Please try again.');
        return;
      }
      const record: VerifiedWebUser = {
        name: cleanName,
        email: cleanEmail,
        verified: true,
        verifiedAt: Date.now(),
      };
      try {
        localStorage.setItem(ISA_VERIFIED_USER_KEY, JSON.stringify(record));
      } catch {
        // ignore
      }
      setStep('form');
      setCode('');
      onVerified(record);
    } catch {
      setError('Network error while verifying code. Please try again.');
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
              {step === 'otp' ? <Mail className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div>
              <span className="inline-block text-[9.5px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/35 mb-1">
                No Credit Card Required
              </span>
              <h3 className="text-base font-extrabold text-white">
                {step === 'otp' ? 'Enter 6-Digit Verification Code' : title}
              </h3>
              <p className="text-xs text-slate-400">{subtitle}</p>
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
          <form onSubmit={handleSendCode} className="space-y-3.5">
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

            {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-60 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg transition flex items-center justify-center space-x-1.5 whitespace-nowrap"
            >
              <span>{loading ? 'Sending Verification Code...' : 'Send 6-Digit Verification Code'}</span>
              {!loading && <ArrowRight className="w-4 h-4 shrink-0" />}
            </button>

            <p className="text-[11px] text-slate-400 text-center leading-relaxed">
              We verify real emails to prevent spam and stamp your verified identity on legal audit certificates.
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode} className="space-y-3.5">
            {infoMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 leading-relaxed">
                {infoMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">6-Digit Code</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-center text-xl font-black tracking-[0.35em] text-emerald-300 placeholder-slate-600"
              />
            </div>

            {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-60 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg transition flex items-center justify-center space-x-1.5"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{loading ? 'Verifying...' : 'Verify & Unlock Free Access'}</span>
            </button>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setError(null);
                  setCode('');
                }}
                className="hover:text-white underline"
              >
                ← Change email
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSendCode()}
                className="text-cyan-300 hover:text-cyan-200 underline font-semibold"
              >
                Resend code
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
