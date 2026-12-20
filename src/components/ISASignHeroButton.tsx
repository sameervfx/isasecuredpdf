import React, { useId } from 'react';

interface ISASignHeroButtonProps {
  onClick: () => void;
}

/**
 * Tactile 3D-beveled emerald vault CTA for ISA Sign™ featuring a tilted 3D mini-contract
 * and a metallic gold fountain pen mathematically locked via SVG animateMotion to the
 * exact live signature ink path.
 */
export const ISASignHeroButton: React.FC<ISASignHeroButtonProps> = ({ onClick }) => {
  const uid = useId().replace(/:/g, '');
  const sigPathId = `isa-sig-path-${uid}`;
  const paperGradId = `isa-paper-${uid}`;
  const goldGradId = `isa-gold-${uid}`;
  const barrelGradId = `isa-barrel-${uid}`;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group isa-btn-shimmer relative overflow-hidden w-full min-w-0 flex items-center gap-3 px-3.5 sm:px-4 py-2.5 rounded-2xl text-left border-2 border-emerald-400/50 ring-2 ring-emerald-400/35 shadow-xl shadow-emerald-500/25 hover:border-emerald-300/80 hover:brightness-110 transition-all duration-150 cursor-pointer"
      style={{
        background: 'linear-gradient(145deg, #064e3b 0%, #042f2e 48%, #0f172a 100%)',
      }}
    >
      {/* Left: 3D Tilted Mini-Contract Paper + Synchronized 3D Gold Fountain Pen */}
      <div className="relative flex-shrink-0 w-11 h-11 flex items-center justify-center">
        <svg
          width="48"
          height="44"
          viewBox="0 0 56 48"
          fill="none"
          aria-hidden="true"
          className="overflow-visible"
        >
          <defs>
            <linearGradient id={paperGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <linearGradient id={goldGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            <linearGradient id={barrelGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="55%" stopColor="#047857" />
              <stop offset="100%" stopColor="#022c22" />
            </linearGradient>
          </defs>

          {/* Soft 3D drop shadow under tilted document */}
          <rect
            x="9"
            y="8"
            width="31"
            height="36"
            rx="4.5"
            fill="rgba(0,0,0,0.48)"
            transform="rotate(-5 24 26)"
          />

          {/* Tilted 3D Glossy Contract Paper + Synchronized Signature + Pen */}
          <g transform="rotate(-5 24 25)">
            <rect
              x="7"
              y="5"
              width="31"
              height="36"
              rx="4.5"
              fill={`url(#${paperGradId})`}
              stroke="#f8fafc"
              strokeWidth="0.9"
            />
            {/* Mini header & document text lines */}
            <rect x="11.5" y="11" width="15" height="2.3" rx="1.1" fill="#0284c7" />
            <rect x="11.5" y="16" width="21" height="1.7" rx="0.85" fill="#94a3b8" />
            <rect x="11.5" y="20.2" width="18" height="1.7" rx="0.85" fill="#94a3b8" />
            <rect x="11.5" y="24.4" width="13" height="1.7" rx="0.85" fill="#cbd5e1" />
            {/* Signature baseline */}
            <line x1="11.5" y1="34.5" x2="33.5" y2="34.5" stroke="#cbd5e1" strokeWidth="1" />

            {/* Exact Signature Path (pathLength=100 for 1:1 lock with animateMotion) */}
            <path
              id={sigPathId}
              pathLength={100}
              d="M 12 33.2 C 14.2 27.5, 16.4 27.5, 16.5 32.2 C 16.6 34.6, 20.2 28.4, 23 30.8 C 25 32.5, 27.4 33.2, 30.2 31 C 31.6 29.9, 32.6 31.4, 33.4 31.2"
              stroke="#059669"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="100"
              strokeDashoffset="100"
              fill="none"
            >
              <animate
                attributeName="stroke-dashoffset"
                dur="3.6s"
                repeatCount="indefinite"
                keyTimes="0;0.10;0.58;0.88;0.96;1"
                values="100;100;0;0;0;100"
              />
              <animate
                attributeName="opacity"
                dur="3.6s"
                repeatCount="indefinite"
                keyTimes="0;0.08;0.12;0.88;0.95;1"
                values="0;0;1;1;0;0"
              />
            </path>

            {/* 3D Gold & Emerald Fountain Pen — Nib tip sits at exact local (0, 0) */}
            <g>
              <animateMotion
                dur="3.6s"
                repeatCount="indefinite"
                calcMode="linear"
                keyTimes="0;0.10;0.58;0.88;0.96;1"
                keyPoints="0;0;1;1;1;0"
              >
                <mpath href={`#${sigPathId}`} />
              </animateMotion>
              <animate
                attributeName="opacity"
                dur="3.6s"
                repeatCount="indefinite"
                keyTimes="0;0.06;0.10;0.66;0.74;0.96;1"
                values="0;1;1;1;0;0;0"
              />
              {/* 3D Gold Nib pointing directly to (0,0) */}
              <path
                d="M 0 0 L 9.5 -5.8 L 5.8 -9.5 Z"
                fill={`url(#${goldGradId})`}
                stroke="#fef08a"
                strokeWidth="0.45"
              />
              <line x1="0.8" y1="-0.8" x2="5.6" y2="-5.6" stroke="#451a03" strokeWidth="0.65" />
              {/* Gold Collar */}
              <path
                d="M 5.8 -9.5 L 9.5 -5.8 L 11.4 -7.7 L 7.7 -11.4 Z"
                fill={`url(#${goldGradId})`}
              />
              {/* Emerald Metallic Barrel */}
              <path
                d="M 7.7 -11.4 L 11.4 -7.7 L 23.5 -19.8 L 19.8 -23.5 Z"
                fill={`url(#${barrelGradId})`}
                stroke="#a7f3d0"
                strokeWidth="0.55"
              />
              {/* Glossy Barrel Highlight */}
              <path
                d="M 9.3 -12.1 L 10.6 -10.8 L 21.8 -22 L 20.5 -23.3 Z"
                fill="rgba(255,255,255,0.34)"
              />
            </g>
          </g>

          {/* Verified Green Seal Checkmark pops right as signature completes */}
          <g opacity="0">
            <animate
              attributeName="opacity"
              dur="3.6s"
              repeatCount="indefinite"
              keyTimes="0;0.56;0.63;0.88;0.95;1"
              values="0;0;1;1;0;0"
            />
            <circle cx="40" cy="11" r="7.5" fill="#10b981" stroke="#022c22" strokeWidth="1.4" />
            <path
              d="M 36.8 11 L 39.1 13.3 L 43.6 8.8"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>

      {/* Text: Crisp Title + Refined 3 Free Pill + Full Subtitle (No Arrow, Zoom-Safe) */}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 leading-none">
          <span className="text-white font-black text-sm sm:text-[15px] tracking-tight leading-tight">
            Try ISA Sign™
          </span>
          <span className="inline-flex items-center px-1.5 py-[2px] rounded-md bg-gradient-to-r from-amber-300 to-amber-500 text-slate-950 font-extrabold text-[10px] leading-none tracking-wide shadow-sm shrink-0">
            3 Free
          </span>
        </div>
        <div className="text-[11px] text-emerald-100/90 font-semibold leading-snug mt-1">
          Send &amp; Seal Private eSignatures
        </div>
      </div>
    </button>
  );
};
