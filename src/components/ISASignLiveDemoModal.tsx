import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Lock,
  PenTool,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

interface ISASignLiveDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartFree: () => void;
}

export const ISASignLiveDemoModal: React.FC<ISASignLiveDemoModalProps> = ({
  isOpen,
  onClose,
  onStartFree,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [signed, setSigned] = useState(false);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setStep(1);
    setSigned(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
      onClick={resetAndClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl rounded-3xl border border-emerald-500/35 bg-[#090e1c] p-5 sm:p-7 shadow-2xl text-slate-100 my-auto"
      >
        <button
          type="button"
          onClick={resetAndClose}
          aria-label="Close Live Demo"
          className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="mb-5 pr-8">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 mb-2">
            <Sparkles className="w-3 h-3" />
            <span>Interactive 20-Second Live Demo</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold text-white">
            See How ISA Sign™ Works — Zero Plaintext Cloud Storage
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Click through all 4 steps on a sample NDA to experience local signing, SHA-256 sealing, and the 2-page Legal Certificate.
          </p>
        </div>

        {/* Stepper Bar */}
        <div className="grid grid-cols-4 gap-2 mb-5">
          {[
            { n: 1 as const, label: '1. Load NDA' },
            { n: 2 as const, label: '2. Drop Signature' },
            { n: 3 as const, label: '3. SHA-256 Seal' },
            { n: 4 as const, label: '4. Audit Cert' },
          ].map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => {
                if (s.n >= 3) setSigned(true);
                setStep(s.n);
              }}
              className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition text-center ${
                step === s.n
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : step > s.n
                    ? 'bg-slate-900 border-emerald-500/30 text-emerald-400'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Interactive Stage */}
        <div className="rounded-2xl bg-slate-950 border border-slate-800 p-4 sm:p-6 min-h-[280px] flex flex-col justify-between">
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">Loaded Locally in Browser RAM</div>
                  <div className="text-sm font-extrabold text-white">Mutual_NDA_Agreement.pdf (2 pages)</div>
                </div>
                <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                  0 KB Plaintext Cloud
                </span>
              </div>
              <div className="bg-white rounded-xl p-4 text-slate-900 space-y-2.5">
                <div className="text-xs font-extrabold tracking-tight">MUTUAL NON-DISCLOSURE AGREEMENT</div>
                <div className="h-2 w-11/12 bg-slate-200 rounded" />
                <div className="h-2 w-full bg-slate-200 rounded" />
                <div className="h-2 w-4/5 bg-slate-200 rounded" />
                <div className="mt-3 pt-3 border-t border-dashed border-slate-300 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Recipient: <strong className="text-slate-800">A. Rivera (a.rivera@example.com)</strong></span>
                  <span className="text-emerald-700 font-bold">Ready for Signature Field</span>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 shadow-lg"
                >
                  <span>Next: Place Signature Field</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="text-xs font-bold text-slate-300">
                  Click the highlighted <span className="text-emerald-300">Sign Here</span> box below to apply a vector signature:
                </div>
                <span className="text-[10px] font-bold text-cyan-300">Step 2 of 4</span>
              </div>
              <div className="bg-white rounded-xl p-5 text-slate-900">
                <div className="text-xs font-extrabold mb-2">AUTHORIZED SIGNER — MUTUAL NDA</div>
                <div className="h-2 w-full bg-slate-200 rounded mb-1.5" />
                <div className="h-2 w-3/4 bg-slate-200 rounded mb-4" />
                <button
                  type="button"
                  onClick={() => setSigned(true)}
                  className={`w-full rounded-xl p-4 border-2 border-dashed transition text-left ${
                    signed
                      ? 'bg-emerald-50 border-emerald-500'
                      : 'bg-cyan-50/70 border-cyan-500 hover:bg-cyan-50 animate-pulse'
                  }`}
                >
                  {signed ? (
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Signed by A. Rivera</div>
                        <div className="font-serif italic text-2xl font-bold text-slate-900 mt-0.5">A. Rivera</div>
                      </div>
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-lg">
                        ✓ Timestamped &amp; Flattened
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2 py-2 text-cyan-800 font-extrabold text-xs">
                      <PenTool className="w-4 h-4" />
                      <span>Click Here to Sign as A. Rivera</span>
                    </div>
                  )}
                </button>
              </div>
              <div className="flex justify-between items-center">
                <button type="button" onClick={() => setStep(1)} className="text-xs text-slate-400 hover:text-white">
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSigned(true);
                    setStep(3);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 shadow-lg"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Seal Document (SHA-256)</span>
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 p-4 flex items-start gap-3">
                <ShieldCheck className="w-8 h-8 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-extrabold text-emerald-300">Tamper-Proof SHA-256 Seal Applied Locally!</div>
                  <p className="text-xs text-slate-300 mt-1">
                    If even 1 character or pixel is modified after signing, Adobe Acrobat and ISA Verify immediately flag the PDF as altered.
                  </p>
                  <div className="mt-2.5 p-2 rounded-lg bg-slate-900 font-mono text-[10px] text-cyan-300 break-all border border-slate-800">
                    SHA-256: 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-center text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-extrabold text-white">Auto-Emailed</div>
                  <div className="text-slate-400 text-[10px]">1-click client link</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-extrabold text-emerald-300">0 KB Cloud</div>
                  <div className="text-slate-400 text-[10px]">Encrypted relay only</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-extrabold text-cyan-300">ESIGN / eIDAS</div>
                  <div className="text-slate-400 text-[10px]">Court-admissible</div>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <button type="button" onClick={() => setStep(2)} className="text-xs text-slate-400 hover:text-white">
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 shadow-lg"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Inspect 2-Page Legal Certificate →</span>
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl p-4 text-slate-900 space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="text-xs font-extrabold text-slate-900">CERTIFICATE OF COMPLETION (ATTACHED TO PDF)</div>
                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">VERIFIED</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div><span className="text-slate-500">Document:</span> <strong>Mutual_NDA_Agreement.pdf</strong></div>
                  <div><span className="text-slate-500">Compliance:</span> <strong>ESIGN · UETA · PIPEDA · eIDAS</strong></div>
                  <div><span className="text-slate-500">Signer:</span> <strong>A. Rivera</strong></div>
                  <div><span className="text-slate-500">Verification:</span> <strong>SHA-256 Sealed Locally</strong></div>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-emerald-700 font-semibold pt-1">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Full IP, UTC timestamp &amp; event audit trail embedded automatically.</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <button type="button" onClick={() => setStep(1)} className="text-xs text-slate-400 hover:text-white">
                  ↺ Replay Demo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetAndClose();
                    onStartFree();
                  }}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/20"
                >
                  <span>Start Sending 3 Free Documents (No Card Needed)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
