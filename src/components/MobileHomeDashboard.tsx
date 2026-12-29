import React, { useState, useEffect, useRef } from 'react';
import {
  FolderOpen,
  FileSignature,
  Camera,
  ScanText,
  Minimize2,
  Combine,
  FilePlus2,
  ShieldCheck,
  Star,
  ChevronRight,
  Clock,
  FileText,
  Palette,
  BookOpen,
  Crown,
  X,
  CheckCircle2,
  Sparkles,
  BadgeCheck,
  Lock,
  Trash2,
} from 'lucide-react';
import appLogo from '../assets/app_logo.jpg';
import { ThemeConfig } from '../utils/themeManager';
import { getRecentFiles, clearRecentFiles, RecentFileItem } from '../utils/recentFiles';
import { getMobileFreeSignRemaining, MOBILE_FREE_SIGN_LIMIT } from '../utils/mobileFreeSign';
import { getMonthlyQuotaStatus } from '../utils/monthlyUsageLimit';
import { IS_IOS_APPSTORE } from '../config/runtimeConfig';
import { LimitedTimeOfferBanner } from './LimitedTimeOfferBanner';

interface MobileHomeDashboardProps {
  activeTheme: ThemeConfig;
  isProActive: boolean;
  onOpenPdfFile: (file: File) => void;
  onOpenOcrFile: (file: File) => void;
  onOpenCompressFile: (file: File) => void;
  onLoadSample: () => void;
  onOpenRecentFile: (item: RecentFileItem) => void;
  onOpenISASignStudio: (tab?: 'home' | 'verify') => void;
  onOpenScanModal: () => void;
  onOpenMergeModal: () => void;
  onOpenCreateModal: () => void;
  onOpenThemeModal: () => void;
  onOpenUserGuide: () => void;
  onOpenReviewModal: () => void;
  onOpenCheckout: (plan?: 'monthly' | 'annual' | 'lifetime') => void;
}

interface VerifiedReview {
  name: string;
  role: string;
  source: string;
  quote: string;
  initials: string;
  avatarClass: string;
}

const VERIFIED_REVIEWS: VerifiedReview[] = [
  {
    name: 'Akhil Pokle',
    role: 'Senior Manager – IT @ DNEG',
    source: 'LinkedIn',
    quote:
      'Really liked ISA Secure PDF. The privacy-first approach is a big plus, especially keeping sensitive PDFs on-device. Editing, signing, scanning, encryption, compression, and form filling all in one place.',
    initials: 'AP',
    avatarClass: 'from-blue-500 to-indigo-600',
  },
  {
    name: 'Adeel Malik',
    role: '6th Generation Perfumer',
    source: IS_IOS_APPSTORE ? 'Verified Review' : 'Google Play',
    quote:
      'Safe for our secret formula PDFs. Other apps upload files to the internet which is risky. This app keeps everything inside my phone only. Very safe.',
    initials: 'AM',
    avatarClass: 'from-amber-500 to-orange-600',
  },
  {
    name: 'Hamza Ehtisham',
    role: 'Head Resources & Competence @ Siemens',
    source: 'LinkedIn',
    quote: 'The usability is really good. Will be using this regularly. Great job!',
    initials: 'HE',
    avatarClass: 'from-teal-500 to-cyan-600',
  },
  {
    name: 'Syed Ala',
    role: 'Verified App User',
    source: IS_IOS_APPSTORE ? 'Verified Review' : 'Google Play',
    quote:
      'Nice application, easy to use. Perfect example of modern technology and privacy with premium features.',
    initials: 'SA',
    avatarClass: 'from-rose-500 to-pink-600',
  },
  {
    name: 'Saniya Khalidv',
    role: 'Verified Store Review',
    source: IS_IOS_APPSTORE ? 'Verified Review' : 'Google Play',
    quote: 'Very good and safe app.',
    initials: 'SK',
    avatarClass: 'from-emerald-500 to-teal-600',
  },
  {
    name: 'Abdulwadood A.',
    role: 'Verified Store Review',
    source: IS_IOS_APPSTORE ? 'Verified Review' : 'Google Play',
    quote: 'Good app, safe app.',
    initials: 'AA',
    avatarClass: 'from-purple-500 to-indigo-600',
  },
];

