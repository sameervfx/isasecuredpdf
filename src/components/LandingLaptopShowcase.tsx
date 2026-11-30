import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eraser,
  FileCheck2,
  GripVertical,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Lock,
  Palette,
  PenTool,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import appLogo from '../assets/app_logo.jpg';
import { WetInkSignatureSVG } from './WetInkSignatureSVG';

interface LandingLaptopShowcaseProps {
  onLaunchEditor?: () => void;
  embeddedInHero?: boolean;
}

type ToolId = 'sign' | 'redact' | 'merge' | 'verify' | 'create';
type PaletteId = 'coral' | 'teal' | 'indigo' | 'amber';
type MediaStyleId = 'photo' | 'minimal' | 'chart';

// Order: Create & Design is LAST on the right side
const TOOLS: Array<{
  id: ToolId;
  label: string;
  badge: string;
  accent: string;
  glow: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'sign',
    label: 'ISA Sign™',
    badge: 'Tamper-Proof Sealed',
    accent: 'from-cyan-500 to-blue-600',
    glow: 'from-cyan-500/20 via-blue-500/15 to-transparent',
    icon: PenTool,
  },
  {
    id: 'redact',
    label: 'Redact',
    badge: 'Bytecode Scrub',
    accent: 'from-violet-500 to-purple-600',
    glow: 'from-violet-500/20 via-purple-500/15 to-transparent',
    icon: Eraser,
  },
  {
    id: 'merge',
    label: 'Merge & Convert',
    badge: 'Reorder Pages',
    accent: 'from-amber-500 to-orange-600',
    glow: 'from-amber-500/20 via-orange-500/15 to-transparent',
    icon: Layers,
  },
  {
    id: 'verify',
    label: 'Verify Seal',
    badge: '0 Bytes Altered',
    accent: 'from-emerald-500 to-teal-600',
    glow: 'from-emerald-500/20 via-teal-500/15 to-transparent',
    icon: FileCheck2,
  },
  {
    id: 'create',
    label: 'Create & Design',
    badge: 'Live Studio',
    accent: 'from-rose-500 to-orange-500',
    glow: 'from-rose-500/20 via-amber-500/15 to-transparent',
    icon: Palette,
  },
];

const PALETTES: Record<
  PaletteId,
  {
    name: string;
    swatch: string;
    banner: string;
    pill: string;
    cardTint: string;
    barColor: string;
  }
> = {
  coral: {
    name: 'Coral',
    swatch: 'bg-gradient-to-br from-rose-500 to-orange-500',
    banner: 'from-rose-500 via-orange-500 to-amber-500',
    pill: 'bg-rose-100 text-rose-700 border-rose-200',
    cardTint: 'bg-rose-50 border-rose-200/80',
    barColor: 'bg-rose-500',
  },
  teal: {
    name: 'Teal',
    swatch: 'bg-gradient-to-br from-teal-400 to-cyan-600',
    banner: 'from-teal-500 via-cyan-500 to-sky-500',
    pill: 'bg-teal-100 text-teal-700 border-teal-200',
    cardTint: 'bg-teal-50 border-teal-200/80',
    barColor: 'bg-teal-500',
  },
  indigo: {
    name: 'Indigo',
    swatch: 'bg-gradient-to-br from-indigo-500 to-violet-600',
    banner: 'from-indigo-600 via-violet-500 to-fuchsia-500',
    pill: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    cardTint: 'bg-indigo-50 border-indigo-200/80',
    barColor: 'bg-indigo-500',
  },
  amber: {
    name: 'Amber',
    swatch: 'bg-gradient-to-br from-amber-400 to-orange-600',
    banner: 'from-amber-500 via-orange-500 to-yellow-500',
    pill: 'bg-amber-100 text-amber-800 border-amber-200',
    cardTint: 'bg-amber-50 border-amber-200/80',
    barColor: 'bg-amber-500',
  },
};

