import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eraser,
  FileCheck2,
  FileSpreadsheet,
  KeyRound,
  Layers,
  PenTool,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { MacBookMockup3D } from './MacBookMockup3D';
import { WetInkSignatureSVG } from './WetInkSignatureSVG';

interface WebAppShowcaseProps {
  onLaunchEditor?: () => void;
  embeddedInHero?: boolean;
}

type WebFeatureId = 'isa-sign' | 'redaction' | 'verify-seal' | 'batch-office';

const WEB_FEATURES: Array<{
  id: WebFeatureId;
  label: string;
  subtitle: string;
  badge: string;
  accent: string;
  glow: string;
  urlSlug: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'isa-sign',
    label: 'ISA Sign™ Studio',
    subtitle: 'Multi-party fields, #fragment keys & PKCS#7 Certificate',
    badge: 'AES-256-GCM • PKCS#7',
    accent: 'from-cyan-500 to-blue-600',
    glow: 'from-cyan-500/20 via-blue-500/15 to-transparent',
    urlSlug: 'isa-sign-studio',
    icon: PenTool,
  },
  {
    id: 'redaction',
    label: 'Bytecode Redaction',
    subtitle: 'Permanently scrub confidential text in browser RAM',
    badge: '0 Bytes Recoverable',
    accent: 'from-violet-500 to-purple-600',
    glow: 'from-violet-500/20 via-purple-500/15 to-transparent',
    urlSlug: 'bytecode-redactor',
    icon: Eraser,
  },
  {
    id: 'verify-seal',
    label: 'Verify PDF Seal',
    subtitle: 'Inspect PKCS#7 signatures & SHA-256 integrity',
    badge: '0 Bytes Altered',
    accent: 'from-emerald-500 to-teal-600',
    glow: 'from-emerald-500/20 via-teal-500/15 to-transparent',
    urlSlug: 'verify-seal',
    icon: FileCheck2,
  },
  {
    id: 'batch-office',
    label: 'Batch & Office Suite',
    subtitle: 'Convert DOCX/XLSX & merge PDFs at 60fps locally',
    badge: '60fps Local Engine',
    accent: 'from-amber-500 to-orange-600',
    glow: 'from-amber-500/20 via-orange-500/15 to-transparent',
    urlSlug: 'batch-office-suite',
    icon: Layers,
  },
];

