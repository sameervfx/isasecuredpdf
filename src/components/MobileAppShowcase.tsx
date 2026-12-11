import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Combine,
  Edit3,
  FileSpreadsheet,
  Lock,
  PenTool,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import appLogo from '../assets/app_logo.jpg';
import { DeviceMockup3D } from './DeviceMockup3D';
import { WetInkSignatureSVG } from './WetInkSignatureSVG';
import { isAndroidPlatform, isIOSPlatform, isNativeMobileApp } from '../utils/platform';

interface MobileAppShowcaseProps {
  isLight?: boolean;
  onLaunchEditor?: () => void;
}

type ToolPreviewId = 'sign' | 'scan' | 'edit' | 'protect' | 'convert' | 'organize';

const TOOL_DEMOS: Array<{
  id: ToolPreviewId;
  label: string;
  stepHint: string;
  tagline: string;
  badge: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
  glow: string;
}> = [
  {
    id: 'sign',
    label: 'Sign & Seal',
    stepHint: 'Tap Sign → Draw or Auto-Alpha JPG → Seal',
    tagline: 'Every signed PDF is locked with bank-grade PKCS#7 cryptography — any post-signing edit is instantly detected.',
    badge: 'Tamper-Proof Sealed',
    icon: PenTool,
    accent: 'from-cyan-500 to-blue-600',
    glow: 'from-cyan-500/30 via-blue-500/20 to-indigo-500/20',
  },
  {
    id: 'scan',
    label: 'Camera Scanner',
    stepHint: 'Tap Scan → Auto-Crop Edges → 300 DPI PDF',
    tagline: 'Point your phone camera at receipts or agreements — auto-crops & enhances in RAM.',
    badge: '300 DPI On-Device',
    icon: Camera,
    accent: 'from-emerald-500 to-teal-600',
    glow: 'from-emerald-500/30 via-teal-500/20 to-cyan-500/20',
  },
  {
    id: 'edit',
    label: 'Edit & Redact',
    stepHint: 'Tap Edit → Overwrite Text → Black-Out Redact',
    tagline: 'Edit existing PDF text directly or permanently redact sensitive lines offline.',
    badge: '0 KB Uploaded',
    icon: Edit3,
    accent: 'from-indigo-500 to-purple-600',
    glow: 'from-indigo-500/30 via-purple-500/20 to-pink-500/20',
  },
  {
    id: 'protect',
    label: 'AES-256 & Compress',
    stepHint: 'Tap Protect → Shrink 87% → Lock AES-256',
    tagline: 'Lock sensitive bank/tax PDFs with AES-256 or shrink file size cleanly in seconds.',
    badge: '87% Smaller',
    icon: Lock,
    accent: 'from-amber-500 to-orange-600',
    glow: 'from-amber-500/30 via-orange-500/20 to-rose-500/20',
  },
  {
    id: 'convert',
    label: 'Convert Office',
    stepHint: 'Tap Convert → Word .docx / Excel .xlsx / PPTX',
    tagline: 'Convert PDFs into editable Word, Excel, PowerPoint, or crisp PNG/JPG locally.',
    badge: 'DOCX · XLSX · PPTX',
    icon: FileSpreadsheet,
    accent: 'from-sky-500 to-cyan-600',
    glow: 'from-sky-500/30 via-cyan-500/20 to-blue-500/20',
  },
  {
    id: 'organize',
    label: 'Merge & Split',
    stepHint: 'Tap Organize → Reorder, Rotate, Merge or Split',
    tagline: 'Combine multiple PDFs, extract specific pages into a ZIP, or rotate pages instantly.',
    badge: 'Batch Page Tools',
    icon: Combine,
    accent: 'from-rose-500 to-pink-600',
    glow: 'from-rose-500/30 via-pink-500/20 to-purple-500/20',
  },
];

