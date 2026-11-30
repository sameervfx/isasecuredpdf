import React from 'react';

interface WetInkSignatureSVGProps {
  className?: string;
}

/**
 * Flowing wet-ink fountain-pen signature ("A. Rivera") with pen flourish.
 * Uses pathLength={400} so the CSS stroke-dasharray animation draws 100% cleanly.
 */
export const WetInkSignatureSVG: React.FC<WetInkSignatureSVGProps> = ({
  className = 'w-full h-12 overflow-visible',
}) => {
  return (
    <svg viewBox="0 0 260 64" className={className} aria-label="A. Rivera handwritten signature">
      {/* Main flowing cursive "A. Rivera" stroke */}
      <path
        pathLength={400}
        d="M 18,45 C 24,28 31,14 36,10 C 40,18 42,32 45,45 M 21,32 C 30,29 40,27 49,27 M 54,44 C 55,44 55,45 54,45 M 68,45 C 71,29 73,16 74,11 C 84,9 97,11 96,20 C 95,27 83,29 74,29 C 82,31 90,39 97,44 C 102,46 108,37 111,32 C 110,39 112,44 117,44 C 122,44 126,35 129,32 C 130,38 132,44 136,43 C 141,42 145,35 147,32 C 149,39 156,42 162,38 C 166,35 165,30 160,31 C 155,32 154,41 161,44 C 168,45 174,36 177,31 C 179,31 182,33 185,32 C 184,38 185,44 191,43 C 196,42 201,35 204,32 C 200,34 198,42 204,44 C 209,45 213,38 216,33 C 216,39 220,44 228,42 C 236,40 244,36 250,34"
        fill="none"
        stroke="#0b1533"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-isa-draw-sig"
      />
      {/* Dot over "i" */}
      <circle cx="111.5" cy="23.5" r="1.5" fill="#0b1533" />
      {/* Graceful fountain-pen underline flourish */}
      <path
        pathLength={400}
        d="M 24,53 C 88,48 168,46 242,49"
        fill="none"
        stroke="#0b1533"
        strokeOpacity="0.72"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="animate-isa-draw-sig"
      />
    </svg>
  );
};