export const WebAppShowcase: React.FC<WebAppShowcaseProps> = ({
  onLaunchEditor,
  embeddedInHero = false,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [subStep, setSubStep] = useState<0 | 1 | 2>(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isRedacted, setIsRedacted] = useState(true);
  const [verifyingPulse, setVerifyingPulse] = useState(false);

  const activeFeature = WEB_FEATURES[activeIdx] ?? WEB_FEATURES[0];
  const activeId = activeFeature.id;

  // Auto-cycle desktop capabilities every 4.5s
  useEffect(() => {
    if (isPaused) return;
    const t = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % WEB_FEATURES.length);
    }, 4500);
    return () => clearInterval(t);
  }, [isPaused]);

  // Continuous live sub-step animation inside the MacBook screen
  useEffect(() => {
    setSubStep(0);
    if (activeFeature.id === 'redaction') {
      setIsRedacted(false);
    } else if (activeFeature.id === 'verify-seal') {
      setVerifyingPulse(true);
    }

    const t1 = setTimeout(() => {
      setSubStep(1);
      if (activeFeature.id === 'redaction') {
        setIsRedacted(true);
      } else if (activeFeature.id === 'verify-seal') {
        setVerifyingPulse(false);
      }
    }, 1000);

    const t2 = setTimeout(() => setSubStep(2), 2300);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [activeIdx, activeFeature.id]);

  const handleReverify = () => {
    setVerifyingPulse(true);
    setTimeout(() => setVerifyingPulse(false), 450);
  };

  const renderMacBook = () => (
    <MacBookMockup3D activeLabel={activeFeature.urlSlug}>
              {/* SCENE 1: ISA SIGN STUDIO */}
              {activeId === 'isa-sign' && (
                <div className="flex-1 grid grid-cols-12 gap-3 p-3 sm:p-4 bg-[#070b14]">
                  {/* Contract Canvas */}
                  <div className="col-span-8 bg-white rounded-xl p-3 sm:p-4 text-slate-800 shadow-xl flex flex-col justify-between">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <div>
                        <div className="text-[11px] font-black text-slate-900">
                          COMMERCIAL_PURCHASE_AGREEMENT.pdf
                        </div>
                        <div className="text-[9px] text-slate-500">Page 1 of 4 • Multi-Party Envelope</div>
                      </div>
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-cyan-50 border border-cyan-200 text-[9px] font-bold text-cyan-700">
                        <KeyRound className="w-2.5 h-2.5" />
                        <span>#k=AES256GCM</span>
                      </span>
                    </div>

                    <div className="text-[9px] sm:text-[9.5px] text-slate-600 leading-relaxed my-2 space-y-1.5">
                      <p className="font-bold text-slate-800">Section 4. Execution &amp; Cryptographic Seal</p>
                      <p>
                        By signing below, both parties consent to local PKCS#7 sealing with zero third-party
                        cloud storage of document contents.
                      </p>
                    </div>

                    {/* Placed Fields */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="col-span-2 rounded-lg border-2 border-cyan-500/80 bg-cyan-50/70 p-2">
                        <div className="text-[8px] font-extrabold uppercase text-cyan-800">[Signature]</div>
                        <WetInkSignatureSVG className="w-full h-10 overflow-visible" />
                      </div>
                      <div className="space-y-1.5">
                        <div className="rounded-lg border border-emerald-400 bg-emerald-50/80 px-2 py-1">
                          <div className="text-[7.5px] font-extrabold text-emerald-800">[Initial]</div>
                          <div className="text-[11px] font-black italic text-slate-900">AR</div>
                        </div>
                        <div className="rounded-lg border border-blue-300 bg-blue-50/80 px-2 py-1">
                          <div className="text-[7.5px] font-extrabold text-blue-800">[Date]</div>
                          <div className="text-[9px] font-bold text-slate-800">Nov 29, 2026</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* PKCS#7 Certificate of Completion Preview */}
                  <div className="col-span-4 rounded-xl bg-slate-900/95 border border-white/10 p-3 flex flex-col justify-between text-[9.5px]">
                    <div className="space-y-2">
                      <div className="flex items-center space-x-1.5 text-cyan-300 font-extrabold text-[10px]">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Certificate of Completion</span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950/90 border border-white/10 space-y-1.5 font-mono text-[8.5px]">
                        <div>
                          <div className="text-slate-400">Envelope ID</div>
                          <div className="text-white">ISA-9F2A-4C1B-8E7D</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Signer 1 (Buyer)</div>
                          <div className={subStep === 0 ? 'text-amber-300 font-bold' : 'text-emerald-400 font-bold'}>
                            {subStep === 0 ? 'A. Rivera • Signing...' : 'A. Rivera • Sealed ✓'}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Link Transport</div>
                          <div className="text-cyan-300">#fragment (Zero-Knowledge)</div>
                        </div>
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 text-[8.5px] font-bold flex items-center space-x-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>PAdES / PKCS#7 Ready</span>
                    </div>
                  </div>
                </div>
              )}

              {/* SCENE 2: BYTECODE REDACTION */}
              {activeId === 'redaction' && (
                <div className="flex-1 flex flex-col justify-between p-3 sm:p-4 bg-[#070b14] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-white/10 rounded-xl px-3 py-2">
                    <div className="flex items-center space-x-2">
                      <Eraser className="w-4 h-4 text-violet-400" />
                      <span className="text-[11px] font-extrabold text-white">
                        Interactive Bytecode Redactor
                      </span>
                    </div>
                    <div className="inline-flex p-0.5 rounded-lg bg-slate-950 border border-white/10">
                      <button
                        type="button"
                        onClick={() => setIsRedacted(false)}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition ${
                          !isRedacted ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Before (Original)
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRedacted(true)}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition ${
                          isRedacted
                            ? 'bg-violet-600 text-white shadow'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        After (Scrubbed RAM)
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 bg-white rounded-xl p-3.5 text-slate-800 shadow-xl flex flex-col justify-between text-[10px]">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <span className="font-black text-slate-900">TAX_DISCLOSURE_2026.pdf</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[8.5px] font-extrabold ${
                          isRedacted
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isRedacted ? 'Bytecode Scrubbed ✓' : 'Sensitive Data Exposed'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 my-auto py-1">
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                        <div className="text-[8.5px] font-bold text-slate-500 uppercase">Taxpayer SSN</div>
                        {isRedacted ? (
                          <div className="h-5 w-36 bg-black rounded flex items-center justify-center text-[8px] font-mono text-slate-400">
                            [REDACTED_BYTES]
                          </div>
                        ) : (
                          <div className="h-5 flex items-center font-mono font-bold text-rose-600">
                            412-88-9042
                          </div>
                        )}
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                        <div className="text-[8.5px] font-bold text-slate-500 uppercase">
                          Wire Routing / Acct
                        </div>
                        {isRedacted ? (
                          <div className="h-5 w-40 bg-black rounded flex items-center justify-center text-[8px] font-mono text-slate-400">
                            [REDACTED_BYTES]
                          </div>
                        ) : (
                          <div className="h-5 flex items-center font-mono font-bold text-rose-600">
                            021000021 / 8840192
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-900 text-slate-200 px-3 py-2 font-mono text-[8.5px] flex items-center justify-between">
                      <span>
                        SHA-256:{' '}
                        <strong className="text-cyan-300">
                          {isRedacted
                            ? '9a7f12c8e04d...b419 (0 Text Bytes Recoverable)'
                            : 'e3b0c44298fc...1c14 (Unredacted Stream)'}
                        </strong>
                      </span>
                      <span className="text-emerald-400 font-bold">100% RAM</span>
                    </div>
                  </div>
                </div>
              )}

              {/* SCENE 3: VERIFY PDF SEAL */}
              {activeId === 'verify-seal' && (
                <div className="flex-1 flex flex-col justify-between p-3 sm:p-4 bg-[#070b14]">
                  <div className="flex-1 rounded-xl bg-slate-900/90 border border-emerald-400/30 p-4 flex flex-col justify-between shadow-2xl">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-400">
                          <FileCheck2 className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-black text-emerald-300">
                            PKCS#7 Detached Signature: VALID
                          </div>
                          <div className="text-[9.5px] text-slate-400">
                            Cryptographic Byte-Range Verification Passed
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleReverify}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold flex items-center space-x-1 transition"
                      >
                        <RefreshCw className={`w-3 h-3 ${verifyingPulse ? 'animate-spin' : ''}`} />
                        <span>{verifyingPulse ? 'Checking...' : 'Re-Verify Hash'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 my-2 text-[10px]">
                      <div className="p-2.5 rounded-lg bg-slate-950/90 border border-white/10">
                        <div className="text-[8.5px] text-slate-400 uppercase font-bold">Signer Identity</div>
                        <div className="text-white font-bold mt-0.5">A. Rivera</div>
                        <div className="text-[8.5px] font-mono text-cyan-300">arivera@northstarrealty.com</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/90 border border-white/10">
                        <div className="text-[8.5px] text-slate-400 uppercase font-bold">
                          UTC Execution Timestamp
                        </div>
                        <div className="text-white font-mono font-bold mt-0.5">2026-11-29T18:10:42Z</div>
                        <div className="text-[8.5px] text-emerald-400 font-semibold">TSA Clock Verified</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/90 border border-white/10">
                        <div className="text-[8.5px] text-slate-400 uppercase font-bold">Tamper Detection</div>
                        <div className="text-emerald-400 font-black text-xs mt-0.5">0 Bytes Altered</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/90 border border-white/10">
                        <div className="text-[8.5px] text-slate-400 uppercase font-bold">Cipher Suite</div>
                        <div className="text-slate-200 font-mono font-bold mt-0.5">RSA-2048 • SHA-256</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[9px] text-slate-400 border-t border-white/10 pt-2">
                      <span>Verified offline via WebCrypto SubtleCrypto API</span>
                      <span className="text-emerald-400 font-bold">Zero Network Requests</span>
                    </div>
                  </div>
                </div>
              )}

              {/* SCENE 4: BATCH & OFFICE SUITE */}
              {activeId === 'batch-office' && (
                <div className="flex-1 flex flex-col justify-between p-3 sm:p-4 bg-[#070b14] space-y-2.5">
                  <div className="flex items-center justify-between bg-slate-900/90 border border-white/10 rounded-xl px-3 py-2">
                    <div className="flex items-center space-x-2">
                      <FileSpreadsheet className="w-4 h-4 text-amber-400" />
                      <span className="text-[11px] font-extrabold text-white">
                        Multi-File Organizer &amp; Office Converter
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-[9px] font-bold text-amber-300">
                      60fps Local WASM
                    </span>
                  </div>

                  <div className="flex-1 grid grid-cols-4 gap-2.5">
                    {[
                      { name: 'Contract_Main.pdf', pages: '4 Pages', tag: 'PDF', color: 'border-cyan-400/40 text-cyan-300' },
                      { name: 'Q4_Financials.docx', pages: 'Converted', tag: 'DOCX → PDF', color: 'border-blue-400/40 text-blue-300' },
                      { name: 'Closing_Ledger.xlsx', pages: 'Converted', tag: 'XLSX → PDF', color: 'border-emerald-400/40 text-emerald-300' },
                      { name: 'Client_Addendum.pdf', pages: '2 Pages', tag: 'MERGED', color: 'border-amber-400/40 text-amber-300' },
                    ].map((item, idx) => (
                      <div
                        key={item.name}
                        className={`rounded-xl bg-slate-900/90 border ${item.color} p-2.5 flex flex-col justify-between`}
                      >
                        <div className="flex items-center justify-between text-[8px] font-mono">
                          <span>#{idx + 1}</span>
                          <span className="px-1.5 py-0.5 rounded bg-white/10 font-bold">{item.tag}</span>
                        </div>
                        <div className="my-2 h-14 rounded-lg bg-white/95 p-1.5 flex flex-col justify-center space-y-1">
                          <div className="h-1.5 w-3/4 bg-slate-300 rounded" />
                          <div className="h-1.5 w-full bg-slate-200 rounded" />
                          <div className="h-1.5 w-2/3 bg-slate-200 rounded" />
                        </div>
                        <div>
                          <div className="text-[9px] font-bold text-white truncate">{item.name}</div>
                          <div className="text-[8px] text-emerald-400 font-semibold">{item.pages} ✓</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-[9.5px]">
                    <span className="text-slate-300">
                      Combined Output: <strong className="text-white">Master_Closing_Packet.pdf</strong> (9 Pages)
                    </span>
                    <span className="text-amber-300 font-extrabold">Ready in Browser RAM ✓</span>
                  </div>
                </div>
              )}
            </MacBookMockup3D>
  );

  if (embeddedInHero) {
    return (
      <div
        id="web-showcase"
        className="relative w-full"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Ambient Glow behind MacBook */}
        <div
          className={`pointer-events-none absolute -inset-6 rounded-full bg-gradient-to-tr ${activeFeature.glow} blur-3xl opacity-80 transition-all duration-700`}
        />

        <div className="relative z-10">
          {renderMacBook()}

          {/* Sleek 4-Tab Horizontal Walkthrough Bar Below MacBook */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WEB_FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              const isActive = idx === activeIdx;
              return (
                <button
                  key={feat.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`relative overflow-hidden text-left px-3 py-2.5 rounded-xl border transition-all duration-300 ${
                    isActive
                      ? `bg-gradient-to-r ${feat.accent} border-white/30 shadow-lg text-white`
                      : 'bg-slate-900/75 border-white/10 text-slate-300 hover:bg-slate-800/90 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-cyan-400'}`} />
                    <span className="text-[11px] font-extrabold truncate">{feat.label}</span>
                  </div>
                  <div
                    className={`text-[9px] truncate mt-0.5 ${
                      isActive ? 'text-white/85' : 'text-slate-400'
                    }`}
                  >
                    {feat.badge}
                  </div>
                  {isActive && !isPaused && (
                    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-black/20">
                      <div key={activeIdx} className="h-full bg-white/90 animate-isa-progress-fill" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      id="web-showcase"
      className="relative py-20 px-4 lg:px-8 overflow-hidden bg-[#060913] text-white border-t border-white/5"
    >
      {/* Ambient Background Glow */}
      <div
        className={`pointer-events-none absolute top-1/2 right-1/4 -translate-y-1/2 w-[700px] h-[520px] rounded-full bg-gradient-to-tr ${activeFeature.glow} blur-[120px] opacity-75 transition-all duration-700`}
      />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-400/25 text-cyan-300 text-[11px] font-bold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Interactive Desktop Web Studio</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-[1.08]">
              Full Desktop Power.{' '}
              <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
                Zero Server Uploads.
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Click any capability below to preview how our WebAssembly &amp; WebCrypto workspace handles
              multi-party signing, permanent bytecode redaction, seal verification, and batch Office conversion.
            </p>
          </div>

          {onLaunchEditor && (
            <button
              type="button"
              onClick={onLaunchEditor}
              className="self-start lg:self-auto px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-extrabold text-sm shadow-lg shadow-cyan-500/25 flex items-center space-x-2 transition transform hover:-translate-y-0.5"
            >
              <Zap className="w-4 h-4" />
              <span>Open Free Web Editor</span>
            </button>
          )}
        </div>

        {/* Main 12-Col Grid: 4 Interactive Feature Tabs + 3D MacBook Pro */}
        <div
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Left: 4 Interactive Walkthrough Tabs */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Live Web Walkthrough
              </span>
              <span className="text-[10px] text-cyan-400/90 font-semibold">
                {isPaused ? 'Paused on Hover' : 'Auto-Cycling • 4.5s'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              {WEB_FEATURES.map((feat, idx) => {
                const Icon = feat.icon;
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={feat.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all duration-300 relative overflow-hidden ${
                      isActive
                        ? `bg-gradient-to-r ${feat.accent} border-white/25 shadow-xl`
                        : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-start space-x-3">
                      <span
                        className={`p-2.5 rounded-xl shrink-0 ${
                          isActive ? 'bg-white/20 text-white' : 'bg-slate-800/90 text-cyan-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold leading-tight">
                            {idx + 1}. {feat.label}
                          </span>
                          <span
                            className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              isActive ? 'bg-black/25 text-white' : 'bg-white/5 text-slate-400'
                            }`}
                          >
                            {feat.badge}
                          </span>
                        </div>
                        <p
                          className={`text-xs mt-1 leading-snug ${
                            isActive ? 'text-white/90' : 'text-slate-400'
                          }`}
                        >
                          {feat.subtitle}
                        </p>
                      </div>
                    </div>
                    {isActive && !isPaused && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/20">
                        <div key={activeIdx} className="h-full bg-white/85 animate-isa-progress-fill" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Pure CSS 3D MacBook Pro Showcase */}
          <div className="lg:col-span-8">{renderMacBook()}</div>
        </div>
      </div>
    </section>
  );
};