export const MobileAppShowcase: React.FC<MobileAppShowcaseProps> = ({
  isLight = false,
  onLaunchEditor,
}) => {
  const isNativeApp = isNativeMobileApp() || isAndroidPlatform() || isIOSPlatform();
  const [activeIdx, setActiveIdx] = useState(0);
  const [subStep, setSubStep] = useState<0 | 1 | 2>(0);
  const [isPaused, setIsPaused] = useState(false);
  const [deviceOS, setDeviceOS] = useState<'ios' | 'android'>(() =>
    isAndroidPlatform() ? 'android' : 'ios'
  );

  // Auto-cycle tools every 4.5s
  useEffect(() => {
    if (isPaused) return;
    const t = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % TOOL_DEMOS.length);
    }, 4500);
    return () => clearInterval(t);
  }, [isPaused]);

  // Continuous 3-step live UI walkthrough inside the phone for each tool
  useEffect(() => {
    setSubStep(0);
    const t1 = setTimeout(() => setSubStep(1), 900);
    const t2 = setTimeout(() => setSubStep(2), 2300);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [activeIdx]);

  const activeTool = TOOL_DEMOS[activeIdx];
  const headingCls = isLight ? 'text-slate-900' : 'text-white';
  const bodyCls = isLight ? 'text-slate-600' : 'text-slate-300';
  const cardCls = isLight
    ? 'bg-white/90 border border-slate-200 shadow-lg'
    : 'bg-slate-900/75 border border-white/10 shadow-xl backdrop-blur-xl';

  return (
    <section className="py-12 sm:py-16 px-4 lg:px-8 relative overflow-hidden">
      {/* Subtle Stripe-style background mesh */}
      <div
        className={`pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-gradient-to-tr ${activeTool.glow} blur-[110px] opacity-60 transition-all duration-1000`}
      />

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
        {/* Left: Who We Are, Store Badges, 5-Star Proof & Interactive Walkthrough Selector */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-extrabold tracking-wide">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>{isNativeApp ? '100% ON-DEVICE MOBILE STUDIO' : 'NOW LIVE ON ANDROID & iOS'}</span>
          </div>

          <h2 className={`text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-[1.1] ${headingCls}`}>
            One Private PDF Studio.{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-teal-300 to-indigo-400 bg-clip-text text-transparent">
              Every Screen You Own.
            </span>
          </h2>

          <p className={`text-sm sm:text-base leading-relaxed max-w-xl ${bodyCls}`}>
            Watch how fast it is on mobile: tap a tool, sign or scan in seconds, and keep every byte{' '}
            <strong>100% on-device</strong> — zero cloud uploads, ever.
          </p>

          {/* 5-Star Rating + Store Download Row */}
          <div className="flex flex-wrap items-center gap-3">
            <div className={`${cardCls} rounded-2xl px-4 py-2.5 flex items-center space-x-2.5`}>
              <div className="flex items-center space-x-0.5 text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-amber-400" />
                ))}
              </div>
              <div className="text-xs">
                <span className={`font-extrabold ${headingCls}`}>5.0</span>{' '}
                <span className="text-slate-400">Verified Rating</span>
              </div>
            </div>

            {!isNativeApp && (
              <>
                <a
                  href="https://apps.apple.com/us/app/isa-secured-pdf-editor-scanner/id6808373104"
                  target="_blank"
                  rel="noopener noreferrer"
                  onMouseEnter={() => setDeviceOS('ios')}
                  onClick={() => setDeviceOS('ios')}
                  className={`px-4 py-2.5 rounded-2xl border text-xs font-bold flex items-center space-x-2 shadow-lg transition transform active:scale-95 ${
                    deviceOS === 'ios'
                      ? 'bg-slate-800 border-cyan-400 text-white ring-1 ring-cyan-400/40'
                      : 'bg-slate-900 hover:bg-slate-800 border-white/15 text-white'
                  }`}
                >
                  <Smartphone className="w-4 h-4 text-cyan-400" />
                  <span>App Store (iOS)</span>
                </a>

                <a
                  href="https://play.google.com/store/apps/details?id=com.isasecuredpdf.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  onMouseEnter={() => setDeviceOS('android')}
                  onClick={() => setDeviceOS('android')}
                  className={`px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-extrabold flex items-center space-x-2 shadow-lg transition transform active:scale-95 ${
                    deviceOS === 'android' ? 'ring-2 ring-emerald-300/70' : ''
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Google Play (Android)</span>
                </a>
              </>
            )}
          </div>

          {/* Interactive Walkthrough Steps with Live Progress Bar */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-cyan-500">
              <span>Live Interactive Walkthrough</span>
              <span className="text-slate-400 normal-case tracking-normal font-medium">
                {activeTool.stepHint}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TOOL_DEMOS.map((tool, idx) => {
                const Icon = tool.icon;
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setActiveIdx(idx);
                      setIsPaused(true);
                    }}
                    className={`relative overflow-hidden p-3.5 rounded-2xl text-left transition-all duration-300 border ${
                      isActive
                        ? `bg-gradient-to-br ${tool.accent} text-white border-white/25 shadow-xl scale-[1.01]`
                        : `${cardCls} ${isLight ? 'hover:border-cyan-400 text-slate-700' : 'hover:border-white/25 text-slate-300'}`
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          isActive ? 'bg-white/20 text-white' : 'bg-cyan-500/10 text-cyan-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold leading-tight">{tool.label}</div>
                        <div className={`text-[10px] truncate mt-0.5 ${isActive ? 'text-white/85' : 'text-slate-400'}`}>
                          {tool.badge}
                        </div>
                      </div>
                    </div>
                    {isActive && !isPaused && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/20">
                        <div key={activeIdx} className="h-full bg-white/80 animate-isa-progress-fill" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Real iPhone / Android Hardware Frame with Gentle 3D Rotation & Live Screen */}
        <div className="lg:col-span-6 flex flex-col items-center relative">
          {/* Device OS Switcher Pill (Web only — hidden inside native mobile apps) */}
          {!isNativeApp && (
            <div className="mb-4 inline-flex items-center p-1 rounded-full bg-slate-900/90 border border-white/15 shadow-lg z-30">
              <button
                type="button"
                onClick={() => setDeviceOS('ios')}
                className={`px-3.5 py-1 rounded-full text-[11px] font-extrabold transition ${
                  deviceOS === 'ios' ? 'bg-white text-slate-950 shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                iPhone (iOS)
              </button>
              <button
                type="button"
                onClick={() => setDeviceOS('android')}
                className={`px-3.5 py-1 rounded-full text-[11px] font-extrabold transition ${
                  deviceOS === 'android' ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                Android
              </button>
            </div>
          )}

          {/* Floating Glassmorphic Pill Left */}
          <div className="hidden sm:flex animate-isa-float-slow absolute -left-2 lg:left-2 top-24 z-30 px-3.5 py-2 rounded-2xl bg-slate-900/85 backdrop-blur-xl border border-white/15 shadow-2xl items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <span className="text-[11px] font-extrabold text-white">0.00 KB Uploaded</span>
          </div>

          {/* Floating Glassmorphic Pill Right */}
          <div
            className="hidden sm:flex animate-isa-float-slow absolute -right-2 lg:right-2 bottom-20 z-30 px-3.5 py-2 rounded-2xl bg-slate-900/85 backdrop-blur-xl border border-cyan-400/30 shadow-2xl items-center space-x-2"
            style={{ animationDelay: '1.5s' }}
          >
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="leading-tight">
              <div className="text-[11px] font-extrabold text-cyan-200">{activeTool.badge}</div>
              {activeTool.id === 'sign' && (
                <div className="text-[9px] font-mono text-slate-400">PKCS#7 Cryptographic Lock</div>
              )}
            </div>
          </div>

          <div className="relative">
            {/* Ambient Aura */}
            <div
              className={`absolute -inset-6 rounded-[3.4rem] bg-gradient-to-tr ${activeTool.glow} blur-2xl opacity-80 transition-all duration-700 pointer-events-none`}
            />

            {/* Pure CSS 3D Hardware Shell + Live Interactive Screen */}
            <DeviceMockup3D platform={deviceOS}>
              {/* Mobile App Top Bar */}
                <div className="py-2 px-3.5 bg-slate-950/95 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <img src={appLogo} alt="ISA" className="w-6 h-6 rounded-lg ring-1 ring-cyan-400/40" />
                      <div>
                        <div className="text-[11px] font-extrabold text-white leading-none">ISA Secured PDF</div>
                        <div className="text-[9px] text-emerald-400 font-semibold mt-0.5">● Offline Workspace</div>
                      </div>
                    </div>
                    <span className="text-[9px] font-mono text-slate-400">v1.7.6</span>
                  </div>

                  {/* Animated Interactive Toolbar (Shows User Exactly Where to Tap!) */}
                  <div className="px-2.5 py-2 bg-slate-900/90 border-b border-white/5 grid grid-cols-6 gap-1 relative">
                    {TOOL_DEMOS.map((t, idx) => {
                      const Icon = t.icon;
                      const active = idx === activeIdx;
                      const shortLabels: Record<ToolPreviewId, string> = {
                        sign: 'Sign',
                        scan: 'Scan',
                        edit: 'Edit',
                        protect: 'Lock',
                        convert: 'Export',
                        organize: 'Merge',
                      };
                      return (
                        <div
                          key={t.id}
                          className={`relative py-1.5 rounded-lg flex flex-col items-center justify-center transition-all duration-300 ${
                            active
                              ? `bg-gradient-to-b ${t.accent} text-white shadow-md scale-105`
                              : 'bg-slate-800/70 text-slate-400'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          <span className="text-[7.5px] font-bold mt-0.5 truncate max-w-full px-0.5">
                            {shortLabels[t.id]}
                          </span>
                          {/* Animated Tap Ripple on Active Toolbar Button during Step 0 */}
                          {active && subStep === 0 && (
                            <span className="absolute inset-0 rounded-lg border-2 border-white animate-isa-tap-ring pointer-events-none" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Animated Document Canvas Area */}
                  <div className="flex-1 p-3.5 flex flex-col justify-between bg-gradient-to-b from-[#0b1120] to-[#060911] relative overflow-hidden">
                    {/* Live Document Sheet */}
                    <div className="bg-white rounded-2xl p-3.5 shadow-2xl text-slate-800 flex-1 flex flex-col justify-between relative overflow-hidden">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <span className="text-[10px] font-black text-slate-900">
                          {activeTool.id === 'scan' ? 'RECEIPT_2026.jpg → PDF' : 'CLIENT_AGREEMENT.pdf'}
                        </span>
                        <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                          {subStep === 0 ? 'Navigating...' : subStep === 1 ? 'Processing...' : 'Complete ✓'}
                        </span>
                      </div>

                      {/* Real Readable Document Content (Replaces Grey Skeleton Bars) */}
                      <div className="space-y-1.5 my-2 text-[8.5px] leading-relaxed text-slate-600">
                        <div className="font-bold text-slate-800">1. Parties &amp; Property Scope</div>
                        <p>
                          This Agreement binds <strong>Horizon Realty Group</strong> and{' '}
                          <strong>A. Rivera</strong> for the residential transaction at 4357 Maple Ave.
                        </p>
                      </div>

                      {/* SCENE 1: SIGN & SEAL (Realistic Handwritten Signature + PKCS#7 Bracket) */}
                      {activeTool.id === 'sign' && (
                        <div className="space-y-2 my-auto">
                          <div className="border-2 border-cyan-500/80 bg-cyan-50/70 rounded-xl p-2.5 relative">
                            <div className="text-[8px] font-extrabold text-cyan-800 uppercase tracking-wider mb-1">
                              {subStep === 0 ? 'Tap "Sign Here" Field...' : 'Signing Document Locally...'}
                            </div>
                            <div className="relative h-14 flex items-center justify-center overflow-hidden">
                              <WetInkSignatureSVG className="w-full h-14 overflow-visible" />
                            </div>
                            <div className="flex items-center justify-between text-[7.5px] font-mono text-slate-500 border-t border-cyan-200 pt-1">
                              <span>PKCS#7 Cryptographic Lock</span>
                              <span className="text-emerald-600 font-bold">Tamper-Proof Sealed ✓</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* SCENE 2: CAMERA SCANNER (Sweeping Laser Beam + Corner Crop) */}
                      {activeTool.id === 'scan' && (
                        <div className="relative rounded-xl border-2 border-emerald-500 bg-slate-900/95 p-3 my-auto h-36 flex flex-col justify-between overflow-hidden">
                          {/* Corner Viewfinder Brackets */}
                          <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-emerald-400" />
                          <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-emerald-400" />
                          <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-emerald-400" />
                          <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-emerald-400" />
                          {/* Sweeping Laser Line */}
                          <div className="absolute left-2 right-2 h-0.5 bg-emerald-400 shadow-[0_0_12px_#34d399] animate-isa-scan-beam" />
                          <div className="text-[9px] font-bold text-emerald-300 text-center mt-2">
                            Auto-Detecting Document Edges...
                          </div>
                          <div className="bg-white/95 rounded-lg p-2 text-center shadow">
                            <div className="text-[9px] font-extrabold text-slate-900">Receipt_Enhanced_300DPI.pdf</div>
                            <div className="text-[8px] text-emerald-600 font-bold">Perspective Corrected ✓</div>
                          </div>
                        </div>
                      )}

                      {/* SCENE 3: EDIT EXISTING TEXT, ADD NEW TEXT & REDACT */}
                      {activeTool.id === 'edit' && (
                        <div className="space-y-2 my-auto border border-indigo-200 bg-indigo-50/70 rounded-xl p-2.5">
                          <div className="bg-white border-2 border-dashed border-cyan-500 rounded-lg px-2 py-1 text-[9px] font-bold text-slate-900 shadow-sm flex items-center justify-between">
                            <span>
                              <span className="text-cyan-700 uppercase text-[7.5px] mr-1">Edit:</span>
                              {subStep === 0 ? 'Balance: $1,250.00' : 'Balance: $0.00 Paid'}
                            </span>
                            <span className="w-0.5 h-3 bg-cyan-600 animate-pulse" />
                          </div>
                          <div className="bg-emerald-50 border border-emerald-400 rounded-lg px-2 py-1 text-[9px] font-bold text-emerald-900 flex items-center justify-between">
                            <span>+ Add Text: Approved 2026</span>
                            <span className="text-[7.5px] text-emerald-700 font-extrabold">NEW</span>
                          </div>
                          <div className="relative bg-slate-200 rounded-lg px-2 py-1 text-[8.5px] font-mono text-slate-600 overflow-hidden">
                            <span>Acct: 4532-XXXX-8910</span>
                            <div className="absolute inset-y-0 left-0 bg-slate-950 animate-isa-redact-sweep" />
                          </div>
                          <div className="text-[8px] font-bold text-indigo-700 text-right">
                            Edited &amp; Redacted On-Device ✓
                          </div>
                        </div>
                      )}

                      {/* SCENE 4: AES-256 LOCK & COMPRESS */}
                      {activeTool.id === 'protect' && (
                        <div className="my-auto border border-amber-300 bg-amber-50/80 rounded-xl p-3 text-center space-y-2">
                          <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center mx-auto">
                            <ShieldCheck className="w-6 h-6 text-amber-600" />
                          </div>
                          <div className="text-[10px] font-extrabold text-slate-900">
                            8.4 MB → 1.1 MB (87% Smaller)
                          </div>
                          <div className="w-full h-1.5 bg-amber-200 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 animate-isa-progress-fill" />
                          </div>
                          <div className="text-[8.5px] font-bold text-emerald-700">
                            AES-256 Password Locked ✓
                          </div>
                        </div>
                      )}

                      {/* SCENE 5: CONVERT OFFICE (.DOCX / .XLSX / .PPTX / IMAGES) */}
                      {activeTool.id === 'convert' && (
                        <div className="my-auto border border-sky-200 bg-sky-50/70 rounded-xl p-2.5 space-y-2">
                          <div className="text-[8.5px] font-extrabold text-sky-900 text-center">
                            Exporting Offline in Browser RAM...
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[9px] font-extrabold">
                            <div className="bg-white border border-blue-300 text-blue-700 rounded-lg py-1.5 text-center shadow-sm">
                              Word .DOCX ✓
                            </div>
                            <div className="bg-white border border-emerald-300 text-emerald-700 rounded-lg py-1.5 text-center shadow-sm">
                              Excel .XLSX ✓
                            </div>
                            <div className="bg-white border border-orange-300 text-orange-700 rounded-lg py-1.5 text-center shadow-sm">
                              PowerPoint .PPTX ✓
                            </div>
                            <div className="bg-white border border-purple-300 text-purple-700 rounded-lg py-1.5 text-center shadow-sm">
                              PNG / JPG ✓
                            </div>
                          </div>
                        </div>
                      )}

                      {/* SCENE 6: MERGE, SPLIT & PAGE ORGANIZER */}
                      {activeTool.id === 'organize' && (
                        <div className="my-auto border border-rose-200 bg-rose-50/70 rounded-xl p-2.5 space-y-2">
                          <div className="grid grid-cols-3 gap-1.5">
                            {[1, 2, 3].map((p) => (
                              <div
                                key={p}
                                className="bg-white border border-rose-300 rounded-lg p-1.5 text-center shadow-sm"
                              >
                                <div className="h-7 bg-slate-100 rounded mb-1 flex items-center justify-center text-[8px] font-mono text-slate-500">
                                  PDF
                                </div>
                                <div className="text-[8px] font-extrabold text-rose-700">Page {p}</div>
                              </div>
                            ))}
                          </div>
                          <div className="text-[8.5px] font-bold text-rose-800 text-center">
                            Merged / Split into ZIP Locally ✓
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[8px] text-slate-400">
                        <span>Zero Server Egress</span>
                        <span className="text-emerald-600 font-bold flex items-center space-x-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          <span>100% Local RAM</span>
                        </span>
                      </div>
                    </div>

                    {/* Bottom App Caption + Action */}
                    <div className="pt-3 space-y-2">
                      <p className="text-[10.5px] text-slate-300 text-center leading-snug">
                        {activeTool.tagline}
                      </p>
                      {onLaunchEditor && (
                        <button
                          type="button"
                          onClick={onLaunchEditor}
                          className={`w-full py-2.5 rounded-xl bg-gradient-to-r ${activeTool.accent} text-white font-extrabold text-xs flex items-center justify-center space-x-1.5 shadow-lg transition transform active:scale-95`}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>Launch {activeTool.label} Free</span>
                        </button>
                      )}
                      {/* Home Indicator */}
                      <div className="w-28 h-1 bg-white/30 rounded-full mx-auto mt-1" />
                    </div>
                  </div>
            </DeviceMockup3D>
          </div>
        </div>
      </div>
    </section>
  );
};
