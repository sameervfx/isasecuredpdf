import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Play, ShieldCheck, Volume2, X } from 'lucide-react';

interface ISASignLiveDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartFree: () => void;
}

const CHAPTERS = [
  { label: '1. Launch Studio', time: 0 },
  { label: '2. Load PDF Locally', time: 12 },
  { label: '3. Recipients & Party 1', time: 23 },
  { label: '4. Fields & Auto-Detect', time: 34 },
  { label: '5. Seal, Send & Verify', time: 46 },
];

export const ISASignLiveDemoModal: React.FC<ISASignLiveDemoModalProps> = ({
  isOpen,
  onClose,
  onStartFree,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setActiveIdx(0);
    const v = videoRef.current;
    if (v) {
      v.currentTime = 0;
      v.play().catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleJump = (sec: number, idx: number) => {
    setActiveIdx(idx);
    const v = videoRef.current;
    if (v) {
      v.currentTime = sec;
      v.play().catch(() => {});
    }
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime;
    let idx = 0;
    for (let i = CHAPTERS.length - 1; i >= 0; i--) {
      if (t >= CHAPTERS[i].time) {
        idx = i;
        break;
      }
    }
    setActiveIdx(idx);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl rounded-3xl border border-emerald-500/35 bg-[#090e1c] p-4 sm:p-6 shadow-2xl text-slate-100 my-auto"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Live Demo"
          className="absolute top-4 right-4 z-10 p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="mb-4 pr-10">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 mb-2">
            <Volume2 className="w-3 h-3" />
            <span>60-Second Guided Voiceover Walkthrough</span>
          </div>
          <h3 className="text-lg sm:text-2xl font-extrabold text-white">
            How to Send, Sign &amp; Seal with ISA Sign™
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Real walkthrough of the live ISA Sign™ Studio — from loading a PDF in browser RAM to SHA-256 tamper-proof verification.
          </p>
        </div>

        {/* Interactive Chapter Jump Pills */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {CHAPTERS.map((ch, idx) => (
            <button
              key={ch.label}
              type="button"
              onClick={() => handleJump(ch.time, idx)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                activeIdx === idx
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              {ch.label}
            </button>
          ))}
        </div>

        {/* Real 16:9 HD Walkthrough Video with Voiceover */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-black aspect-video shadow-inner">
          <video
            ref={videoRef}
            src="/videos/isa-sign-walkthrough-demo.mp4"
            poster="/videos/isa-sign-walkthrough-poster.jpg"
            controls
            playsInline
            preload="metadata"
            onTimeUpdate={handleTimeUpdate}
            className="w-full h-full object-contain bg-black"
          />
        </div>

        {/* Footer CTA */}
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Zero plaintext cloud storage · AES-256-GCM encrypted in your browser</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartFree();
            }}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/25 transition"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>Start 3 Free Docs (No Card)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