function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export const MobileHomeDashboard: React.FC<MobileHomeDashboardProps> = ({
  activeTheme,
  isProActive,
  onOpenPdfFile,
  onOpenOcrFile,
  onOpenCompressFile,
  onLoadSample,
  onOpenRecentFile,
  onOpenISASignStudio,
  onOpenScanModal,
  onOpenMergeModal,
  onOpenCreateModal,
  onOpenThemeModal,
  onOpenUserGuide,
  onOpenReviewModal,
  onOpenCheckout,
}) => {
  const isLight = activeTheme?.id === 'light_pearl' || activeTheme?.id === 'gold_sunlight';
  const [recentFiles, setRecentFiles] = useState<RecentFileItem[]>(() => getRecentFiles());
  const [isReviewsSheetOpen, setIsReviewsSheetOpen] = useState(false);
  const [freeSignRemaining, setFreeSignRemaining] = useState<number>(() => getMobileFreeSignRemaining());
  const [quotaStatus, setQuotaStatus] = useState(() => getMonthlyQuotaStatus());

  const openPdfInputRef = useRef<HTMLInputElement | null>(null);
  const ocrPdfInputRef = useRef<HTMLInputElement | null>(null);
  const compressPdfInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setRecentFiles(getRecentFiles());
    setFreeSignRemaining(getMobileFreeSignRemaining());
    setQuotaStatus(getMonthlyQuotaStatus());
  }, []);

  const surfaceCard = isLight
    ? 'bg-white/95 border-slate-200/90 text-slate-900 shadow-sm'
    : 'bg-slate-900/85 border-slate-800/90 text-slate-100 shadow-lg shadow-black/20';

  const subtleText = isLight ? 'text-slate-500' : 'text-slate-400';
  const headingText = isLight ? 'text-slate-900' : 'text-white';

  return (
    <div
      className={`min-h-screen w-full flex flex-col ${activeTheme?.bgClass || 'bg-slate-950'} ${
        isLight ? 'text-slate-900' : 'text-slate-100'
      } font-sans select-none overflow-y-auto`}
      style={{
        paddingTop: 'max(env(safe-area-inset-top, 12px), 12px)',
        paddingBottom: 'max(env(safe-area-inset-bottom, 20px), 20px)',
      }}
    >
      {/* Hidden Direct Pickers for 1-Tap Tools */}
      <input
        ref={openPdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onOpenPdfFile(file);
          e.target.value = '';
        }}
      />
      <input
        ref={ocrPdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onOpenOcrFile(file);
          e.target.value = '';
        }}
      />
      <input
        ref={compressPdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onOpenCompressFile(file);
          e.target.value = '';
        }}
      />

      {/* Top Native App Header */}
      <header className="px-4 pt-1 pb-3 flex items-center justify-between gap-2 max-w-2xl w-full mx-auto">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={appLogo}
            alt="ISASecuredPDF"
            className="w-9 h-9 rounded-xl object-cover border border-cyan-500/40 shadow-md shrink-0"
          />
          <div className="min-w-0">
            <h1 className={`text-sm font-extrabold tracking-tight truncate ${headingText}`}>
              ISASecuredPDF
            </h1>
            <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
              <Lock className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">100% On-Device · Private</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isProActive ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-[10px] font-extrabold tracking-wide">
              <Crown className="w-3 h-3" />
              PRO
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onOpenCheckout('annual')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-[11px] font-extrabold shadow-md shadow-cyan-500/20 active:scale-95 transition"
            >
              <Crown className="w-3 h-3" />
              <span>Pro</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenThemeModal}
            aria-label="Theme"
            className={`p-2 rounded-xl border transition active:scale-95 ${
              isLight
                ? 'bg-white border-slate-200 text-slate-600'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Palette className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenUserGuide}
            aria-label="User Guide"
            className={`p-2 rounded-xl border transition active:scale-95 ${
              isLight
                ? 'bg-white border-slate-200 text-slate-600'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <BookOpen className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 px-4 pb-6 space-y-4 max-w-2xl w-full mx-auto">
        {/* Primary Instant-Action Card */}
        <section className={`rounded-2xl border p-4 ${surfaceCard}`}>
          <button
            type="button"
            onClick={() => openPdfInputRef.current?.click()}
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-extrabold text-sm shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-2.5 active:scale-[0.98] transition"
          >
            <FolderOpen className="w-5 h-5 shrink-0" />
            <span>Open &amp; Edit PDF from Device</span>
          </button>

          {/* Subtle Clickable 5-Star Verified Reviews Strip */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsReviewsSheetOpen(true)}
              className={`flex-1 flex items-center justify-between px-3 py-2 rounded-xl border text-left transition active:scale-[0.99] ${
                isLight
                  ? 'bg-amber-50/70 border-amber-200/80 hover:bg-amber-50'
                  : 'bg-slate-950/60 border-slate-800 hover:border-amber-500/40'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center text-amber-400 shrink-0">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className={`text-[11px] font-bold truncate ${headingText}`}>
                  5.0 · Verified User Feedback
                </span>
              </div>
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-cyan-400 shrink-0">
                <span>Read</span>
                <ChevronRight className="w-3 h-3" />
              </span>
            </button>
          </div>
        </section>

        {/* Limited-Time Offer Hero Card (Live Localized Store Pricing — Hidden for Pro Users) */}
        <LimitedTimeOfferBanner
          variant="dashboard"
          isProActive={isProActive}
          isLight={isLight}
          onUpgrade={onOpenCheckout}
        />

        {/* Free Starter Plan Quota & Trial Notice Card (Hidden for Pro Users) */}
        {!isProActive && (
          <section
            className={`rounded-2xl border p-3.5 transition ${
              isLight
                ? 'bg-gradient-to-r from-cyan-50 to-emerald-50/80 border-cyan-200/90'
                : 'bg-gradient-to-r from-slate-900/95 via-cyan-950/35 to-emerald-950/35 border-cyan-500/30'
            }`}
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-cyan-400">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>Free Starter</span>
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      quotaStatus.remaining === 0
                        ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                        : isLight
                          ? 'bg-white border-cyan-200 text-cyan-700'
                          : 'bg-slate-950/70 border-slate-700 text-slate-200'
                    }`}
                  >
                    {quotaStatus.remaining} of {quotaStatus.limit} PDF docs left
                  </span>
                </div>
                <p className={`text-[11px] mt-1 leading-snug ${subtleText}`}>
                  {IS_IOS_APPSTORE
                    ? 'Unlock unlimited PDF tools & ISA Sign™ with a 14-day free trial.'
                    : 'Unlock unlimited PDF tools & ISA Sign™ — cancel anytime.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenCheckout('annual')}
                className="shrink-0 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 hover:from-emerald-300 hover:to-cyan-400 text-slate-950 text-[11px] font-black shadow-md shadow-emerald-500/20 active:scale-95 transition whitespace-nowrap"
              >
                {IS_IOS_APPSTORE ? '14-Day Trial' : 'Upgrade'}
              </button>
            </div>
            {/* 3-segment Monthly Usage Progress Bar */}
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((idx) => {
                const isUsed = idx < quotaStatus.used;
                return (
                  <div
                    key={idx}
                    className={`h-1.5 rounded-full transition-all ${
                      isUsed
                        ? quotaStatus.remaining === 0
                          ? 'bg-amber-400'
                          : 'bg-cyan-400'
                        : isLight
                          ? 'bg-slate-200'
                          : 'bg-slate-800'
                    }`}
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* Quick Tools Grid (2 Columns on Phone, 3 Columns on Tablet) */}
        <section>
          <div className="flex items-center justify-between mb-2 px-0.5">
            <h2 className={`text-xs font-extrabold uppercase tracking-wider ${subtleText}`}>
              Workspace Tools
            </h2>
            <span className={`text-[10px] font-semibold ${subtleText}`}>Tap to launch</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {/* 1. ISA Sign™ eSignatures */}
            <button
              type="button"
              onClick={() => onOpenISASignStudio('home')}
              className={`relative rounded-2xl border p-3.5 text-left transition active:scale-[0.97] flex flex-col justify-between min-h-[112px] ${
                isLight
                  ? 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-400'
                  : 'bg-gradient-to-br from-emerald-950/60 via-slate-900/90 to-slate-900 border-emerald-500/35 hover:border-emerald-400/60'
              }`}
            >
              <div className="flex items-start justify-between gap-1">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <FileSignature className="w-5 h-5" />
                </div>
                {!isProActive && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[9px] font-extrabold uppercase tracking-tight">
                    {freeSignRemaining > 0
                      ? `${freeSignRemaining} Free`
                      : 'Pro'}
                  </span>
                )}
              </div>
              <div className="mt-2.5">
                <div className={`text-xs font-extrabold ${headingText}`}>ISA Sign™</div>
                <div className={`text-[10px] leading-snug mt-0.5 ${subtleText}`}>
                  Send &amp; eSign PDFs · Encrypted
                </div>
              </div>
            </button>

            {/* 2. HD Camera Scanner */}
            <button
              type="button"
              onClick={onOpenScanModal}
              className={`rounded-2xl border p-3.5 text-left transition active:scale-[0.97] flex flex-col justify-between min-h-[112px] ${surfaceCard} hover:border-cyan-500/50`}
            >
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Camera className="w-5 h-5" />
              </div>
              <div className="mt-2.5">
                <div className={`text-xs font-extrabold ${headingText}`}>HD Scanner</div>
                <div className={`text-[10px] leading-snug mt-0.5 ${subtleText}`}>
                  Scan receipts &amp; pages to PDF
                </div>
              </div>
            </button>

            {/* 3. Offline OCR */}
            <button
              type="button"
              onClick={() => ocrPdfInputRef.current?.click()}
              className={`rounded-2xl border p-3.5 text-left transition active:scale-[0.97] flex flex-col justify-between min-h-[112px] ${surfaceCard} hover:border-indigo-500/50`}
            >
              <div className="flex items-start justify-between gap-1">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                  <ScanText className="w-5 h-5" />
                </div>
                <span className="px-1.5 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[9px] font-bold">
                  NEW
                </span>
              </div>
              <div className="mt-2.5">
                <div className={`text-xs font-extrabold ${headingText}`}>Offline OCR</div>
                <div className={`text-[10px] leading-snug mt-0.5 ${subtleText}`}>
                  Make scans searchable
                </div>
              </div>
            </button>

            {/* 4. Compress PDF */}
            <button
              type="button"
              onClick={() => compressPdfInputRef.current?.click()}
              className={`rounded-2xl border p-3.5 text-left transition active:scale-[0.97] flex flex-col justify-between min-h-[112px] ${surfaceCard} hover:border-amber-500/50`}
            >
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Minimize2 className="w-5 h-5" />
              </div>
              <div className="mt-2.5">
                <div className={`text-xs font-extrabold ${headingText}`}>Compress PDF</div>
                <div className={`text-[10px] leading-snug mt-0.5 ${subtleText}`}>
                  Shrink file size locally
                </div>
              </div>
            </button>

            {/* 5. Merge / Combine PDFs */}
            <button
              type="button"
              onClick={onOpenMergeModal}
              className={`rounded-2xl border p-3.5 text-left transition active:scale-[0.97] flex flex-col justify-between min-h-[112px] ${surfaceCard} hover:border-teal-500/50`}
            >
              <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
                <Combine className="w-5 h-5" />
              </div>
              <div className="mt-2.5">
                <div className={`text-xs font-extrabold ${headingText}`}>Merge PDFs</div>
                <div className={`text-[10px] leading-snug mt-0.5 ${subtleText}`}>
                  Combine multiple files
                </div>
              </div>
            </button>

            {/* 6. New Blank / Templates */}
            <button
              type="button"
              onClick={onOpenCreateModal}
              className={`rounded-2xl border p-3.5 text-left transition active:scale-[0.97] flex flex-col justify-between min-h-[112px] ${surfaceCard} hover:border-purple-500/50`}
            >
              <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
                <FilePlus2 className="w-5 h-5" />
              </div>
              <div className="mt-2.5">
                <div className={`text-xs font-extrabold ${headingText}`}>New Blank PDF</div>
                <div className={`text-[10px] leading-snug mt-0.5 ${subtleText}`}>
                  Start fresh or templates
                </div>
              </div>
            </button>
          </div>

          {/* Secondary Quick Strip: Sample PDF & Verify ISA Seal */}
          <div className="grid grid-cols-2 gap-2.5 mt-2.5">
            <button
              type="button"
              onClick={onLoadSample}
              className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${surfaceCard}`}
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Try Sample PDF</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenISASignStudio('verify')}
              className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${surfaceCard}`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Verify ISA Seal</span>
            </button>
          </div>
        </section>

        {/* Recent Files Section */}
        <section className={`rounded-2xl border p-4 ${surfaceCard}`}>
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <h2 className={`text-xs font-extrabold uppercase tracking-wider ${headingText}`}>
                Recent Files
              </h2>
            </div>
            {recentFiles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearRecentFiles();
                  setRecentFiles([]);
                }}
                className={`inline-flex items-center gap-1 text-[10px] font-semibold hover:text-rose-400 transition ${subtleText}`}
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {recentFiles.length === 0 ? (
            <div
              className={`rounded-xl border border-dashed p-4 text-center ${
                isLight ? 'border-slate-300 bg-slate-50/70' : 'border-slate-800 bg-slate-950/40'
              }`}
            >
              <p className={`text-xs font-medium ${subtleText}`}>
                No recent PDFs yet. Open a file or scan a document to get started instantly.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {recentFiles.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenRecentFile(item)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border text-left transition active:scale-[0.99] ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                      : 'bg-slate-950/60 border-slate-800/80 hover:border-cyan-500/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate ${headingText}`}>{item.name}</div>
                      <div className={`text-[10px] ${subtleText}`}>
                        {formatRelativeTime(item.timestamp)}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className={`w-4 h-4 shrink-0 ${subtleText}`} />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Compact Footer Info */}
        <footer className={`text-center text-[10px] pt-1 pb-2 ${subtleText}`}>
          <span>All PDF editing, OCR, and redaction run 100% locally on your device.</span>
        </footer>
      </main>

      {/* Subtle Verified 5-Star Reviews Sheet (Opens Only When Tapped) */}
      {isReviewsSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setIsReviewsSheetOpen(false)}
        >
          <div
            className={`w-full sm:max-w-lg max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-slate-900 border-slate-700/80 text-slate-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sheet Header */}
            <div
              className={`px-5 py-4 border-b flex items-center justify-between ${
                isLight ? 'border-slate-200' : 'border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center text-amber-400">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <span className={`text-sm font-extrabold ${headingText}`}>5.0 Rated Privacy PDF</span>
                </div>
                <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                  Verified feedback from professionals &amp; store users
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsReviewsSheetOpen(false)}
                aria-label="Close reviews"
                className={`p-2 rounded-xl transition ${
                  isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-slate-800 text-slate-400'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Review Cards */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {VERIFIED_REVIEWS.map((rev, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl border p-3.5 ${
                    isLight
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-slate-950/70 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-full bg-gradient-to-br ${rev.avatarClass} text-white text-[11px] font-extrabold flex items-center justify-center shrink-0`}
                      >
                        {rev.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className={`text-xs font-extrabold truncate ${headingText}`}>
                            {rev.name}
                          </span>
                          <BadgeCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        </div>
                        <div className={`text-[10px] truncate ${subtleText}`}>{rev.role}</div>
                      </div>
                    </div>
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                        isLight
                          ? 'bg-white border-slate-200 text-slate-600'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      {rev.source}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    “{rev.quote}”
                  </p>
                </div>
              ))}
            </div>

            {/* Sheet Footer CTA */}
            <div
              className={`px-5 py-3.5 border-t flex items-center justify-between gap-3 ${
                isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'
              }`}
              style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 14px), 14px)' }}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{MOBILE_FREE_SIGN_LIMIT} Free ISA Sign™ sends included</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsReviewsSheetOpen(false);
                  onOpenReviewModal();
                }}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-extrabold text-xs shadow active:scale-95 transition whitespace-nowrap"
              >
                Leave Feedback
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
