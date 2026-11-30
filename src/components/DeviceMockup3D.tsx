import React from 'react';

export interface DeviceMockup3DProps {
  platform: 'ios' | 'android';
  children: React.ReactNode;
}

export const DeviceMockup3D: React.FC<DeviceMockup3DProps> = ({ platform, children }) => {
  const isIOS = platform === 'ios';

  const outerRadius = isIOS ? '52px' : '44px';
  const bezelRadius = isIOS ? '48px' : '40px';
  const screenRadius = isIOS ? '40px' : '32px';

  const chassisGradient = isIOS
    ? 'linear-gradient(135deg, #8e8d8a 0%, #d4d3cf 25%, #6e6d6a 52%, #b5b3ae 78%, #5e5d5a 100%)'
    : 'linear-gradient(135deg, #2a2c30 0%, #3e4148 25%, #141518 55%, #2a2c30 82%, #111215 100%)';

  const railGradient = isIOS
    ? 'linear-gradient(180deg, #6e6d6a 0%, #9b9a96 35%, #555451 70%, #7d7c78 100%)'
    : 'linear-gradient(180deg, #1b1c20 0%, #2b2d33 40%, #101114 100%)';

  const buttonStyle = isIOS
    ? 'linear-gradient(90deg, #6e6d6a, #c8c7c2, #6e6d6a)'
    : 'linear-gradient(90deg, #1a1b1f, #363940, #141518)';

  return (
    <div
      className="phone-stage-3d relative w-[308px] sm:w-[324px] mx-auto select-none"
      style={{ perspective: '1400px' }}
    >
      {/* 3D Floating Hardware Shell */}
      <div
        className="phone-float-3d relative"
        style={{
          transformStyle: 'preserve-3d',
          backfaceVisibility: 'hidden',
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        {/* True 3D Depth Rail / Backplates (gives real physical thickness when rotating) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            borderRadius: outerRadius,
            background: railGradient,
            transform: 'translateZ(-10px)',
            boxShadow: '0 30px 60px rgba(0, 0, 0, 0.75)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            borderRadius: outerRadius,
            background: railGradient,
            transform: 'translateZ(-5px)',
          }}
        />

        {/* Sculpted 3D Metallic Side Buttons */}
        {isIOS ? (
          <>
            {/* iPhone Left Edge: Action Button + Volume Up + Volume Down */}
            <div
              aria-hidden="true"
              className="absolute -left-[3px] top-[104px] w-[3px] h-[22px] rounded-l-sm pointer-events-none"
              style={{ background: buttonStyle, transform: 'translateZ(-4px)' }}
            />
            <div
              aria-hidden="true"
              className="absolute -left-[3px] top-[142px] w-[3px] h-[42px] rounded-l-sm pointer-events-none"
              style={{ background: buttonStyle, transform: 'translateZ(-4px)' }}
            />
            <div
              aria-hidden="true"
              className="absolute -left-[3px] top-[194px] w-[3px] h-[42px] rounded-l-sm pointer-events-none"
              style={{ background: buttonStyle, transform: 'translateZ(-4px)' }}
            />
            {/* iPhone Right Edge: Side Power Button */}
            <div
              aria-hidden="true"
              className="absolute -right-[3px] top-[158px] w-[3px] h-[64px] rounded-r-sm pointer-events-none"
              style={{ background: buttonStyle, transform: 'translateZ(-4px)' }}
            />
          </>
        ) : (
          <>
            {/* Android Right Edge: Power Button + Volume Rocker */}
            <div
              aria-hidden="true"
              className="absolute -right-[3px] top-[144px] w-[3px] h-[36px] rounded-r-sm pointer-events-none"
              style={{ background: buttonStyle, transform: 'translateZ(-4px)' }}
            />
            <div
              aria-hidden="true"
              className="absolute -right-[3px] top-[194px] w-[3px] h-[66px] rounded-r-sm pointer-events-none"
              style={{ background: buttonStyle, transform: 'translateZ(-4px)' }}
            />
          </>
        )}

        {/* Outer Metallic Chassis Frame */}
        <div
          className="relative p-[3.5px] transition-all duration-500"
          style={{
            borderRadius: outerRadius,
            background: chassisGradient,
            boxShadow:
              'inset 0 0 0 1.5px rgba(255, 255, 255, 0.22), 0 24px 55px rgba(0, 0, 0, 0.65)',
            backfaceVisibility: 'hidden',
          }}
        >
          {/* Ultra-Thin 8px Pure Black OLED Bezel */}
          <div
            className="relative p-[8px] bg-[#050507] overflow-hidden"
            style={{
              borderRadius: bezelRadius,
              boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.05)',
              backfaceVisibility: 'hidden',
            }}
          >
            {/* Inner Live OLED Display */}
            <div
              className="relative bg-[#090d16] overflow-hidden flex flex-col min-h-[595px] sm:min-h-[625px]"
              style={{
                borderRadius: screenRadius,
                backfaceVisibility: 'hidden',
                WebkitFontSmoothing: 'antialiased',
              }}
            >
              {/* Status Bar with Dynamic Island (iOS) or Punch-Hole Camera (Android) */}
              <div className="relative z-20 flex items-center justify-between px-5 pt-2.5 pb-1.5 text-[10px] font-bold text-white bg-slate-950/95">
                <span className="tracking-tight w-10">9:41</span>

                {isIOS ? (
                  /* iPhone Dynamic Island */
                  <div
                    aria-hidden="true"
                    className="w-[84px] h-[22px] rounded-full bg-black border border-white/10 shadow-inner flex items-center justify-end pr-2"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0b1326] ring-1 ring-cyan-400/20 flex items-center justify-center">
                      <span className="w-1 h-1 rounded-full bg-cyan-400/40" />
                    </span>
                  </div>
                ) : (
                  /* Android Centered Punch-Hole Camera */
                  <div
                    aria-hidden="true"
                    className="w-[13px] h-[13px] rounded-full bg-black border border-white/15 shadow-inner flex items-center justify-center"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0e1930] ring-1 ring-cyan-400/25" />
                  </div>
                )}

                <div className="flex items-center justify-end space-x-1 text-[9px] text-white/90 w-10">
                  <span>5G</span>
                  <span className="inline-block w-4 h-2.5 border border-white/80 rounded-[3px] p-[1px]">
                    <span className="block w-full h-full bg-emerald-400 rounded-[1px]" />
                  </span>
                </div>
              </div>

              {/* Live Interactive App Screen */}
              {children}
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Radial Studio Floor Shadow (shifts opposite to rotateY) */}
      <div
        aria-hidden="true"
        className="phone-shadow-3d mx-auto mt-4 h-5 w-[76%] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(0, 0, 0, 0.72) 0%, rgba(0, 0, 0, 0.35) 45%, rgba(0, 0, 0, 0) 75%)',
          filter: 'blur(6px)',
        }}
      />
    </div>
  );
};
