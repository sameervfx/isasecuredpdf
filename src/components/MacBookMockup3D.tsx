import React from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import appLogo from '../assets/app_logo.jpg';

export interface MacBookMockup3DProps {
  activeLabel?: string;
  children: React.ReactNode;
}

export const MacBookMockup3D: React.FC<MacBookMockup3DProps> = ({ activeLabel, children }) => {
  return (
    <div
      className="macbook-stage-3d relative w-full max-w-[780px] mx-auto select-none"
      style={{ perspective: '1600px' }}
    >
      {/* 3D Floating MacBook Pro Assembly */}
      <div
        className="macbook-float-3d relative"
        style={{
          transformStyle: 'preserve-3d',
          backfaceVisibility: 'hidden',
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        {/* 1. UPPER DISPLAY LID (16:10 Widescreen) */}
        <div
          className="relative mx-auto w-[92.6%] p-[1.5px]"
          style={{
            borderRadius: '18px 18px 4px 4px',
            background:
              'linear-gradient(135deg, #5a5d64 0%, #9fa3ab 28%, #3a3c40 58%, #7d828a 82%, #3a3c40 100%)',
            boxShadow:
              'inset 0 0 0 1px rgba(255, 255, 255, 0.16), 0 24px 55px rgba(0, 0, 0, 0.72)',
            transform: 'translateZ(2px)',
          }}
        >
          {/* Crisp 10px Pure Black Glass Bezel */}
          <div
            className="relative p-[8px] sm:p-[10px] bg-[#050507] overflow-hidden"
            style={{
              borderRadius: '16.5px 16.5px 3px 3px',
              boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.05)',
              backfaceVisibility: 'hidden',
            }}
          >
            {/* Centered Top Camera Notch (120px x 18px) */}
            <div
              aria-hidden="true"
              className="absolute top-0 left-1/2 -translate-x-1/2 z-30 w-[100px] sm:w-[120px] h-[16px] sm:h-[18px] bg-[#050507] rounded-b-[10px] flex items-center justify-center border-x border-b border-white/[0.06]"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#0c1424] ring-1 ring-white/15 flex items-center justify-center">
                <span className="w-1 h-1 rounded-full bg-emerald-400/70" />
              </span>
            </div>

            {/* Inner 16:10 Interactive Web App Viewport */}
            <div
              className="relative w-full aspect-[16/10] bg-[#080c16] overflow-hidden flex flex-col"
              style={{
                borderRadius: '8px 8px 2px 2px',
                backfaceVisibility: 'hidden',
                WebkitFontSmoothing: 'antialiased',
              }}
            >
              {/* Browser & Desktop Workspace Header */}
              <div className="relative z-20 flex items-center justify-between px-3 sm:px-4 py-2 bg-[#0d1322] border-b border-white/10">
                <div className="flex items-center space-x-2">
                  {/* macOS Window Controls */}
                  <div className="hidden sm:flex items-center space-x-1.5 mr-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                  </div>
                  <img src={appLogo} alt="ISA" className="w-5 h-5 rounded-md ring-1 ring-cyan-400/40" />
                  <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-950/80 border border-white/10 text-[10px] text-slate-300 font-mono">
                    <Lock className="w-2.5 h-2.5 text-emerald-400" />
                    <span>isasecuredpdf.com</span>
                    {activeLabel && (
                      <span className="hidden md:inline text-cyan-400 font-sans font-bold">
                        / {activeLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* Desktop Privacy Telemetry Pill */}
                <div className="flex items-center space-x-2">
                  <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-[9.5px] sm:text-[10px] font-bold text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>0.00 KB Uploaded • 100% Local RAM</span>
                  </span>
                  <span className="hidden sm:inline-flex items-center space-x-1 px-2 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/25 text-[9.5px] font-bold text-cyan-300">
                    <ShieldCheck className="w-3 h-3" />
                    <span>WebCrypto</span>
                  </span>
                </div>
              </div>

              {/* Live Interactive Feature Viewport */}
              <div className="flex-1 relative overflow-hidden flex flex-col">{children}</div>
            </div>
          </div>
        </div>

        {/* 2. SCULPTED ALUMINUM LOWER DECK / BASE (108% relative width via full wrapper) */}
        <div className="relative w-full mx-auto" style={{ transform: 'translateZ(6px)' }}>
          {/* Subtle Hinge Shadow Line */}
          <div
            aria-hidden="true"
            className="mx-auto w-[92.6%] h-[3px] bg-gradient-to-b from-black/90 to-black/40"
          />

          {/* Tapered Unibody Aluminum Deck (14px height) */}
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
            {/* Centered Thumb-Notch Indentation */}
            <div
              aria-hidden="true"
              className="mx-auto w-[84px] sm:w-[104px] h-[5px] rounded-b-md"
              style={{
                background: 'linear-gradient(180deg, #1b1d21 0%, #3a3d42 100%)',
                boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.8), 0 1px 0 rgba(255, 255, 255, 0.2)',
              }}
            />
          </div>

          {/* Underside Chamfer Lip */}
          <div
            aria-hidden="true"
            className="mx-auto w-[94%] h-[3px] rounded-b-full bg-[#16181c]"
          />
        </div>
      </div>

      {/* Realistic Grounded Floor Shadow */}
      <div
        aria-hidden="true"
        className="macbook-shadow-3d mx-auto mt-3 h-5 w-[92%] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(0, 0, 0, 0.78) 0%, rgba(0, 0, 0, 0.38) 45%, rgba(0, 0, 0, 0) 76%)',
          filter: 'blur(7px)',
        }}
      />
    </div>
  );
};
