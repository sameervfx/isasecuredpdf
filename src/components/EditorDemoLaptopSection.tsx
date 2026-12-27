import React, { useRef, useState } from 'react';
import { Play, Maximize2, Volume2, VolumeX, X, MonitorPlay, Sparkles, CheckCircle2 } from 'lucide-react';

interface EditorDemoLaptopSectionProps {
  isLight?: boolean;
  onLaunchEditor?: () => void;
}

const CHAPTERS = [
  { label: '1. Open PDF', time: 0 },
  { label: '2. Edit Text', time: 17 },
  { label: '3. Redact', time: 30 },
  { label: '4. Fill Forms', time: 44 },
  { label: '5. Sign & Logo', time: 56 },
  { label: '6. Scan & Image→PDF', time: 71 },
  { label: '7. Combine PDFs', time: 87 },
  { label: '8. Offline OCR', time: 99 },
];

export const EditorDemoLaptopSection: React.FC<EditorDemoLaptopSectionProps> = ({
  isLight = false,
  onLaunchEditor,
}) => {
  const [isFullscreenModalOpen, setIsFullscreenModalOpen] = useState(false);
  const [isPreviewMuted, setIsPreviewMuted] = useState(true);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);

  const openCinemaModal = (startTimeSec?: number) => {
    setIsFullscreenModalOpen(true);
    setTimeout(() => {
      const vid = modalVideoRef.current;
      if (vid) {
        if (typeof startTimeSec === 'number') {
          vid.currentTime = startTimeSec;
        }
        vid.muted = false;
        vid.play().catch(() => {});
      }
    }, 80);
  };

  const triggerNativeFullscreen = () => {
    const vid = modalVideoRef.current || previewVideoRef.current;
    if (!vid) return;
    if (vid.requestFullscreen) {
      vid.requestFullscreen().catch(() => {});
    } else if ((vid as unknown as { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen) {
      (vid as unknown as { webkitEnterFullscreen: () => void }).webkitEnterFullscreen();
    }
  };

  const togglePreviewMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const vid = previewVideoRef.current;
    if (!vid) return;
    const next = !isPreviewMuted;
    vid.muted = next;
    setIsPreviewMuted(next);
  };

  const jumpToChapter = (sec: number) => {
    const vid = modalVideoRef.current;
    if (vid) {
      vid.currentTime = sec;
      vid.play().catch(() => {});
    }
  };

  return (
    <section
      id="editor-demo"
      className={`scroll-mt-24 py-16 sm:py-20 px-4 lg:px-8 border-t ${
        isLight
          ? 'bg-gradient-to-b from-slate-50 via-white to-slate-50 border-slate-200/80'
          : 'bg-gradient-to-b from-slate-950 via-[#050c1a] to-slate-950 border-slate-800/70'
      }`}
    >
      <div className="max-w-6xl mx-auto">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-bold uppercase tracking-wider mb-4">
            <MonitorPlay className="w-3.5 h-3.5" />
            <span>Live Editor Demo • Guided Walkthrough</span>
          </div>
          <h2
            className={`text-3xl sm:text-4xl font-extrabold tracking-tight mb-3 ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            See Every PDF Tool in Action — 100% On-Device
          </h2>
          <p className={`text-sm sm:text-base ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            Watch our real editor handle text edits, permanent redaction, interactive forms, signatures, image stamping,
            camera scanning, merging, and Offline OCR. Click the screen to watch full screen with voiceover.
          </p>
        </div>

        {/* Sleek MacBook Pro Laptop Mockup */}
        <div className="relative max-w-4xl mx-auto">
          {/* Ambient Cyan/Emerald Glow */}
          <div
            className="pointer-events-none absolute -inset-4 rounded-[36px] blur-3xl opacity-35"
            style={{
              background:
                'radial-gradient(circle at 30% 40%, rgba(34,211,238,0.45), transparent 55%), radial-gradient(circle at 75% 60%, rgba(16,185,129,0.4), transparent 55%)',
            }}
          />

          {/* Laptop Lid / Bezel */}
          <div className="relative rounded-t-[24px] sm:rounded-t-[30px] bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 p-[8px] sm:p-[12px] shadow-[0_28px_70px_rgba(0,0,0,0.65)] border border-slate-600/60">
            {/* Webcam Notch */}
            <div className="absolute top-[8px] sm:top-[12px] left-1/2 -translate-x-1/2 z-20 w-24 sm:w-32 h-3.5 sm:h-4 bg-black rounded-b-xl flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-slate-700 ring-1 ring-cyan-500/40" />
            </div>

            {/* Interactive Laptop Screen */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => openCinemaModal()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openCinemaModal();
                }
              }}
              aria-label="Open ISA Secured PDF Editor Demo in Fullscreen"
              className="group relative aspect-video w-full overflow-hidden rounded-[14px] sm:rounded-[18px] bg-black cursor-pointer ring-1 ring-white/10"
            >
              <video
                ref={previewVideoRef}
                src="/videos/isa-editor-walkthrough-demo.mp4"
                poster="/videos/isa-editor-walkthrough-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="w-full h-full object-contain bg-black"
              />

              {/* Subtle Hover / Click-to-Expand Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/20 opacity-90 group-hover:opacity-100 transition flex flex-col justify-between p-3 sm:p-5">
                {/* Top-Left Live Pill */}
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-md border border-cyan-500/40 text-[11px] font-bold text-cyan-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Real Live Editor Preview
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={togglePreviewMute}
                      className="p-2 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-white transition"
                      title={isPreviewMuted ? 'Unmute Preview' : 'Mute Preview'}
                    >
                      {isPreviewMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openCinemaModal();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold shadow-lg transition"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Full Screen</span>
                    </button>
                  </div>
                </div>

                {/* Center Play Badge on Hover */}
                <div className="self-center opacity-0 group-hover:opacity-100 transition transform group-hover:scale-105">
                  <div className="flex items-center gap-2.5 px-5 py-3 rounded-full bg-slate-950/85 backdrop-blur-md border border-cyan-400/60 text-white shadow-2xl">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 flex items-center justify-center text-slate-950">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                    <span className="text-sm font-bold">Watch Fullscreen with Voiceover</span>
                  </div>
                </div>

                {/* Bottom Hint Bar */}
                <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-200 font-medium">
                  <span className="bg-slate-950/75 backdrop-blur-sm px-2.5 py-1 rounded-full border border-white/10">
                    Click anywhere on screen to expand • 2 min full walkthrough
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-1 rounded-full font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Zero Cloud Uploads
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Laptop Metallic Base / Hinge */}
          <div className="relative mx-auto w-[104%] -ml-[2%] h-4 sm:h-5 rounded-b-2xl bg-gradient-to-b from-slate-600 via-slate-700 to-slate-900 shadow-2xl border-t border-slate-500/40 flex justify-center">
            <div className="w-24 sm:w-32 h-1.5 bg-slate-800/90 rounded-b-lg border-b border-slate-500/30" />
          </div>
        </div>

        {/* Quick Chapter Jump Pills under the Laptop */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          {CHAPTERS.map((ch) => (
            <button
              key={ch.label}
              type="button"
              onClick={() => openCinemaModal(ch.time)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-700 hover:border-cyan-500 hover:text-cyan-700 shadow-xs'
                  : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-cyan-500/60 hover:text-cyan-300'
              }`}
            >
              {ch.label}
            </button>
          ))}
        </div>
      </div>

      {/* Fullscreen Cinema Video Modal */}
      {isFullscreenModalOpen && (
        <div
          className="fixed inset-0 z-[10000] bg-slate-950/95 backdrop-blur-xl flex flex-col items-center justify-center p-3 sm:p-6"
          onClick={() => setIsFullscreenModalOpen(false)}
        >
          <div
            className="w-full max-w-6xl bg-slate-900 border border-slate-700/80 rounded-2xl overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Bar */}
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-950/90 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span className="text-sm font-bold text-white">
                  ISA Secured PDF Editor — Interactive Walkthrough
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={triggerNativeFullscreen}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Native Fullscreen</span>
                </button>
                {onLaunchEditor && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsFullscreenModalOpen(false);
                      onLaunchEditor();
                    }}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 hover:opacity-95 text-slate-950 text-xs font-extrabold transition"
                  >
                    Open Free Editor →
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsFullscreenModalOpen(false)}
                  aria-label="Close Video Demo"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Video Player */}
            <div className="relative bg-black aspect-video w-full">
              <video
                ref={modalVideoRef}
                src="/videos/isa-editor-walkthrough-demo.mp4"
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            </div>

            {/* Interactive Chapter Scrubber Bar */}
            <div className="px-4 py-3 bg-slate-950/90 border-t border-slate-800 flex flex-wrap items-center justify-center gap-1.5">
              {CHAPTERS.map((ch) => (
                <button
                  key={ch.label}
                  type="button"
                  onClick={() => jumpToChapter(ch.time)}
                  className="px-2.5 py-1 rounded-full bg-slate-900 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-400/60 text-[11px] font-semibold text-slate-300 hover:text-cyan-300 transition"
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