export const LandingLaptopShowcase: React.FC<LandingLaptopShowcaseProps> = ({
  onLaunchEditor,
  embeddedInHero = false,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [subStep, setSubStep] = useState<0 | 1 | 2>(0);
  const [isPaused, setIsPaused] = useState(false);
  const [paletteId, setPaletteId] = useState<PaletteId>('coral');
  const [mediaStyle, setMediaStyle] = useState<MediaStyleId>('photo');
  const [isRedacted, setIsRedacted] = useState(true);
  const [manualRedactOverride, setManualRedactOverride] = useState(false);
  const [tilt, setTilt] = useState({ rx: 1.5, ry: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  const activeTool = TOOLS[activeIdx] ?? TOOLS[0];
  const palette = PALETTES[paletteId];

  // Auto-cycle 5 tools every 4.5s unless paused
  useEffect(() => {
    if (isPaused) return;
    const t = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % TOOLS.length);
    }, 4500);
    return () => clearInterval(t);
  }, [isPaused]);

  // Continuous live sub-step animation inside every scene (0 -> 1 -> 2)
  useEffect(() => {
    setSubStep(0);
    setManualRedactOverride(false);
    if (activeTool.id === 'redact') {
      setIsRedacted(false);
    }
    const t1 = setTimeout(() => {
      setSubStep(1);
      if (activeTool.id === 'redact') {
        setIsRedacted(true);
      }
    }, 1100);
    const t2 = setTimeout(() => setSubStep(2), 2500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [activeIdx, activeTool.id]);

  // Subtle loop inside whichever scene is currently active even when paused on a click
  useEffect(() => {
    if (!isPaused) return;
    const loop = setInterval(() => {
      setSubStep((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
    }, 1800);
    return () => clearInterval(loop);
  }, [isPaused]);

  useEffect(() => {
    if (activeTool.id === 'redact' && !manualRedactOverride) {
      setIsRedacted(subStep >= 1);
    }
  }, [subStep, activeTool.id, manualRedactOverride]);

  const handleSelectTool = (idx: number) => {
    setActiveIdx(idx);
    setIsPaused(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({
      rx: Number((-ny * 3).toFixed(2)),
      ry: Number((nx * 5).toFixed(2)),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 1.5, ry: 0 });
  };

  // Dynamic page ordering for Scene 3 (Merge & Convert) showing live page movement
  const pages =
    subStep === 0
      ? [
          { num: 1, title: 'Cover.pdf', tag: 'PDF', color: 'border-cyan-400/50 text-cyan-300', moving: false },
          { num: 2, title: 'Summary.docx', tag: 'DOCX', color: 'border-blue-400/50 text-blue-300', moving: true },
          { num: 3, title: 'Ledger.xlsx', tag: 'XLSX', color: 'border-emerald-400/50 text-emerald-300', moving: false },
          { num: 4, title: 'Sign.pdf', tag: 'SEAL', color: 'border-amber-400/50 text-amber-300', moving: false },
        ]
      : [
          { num: 1, title: 'Cover.pdf', tag: 'PDF', color: 'border-cyan-400/50 text-cyan-300', moving: false },
          { num: 2, title: 'Ledger.xlsx', tag: 'XLSX', color: 'border-emerald-400/50 text-emerald-300', moving: false },
          { num: 3, title: 'Summary.docx', tag: 'DOCX', color: 'border-blue-400/50 text-blue-300', moving: true },
          { num: 4, title: 'Sign.pdf', tag: 'SEAL', color: 'border-amber-400/50 text-amber-300', moving: false },
        ];

  const laptopStage = (
    <div
      ref={stageRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative ${embeddedInHero ? 'w-full px-1 sm:px-3' : 'max-w-[840px] mx-auto px-2 sm:px-8'} select-none`}
      style={{ perspective: '1600px' }}
    >
      <div
        className="relative transition-transform duration-300 ease-out"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {/* UPPER DISPLAY LID (16:10 Widescreen, overflow: visible for 2.5D breakout) */}
        <div
          className="relative mx-auto w-[94%] p-[1.5px]"
          style={{
            borderRadius: '18px 18px 4px 4px',
            background:
              'linear-gradient(135deg, #5a5d64 0%, #9fa3ab 28%, #3a3c40 58%, #7d828a 82%, #3a3c40 100%)',
            boxShadow:
              'inset 0 0 0 1px rgba(255, 255, 255, 0.16), 0 28px 65px rgba(0, 0, 0, 0.78)',
            transformStyle: 'preserve-3d',
          }}
        >
          {/* 10px Pure Black Glass Bezel */}
          <div
            className="relative p-[7px] sm:p-[9px] bg-[#050507]"
            style={{
              borderRadius: '16.5px 16.5px 3px 3px',
              boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.05)',
              transformStyle: 'preserve-3d',
              overflow: 'visible',
            }}
          >
            {/* Centered Camera Notch */}
            <div
              aria-hidden="true"
              className="absolute top-0 left-1/2 -translate-x-1/2 z-30 w-[104px] sm:w-[118px] h-[15px] sm:h-[17px] bg-[#050507] rounded-b-[10px] flex items-center justify-center border-x border-b border-white/[0.06]"
            >
              <span className="w-2 h-2 rounded-full bg-[#0c1424] ring-1 ring-white/15 flex items-center justify-center">
                <span className="w-1 h-1 rounded-full bg-emerald-400/75" />
              </span>
            </div>

            {/* Inner 16:10 Screen Stage (fixed height on mobile so switching capsules never pops/jumps; aspect-[16/10] on sm+) */}
            <div
              className="relative w-full h-[395px] sm:h-auto sm:aspect-[16/10] bg-[#080c16] flex flex-col"
              style={{
                borderRadius: '8px 8px 2px 2px',
                transformStyle: 'preserve-3d',
                overflow: 'visible',
              }}
            >
              {/* Mini In-App Editor Top Bar */}
              <div className="relative z-20 flex flex-wrap items-center justify-between gap-1.5 px-2.5 sm:px-3.5 py-2 bg-[#0d1424]/95 border-b border-white/10 rounded-t-[8px]">
                <div className="flex items-center space-x-1.5">
                  <img src={appLogo} alt="ISA" className="w-4 h-4 sm:w-5 sm:h-5 rounded-md ring-1 ring-cyan-400/40" />
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-[9px] font-bold text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>0.00 KB • Local RAM</span>
                  </span>
                </div>

                {/* 5 Clickable Tool Icons (hidden on mobile < sm to avoid duplicating the 5 capsules below) */}
                <div className="hidden sm:flex items-center space-x-1">
                  {TOOLS.map((tool, idx) => {
                    const Icon = tool.icon;
                    const isActive = idx === activeIdx;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => handleSelectTool(idx)}
                        className={`relative px-1.5 sm:px-2 py-1 rounded-lg text-[9.5px] font-bold flex items-center space-x-1 transition-all ${
                          isActive
                            ? `bg-gradient-to-r ${tool.accent} text-white shadow-md`
                            : 'text-slate-300 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span className="hidden xl:inline">{tool.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* STAGGERED 2.5D Z-AXIS BREAKOUT SCENES (Using full left-to-right screen width!) */}
              <div
                className="relative flex-1 p-2 sm:p-3 flex items-center justify-center bg-[radial-gradient(circle_at_50%_30%,rgba(30,41,59,0.55),rgba(8,12,22,0.98))] rounded-b-[2px]"
                style={{ transformStyle: 'preserve-3d', overflow: 'visible' }}
              >
                {/* ================= SCENE 1: ISA SIGN & SEAL ================= */}
                {activeTool.id === 'sign' && (
                  <div className="relative w-full h-full flex flex-col sm:flex-row items-center justify-center gap-2" style={{ transformStyle: 'preserve-3d' }}>
                    <div
                      className="w-full sm:w-[93%] sm:-mt-1.5 bg-white rounded-2xl shadow-[0_24px_55px_rgba(0,0,0,0.65)] p-2.5 sm:p-4 text-slate-800 space-y-2"
                      style={{ transform: 'translateZ(24px)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-200 pb-2">
                        <div className="min-w-0">
                          <div className="text-[10px] sm:text-xs font-black text-slate-900 truncate">
                            COMMERCIAL_AGREEMENT.pdf
                          </div>
                          <div className="text-[8px] sm:text-[8.5px] text-slate-500">Multi-Party ISA Sign™ Envelope</div>
                        </div>
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-cyan-50 border border-cyan-200 text-[8px] sm:text-[8.5px] font-bold text-cyan-700 shrink-0">
                          <KeyRound className="w-2.5 h-2.5" />
                          <span>#k=AES256GCM</span>
                        </span>
                      </div>
                      <p className="text-[9px] text-slate-600 leading-relaxed">
                        The undersigned parties execute this Agreement with local cryptographic sealing in
                        browser RAM—zero server document storage.
                      </p>
                      <div className="grid grid-cols-12 gap-2.5 items-stretch">
                        <div className="col-span-8 rounded-xl border-2 border-cyan-500/80 bg-cyan-50/70 p-2.5 relative">
                          <div className="flex items-center justify-between text-[8px] font-extrabold text-cyan-800">
                            <span>[Signature]</span>
                            <span className={subStep >= 1 ? 'text-emerald-600' : 'text-cyan-600'}>
                              {subStep === 0 ? 'Drawing Ink...' : 'Wet-Ink Applied ✓'}
                            </span>
                          </div>
                          <WetInkSignatureSVG className="w-full h-11 overflow-visible" />
                        </div>
                        <div className="col-span-4 space-y-2 flex flex-col justify-between">
                          <div className={`rounded-lg border px-2.5 py-1.5 transition-all duration-500 ${subStep >= 1 ? 'border-emerald-400 bg-emerald-50 scale-[1.02]' : 'border-slate-200 bg-slate-50'}`}>
                            <div className="text-[7.5px] font-extrabold text-emerald-800">[Initial]</div>
                            <div className="text-xs font-black italic text-slate-900">AR</div>
                          </div>
                          <div className="rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5">
                            <div className="text-[7.5px] font-extrabold text-blue-800">[Date]</div>
                            <div className="text-[9.5px] font-bold text-slate-800">Nov 29, 2026</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Floating Right Card (Z +56px — stacked cleanly on mobile, overhanging on sm+) */}
                    <div
                      className="w-full sm:w-[232px] sm:absolute sm:-right-6 sm:bottom-3 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-cyan-400/35 p-2.5 sm:p-3 shadow-[0_25px_50px_rgba(0,0,0,0.85)]"
                      style={{ transform: 'translateZ(56px)' }}
                    >
                      <div className="flex items-center space-x-2 text-cyan-300 font-extrabold text-[10px] mb-1">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>Certificate of Completion</span>
                      </div>
                      <div className="text-[9.5px] text-slate-100 font-extrabold">
                        {subStep === 0 ? 'Applying Tamper-Proof Seal...' : 'Tamper-Proof Sealed ✓'}
                      </div>
                      <div className="mt-1.5 text-[8px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 rounded-lg px-2 py-1">
                        PKCS#7 Cryptographic Lock • SHA-256
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= SCENE 2: BYTECODE REDACT ================= */}
                {activeTool.id === 'redact' && (
                  <div className="relative w-full h-full flex flex-col sm:flex-row items-center justify-center gap-2" style={{ transformStyle: 'preserve-3d' }}>
                    <div
                      className="w-full sm:w-[93%] sm:-mt-1.5 bg-white rounded-2xl shadow-[0_24px_55px_rgba(0,0,0,0.65)] p-2.5 sm:p-4 text-slate-800 space-y-2.5 relative overflow-hidden"
                      style={{ transform: 'translateZ(24px)' }}
                    >
                      {/* Animated Redact Sweep Bar */}
                      {!isRedacted && (
                        <div className="absolute inset-x-4 h-0.5 bg-violet-500 shadow-[0_0_14px_#8b5cf6] animate-isa-scan-beam z-10 pointer-events-none" />
                      )}
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <div>
                          <span className="text-[11px] sm:text-xs font-black text-slate-900">TAX_DISCLOSURE_2026.pdf</span>
                          <div className="text-[8.5px] text-slate-500">Permanent Bytecode Stream Sanitization</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setManualRedactOverride(true);
                            setIsRedacted((r) => !r);
                            setIsPaused(true);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[9px] font-extrabold transition ${
                            isRedacted
                              ? 'bg-violet-600 text-white shadow'
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}
                        >
                          {isRedacted ? 'Reveal Original' : 'Scrub Bytecode'}
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 text-[9.5px]">
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[8px] font-bold text-slate-500 uppercase">Taxpayer SSN</div>
                          {isRedacted ? (
                            <div className="mt-1.5 h-5 w-full bg-black rounded flex items-center justify-center text-[7.5px] font-mono text-slate-400">
                              [SCRUBBED]
                            </div>
                          ) : (
                            <div className="mt-1.5 h-5 flex items-center font-mono font-bold text-rose-600">
                              412-88-9042
                            </div>
                          )}
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[8px] font-bold text-slate-500 uppercase">Routing / Acct</div>
                          {isRedacted ? (
                            <div className="mt-1.5 h-5 w-full bg-black rounded flex items-center justify-center text-[7.5px] font-mono text-slate-400">
                              [SCRUBBED]
                            </div>
                          ) : (
                            <div className="mt-1.5 h-5 flex items-center font-mono font-bold text-rose-600">
                              021000021
                            </div>
                          )}
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[8px] font-bold text-slate-500 uppercase">Escrow Total</div>
                          {isRedacted ? (
                            <div className="mt-1.5 h-5 w-full bg-black rounded flex items-center justify-center text-[7.5px] font-mono text-slate-400">
                              [SCRUBBED]
                            </div>
                          ) : (
                            <div className="mt-1.5 h-5 flex items-center font-mono font-bold text-rose-600">
                              $845,000.00
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-900 text-slate-200 px-3 py-1.5 font-mono text-[8.5px] flex items-center justify-between">
                        <span>
                          SHA-256:{' '}
                          <strong className="text-cyan-300">
                            {isRedacted ? '9a7f12c8...b419 (0 Text Bytes Recoverable)' : 'e3b0c442...1c14 (Live Text Stream)'}
                          </strong>
                        </span>
                        <span className="text-emerald-400 font-bold">100% RAM</span>
                      </div>
                    </div>

                    {/* Floating Right Card (Z +54px) */}
                    <div
                      className="w-full sm:w-auto sm:absolute sm:-right-6 sm:bottom-3 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-violet-400/35 px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-[0_25px_50px_rgba(0,0,0,0.85)]"
                      style={{ transform: 'translateZ(54px)' }}
                    >
                      <div className="flex items-center space-x-2 text-violet-300 font-extrabold text-[10px]">
                        <Eraser className="w-3.5 h-3.5" />
                        <span>Irreversible Bytecode Scrub • Metadata Stripped</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= SCENE 3: MERGE & CONVERT (INTERACTIVE PAGE REORDER) ================= */}
                {activeTool.id === 'merge' && (
                  <div className="relative w-full h-full flex flex-col sm:flex-row items-center justify-center gap-2" style={{ transformStyle: 'preserve-3d' }}>
                    <div
                      className="w-full sm:w-[93%] sm:-mt-1.5 rounded-2xl bg-slate-900/95 border border-white/15 p-2.5 sm:p-3.5 shadow-[0_24px_55px_rgba(0,0,0,0.65)] space-y-2.5"
                      style={{ transform: 'translateZ(24px)' }}
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <div className="flex items-center space-x-2">
                          <Layers className="w-4 h-4 text-amber-400" />
                          <span className="text-[11px] font-black text-white">
                            Page Organizer &amp; Office Merger
                          </span>
                        </div>
                        <span className="text-[8.5px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300">
                          {subStep === 0 ? 'Dragging Page 2 → Slot 3...' : 'Pages Reordered & Merged ✓'}
                        </span>
                      </div>

                      {/* 4 Real Moving Page Thumbnails */}
                      <div className="grid grid-cols-4 gap-2">
                        {pages.map((p, idx) => (
                          <div
                            key={p.title}
                            className={`rounded-xl bg-slate-950/90 border p-2 transition-all duration-700 flex flex-col justify-between ${
                              p.moving
                                ? 'border-amber-400 ring-2 ring-amber-400/30 -translate-y-1 shadow-lg shadow-amber-500/20'
                                : p.color
                            }`}
                          >
                            <div className="flex items-center justify-between text-[8px] font-mono text-slate-300">
                              <span className="flex items-center space-x-0.5">
                                <GripVertical className="w-2.5 h-2.5 text-slate-500" />
                                <span>P{idx + 1}</span>
                              </span>
                              <span className="px-1 py-0.5 rounded bg-white/10 font-bold text-[7.5px]">{p.tag}</span>
                            </div>

                            {/* Mini PDF Page Sheet */}
                            <div className="my-1.5 h-16 rounded-lg bg-white p-1.5 flex flex-col justify-between relative overflow-hidden">
                              <div className="h-1.5 w-3/4 bg-slate-700 rounded" />
                              <div className="space-y-1">
                                <div className="h-1 w-full bg-slate-300 rounded" />
                                <div className="h-1 w-5/6 bg-slate-200 rounded" />
                                <div className="h-1 w-2/3 bg-slate-200 rounded" />
                              </div>
                              <div className="flex justify-end">
                                <RotateCw className={`w-2.5 h-2.5 text-slate-400 ${p.moving ? 'animate-spin' : ''}`} />
                              </div>
                            </div>

                            <div className="text-[8.5px] font-bold text-white truncate">{p.title}</div>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between text-[8.5px] text-slate-300 pt-0.5">
                        <span>
                          Output: <strong className="text-white">Master_Closing_Packet.pdf</strong> (4 Docs Combined)
                        </span>
                        <span className="text-emerald-400 font-bold">60fps Local WASM ✓</span>
                      </div>
                    </div>

                    {/* Floating Left Card (Z +54px) */}
                    <div
                      className="w-full sm:w-auto sm:absolute sm:-left-6 sm:bottom-3 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-amber-400/35 px-3 py-2 sm:px-3.5 shadow-[0_25px_50px_rgba(0,0,0,0.85)]"
                      style={{ transform: 'translateZ(54px)' }}
                    >
                      <div className="flex items-center space-x-2 text-amber-300 font-extrabold text-[10px]">
                        <Layers className="w-3.5 h-3.5" />
                        <span>Drag, Rotate &amp; Merge Pages • Zero Cloud Queue</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= SCENE 4: VERIFY PDF SEAL ================= */}
                {activeTool.id === 'verify' && (
                  <div className="relative w-full h-full flex flex-col sm:flex-row items-center justify-center gap-2" style={{ transformStyle: 'preserve-3d' }}>
                    <div
                      className="w-full sm:w-[93%] sm:-mt-1.5 bg-white rounded-2xl shadow-[0_24px_55px_rgba(0,0,0,0.65)] p-2.5 sm:p-4 text-slate-800 space-y-2.5"
                      style={{ transform: 'translateZ(24px)' }}
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <div className="flex items-center space-x-2">
                          <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${subStep === 0 ? 'animate-spin' : ''}`} />
                          <span className="text-[11px] sm:text-xs font-black text-slate-900">
                            SEALED_CLOSING_PACKET.pdf
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[8.5px] font-extrabold">
                          {subStep === 0 ? 'Verifying Byte-Range...' : 'Byte-Range Intact ✓'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 text-[9px]">
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[8px] text-slate-500 font-bold uppercase">Signer Identity</div>
                          <div className="font-extrabold text-slate-900 mt-0.5">A. Rivera</div>
                          <div className="font-mono text-[8px] text-cyan-700 truncate">arivera@northstarrealty.com</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[8px] text-slate-500 font-bold uppercase">Cipher &amp; Hash</div>
                          <div className="font-mono font-bold text-slate-900 mt-0.5">RSA-2048 • SHA-256</div>
                          <div className="text-[8px] text-emerald-700 font-bold">TSA Clock Verified</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[8px] text-slate-500 font-bold uppercase">Tamper Check</div>
                          <div className="font-black text-emerald-700 text-[11px] mt-0.5">0 Bytes Altered</div>
                          <div className="text-[8px] text-slate-500">2026-11-29T18:10Z</div>
                        </div>
                      </div>
                    </div>

                    {/* Floating Right Card (Z +56px) */}
                    <div
                      className="w-full sm:w-auto sm:absolute sm:-right-6 sm:bottom-3 rounded-2xl bg-emerald-950/95 backdrop-blur-xl border border-emerald-400/50 px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-[0_25px_50px_rgba(0,0,0,0.85)]"
                      style={{ transform: 'translateZ(56px)' }}
                    >
                      <div className="flex items-center space-x-2 text-emerald-300 font-extrabold text-[10px]">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Detached PKCS#7 Cryptographic Seal (RFC 5652 / SHA-256) • 0 Bytes Altered</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= SCENE 5: CREATE & DESIGN (LAST ON RIGHT) ================= */}
                {activeTool.id === 'create' && (
                  <div className="relative w-full h-full flex flex-col sm:flex-row items-center justify-center gap-2" style={{ transformStyle: 'preserve-3d' }}>
                    {/* Canvas (Z +24px, using full width!) */}
                    <div
                      className="w-full sm:w-[93%] sm:-mt-2 bg-white rounded-2xl shadow-[0_24px_55px_rgba(0,0,0,0.65)] border border-slate-200/80 overflow-hidden text-slate-800 transition-all duration-500"
                      style={{ transform: 'translateZ(24px)' }}
                    >
                      {/* Vibrant Gradient Hero Banner */}
                      <div className={`bg-gradient-to-r ${palette.banner} p-3 sm:p-3.5 text-white flex items-center justify-between transition-all duration-500`}>
                        <div>
                          <span className="text-[8px] font-extrabold uppercase tracking-widest bg-black/20 px-2 py-0.5 rounded-full">
                            Q4 Architectural Brief.pdf
                          </span>
                          <div className="text-xs sm:text-sm font-black mt-1">
                            Modern Living &amp; Sustainability Report
                          </div>
                        </div>
                        <div className="px-2.5 py-1.5 rounded-xl bg-white/20 backdrop-blur-sm border border-white/30 font-black text-[10px]">
                          {subStep === 0 ? 'Typing...' : '2026 Edition'}
                        </div>
                      </div>

                      {/* Multi-Column Layout + Embedded Photography/Graphics */}
                      <div className="p-3 sm:p-3.5 grid grid-cols-12 gap-3 items-stretch">
                        <div className="col-span-7 space-y-2">
                          <div className="flex items-center space-x-1.5">
                            <span className={`inline-block text-[8px] font-extrabold px-2 py-0.5 rounded-full border ${palette.pill}`}>
                              Vector Layout • 300 DPI
                            </span>
                            <span className="text-[8px] font-bold text-emerald-600">
                              {subStep >= 1 ? '+ Photo Added ✓' : 'Placing Media...'}
                            </span>
                          </div>
                          <p className="text-[8.5px] sm:text-[9px] text-slate-600 leading-relaxed">
                            Crafted completely offline with live vector typography, custom brand palettes,
                            and high-resolution embedded photography.
                          </p>
                          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                            <div className={`p-1.5 rounded-lg border ${palette.cardTint}`}>
                              <div className="text-[8px] font-bold text-slate-500">Zero Cloud</div>
                              <div className="text-[10px] font-black text-slate-900">100% RAM</div>
                            </div>
                            <div className={`p-1.5 rounded-lg border ${palette.cardTint}`}>
                              <div className="text-[8px] font-bold text-slate-500">Export</div>
                              <div className="text-[10px] font-black text-slate-900">PDF/A Ready</div>
                            </div>
                          </div>
                        </div>

                        {/* Embedded Colorful Photo / Graphic Tile (Wide & Clear!) */}
                        <div className="col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex flex-col justify-between p-2">
                          {mediaStyle === 'photo' && (
                            <div className={`flex-1 rounded-lg bg-gradient-to-br ${palette.banner} p-2.5 flex flex-col justify-between relative overflow-hidden transition-transform duration-700 ${subStep >= 1 ? 'scale-100' : 'scale-95 opacity-80'}`}>
                              {/* Stylized Vector Architectural Scene / Sun & Mountains */}
                              <div className="flex items-center justify-between">
                                <ImageIcon className="w-3.5 h-3.5 text-white/90" />
                                <span className="w-4 h-4 rounded-full bg-yellow-200/80 shadow-sm" />
                              </div>
                              <div className="space-y-1">
                                <div className="h-5 w-full rounded bg-white/20 backdrop-blur-xs border border-white/25" />
                                <div className="text-[8px] font-extrabold text-white drop-shadow">
                                  Embedded Photo Block
                                </div>
                              </div>
                            </div>
                          )}
                          {mediaStyle === 'minimal' && (
                            <div className="flex-1 rounded-lg bg-slate-900 p-2.5 flex flex-col justify-between text-white">
                              <div className={`w-8 h-1.5 rounded-full ${palette.barColor}`} />
                              <div className="text-[9px] font-black leading-tight">Clean Minimal Grid</div>
                            </div>
                          )}
                          {mediaStyle === 'chart' && (
                            <div className="flex-1 rounded-lg bg-white p-2 flex items-end justify-around gap-1.5 border border-slate-200">
                              <div className={`w-3 rounded-t ${palette.barColor} opacity-60 transition-all duration-500 ${subStep >= 1 ? 'h-6' : 'h-3'}`} />
                              <div className={`w-3 rounded-t ${palette.barColor} opacity-80 transition-all duration-500 ${subStep >= 1 ? 'h-9' : 'h-5'}`} />
                              <div className={`w-3 rounded-t ${palette.barColor} transition-all duration-500 ${subStep >= 1 ? 'h-12' : 'h-7'}`} />
                              <div className={`w-3 rounded-t ${palette.barColor} opacity-75 transition-all duration-500 ${subStep >= 1 ? 'h-8' : 'h-4'}`} />
                            </div>
                          )}
                          <div className="text-[7.5px] font-bold text-slate-500 text-center mt-1">
                            Embedded Media Layer
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Floating Left Card (Z +56px) */}
                    <div
                      className="w-full sm:w-[200px] sm:absolute sm:-left-6 sm:bottom-3 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/20 p-2.5 sm:p-3 shadow-[0_25px_50px_rgba(0,0,0,0.85)]"
                      style={{ transform: 'translateZ(56px)' }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-extrabold text-white flex items-center space-x-1">
                          <Palette className="w-3 h-3 text-rose-400" />
                          <span>Palette &amp; Media</span>
                        </span>
                        <span className="text-[8px] font-mono text-cyan-300">LIVE</span>
                      </div>
                      <div className="flex items-center justify-between gap-1.5 mb-2">
                        {(Object.keys(PALETTES) as PaletteId[]).map((pid) => (
                          <button
                            key={pid}
                            type="button"
                            title={PALETTES[pid].name}
                            onClick={() => {
                              setPaletteId(pid);
                              setIsPaused(true);
                            }}
                            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full ${PALETTES[pid].swatch} transition transform hover:scale-110 ${
                              paletteId === pid ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-105' : 'opacity-80'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-[8px] font-bold">
                        {(['photo', 'minimal', 'chart'] as MediaStyleId[]).map((ms) => (
                          <button
                            key={ms}
                            type="button"
                            onClick={() => {
                              setMediaStyle(ms);
                              setIsPaused(true);
                            }}
                            className={`py-1 rounded-lg capitalize border transition ${
                              mediaStyle === ms
                                ? 'bg-white text-slate-950 border-white'
                                : 'bg-slate-800/80 text-slate-300 border-white/10 hover:bg-slate-700'
                            }`}
                          >
                            {ms}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* SCULPTED ALUMINUM UNIBODY LOWER DECK / BASE */}
        <div className="relative w-full mx-auto">
          <div className="mx-auto w-[94%] h-[3px] bg-gradient-to-b from-black/90 to-black/40" />
          <div
            className="relative w-full h-[14px] overflow-hidden"
            style={{
              borderRadius: '3px 3px 14px 14px',
              background:
                'linear-gradient(90deg, #3a3c40 0%, #7d828a 8%, #9fa3ab 22%, #5a5d64 50%, #9fa3ab 78%, #7d828a 92%, #3a3c40 100%)',
              boxShadow:
                'inset 0 1px 0 rgba(255, 255, 255, 0.35), inset 0 -2px 4px rgba(0, 0, 0, 0.65), 0 10px 24px rgba(0, 0, 0, 0.75)',
            }}
          >
            <div
              aria-hidden="true"
              className="mx-auto w-[84px] sm:w-[104px] h-[5px] rounded-b-md"
              style={{
                background: 'linear-gradient(180deg, #1b1d21 0%, #3a3d42 100%)',
                boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.8), 0 1px 0 rgba(255, 255, 255, 0.2)',
              }}
            />
          </div>
          <div className="mx-auto w-[95%] h-[3px] rounded-b-full bg-[#16181c]" />
        </div>
      </div>

      {/* Grounded Soft Floor Shadow */}
      <div
        aria-hidden="true"
        className="mx-auto mt-3 h-5 w-[90%] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(0, 0, 0, 0.78) 0%, rgba(0, 0, 0, 0.38) 45%, rgba(0, 0, 0, 0) 76%)',
          filter: 'blur(7px)',
        }}
      />
    </div>
  );

  // Horizontal Button Capsules Bar (with animated progress bar, Create & Design last on the right!)
  const capsuleBar = (
    <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2">
      {TOOLS.map((tool, idx) => {
        const Icon = tool.icon;
        const isActive = idx === activeIdx;
        return (
          <button
            key={tool.id}
            type="button"
            onClick={() => handleSelectTool(idx)}
            className={`relative overflow-hidden text-left px-3 py-2.5 rounded-xl border transition-all duration-300 ${
              idx === TOOLS.length - 1 ? 'col-span-2 sm:col-span-1' : ''
            } ${
              isActive
                ? `bg-gradient-to-r ${tool.accent} border-white/30 shadow-lg text-white`
                : 'bg-slate-900/75 border-white/10 text-slate-300 hover:bg-slate-800/90 hover:border-white/20'
            }`}
          >
            <div className="flex items-center space-x-1.5">
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-cyan-400'}`} />
              <span className="text-[11px] font-extrabold truncate">{tool.label}</span>
            </div>
            <div className={`text-[9px] truncate mt-0.5 ${isActive ? 'text-white/85' : 'text-slate-400'}`}>
              {tool.badge}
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
  );

  if (embeddedInHero) {
    return (
      <div
        id="laptop-showcase"
        className="relative w-full"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div
          className={`pointer-events-none absolute -inset-6 rounded-full bg-gradient-to-tr ${activeTool.glow} blur-3xl opacity-80 transition-all duration-700`}
        />
        <div className="relative z-10">
          {laptopStage}
          {capsuleBar}
        </div>
      </div>
    );
  }

  return (
    <section
      id="laptop-showcase"
      className="relative py-16 sm:py-20 px-4 lg:px-8 bg-[#060913] text-white border-t border-white/5 overflow-x-clip"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[540px] rounded-full bg-gradient-to-tr ${activeTool.glow} blur-[130px] opacity-80 transition-all duration-700`}
      />

      <div className="max-w-6xl mx-auto relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12 space-y-3">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-400/25 text-cyan-300 text-[11px] font-bold tracking-wide uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive 2.5D Browser Workspace</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight leading-[1.1]">
            Your Complete Private PDF Studio —{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
              Right in Your Browser
            </span>
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
            Every signed PDF is locked with bank-grade PKCS#7 cryptography — any post-signing edit is
            instantly detected, all 100% in local browser RAM.
          </p>
        </div>

        {laptopStage}
        <div className="max-w-[840px] mx-auto px-2 sm:px-8">{capsuleBar}</div>

        <div className="mt-10 flex flex-col items-center space-y-3">
          {onLaunchEditor && (
            <button
              type="button"
              onClick={onLaunchEditor}
              className="px-7 py-4 rounded-2xl bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-extrabold text-base shadow-2xl shadow-cyan-500/30 border border-cyan-300/40 flex items-center space-x-2.5 transition transform hover:-translate-y-0.5 active:scale-95"
            >
              <Zap className="w-5 h-5 text-yellow-300" />
              <span>Open Web Studio Free — No Account Required</span>
            </button>
          )}
          <div className="flex items-center space-x-2 text-xs text-slate-400">
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {isPaused
                ? 'Interactive Mode Active — Click any capsule or tool to switch scenes'
                : 'Auto-Cycling 5 Core Tools • Click any capsule or swatch to interact'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
