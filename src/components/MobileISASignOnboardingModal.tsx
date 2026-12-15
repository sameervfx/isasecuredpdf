import React, { useEffect, useRef, useState } from 'react';
import SignaturePad from 'signature_pad';
import { CheckCircle2, KeyRound, Mail, RefreshCw, ShieldCheck, Sparkles, User, X } from 'lucide-react';
import { getIsaSignApiBase, saveSenderProfile } from '../lib/crypto/isaEnvelopeCrypto';
import { ISA_VERIFIED_USER_KEY } from './EmailVerifySignUpModal';
import { ISA_SIGNATURE_PROFILE_KEY } from './FirstTimeSignatureModal';

interface MobileISASignOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}

const CURSIVE_STYLES = [
  { name: 'Executive', font: "italic 46px 'Brush Script MT', 'Segoe Script', cursive" },
  { name: 'Classic', font: 'italic 44px Georgia, "Times New Roman", serif' },
  { name: 'Modern', font: "42px 'Segoe Script', cursive" },
];

const INK_COLORS = [
  { label: 'Black', hex: '#0f172a' },
  { label: 'Navy Blue', hex: '#1d4ed8' },
  { label: 'Emerald', hex: '#047857' },
];

function computeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const MobileISASignOnboardingModal: React.FC<MobileISASignOnboardingModalProps> = ({
  isOpen,
  onClose,
  onComplete,
}) => {
  const [step, setStep] = useState<'register' | 'verify_otp' | 'adopt'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Step 3: Adopt Signature & Initials
  const [sigMode, setSigMode] = useState<'draw' | 'type'>('draw');
  const [initials, setInitials] = useState('');
  const [styleIdx, setStyleIdx] = useState(0);
  const [inkColor, setInkColor] = useState('#0f172a');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const padRef = useRef<SignaturePad | null>(null);

  useEffect(() => {
    if (!isOpen || step !== 'adopt' || sigMode !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.max(window.devicePixelRatio || 1, 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(280, Math.floor(rect.width * dpr));
    canvas.height = Math.max(140, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.scale(dpr, dpr);

    const pad = new SignaturePad(canvas, {
      penColor: inkColor,
      minWidth: 1.4,
      maxWidth: 3.2,
    });
    padRef.current = pad;
    return () => {
      pad.off();
      padRef.current = null;
    };
  }, [isOpen, step, sigMode]);

  useEffect(() => {
    if (padRef.current) {
      padRef.current.penColor = inkColor;
    }
  }, [inkColor]);

  if (!isOpen) return null;

  const requestOtp = async (cleanName: string, cleanEmail: string) => {
    setError('');
    setInfoNotice('');
    setSubmitting(true);
    try {
      const apiBase = getIsaSignApiBase();
      const resp = await fetch(`${apiBase}/api/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mobile_send_otp',
          name: cleanName,
          email: cleanEmail,
          source: 'mobile_isa_sign_2free',
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.challengeToken) {
        setError(data?.error || 'Could not send verification code. Please check your email address and try again.');
        setSubmitting(false);
        return false;
      }
      setChallengeToken(String(data.challengeToken));
      setOtpCode('');
      setSubmitting(false);
      return true;
    } catch {
      setError('Network error — please check your internet connection to verify your email.');
      setSubmitting(false);
      return false;
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    const ok = await requestOtp(cleanName, cleanEmail);
    if (ok) {
      setStep('verify_otp');
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = otpCode.replace(/\D/g, '').trim();
    if (cleanCode.length !== 6) {
      setError('Please enter the 6-digit code sent to your email.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const apiBase = getIsaSignApiBase();
      const resp = await fetch(`${apiBase}/api/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mobile_verify_otp',
          challengeToken,
          code: cleanCode,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.verified) {
        setError(data?.error || 'Invalid or expired code. Please try again.');
        setSubmitting(false);
        return;
      }
    } catch {
      setError('Network error verifying your code. Please try again.');
      setSubmitting(false);
      return;
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    try {
      localStorage.setItem(
        ISA_VERIFIED_USER_KEY,
        JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          verified: true,
          verifiedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage errors
    }

    setInitials(computeInitials(cleanName));
    setSubmitting(false);
    setStep('adopt');
  };

  const renderTypedSignatureDataUrl = (): string => {
    const c = document.createElement('canvas');
    c.width = 520;
    c.height = 150;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = inkColor;
      ctx.font = CURSIVE_STYLES[styleIdx]?.font || CURSIVE_STYLES[0].font;
      ctx.textBaseline = 'middle';
      ctx.fillText(name.trim() || 'Authorized Signer', 20, 78);
    }
    return c.toDataURL('image/png');
  };

  const handleCompleteAdoption = (skipSignature = false) => {
    const cleanName = name.trim() || 'Authorized Signer';
    const cleanInitials = (initials.trim() || computeInitials(cleanName)).toUpperCase().slice(0, 4);
    let signatureDataUrl = '';

    if (!skipSignature) {
      if (sigMode === 'draw' && padRef.current && !padRef.current.isEmpty()) {
        signatureDataUrl = padRef.current.toDataURL('image/png');
      } else {
        signatureDataUrl = renderTypedSignatureDataUrl();
      }
    }

    saveSenderProfile({
      name: cleanName,
      email: email.trim().toLowerCase(),
      role: 'Authorized Signer',
      initials: cleanInitials,
      signatureDataUrl,
    });

    try {
      localStorage.setItem(
        ISA_SIGNATURE_PROFILE_KEY,
        JSON.stringify({
          fullName: cleanName,
          initials: cleanInitials,
          styleIndex: styleIdx,
          createdAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage errors
    }

    onComplete();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 20px), 20px)' }}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#090e1c] border border-cyan-500/35 shadow-2xl p-5 sm:p-6 space-y-4 text-slate-100 max-h-[92vh] overflow-y-auto"
      >
        {/* Top Row */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 mb-2">
              <Sparkles className="w-3 h-3" />
              <span>
                {step === 'register'
                  ? 'Step 1 of 3 · 2 Free Sends'
                  : step === 'verify_otp'
                  ? 'Step 2 of 3 · Verify Inbox'
                  : 'Step 3 of 3 · Ready to Sign'}
              </span>
            </span>
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              {step === 'register'
                ? 'Activate Free ISA Sign™'
                : step === 'verify_otp'
                ? 'Enter 6-Digit Code'
                : 'Create Your Signature'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {step === 'register'
                ? 'Enter your name & real email to unlock 2 free encrypted sends. No credit card or UPI mandate.'
                : step === 'verify_otp'
                ? `We emailed a 6-digit verification code to ${email.trim().toLowerCase()}.`
                : 'Draw or type your signature & initials once so you can drop them in 1 tap.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Full Name *</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. A. Rivera"
                  className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 focus:outline-none text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 focus:outline-none text-sm text-white"
                />
              </div>
            </div>

            {error && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300 font-semibold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-sm shadow-lg transition active:scale-[0.98] disabled:opacity-50"
            >
              {submitting ? 'Sending Code...' : 'Send 6-Digit Verification Code →'}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Zero plaintext PDF storage · Encrypted locally on your device</span>
            </div>
          </form>
        )}

        {step === 'verify_otp' && (
          <form onSubmit={handleVerifyOtpSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">6-Digit Verification Code *</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full pl-10 pr-3.5 py-3.5 rounded-xl bg-slate-950 border border-cyan-500/50 focus:border-cyan-400 focus:outline-none text-center text-2xl font-mono font-black tracking-[0.35em] text-white"
                />
              </div>
            </div>

            {error && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300 font-semibold">
                {error}
              </div>
            )}
            {infoNotice && (
              <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-300 font-semibold">
                {infoNotice}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || otpCode.length !== 6}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-sm shadow-lg transition active:scale-[0.98] disabled:opacity-50"
            >
              {submitting ? 'Verifying...' : 'Verify Email & Continue →'}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfoNotice('');
                  setStep('register');
                }}
                className="text-slate-400 hover:text-white font-semibold"
              >
                ← Change email
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  const ok = await requestOtp(name.trim(), email.trim().toLowerCase());
                  if (ok) setInfoNotice('Fresh 6-digit code sent! Check your inbox or spam folder.');
                }}
                className="text-cyan-400 hover:text-cyan-300 font-bold inline-flex items-center gap-1 disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Resend Code</span>
              </button>
            </div>
          </form>
        )}

        {step === 'adopt' && (
          <div className="space-y-3.5">
            {/* Draw vs Type Tabs + Initials */}
            <div className="flex items-center gap-2">
              <div className="flex-1 grid grid-cols-2 gap-1 bg-slate-950 border border-slate-800 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setSigMode('draw')}
                  className={`py-2 rounded-lg text-xs font-extrabold transition ${
                    sigMode === 'draw' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400'
                  }`}
                >
                  Draw Signature
                </button>
                <button
                  type="button"
                  onClick={() => setSigMode('type')}
                  className={`py-2 rounded-lg text-xs font-extrabold transition ${
                    sigMode === 'type' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400'
                  }`}
                >
                  Type Style
                </button>
              </div>
              <div className="w-20">
                <input
                  type="text"
                  maxLength={4}
                  value={initials}
                  onChange={(e) => setInitials(e.target.value.toUpperCase())}
                  placeholder="INIT"
                  aria-label="Initials"
                  className="w-full py-2.5 px-2 rounded-xl bg-slate-950 border border-slate-700 text-center text-xs font-black text-cyan-300 uppercase"
                />
              </div>
            </div>

            {sigMode === 'draw' ? (
              <div className="space-y-2">
                <div className="relative rounded-2xl overflow-hidden bg-white border-2 border-cyan-500/40 shadow-inner">
                  <canvas
                    ref={canvasRef}
                    className="w-full h-36 block touch-none cursor-crosshair"
                  />
                  <div className="pointer-events-none absolute bottom-2 left-3 right-3 border-b border-dashed border-slate-300" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {INK_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setInkColor(c.hex)}
                        aria-label={c.label}
                        className={`w-6 h-6 rounded-full border-2 transition ${
                          inkColor === c.hex ? 'border-cyan-400 scale-110' : 'border-slate-600'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => padRef.current?.clear()}
                    className="text-xs font-bold text-slate-400 hover:text-white px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800"
                  >
                    Clear
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="rounded-2xl bg-white border-2 border-cyan-500/40 p-4 text-center min-h-[110px] flex items-center justify-center">
                  <span
                    style={{
                      color: inkColor,
                      fontFamily:
                        styleIdx === 0
                          ? "'Brush Script MT', 'Segoe Script', cursive"
                          : styleIdx === 1
                          ? 'Georgia, "Times New Roman", serif'
                          : "'Segoe Script', cursive",
                      fontStyle: styleIdx === 2 ? 'normal' : 'italic',
                    }}
                    className="text-3xl truncate max-w-full"
                  >
                    {name.trim() || 'Your Signature'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {CURSIVE_STYLES.map((st, i) => (
                    <button
                      key={st.name}
                      type="button"
                      onClick={() => setStyleIdx(i)}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        styleIdx === i
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      {st.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCompleteAdoption(true)}
                className="px-3.5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
              >
                Skip
              </button>
              <button
                type="button"
                onClick={() => handleCompleteAdoption(false)}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-sm shadow-lg flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Adopt &amp; Open ISA Sign™</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
