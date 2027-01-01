import React, { useState, useEffect } from 'react';
import { ISASignHeroButton } from '../components/ISASignHeroButton';
import {
  ShieldCheck,
  Download,
  ArrowRight,
  Lock,
  Zap,
  CheckCircle2,
  FileText,
  Edit3,
  PenTool,
  Monitor,
  HelpCircle,
  X,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ExternalLink,
  Layers,
  Mail,
  Shield,
  FileCheck,
  Palette,
  Award,
  Scissors,
  Grid,
  Combine,
  FileType,
  BookOpen,
  Camera,
  Menu,
  Star,
  Smartphone,
  KeyRound
} from 'lucide-react';
import { ThemePreset, ThemeConfig } from '../utils/themeManager';
import { SUPPORTED_CURRENCIES, detectUserCurrency, detectUserCurrencyByIP } from '../utils/currencyFormatter';
import { isIOSPlatform, isNativeMobileApp, isAndroidPlatform, isNativeStoreApp } from '../utils/platform';
import { handleNativePurchase, restoreNativePurchases, PLAY_PRODUCT_IDS, subscribeToPriceUpdates, initPlayStore, PlanType } from '../utils/playBilling';

import appLogo from '../assets/app_logo.jpg';
import { ReviewsSection } from '../components/ReviewsSection';
import { MobileAppShowcase } from '../components/MobileAppShowcase';
import { LandingLaptopShowcase } from '../components/LandingLaptopShowcase';
import { EditorDemoLaptopSection } from '../components/EditorDemoLaptopSection';
import { EmailVerifySignUpModal, readVerifiedWebUser, clearVerifiedWebUser, VerifiedWebUser } from '../components/EmailVerifySignUpModal';
import { EnterpriseDemoModal } from '../components/EnterpriseDemoModal';

interface LandingPageProps {
  onLaunchEditor: () => void;
  onOpenDroppedFile?: (file: File) => void | Promise<void>;
  onOpenISASignLanding?: () => void;
  themePreset?: ThemePreset;
  activeTheme?: ThemeConfig;
  onOpenThemeModal?: () => void;
  onOpenUserGuide?: () => void;
  onOpenScanModal?: () => void;
  isProActive?: boolean;
  onOpenCheckout?: (plan?: 'monthly' | 'annual' | 'lifetime') => void;
}

type LegalModalType = 'privacy' | 'terms' | 'refund' | 'contact' | null;

export const LandingPage: React.FC<LandingPageProps> = ({
  onLaunchEditor,
  onOpenDroppedFile,
  onOpenISASignLanding,
  themePreset,
  activeTheme,
  onOpenThemeModal,
  onOpenUserGuide,
  onOpenScanModal,
  isProActive = false,
  onOpenCheckout,
}) => {
  const [activeModal, setActiveModal] = useState<LegalModalType>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [isDragOverDropzone, setIsDragOverDropzone] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [isProMonthlyModalOpen, setIsProMonthlyModalOpen] = useState(false);
  const [isProAnnualModalOpen, setIsProAnnualModalOpen] = useState(false);
  const [isLifetimeModalOpen, setIsLifetimeModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.location.hash.toLowerCase() === '#pricing';
    } catch {
      return false;
    }
  });

  const closePricingModal = () => {
    setIsPricingModalOpen(false);
    try {
      if (typeof window !== 'undefined' && window.location.hash.toLowerCase() === '#pricing') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {}
  };

  useEffect(() => {
    const onHashChange = () => {
      try {
        if (window.location.hash.toLowerCase() === '#pricing') {
          setIsPricingModalOpen(true);
        }
      } catch {}
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const [isEnterpriseModalOpen, setIsEnterpriseModalOpen] = useState(false);
  const [isStarterVerifyOpen, setIsStarterVerifyOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signup' | 'signin'>('signup');
  const [signedInUser, setSignedInUser] = useState<VerifiedWebUser | null>(() => readVerifiedWebUser());
  const [webBillingCycle, setWebBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const detectedCurr = detectUserCurrency();
  const initialPricing = SUPPORTED_CURRENCIES[detectedCurr] || SUPPORTED_CURRENCIES.USD;
  const [currencyCode, setCurrencyCode] = useState<string>(() => detectedCurr);

  // Dynamic Apple StoreKit / In-App Purchase Catalog State (initialized from detected user country, updated live by StoreKit)
  const [livePrices, setLivePrices] = useState<Record<string, string>>(() => ({
    [PLAY_PRODUCT_IDS.monthly]: initialPricing.monthly,
    [PLAY_PRODUCT_IDS.annual]: initialPricing.annual,
    [PLAY_PRODUCT_IDS.lifetime]: initialPricing.lifetime,
  }));
  const [isNativeApp, setIsNativeApp] = useState<boolean>(() => isAndroidPlatform() || isNativeMobileApp() || isIOSPlatform());

  useEffect(() => {
    const curr = detectUserCurrency();
    setCurrencyCode(curr);
    let cancelled = false;
    detectUserCurrencyByIP().then((ipCurr) => {
      if (!cancelled && ipCurr && SUPPORTED_CURRENCIES[ipCurr]) {
        setCurrencyCode(ipCurr);
        if (!isAndroidPlatform() && !isNativeMobileApp() && !isIOSPlatform()) {
          const p = SUPPORTED_CURRENCIES[ipCurr];
          setLivePrices({
            [PLAY_PRODUCT_IDS.monthly]: p.monthly,
            [PLAY_PRODUCT_IDS.annual]: p.annual,
            [PLAY_PRODUCT_IDS.lifetime]: p.lifetime,
          });
        }
      }
    });
    const verifyPlatform = () => {
      if (isAndroidPlatform() || isNativeMobileApp() || isIOSPlatform()) {
        setIsNativeApp(true);
      }
    };
    verifyPlatform();
    const t = setTimeout(verifyPlatform, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    if (isNativeApp) {
      initPlayStore();
      const unsubscribe = subscribeToPriceUpdates((updatedPrices) => {
        setLivePrices((prev) => ({ ...prev, ...updatedPrices }));
      });
      return () => unsubscribe();
    }
  }, [isNativeApp]);


  const handleGateCheckAndLaunch = () => {
    // 1-click launch straight into editor workspace with zero registration barrier
    onLaunchEditor();
  };

  const handleDesktopDownload = (platform: 'windows' | 'mac') => {
    // Check active recurring subscription in localStorage
    const isSubscribed =
      localStorage.getItem('isa_pro_subscribed') === 'true' ||
      localStorage.getItem('isa_pro_recurring') === 'true';

    if (!isSubscribed) {
      setIsDownloadModalOpen(false);
      setIsProAnnualModalOpen(true);
    } else {
      const fileUrl = '/dist_packages/ISASecuredPDF_Suite_Windows_Setup.exe';
      const fileName = 'ISASecuredPDF_Suite_Windows_Setup.exe';

      const a = document.createElement('a');
      a.href = fileUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const closeModal = () => setActiveModal(null);

  const scrollToSection = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const isLight = activeTheme?.id === 'light_pearl' || activeTheme?.id === 'gold_sunlight';

  const bgClass = activeTheme?.bgClass || 'bg-slate-950';
  const primaryBtnClass = activeTheme?.primaryBtn || 'from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-cyan-500/25 border-cyan-400/30';
  const accentTextClass = activeTheme?.accentText || 'text-cyan-400';
  const headingTextClass = activeTheme?.headingText || (isLight ? 'text-slate-900 font-extrabold' : 'text-white font-bold');
  const subTextClass = activeTheme?.subText || (isLight ? 'text-slate-700 font-medium' : 'text-slate-400');

  const navBgClass = isLight
    ? 'bg-white/95 backdrop-blur-md border-b border-slate-300 text-slate-900 shadow-sm'
    : 'bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 text-slate-100';

  const navLinkClass = isLight
    ? 'text-slate-800 hover:text-cyan-700 transition font-bold'
    : 'text-slate-300 hover:text-cyan-400 transition font-semibold';

  const navBtnClass = isLight
    ? 'bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 rounded-xl text-xs font-bold transition shadow-sm'
    : 'bg-slate-900 hover:bg-slate-800 border border-slate-700/80 hover:border-cyan-500/50 rounded-xl text-xs font-semibold text-cyan-300 transition shadow';

  const brandTextClass = isLight
    ? 'text-slate-900 font-extrabold text-sm sm:text-lg tracking-tight whitespace-nowrap'
    : 'text-sm sm:text-lg font-extrabold bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent tracking-tight whitespace-nowrap';

  const cardBgClass = isLight
    ? 'bg-white border-2 border-slate-200/90 shadow-lg text-slate-900'
    : 'bg-slate-900/90 border-2 border-slate-800 text-slate-100';

  const cardTitleClass = isLight ? 'text-slate-900 font-extrabold' : 'text-white font-bold';
  const cardDescClass = isLight ? 'text-slate-700 font-medium' : 'text-slate-400';

  const sectionBgClass = isLight
    ? 'bg-slate-200/50 border-y border-slate-300/80'
    : 'bg-slate-900/50 border-y border-slate-800/60';

  const cameraBtnClass = isLight
    ? 'w-full sm:w-1/2 flex items-center justify-center space-x-2.5 px-6 py-4 bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-base rounded-2xl border-2 border-slate-300 hover:border-slate-400 transition transform active:scale-95 shadow-lg group relative'
    : 'w-full sm:w-1/2 flex items-center justify-center space-x-2.5 px-6 py-4 bg-slate-900 hover:bg-slate-800 text-cyan-300 hover:text-white font-extrabold text-base rounded-2xl border-2 border-cyan-500/50 hover:border-cyan-400 transition transform active:scale-95 shadow-xl shadow-cyan-500/20 group relative';

  return (
    <div className={`min-h-screen w-full max-w-[100vw] overflow-y-auto max-lg:overflow-x-auto lg:overflow-x-hidden touch-auto scroll-smooth ${bgClass} ${isLight ? 'text-slate-900' : 'text-slate-100'} font-sans selection:bg-cyan-500 selection:text-white flex flex-col transition-colors duration-500`}>
      {/* 1. Navigation Bar */}
      <nav
        style={{ paddingTop: 'max(env(safe-area-inset-top, 10px), 10px)' }}
        className={`sticky top-0 z-40 px-3 sm:px-5 lg:px-6 py-2.5 flex 2xl:grid 2xl:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3 w-full relative ${navBgClass}`}
      >
        {/* Left: Brand Logo, Title & Sign In Button */}
        <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0 justify-self-start">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-500/30 flex items-center justify-center bg-slate-900 flex-shrink-0">
            <img src={appLogo} alt="ISASecuredPDF Logo" className="w-full h-full object-cover" />
          </div>
          <div className="flex items-center">
            <span className={brandTextClass}>
              ISASecuredPDF
            </span>
          </div>

          {!isNativeApp && (
            signedInUser ? (
              <div className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 bg-slate-900/90 border border-slate-700/80 rounded-lg text-xs text-slate-200 whitespace-nowrap leading-none">
                <KeyRound className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="font-semibold max-w-[100px] truncate" title={signedInUser.email}>
                  {signedInUser.name || signedInUser.email}
                </span>
                {isProActive && (
                  <span className="px-1 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[9px] font-black uppercase">
                    PRO
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    clearVerifiedWebUser();
                    setSignedInUser(null);
                  }}
                  title="Sign out on this browser"
                  className="text-slate-400 hover:text-rose-300 font-semibold pl-1.5 border-l border-slate-700 transition"
                >
                  Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthModalMode('signin');
                  setIsStarterVerifyOpen(true);
                }}
                title="Sign in with 1-click email link to sync your Pro plan across devices"
                className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 hover:border-cyan-500/50 rounded-lg text-xs font-semibold text-slate-200 hover:text-white transition active:scale-95 whitespace-nowrap shadow-sm leading-none"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Sign In</span>
              </button>
            )
          )}
        </div>

        {/* Center: Desktop Navigation Links (True geometric center via 2xl 3-col grid; balanced flex-center on xl) */}
        <div className="hidden xl:flex xl:flex-1 xl:justify-center 2xl:flex-none 2xl:justify-self-center items-center gap-4 2xl:gap-5 min-w-0 text-[13px] font-semibold leading-none whitespace-nowrap">
          <a href="#features" onClick={(e) => scrollToSection(e, 'features')} className={`${navLinkClass} inline-flex items-center h-8`}>Features</a>
          <a href="#security" onClick={(e) => scrollToSection(e, 'security')} className={`${navLinkClass} inline-flex items-center h-8`}>Security</a>
          {!isNativeApp && (
            <a href="/enterprise/" className={`${navLinkClass} inline-flex items-center h-8 text-emerald-300 font-semibold`}>Enterprise</a>
          )}
          <button type="button" onClick={() => setIsPricingModalOpen(true)} className={`${navLinkClass} inline-flex items-center h-8`}>Pricing</button>
          <a href="#reviews" onClick={(e) => scrollToSection(e, 'reviews')} className={`${navLinkClass} inline-flex items-center h-8`}>Reviews</a>
          <a href="#faq" onClick={(e) => scrollToSection(e, 'faq')} className={`${navLinkClass} inline-flex items-center h-8`}>FAQ</a>
        </div>

        {/* Right: Uniform-Height Utility Pills, Primary CTAs & Mobile Hamburger */}
        <div className="flex items-center gap-1.5 flex-shrink-0 justify-self-end">
          {!isNativeApp && (
            <button
              onClick={() => setIsDownloadModalOpen(true)}
              title="Download Standalone Desktop Apps (.zip for Windows/macOS)"
              className="hidden xl:inline-flex items-center gap-1.5 h-8 px-2.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 hover:border-cyan-500/50 rounded-lg text-xs font-semibold text-cyan-300 transition active:scale-95 shadow-sm whitespace-nowrap leading-none"
            >
              <Monitor className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Desktop Apps</span>
            </button>
          )}

          {onOpenUserGuide && (
            <button
              onClick={onOpenUserGuide}
              title="User Guide & Security Specs Whitepaper"
              className="hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 rounded-lg text-xs font-semibold text-slate-200 transition active:scale-95 shadow-sm whitespace-nowrap leading-none"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Guide</span>
            </button>
          )}

          {onOpenThemeModal && (
            <button
              onClick={onOpenThemeModal}
              title="Customize Themes & Dynamic Time-of-Day Backgrounds"
              className="hidden lg:inline-flex items-center justify-center gap-1.5 h-8 px-2 min-[1660px]:px-2.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 rounded-lg text-xs font-semibold text-slate-200 transition active:scale-95 shadow-sm whitespace-nowrap leading-none"
            >
              <Palette className={`w-3.5 h-3.5 ${accentTextClass} shrink-0`} />
              <span className="hidden min-[1660px]:inline">Theme</span>
            </button>
          )}

          <div className="hidden lg:block h-4 w-px bg-slate-800 mx-0.5" aria-hidden="true" />

          {!isNativeApp && onOpenISASignLanding && (
            <button
              onClick={onOpenISASignLanding}
              title="ISA Sign™ — Zero-Knowledge eSignature Studio & DocuSign Alternative"
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 rounded-lg text-xs font-bold text-emerald-300 transition active:scale-95 shadow-sm whitespace-nowrap leading-none"
            >
              <PenTool className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>ISA Sign</span>
            </button>
          )}

          {isNativeApp && onOpenISASignLanding ? (
            <button
              onClick={onOpenISASignLanding}
              title="ISA Sign™ — Zero-Knowledge eSignature Studio"
              className="inline-flex items-center gap-1.5 h-8 px-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-emerald-500/25 border border-emerald-400/40 transition transform active:scale-95 whitespace-nowrap leading-none"
            >
              <PenTool className="w-3.5 h-3.5 text-white shrink-0" />
              <span>ISA Sign</span>
            </button>
          ) : (
            <button
              onClick={handleGateCheckAndLaunch}
              className={`inline-flex items-center gap-1.5 h-8 px-3 bg-gradient-to-r ${primaryBtnClass} text-xs font-bold rounded-lg shadow-lg border transition transform active:scale-95 whitespace-nowrap leading-none`}
            >
              <Sparkles className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
              <span>Open Free Editor →</span>
            </button>
          )}

          {/* Mobile Hamburger Toggle */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="xl:hidden inline-flex items-center justify-center w-8 h-8 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg border border-slate-800 transition"
            aria-label="Toggle Navigation Menu"
          >
            {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4 text-cyan-400" />}
          </button>
        </div>

        {/* Mobile Dropdown Navigation Drawer with Solid Opaque Backdrop */}
        {isMobileMenuOpen && (
          <div
            style={{ backgroundColor: '#020617' }}
            className="xl:hidden absolute top-full left-0 right-0 bg-slate-950 border-b-2 border-slate-800 p-4 space-y-2.5 shadow-2xl animate-fadeIn z-50"
          >
            <div className="flex flex-col space-y-2 font-extrabold text-sm text-slate-100">
              {!isNativeApp && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (signedInUser) {
                      clearVerifiedWebUser();
                      setSignedInUser(null);
                    } else {
                      setAuthModalMode('signin');
                      setIsStarterVerifyOpen(true);
                    }
                  }}
                  className="w-full p-3 bg-slate-900 border border-slate-700 rounded-xl hover:border-cyan-500/60 text-slate-200 transition flex items-center justify-between shadow-md active:scale-98 text-left"
                >
                  <span>{signedInUser ? `👤 Sign Out (${signedInUser.email})` : '🔑 Sign In / Sync Pro Account'}</span>
                  <span className="text-xs text-cyan-400 font-mono">→</span>
                </button>
              )}

              {onOpenISASignLanding && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenISASignLanding();
                  }}
                  className="w-full p-3 bg-emerald-950 border border-emerald-500/50 rounded-xl hover:bg-emerald-900 text-emerald-300 transition flex items-center justify-between shadow-md active:scale-98 text-left"
                >
                  <span>✍️ ISA Sign (eSignature Suite)</span>
                  <span className="text-xs text-emerald-400 font-mono">→</span>
                </button>
              )}

              <a
                href="#features"
                onClick={(e) => {
                  scrollToSection(e, 'features');
                  setIsMobileMenuOpen(false);
                }}
                className="p-3 bg-slate-900 border border-slate-800 rounded-xl hover:border-cyan-500/60 hover:text-cyan-300 transition flex items-center justify-between shadow-md active:scale-98"
              >
                <span>✨ Features</span>
                <span className="text-xs text-slate-500 font-mono">→</span>
              </a>

              <a
                href="#security"
                onClick={(e) => {
                  scrollToSection(e, 'security');
                  setIsMobileMenuOpen(false);
                }}
                className="p-3 bg-slate-900 border border-slate-800 rounded-xl hover:border-cyan-500/60 hover:text-cyan-300 transition flex items-center justify-between shadow-md active:scale-98"
              >
                <span>🛡️ Security & Compliance</span>
                <span className="text-xs text-slate-500 font-mono">→</span>
              </a>

              {!isNativeApp && (
                <a
                  href="/enterprise/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-3 bg-emerald-950/60 border border-emerald-500/40 rounded-xl hover:border-emerald-400 text-emerald-300 transition flex items-center justify-between shadow-md active:scale-98"
                >
                  <span>🏢 Enterprise Offline Desktop</span>
                  <span className="text-xs text-emerald-400 font-mono">→</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsPricingModalOpen(true);
                }}
                className="w-full p-3 bg-slate-900 border border-slate-800 rounded-xl hover:border-cyan-500/60 hover:text-cyan-300 transition flex items-center justify-between shadow-md active:scale-98 text-left"
              >
                <span>💎 Pricing</span>
                <span className="text-xs text-slate-500 font-mono">→</span>
              </button>

              <a
                href="#reviews"
                onClick={(e) => {
                  scrollToSection(e, 'reviews');
                  setIsMobileMenuOpen(false);
                }}
                className="p-3 bg-slate-900 border border-slate-800 rounded-xl hover:border-cyan-500/60 hover:text-cyan-300 transition flex items-center justify-between shadow-md active:scale-98"
              >
                <span>⭐ Reviews</span>
                <span className="text-xs text-slate-500 font-mono">→</span>
              </a>

              <a
                href="#faq"
                onClick={(e) => {
                  scrollToSection(e, 'faq');
                  setIsMobileMenuOpen(false);
                }}
                className="p-3 bg-slate-900 border border-slate-800 rounded-xl hover:border-cyan-500/60 hover:text-cyan-300 transition flex items-center justify-between shadow-md active:scale-98"
              >
                <span>❓ FAQ</span>
                <span className="text-xs text-slate-500 font-mono">→</span>
              </a>
            </div>

            <div className={`pt-2 border-t border-slate-800 ${isNativeApp ? 'grid grid-cols-1' : 'grid grid-cols-2'} gap-2 text-xs font-extrabold`}>
              {!isNativeApp && (
                <button
                  onClick={() => {
                    setIsDownloadModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="p-3 bg-slate-900 text-cyan-300 hover:text-white rounded-xl border border-slate-800 hover:border-cyan-500/60 flex items-center justify-center space-x-2 shadow-md transition active:scale-95"
                >
                  <Monitor className="w-4 h-4 text-cyan-400" />
                  <span>💻 Desktop Apps</span>
                </button>
              )}

              {onOpenUserGuide && (
                <button
                  onClick={() => {
                    onOpenUserGuide();
                    setIsMobileMenuOpen(false);
                  }}
                  className="p-3 bg-slate-900 text-emerald-300 hover:text-white rounded-xl border border-slate-800 hover:border-emerald-500/60 flex items-center justify-center space-x-2 shadow-md transition active:scale-95"
                >
                  <BookOpen className="w-4 h-4 text-emerald-400" />
                  <span>📖 User Guide</span>
                </button>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* 2. Hero Section (Side-by-Side Split Hero with 2.5D Breakout MacBook Pro) */}
      <section className="relative pt-8 sm:pt-12 pb-12 sm:pb-14 px-4 lg:px-8 max-w-[1380px] mx-auto flex-1 w-full max-lg:overflow-x-auto lg:overflow-x-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column */}
          <div className={isNativeApp ? 'lg:col-span-12 text-center' : 'lg:col-span-5 text-center lg:text-left'}>
            <div className={`inline-flex items-center space-x-2 px-3 py-1.5 sm:px-3.5 sm:py-1.5 bg-slate-900/80 border ${activeTheme?.accentBorder || 'border-cyan-500/30'} rounded-full text-[10px] sm:text-xs font-semibold ${accentTextClass} mb-5 max-w-full text-center justify-center lg:justify-start shadow`}>
              <Lock className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Client-Side Only • Zero Server Uploads • Phone, Tablet &amp; Desktop Ready</span>
            </div>

            <h1 className={`text-2xl sm:text-4xl xl:text-[44px] font-extrabold ${headingTextClass} tracking-tight leading-[1.12] ${isNativeApp ? 'max-w-5xl mx-auto px-2 sm:text-6xl' : ''}`}>
              The 100% On-Device <span className={`bg-gradient-to-r ${activeTheme?.accentGradient || 'from-cyan-400 via-teal-300 to-indigo-400'} bg-clip-text text-transparent`}>PDF Suite + ISA Sign™</span> Built for Total Privacy.
            </h1>

            <p className={`mt-4 text-sm sm:text-base xl:text-lg ${subTextClass} leading-relaxed font-normal ${isNativeApp ? 'max-w-3xl mx-auto sm:text-xl mt-6' : ''}`}>
              {isNativeApp ? (
                'Full local PDF editing, permanent redaction, AcroForms, and Offline OCR on your device—paired with private, tamper-proof eSignatures in one affordable suite.'
              ) : (
                'Full local PDF editing, permanent redaction, AcroForms, and Offline OCR—paired with private, tamper-proof eSignatures in one affordable suite.'
              )}
            </p>

            {/* Hero CTAs */}
            {!isNativeApp ? (
              <div className="mt-7 space-y-3 w-full">
                {/* Row 1: Two Equal Flagship Buttons (PDF Editor + ISA Sign™) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 items-stretch gap-3 w-full">
                  <button
                    onClick={handleGateCheckAndLaunch}
                    className={`w-full min-w-0 flex items-center justify-center space-x-2 px-4 py-3.5 bg-gradient-to-r ${primaryBtnClass} text-white font-extrabold text-sm sm:text-[15px] rounded-2xl shadow-xl shadow-cyan-500/25 border-2 border-cyan-400/50 transition ring-2 ring-cyan-400/35 leading-tight text-center`}
                  >
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-300 flex-shrink-0" />
                    <span>Open Free Web Editor →</span>
                  </button>

                  {onOpenISASignLanding && (
                    <ISASignHeroButton onClick={onOpenISASignLanding} />
                  )}
                </div>

                {/* Row 2: Full-Width Clean Camera Scanner Bar */}
                <button
                  onClick={() => {
                    if (onOpenScanModal) onOpenScanModal();
                  }}
                  className={`${cameraBtnClass} !w-full !py-3 !px-5 !text-sm flex items-center justify-center whitespace-nowrap`}
                >
                  <div className="relative flex items-center justify-center flex-shrink-0">
                    <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-500 group-hover:scale-110 transition-transform" />
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full animate-ping" />
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border border-slate-900" />
                  </div>
                  <span>Scan Document (Camera)</span>
                </button>
              </div>
            ) : (
              <div className="mt-8 space-y-3 max-w-2xl mx-auto w-full">
                {/* Row 1: Two Equal Flagship Buttons (PDF Editor + ISA Sign™) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 items-stretch gap-3 w-full">
                  <button
                    onClick={handleGateCheckAndLaunch}
                    className={`w-full min-w-0 flex items-center justify-center space-x-2 px-4 py-3.5 bg-gradient-to-r ${primaryBtnClass} text-white font-extrabold text-sm sm:text-[15px] rounded-2xl shadow-xl shadow-cyan-500/25 border-2 border-cyan-400/50 transition ring-2 ring-cyan-400/35 leading-tight text-center`}
                  >
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-300 flex-shrink-0" />
                    <span>Open Free Editor →</span>
                  </button>

                  {onOpenISASignLanding && (
                    <ISASignHeroButton onClick={onOpenISASignLanding} />
                  )}
                </div>

                {/* Row 2: Full-Width Clean Camera Scanner Bar */}
                <button
                  onClick={() => {
                    if (onOpenScanModal) onOpenScanModal();
                  }}
                  className={`${cameraBtnClass} !w-full !py-3.5 !px-5 !text-sm sm:!text-base flex items-center justify-center whitespace-nowrap`}
                >
                  <div className="relative flex items-center justify-center flex-shrink-0">
                    <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-500 group-hover:scale-110 transition-transform" />
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full animate-ping" />
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border border-slate-900" />
                  </div>
                  <span>Scan Document (Camera)</span>
                </button>
              </div>
            )}

            {/* Social Proof Milestone: 5-Star Reviews */}
            <div className={`mt-5 flex flex-wrap xl:flex-nowrap items-center gap-1.5 text-[11px] font-semibold text-slate-300 ${isNativeApp ? 'justify-center mt-7' : 'justify-center lg:justify-start'}`}>
              <div className="flex items-center space-x-1 text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full shadow-sm shrink-0">
                <div className="flex space-x-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="font-extrabold text-amber-300 ml-0.5">5.0</span>
              </div>
              <span className="text-slate-200 font-bold whitespace-nowrap">Verified 5-Star Reviews</span>
              <span className="text-slate-600 hidden sm:inline">•</span>
              <span className="text-emerald-400 font-medium whitespace-nowrap">
                {isNativeApp ? 'Trusted by 6,000+ Global Users' : '6,000+ Downloads • Google Play & Web'}
              </span>
            </div>

            {/* Compact Interactive Drag-and-Drop Dropzone (Web only — hidden on native mobile apps) */}
            {!isNativeApp && (
            <div className="mt-6 relative">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOverDropzone(true);
                }}
                onDragLeave={() => setIsDragOverDropzone(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOverDropzone(false);
                  const droppedFile = e.dataTransfer?.files?.[0];
                  if (droppedFile && onOpenDroppedFile) {
                    onOpenDroppedFile(droppedFile);
                  } else {
                    onLaunchEditor();
                  }
                }}
                onClick={() => {
                  const input = document.getElementById('__pdf-file-input__') as HTMLInputElement | null;
                  if (input) {
                    input.click();
                  } else {
                    onLaunchEditor();
                  }
                }}
                className={`relative ${cardBgClass} border-2 ${
                  isDragOverDropzone ? 'border-cyan-400 scale-102' : 'border-dashed border-cyan-500/40 hover:border-cyan-400'
                } rounded-2xl p-4 sm:p-5 shadow-2xl transition cursor-pointer group backdrop-blur-xl`}
              >
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-cyan-500/10 text-cyan-500 border border-cyan-500/30 rounded-xl flex items-center justify-center group-hover:scale-110 transition shadow-lg shadow-cyan-500/20 shrink-0">
                      <FileText className="w-5 h-5 text-cyan-500" />
                    </div>

                    <div>
                      <h3 className={`text-sm sm:text-base font-extrabold ${cardTitleClass} group-hover:text-cyan-600 transition`}>
                        Drop your PDF here to edit privately in-browser
                      </h3>
                      <p className={`text-[11px] ${cardDescClass}`}>
                        Processed strictly in browser RAM • zero cloud uploads
                      </p>
                    </div>
                  </div>

                  <span className="px-3 py-1 bg-cyan-500/10 text-cyan-600 border border-cyan-500/30 text-[11px] font-bold rounded-full shrink-0">
                    ⚡ Instant Launch
                  </span>
                </div>
              </div>
            </div>
            )}
          </div>

          {/* Right Column: Creative 2.5D Z-Depth Breakout MacBook Pro (Web only — mobile keeps Phone UI only) */}
          {!isNativeApp && (
          <div className="lg:col-span-7">
            <LandingLaptopShowcase embeddedInHero onLaunchEditor={handleGateCheckAndLaunch} />
          </div>
          )}
        </div>
      </section>

      {/* 2.2 Add-On Live Editor Demo Laptop Player (Click for Fullscreen + Voiceover) */}
      <EditorDemoLaptopSection isLight={isLight} onLaunchEditor={handleGateCheckAndLaunch} />

      {/* 2.5 Interactive Mobile & Cross-Platform Tools Showcase */}
      <MobileAppShowcase isLight={isLight} onLaunchEditor={handleGateCheckAndLaunch} />

      {/* 3. Feature Grid */}
      <section id="features" className={`scroll-mt-24 py-20 ${sectionBgClass} px-4 lg:px-8`}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-500 mb-3">Complete PDF Worksuite</h2>
            <p className={`text-3xl sm:text-4xl font-extrabold ${headingTextClass}`}>Everything You Need to Edit, Sign & Organize PDFs</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* 1. Fillable AcroForms */}
            <div className={`${cardBgClass} p-6 rounded-2xl hover:border-cyan-500/50 hover:shadow-xl transition group`}>
              <div className="p-3 bg-cyan-500/10 text-cyan-500 rounded-xl w-fit mb-4 group-hover:scale-110 transition">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className={`text-base font-bold ${cardTitleClass} mb-2`}>Fillable AcroForms</h3>
              <p className={`text-xs ${cardDescClass} leading-relaxed`}>Interactive text fields, checkboxes, and radio buttons with auto-detected input fields.</p>
            </div>

            {/* 2. Vector Text & Underline */}
            <div className={`${cardBgClass} p-6 rounded-2xl hover:border-emerald-500/50 hover:shadow-xl transition group`}>
              <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl w-fit mb-4 group-hover:scale-110 transition">
                <Edit3 className="w-6 h-6" />
              </div>
              <h3 className={`text-base font-bold ${cardTitleClass} mb-2`}>Vector Text & Underline</h3>
              <p className={`text-xs ${cardDescClass} leading-relaxed`}>Razor-sharp typography with underline, text color, font size, and background redaction controls.</p>
            </div>

            {/* 3. Vector Shapes */}
            <div className={`${cardBgClass} p-6 rounded-2xl hover:border-indigo-500/50 hover:shadow-xl transition group`}>
              <div className="p-3 bg-indigo-500/10 text-indigo-500 rounded-xl w-fit mb-4 group-hover:scale-110 transition">
                <Grid className="w-6 h-6" />
              </div>
              <h3 className={`text-base font-bold ${cardTitleClass} mb-2`}>Vector Shapes</h3>
              <p className={`text-xs ${cardDescClass} leading-relaxed`}>Draw Lines, Rectangles, and Ovals directly on PDF pages with custom stroke, fill, and opacity.</p>
            </div>

            {/* 4. Custom Image & Logo Stamping */}
            <div className={`${cardBgClass} p-6 rounded-2xl hover:border-amber-500/50 hover:shadow-xl transition group`}>
              <div className="p-3 bg-amber-500/10 text-amber-500 rounded-xl w-fit mb-4 group-hover:scale-110 transition">
                <Award className="w-6 h-6" />
              </div>
              <h3 className={`text-base font-bold ${cardTitleClass} mb-2`}>Custom Image & Logo Stamping</h3>
              <p className={`text-xs ${cardDescClass} leading-relaxed`}>Embed PNG/JPG logos, corporate seals, and signature images directly into PDF pages in-memory.</p>
            </div>

            {/* 5. Client-Side AES Encryption */}
            <div className={`${cardBgClass} p-6 rounded-2xl hover:border-purple-500/50 hover:shadow-xl transition group`}>
              <div className="p-3 bg-purple-500/10 text-purple-500 rounded-xl w-fit mb-4 group-hover:scale-110 transition">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className={`text-base font-bold ${cardTitleClass} mb-2`}>Client-Side AES Encryption</h3>
              <p className={`text-xs ${cardDescClass} leading-relaxed`}>Add or remove AES-128/256 password protection and permissions without sending data to servers.</p>
            </div>

            {/* 6. Smart PDF Compression */}
            <div className={`${cardBgClass} p-6 rounded-2xl hover:border-rose-500/50 hover:shadow-xl transition group`}>
              <div className="p-3 bg-rose-500/10 text-rose-500 rounded-xl w-fit mb-4 group-hover:scale-110 transition">
                <Zap className="w-6 h-6" />
              </div>
              <h3 className={`text-base font-bold ${cardTitleClass} mb-2`}>Smart PDF Compression</h3>
              <p className={`text-xs ${cardDescClass} leading-relaxed`}>Reduce PDF file size with multi-preset client-side image resampling and stream compaction.</p>
            </div>

            {/* 7. Dynamic Stamps & Signatures */}
            <div className={`${cardBgClass} p-6 rounded-2xl hover:border-cyan-500/50 hover:shadow-xl transition group`}>
              <div className="p-3 bg-cyan-500/10 text-cyan-500 rounded-xl w-fit mb-4 group-hover:scale-110 transition">
                <PenTool className="w-6 h-6" />
              </div>
              <h3 className={`text-base font-bold ${cardTitleClass} mb-2`}>Dynamic Stamps & Signatures</h3>
              <p className={`text-xs ${cardDescClass} leading-relaxed`}>Draw, type, and place legal signatures and official document stamps with drag-and-drop handles.</p>
            </div>

            {/* 8. Page Management */}
            <div className={`${cardBgClass} p-6 rounded-2xl hover:border-teal-500/50 hover:shadow-xl transition group`}>
              <div className="p-3 bg-teal-500/10 text-teal-500 rounded-xl w-fit mb-4 group-hover:scale-110 transition">
                <Scissors className="w-6 h-6" />
              </div>
              <h3 className={`text-base font-bold ${cardTitleClass} mb-2`}>Page Management</h3>
              <p className={`text-xs ${cardDescClass} leading-relaxed`}>Reorder, rotate, extract page ranges into new PDFs, and split multi-page documents visually.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Security & Compliance Highlight */}
      <section id="security" className="scroll-mt-24 py-24 px-4 lg:px-8 max-w-7xl mx-auto w-full">
        <div className={`${isLight ? 'bg-white border border-slate-200/90 shadow-2xl text-slate-900' : 'bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/40 border border-cyan-500/30 text-slate-100'} rounded-3xl p-8 sm:p-14 relative max-lg:overflow-x-auto lg:overflow-hidden`}>
          <div className="max-w-4xl">
            <div className="flex items-center space-x-2 px-3 py-1 bg-cyan-500/10 text-cyan-500 border border-cyan-500/30 rounded-full text-xs font-semibold w-fit mb-6">
              <Shield className="w-4 h-4 text-cyan-500" />
              <span>Enterprise IT Security & Compliance Specs</span>
            </div>

            <h2 className={`text-3xl sm:text-4xl font-extrabold ${headingTextClass} mb-6`}>
              100% Client-Side Architecture. Zero Cloud Transmission.
            </h2>

            <p className={`${cardDescClass} text-sm sm:text-base leading-relaxed mb-8`}>
              Unlike cloud-based PDF tools that upload sensitive contracts and financial documents to remote third-party servers, ISASecuredPDF executes 100% of PDF rendering, text editing, encryption, and compression directly inside your browser memory or desktop operating system RAM.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className={`flex items-start space-x-3 ${isLight ? 'bg-slate-100/80 border border-slate-200' : 'bg-slate-950/40 border border-slate-800/80'} p-4 rounded-xl`}>
                <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                <span className={`text-xs ${cardDescClass}`}><b className={cardTitleClass}>Zero Network Transfer:</b> PDF bytes never leave your local workstation.</span>
              </div>
              <div className={`flex items-start space-x-3 ${isLight ? 'bg-slate-100/80 border border-slate-200' : 'bg-slate-950/40 border border-slate-800/80'} p-4 rounded-xl`}>
                <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                <span className={`text-xs ${cardDescClass}`}><b className={cardTitleClass}>GDPR & HIPAA Compliant:</b> Eliminates third-party cloud data leak vectors.</span>
              </div>
              <div className={`flex items-start space-x-3 ${isLight ? 'bg-slate-100/80 border border-slate-200' : 'bg-slate-950/40 border border-slate-800/80'} p-4 rounded-xl`}>
                <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                <span className={`text-xs ${cardDescClass}`}><b className={cardTitleClass}>Offline Air-Gapped Capable:</b> Edit, encrypt, and compress documents without active internet connections.</span>
              </div>
              <div className={`flex items-start space-x-3 ${isLight ? 'bg-slate-100/80 border border-slate-200' : 'bg-slate-950/40 border border-slate-800/80'} p-4 rounded-xl`}>
                <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                <span className={`text-xs ${cardDescClass}`}><b className={cardTitleClass}>Instant Processing:</b> Zero latency with WebAssembly & local GPU acceleration.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Pricing Modal (Shown when user clicks Pricing in top nav or footer) */}
      {isPricingModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
          onClick={closePricingModal}
        >
          <div
            id="pricing"
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-7xl my-4 sm:my-auto rounded-3xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#090e1c] border-slate-700/80'} p-5 sm:p-10 shadow-2xl`}
          >
            <button
              type="button"
              onClick={closePricingModal}
              aria-label="Close Pricing"
              className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition"
            >
              <X className="w-5 h-5" />
            </button>
          <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
            <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-500 mb-2">Flexible Plans</h2>
            <p className={`text-3xl sm:text-4xl font-extrabold ${headingTextClass}`}>Simple, Transparent Pricing</p>
            <p className={`text-sm ${cardDescClass} mt-2.5 mb-4`}>
              Unlimited recipients on every ISA Sign™ plan. Zero plaintext cloud storage. 14-Day Money-Back Guarantee.
            </p>

            {/* Monthly / Yearly Toggle (Web Only) */}
            {!isNativeApp ? (
              <div className="inline-flex items-center p-1.5 rounded-2xl bg-slate-900 border border-slate-700/80 shadow-inner">
                <button
                  type="button"
                  onClick={() => setWebBillingCycle('monthly')}
                  className={`px-5 py-2 rounded-xl text-xs font-extrabold transition ${
                    webBillingCycle === 'monthly'
                      ? 'bg-slate-700 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setWebBillingCycle('yearly')}
                  className={`px-5 py-2 rounded-xl text-xs font-extrabold transition inline-flex items-center gap-2 ${
                    webBillingCycle === 'yearly'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>Yearly</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                    webBillingCycle === 'yearly'
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}>
                    Save up to 33%
                  </span>
                </button>
              </div>
            ) : (
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                ** Promotional Offer — Limited-Time Intro Pricing
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {/* 1. Starter ($0) */}
            <div className={`${cardBgClass} rounded-3xl p-5 sm:p-6 flex flex-col justify-between hover:border-slate-500 transition h-full`}>
              <div>
                <div className="min-h-[70px]">
                  <div className="flex items-center justify-between min-h-[28px] mb-1">
                    <h3 className={`text-lg font-extrabold ${cardTitleClass}`}>Starter</h3>
                    <span className="text-[10px] font-bold text-slate-300 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full">Free</span>
                  </div>
                  <p className={`text-xs ${cardDescClass} leading-snug`}>Try ISA Sign™ &amp; offline PDF tools free.</p>
                </div>

                <div className="min-h-[108px] flex flex-col justify-end pb-4 mb-4 border-b border-slate-800">
                  <div className={`text-3xl font-black ${cardTitleClass}`}>
                    $0 <span className={`text-xs ${cardDescClass} font-normal`}>/ forever</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">No credit card required</div>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 mb-1.5">ISA Sign™ eSignatures</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span className="font-semibold text-emerald-200">3 Free ISA Sign™ Docs</span></li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Multiple Recipients &amp; Signers</span></li>
                    </ul>
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400 mb-1.5">Offline PDF Suite</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" /><span>Core Web PDF Editor &amp; AcroForms</span></li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" /><span>No Sign-Up for PDF Editor</span></li>
                    </ul>
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">Privacy</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" /><span>0 KB Plaintext Cloud Storage</span></li>
                    </ul>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsPricingModalOpen(false);
                  if (!isNativeApp && !readVerifiedWebUser()) {
                    setAuthModalMode('signup');
                    setIsStarterVerifyOpen(true);
                  } else {
                    handleGateCheckAndLaunch();
                  }
                }}
                className={`mt-6 w-full py-3 ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700/80'} text-xs font-bold rounded-xl transition border hover:border-cyan-500/50`}
              >
                {isNativeApp ? 'Use Free App Editor' : 'Start Free on Web'}
              </button>
            </div>

            {/* 2. Founder ($9/mo or $6/mo billed $72/yr — Save 33% · 360 Docs/yr) */}
            <div className={`${cardBgClass} rounded-3xl p-5 sm:p-6 flex flex-col justify-between hover:border-cyan-500/60 transition h-full`}>
              <div>
                <div className="min-h-[70px]">
                  <div className="flex items-center justify-between min-h-[28px] mb-1">
                    <h3 className={`text-lg font-extrabold ${cardTitleClass}`}>{isNativeApp ? 'Pro Monthly' : 'Founder'}</h3>
                    <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-400/35 px-2 py-0.5 rounded-full shrink-0">
                      {!isNativeApp && webBillingCycle === 'yearly' ? 'Save 33%' : 'Intro Offer**'}
                    </span>
                  </div>
                  <p className={`text-xs ${cardDescClass} leading-snug`}>For solo founders, lawyers &amp; realtors.</p>
                </div>

                <div className="min-h-[108px] flex flex-col justify-end pb-4 mb-4 border-b border-slate-800">
                  {isNativeApp ? (
                    <div className={`text-3xl font-black ${cardTitleClass}`}>
                      {livePrices[PLAY_PRODUCT_IDS.monthly] || '$5'} <span className={`text-xs ${cardDescClass} font-normal`}>/ month</span>
                    </div>
                  ) : webBillingCycle === 'yearly' ? (
                    <>
                      <div className="flex items-center gap-2 text-xs mb-0.5">
                        <span className="line-through text-slate-500 font-semibold">$108/yr</span>
                        <span className="text-[10px] font-extrabold text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded">Save $36/yr</span>
                      </div>
                      <div className={`text-3xl font-black ${cardTitleClass} flex items-baseline gap-1`}>
                        <span>$6</span>
                        <span className="text-xs font-semibold text-cyan-400">USD / mo</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Billed $72 USD yearly</div>
                    </>
                  ) : (
                    <>
                      <div className={`text-3xl font-black ${cardTitleClass} flex items-baseline gap-1`}>
                        <span>$9</span>
                        <span className="text-xs font-semibold text-cyan-400">USD / mo</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Switch to Yearly to save $36/yr</div>
                    </>
                  )}
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 mb-1.5">ISA Sign™ eSignatures</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span className="font-semibold text-emerald-200">{isNativeApp ? '20 ISA Sign™ Docs / Month**' : (webBillingCycle === 'yearly' ? '360 Documents / Year**' : '20 Documents / Month**')}</span></li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Multiple Recipients, CC &amp; Auto-Email</span></li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Tamper-Proof Seal &amp; 2-Page Legal Cert</span></li>
                    </ul>
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400 mb-1.5">Offline PDF Pro Suite</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" /><span>Export to Word, Excel, PowerPoint</span></li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" /><span>Unlimited Offline OCR, Redact &amp; AES-256</span></li>
                    </ul>
                  </div>
                  {!isNativeApp && (
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300 mb-1.5">Apps Included</div>
                      <ul className={`space-y-1.5 ${cardDescClass}`}>
                        <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" /><span className="font-semibold text-slate-200">1 Offline App (Desktop or Mobile)</span></li>
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={() => {
                  setIsPricingModalOpen(false);
                  if (onOpenCheckout) {
                    onOpenCheckout('monthly');
                  } else {
                    handleGateCheckAndLaunch();
                  }
                }}
                className={`mt-6 w-full py-3 ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'} text-xs font-extrabold rounded-xl border hover:border-cyan-400 transition text-center block`}
              >
                {isNativeApp
                  ? `Start Monthly Plan ${livePrices[PLAY_PRODUCT_IDS.monthly] ? `(${livePrices[PLAY_PRODUCT_IDS.monthly]}/mo)` : ''}`
                  : webBillingCycle === 'yearly'
                    ? 'Choose Founder ($72/yr)'
                    : 'Choose Founder ($9/mo)'}
              </button>
            </div>

            {/* 3. Growth Unlimited ($12/mo or $9/mo billed $108/yr — Save 25% · Most Popular) */}
            <div className={`${cardBgClass} border-2 border-cyan-500 rounded-3xl p-5 sm:p-6 flex flex-col justify-between relative shadow-xl shadow-cyan-500/15 h-full`}>
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-[10px] font-extrabold uppercase tracking-widest rounded-full shadow-lg whitespace-nowrap">
                Most Popular
              </div>

              <div>
                <div className="min-h-[70px]">
                  <div className="flex items-center justify-between min-h-[28px] mb-1">
                    <h3 className={`text-lg font-extrabold ${cardTitleClass}`}>{isNativeApp ? 'Pro Annual' : 'Growth Unlimited'}</h3>
                    <span className="text-[10px] font-extrabold text-emerald-300 bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 rounded-full shrink-0">
                      {!isNativeApp && webBillingCycle === 'yearly' ? 'Save 25%' : 'Best Value'}
                    </span>
                  </div>
                  <p className={`text-xs ${cardDescClass} leading-snug`}>{isNativeApp ? '360 eSignatures/yr & full offline freedom.' : 'Unlimited eSignatures & full offline freedom.'}</p>
                </div>

                <div className="min-h-[108px] flex flex-col justify-end pb-4 mb-4 border-b border-slate-800">
                  {isNativeApp ? (
                    <div className={`text-3xl font-black ${cardTitleClass}`}>
                      {livePrices[PLAY_PRODUCT_IDS.annual] || '$50'} <span className={`text-xs ${cardDescClass} font-normal`}>/ year</span>
                    </div>
                  ) : webBillingCycle === 'yearly' ? (
                    <>
                      <div className="flex items-center gap-2 text-xs mb-0.5">
                        <span className="line-through text-slate-500 font-semibold">$144/yr</span>
                        <span className="text-[10px] font-extrabold text-emerald-300 bg-emerald-500/20 px-1.5 py-0.5 rounded">Save $36/yr</span>
                      </div>
                      <div className={`text-3xl font-black text-emerald-300 flex items-baseline gap-1`}>
                        <span>$9</span>
                        <span className="text-xs font-semibold text-emerald-400">USD / mo</span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">Billed $108 USD yearly</div>
                    </>
                  ) : (
                    <>
                      <div className={`text-3xl font-black text-emerald-300 flex items-baseline gap-1`}>
                        <span>$12</span>
                        <span className="text-xs font-semibold text-emerald-400">USD / mo</span>
                      </div>
                      <div className="text-[11px] text-emerald-300/80 mt-0.5">Switch to Yearly to pay $9/mo (Save 25%)</div>
                    </>
                  )}
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 mb-1.5">{isNativeApp ? 'ISA Sign™ Annual' : 'ISA Sign™ Unlimited'}</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span className="font-semibold text-emerald-200">{isNativeApp ? '360 ISA Sign™ Docs / Year**' : 'Unlimited Docs / User**'}</span></li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Multiple Signers, CC &amp; Templates</span></li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Custom Messages &amp; Priority Relay</span></li>
                    </ul>
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400 mb-1.5">Offline PDF Pro Suite</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" /><span>Everything in Founder + Unlimited Scans</span></li>
                    </ul>
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300 mb-1.5">Apps &amp; Support</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" /><span className="font-semibold text-slate-200">{isNativeApp ? 'Windows & Mac Offline Desktop Apps' : '1 Offline App + Priority Support'}</span></li>
                    </ul>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsPricingModalOpen(false);
                  if (onOpenCheckout) {
                    onOpenCheckout('annual');
                  } else {
                    handleGateCheckAndLaunch();
                  }
                }}
                className="mt-6 w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-extrabold rounded-xl shadow-lg shadow-cyan-500/25 transition text-center block"
              >
                {isNativeApp
                  ? `Get Annual Plan ${livePrices[PLAY_PRODUCT_IDS.annual] ? `(${livePrices[PLAY_PRODUCT_IDS.annual]}/yr)` : ''}`
                  : webBillingCycle === 'yearly'
                    ? 'Choose Growth Unlimited ($108/yr)'
                    : 'Choose Growth Unlimited ($12/mo)'}
              </button>
            </div>

            {/* 4. Enterprise (Web) / Lifetime License (Native Mobile Only) */}
            {isNativeApp ? (
            <div className={`${cardBgClass} rounded-3xl p-5 sm:p-6 flex flex-col justify-between hover:border-purple-500/50 transition h-full`}>
              <div className="flex flex-col flex-1 justify-between">
                <div>
                  <div className="min-h-[70px]">
                    <div className="flex items-center justify-between min-h-[28px] mb-1">
                      <h3 className={`text-lg font-extrabold ${cardTitleClass} whitespace-nowrap shrink-0`}>Lifetime License</h3>
                      <span className="text-[9px] font-extrabold text-purple-300 bg-purple-500/20 border border-purple-500/40 px-1.5 py-0.5 rounded-full shrink-0 ml-1">
                        VIP Access
                      </span>
                    </div>
                    <p className={`text-xs ${cardDescClass} leading-snug`}>One-time investment forever.</p>
                  </div>

                  <div className="min-h-[108px] flex flex-col justify-end pb-4 mb-4 border-b border-slate-800">
                    <div className={`text-3xl font-black ${cardTitleClass}`}>
                      {livePrices[PLAY_PRODUCT_IDS.lifetime] || '$149'} <span className={`text-xs ${cardDescClass} font-normal whitespace-nowrap`}>/&nbsp;one&#8209;time</span>
                    </div>
                  </div>

                  <ul className={`space-y-2.5 text-xs ${cardDescClass}`}>
                    <li className="flex items-start space-x-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" /><span className="font-semibold text-emerald-300">ISA Sign™: 180 Documents / Year**</span></li>
                    <li className="flex items-start space-x-2"><CheckCircle2 className="w-4 h-4 text-purple-500 flex-shrink-0 mt-0.5" /><span className="font-semibold text-slate-200">Full Offline PDF Editor &amp; OCR for Life</span></li>
                    <li className="flex items-start space-x-2"><CheckCircle2 className="w-4 h-4 text-purple-500 flex-shrink-0 mt-0.5" /><span>One-time payment, zero recurring fees</span></li>
                    <li className="flex items-start space-x-2"><CheckCircle2 className="w-4 h-4 text-purple-500 flex-shrink-0 mt-0.5" /><span>Windows &amp; Mac Offline Desktop Apps Included</span></li>
                  </ul>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsPricingModalOpen(false);
                  if (onOpenCheckout) {
                    onOpenCheckout('lifetime');
                  } else {
                    handleGateCheckAndLaunch();
                  }
                }}
                className={`mt-6 w-full py-3 ${isLight ? 'bg-purple-100 hover:bg-purple-200 text-purple-900 border-purple-300' : 'bg-slate-800 hover:bg-purple-950/80 text-purple-300 hover:text-white border-slate-700'} text-xs font-bold rounded-xl border hover:border-purple-500/60 transition text-center block`}
              >
                Buy Lifetime License {livePrices[PLAY_PRODUCT_IDS.lifetime] ? `(${livePrices[PLAY_PRODUCT_IDS.lifetime]})` : ''}
              </button>
            </div>
            ) : (
            <div className={`${cardBgClass} rounded-3xl p-5 sm:p-6 flex flex-col justify-between border border-emerald-500/35 hover:border-emerald-400/70 transition h-full`}>
              <div>
                <div className="min-h-[70px]">
                  <div className="flex items-center justify-between min-h-[28px] mb-1">
                    <h3 className={`text-lg font-extrabold ${cardTitleClass}`}>Enterprise</h3>
                    <span className="text-[10px] font-extrabold text-emerald-300 bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 rounded-full shrink-0">
                      Custom Seats
                    </span>
                  </div>
                  <p className={`text-xs ${cardDescClass} leading-snug`}>Air-gapped security for regulated teams.</p>
                </div>

                <div className="min-h-[108px] flex flex-col justify-end pb-4 mb-4 border-b border-slate-800">
                  <div className={`text-2xl xl:text-3xl font-black ${cardTitleClass}`}>Let&apos;s Discuss</div>
                  <div className="text-[11px] text-slate-400 mt-1">Tailored site &amp; volume licensing</div>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 mb-1.5">Air-Gapped Deployment</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span className="font-semibold text-emerald-200">Windows &amp; Mac Offline Desktop</span></li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Zero-Telemetry MSI / EXE Installers</span></li>
                    </ul>
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400 mb-1.5">Team eSign &amp; Compliance</div>
                    <ul className={`space-y-1.5 ${cardDescClass}`}>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" /><span>Multiple Team Senders &amp; Audit Logs</span></li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" /><span>Dedicated IT &amp; Compliance Review</span></li>
                    </ul>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsPricingModalOpen(false);
                  setIsEnterpriseModalOpen(true);
                }}
                className="mt-6 w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 text-xs font-extrabold rounded-xl shadow-lg shadow-emerald-500/20 transition text-center block"
              >
                Let&apos;s Discuss →
              </button>
            </div>
            )}
          </div>

          {/* Footnote for Promotional Offer & Terms of Service */}
          <p className="text-[11px] text-slate-400 text-center mt-5 font-normal max-w-3xl mx-auto leading-relaxed">
            {isNativeApp
              ? '** Promotional Offer: Introductory discounted rates are valid for a limited time and subject to Terms of Service. Lifetime VIP includes the full Offline PDF Editor & OCR for life, plus 180 ISA Sign™ documents/year for up to 10 years. Pro Annual includes 360 ISA Sign™ documents/year and Pro Monthly includes 20 ISA Sign™ documents/month (individual use; non-automated).'
              : '** Promotional Offer: Introductory web rates are valid for a limited time and subject to Terms of Service. Unlimited ISA Sign™ applies per individual user under standard fair-use (non-automated bulk API). Each paid Web plan includes access to 1 Offline App (Desktop or Mobile).'}
          </p>

          {/* Subscription Policy Terms Disclosure Footer (Only in native Google Play / App Store apps, hidden on website) */}
          {isNativeStoreApp() && (
            <div className="mt-8 p-4 bg-slate-900/80 border border-slate-800 rounded-2xl text-xs text-slate-400 max-w-4xl mx-auto text-center space-y-1">
              <p className="font-bold text-slate-200">
                📋 Subscriptions & Billing Policy Notice:
              </p>
              <p className="leading-relaxed">
                {isIOSPlatform() ? (
                  <>Subscriptions automatically renew at the end of each billing cycle unless canceled at least 24 hours prior to renewal. You can manage or cancel your subscription anytime via your Apple ID Account Settings. Pricing and currency are dynamically provided by Apple StoreKit and confirmed prior to purchase.</>
                ) : (
                  <>Subscriptions automatically renew at the end of each billing cycle unless canceled at least 24 hours prior to renewal. You can manage or cancel your subscription anytime via Google Play Account Settings. Local pricing and currency are dynamically provided by Google Play and confirmed prior to purchase.</>
                )}
              </p>
            </div>
          )}

          </div>
        </div>
      )}

      {/* 5.2 Enterprise Inquiry Modal ("Let's Discuss" / "Request a Demo" — via Resend API) */}
      <EnterpriseDemoModal
        isOpen={isEnterpriseModalOpen}
        onClose={() => setIsEnterpriseModalOpen(false)}
        source="main_landing_page"
      />

      {/* 5.3 Starter Free Email Verification Modal (6-Digit OTP via Resend) */}
      <EmailVerifySignUpModal
        isOpen={isStarterVerifyOpen}
        mode={authModalMode}
        onClose={() => setIsStarterVerifyOpen(false)}
        onVerified={(user) => {
          setSignedInUser(user);
          setIsStarterVerifyOpen(false);
          if (authModalMode === 'signup') {
            handleGateCheckAndLaunch();
          }
        }}
        title={authModalMode === 'signin' ? 'Sign In to ISA Secured PDF' : 'Start Free on Web (3 Free ISA Sign™ Docs)'}
        subtitle={
          authModalMode === 'signin'
            ? 'Enter your email for a 1-click sign-in link to sync your Pro plan on this device.'
            : 'Verify your email once — no credit card required.'
        }
        source={authModalMode === 'signin' ? 'landing_navbar_signin' : 'pricing_starter_web'}
      />

      {/* 5.4 Enterprise Volume Banner ("Tell us your volume") — Web Only */}
      {!isNativeApp && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="rounded-3xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 p-7 sm:p-10 text-slate-950 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-2xl">
            <div className="max-w-xl space-y-2">
              <div className="text-[11px] font-black uppercase tracking-widest text-emerald-950/80">
                Enterprise &amp; Regulated Teams
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                Tell us your volume. We will give you your rate.
              </h2>
              <p className="text-sm font-medium text-slate-800">
                Schedule a walkthrough for air-gapped Windows &amp; Mac offline installers, site-wide ISA Sign™ licensing, and dedicated IT security review.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsEnterpriseModalOpen(true)}
              className="px-6 py-3.5 rounded-2xl bg-slate-950 hover:bg-slate-800 text-white font-extrabold text-sm shadow-xl whitespace-nowrap transition"
            >
              Request a Demo →
            </button>
          </div>
        </section>
      )}

      {/* 5.5 Verified Reviews & Social Proof */}
      <ReviewsSection
        isLight={isLight}
        sectionBgClass={sectionBgClass}
        cardBgClass={cardBgClass}
        cardTitleClass={cardTitleClass}
        cardDescClass={cardDescClass}
        headingTextClass={headingTextClass}
      />

      {/* 6. FAQ Section */}
      <section id="faq" className="scroll-mt-24 py-20 px-4 lg:px-8 max-w-4xl mx-auto w-full">
        <div className="text-center mb-14">
          <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-500 mb-3">Got Questions?</h2>
          <p className={`text-3xl font-extrabold ${headingTextClass}`}>Frequently Asked Questions</p>
        </div>

        <div className="space-y-4">
          {[
            {
              q: 'Is my PDF document data truly private and secure?',
              a: 'Yes, 100%. ISASecuredPDF operates entirely on-device using local browser WebAssembly and OS RAM. Your document bytes never touch cloud servers or remote databases.'
            },
            {
              q: 'How does client-side WebAssembly compression work?',
              a: 'PDF compression processes image downscaling and stream compaction 100% locally inside your browser memory, reducing file size significantly without sending documents to third-party APIs.'
            },
            {
              q: 'How does client-side AES password protection work?',
              a: 'PDF password encryption and decryption use in-memory military-grade AES-256 and AES-128 algorithms via WebAssembly. Passwords and cryptographic keys are derived locally on your device without sending password credentials or unencrypted PDF data over the web.'
            },
            {
              q: 'Can I use the app offline without an internet connection?',
              a: 'Absolutely. Both the web editor and PWA/desktop execution function 100% offline without requiring active internet connections.'
            },
            {
              q: 'What is your refund policy?',
              a: 'We offer a 14-day money-back guarantee for all Pro license purchases (less third-party transaction processing fees).'
            }
          ].map((item, idx) => (
            <div key={idx} className={`${cardBgClass} rounded-2xl overflow-hidden`}>
              <button
                onClick={() => toggleFaq(idx)}
                className={`w-full p-5 text-left flex items-center justify-between text-sm font-semibold ${cardTitleClass} hover:text-cyan-600 transition`}
              >
                <span>{item.q}</span>
                {openFaq === idx ? <ChevronUp className="w-4 h-4 text-cyan-500" /> : <ChevronDown className={`w-4 h-4 ${cardDescClass}`} />}
              </button>
              {openFaq === idx && (
                <div className={`px-5 pb-5 text-xs ${cardDescClass} leading-relaxed border-t ${isLight ? 'border-slate-200' : 'border-slate-800/60'} pt-3 font-normal`}>
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 6.5. Enterprise-Style Vertical Footer Directory (Web Only — ensures Google indexes all tool & alternative pages) */}
      {!isNativeApp && (
        <section className={`px-4 sm:px-8 lg:px-10 py-10 border-t ${isLight ? 'bg-slate-50/80 border-slate-200/80 text-slate-600' : 'bg-slate-950/90 border-slate-800/70 text-slate-400'}`}>
          <div className="w-full max-w-[1680px] mx-auto grid grid-cols-2 md:grid-cols-5 gap-8 text-xs">
            <div>
              <div className={`font-extrabold uppercase tracking-wider text-[11px] pb-2.5 mb-3 border-b ${isLight ? 'text-slate-900 border-slate-200' : 'text-slate-200 border-slate-800'}`}>
                Quick Links
              </div>
              <ul className="flex flex-col space-y-2">
                <li><a href="/isa-sign" className="hover:text-cyan-400 transition">ISA Sign™ eSignatures</a></li>
                <li><a href="/enterprise/" className="hover:text-emerald-400 transition font-semibold">Enterprise Offline Desktop</a></li>
                <li><a href="/esignature-no-credit-card/" className="hover:text-cyan-400 transition">Free eSign (No Credit Card)</a></li>
                <li><a href="/?editor=true" className="hover:text-cyan-400 transition">Free Web PDF Editor</a></li>
                <li>
                  <a
                    href="/#pricing"
                    onClick={(e) => {
                      e.preventDefault();
                      setIsPricingModalOpen(true);
                    }}
                    className="hover:text-cyan-400 transition"
                  >
                    Pricing &amp; Plans
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <div className={`font-extrabold uppercase tracking-wider text-[11px] pb-2.5 mb-3 border-b ${isLight ? 'text-slate-900 border-slate-200' : 'text-slate-200 border-slate-800'}`}>
                Offline PDF Tools
              </div>
              <ul className="flex flex-col space-y-2">
                <li><a href="/offline-pdf-redactor/" className="hover:text-cyan-400 transition">Offline PDF Redactor</a></li>
                <li><a href="/sign-pdf-offline/" className="hover:text-cyan-400 transition">Sign PDF Offline</a></li>
                <li><a href="/merge-pdf-offline/" className="hover:text-cyan-400 transition">Merge PDF Offline</a></li>
                <li><a href="/compress-pdf-offline/" className="hover:text-cyan-400 transition">Compress PDF Locally</a></li>
                <li><a href="/edit-scanned-pdf-offline/" className="hover:text-cyan-400 transition">Offline PDF OCR</a></li>
                <li><a href="/protect-unlock-pdf-offline/" className="hover:text-cyan-400 transition">AES-256 Lock &amp; Unlock</a></li>
              </ul>
            </div>

            <div>
              <div className={`font-extrabold uppercase tracking-wider text-[11px] pb-2.5 mb-3 border-b ${isLight ? 'text-slate-900 border-slate-200' : 'text-slate-200 border-slate-800'}`}>
                Alternatives
              </div>
              <ul className="flex flex-col space-y-2">
                <li><a href="/private-docusign-alternative/" className="hover:text-cyan-400 transition">DocuSign Alternative</a></li>
                <li><a href="/canadian-docusign-alternative/" className="hover:text-cyan-400 transition">Canadian eSign (Law 25)</a></li>
                <li><a href="/adobe-acrobat-offline-alternative/" className="hover:text-cyan-400 transition">Adobe Acrobat Alternative</a></li>
                <li><a href="/ilovepdf-alternative/" className="hover:text-cyan-400 transition">iLovePDF Alternative</a></li>
                <li><a href="/smallpdf-alternative/" className="hover:text-cyan-400 transition">Smallpdf Alternative</a></li>
                <li><a href="/signnow-alternative/" className="hover:text-cyan-400 transition">SignNow Alternative</a></li>
                <li><a href="/signaturely-alternative/" className="hover:text-cyan-400 transition">Signaturely Alternative</a></li>
                <li><a href="/dropbox-sign-alternative/" className="hover:text-cyan-400 transition">Dropbox Sign Alternative</a></li>
                <li><a href="/boldsign-alternative/" className="hover:text-cyan-400 transition">BoldSign Alternative</a></li>
              </ul>
            </div>

            <div>
              <div className={`font-extrabold uppercase tracking-wider text-[11px] pb-2.5 mb-3 border-b ${isLight ? 'text-slate-900 border-slate-200' : 'text-slate-200 border-slate-800'}`}>
                Free Templates
              </div>
              <ul className="flex flex-col space-y-2">
                <li><a href="/templates/free-nda-template-pdf/" className="hover:text-cyan-400 transition">Mutual NDA PDF</a></li>
                <li><a href="/templates/independent-contractor-agreement-pdf/" className="hover:text-cyan-400 transition">Contractor Agreement PDF</a></li>
                <li><a href="/templates/consulting-msa-agreement-pdf/" className="hover:text-cyan-400 transition">Consulting &amp; MSA PDF</a></li>
                <li><a href="/templates/residential-sublease-agreement-pdf/" className="hover:text-cyan-400 transition">Residential Sublease PDF</a></li>
                <li><a href="/templates/employment-offer-letter-pdf/" className="hover:text-cyan-400 transition">Employment Offer Letter</a></li>
                <li><a href="/templates/consignment-sales-agreement-pdf/" className="hover:text-cyan-400 transition">Consignment Agreement</a></li>
                <li><a href="/templates/general-bill-of-sale-pdf/" className="hover:text-cyan-400 transition">General Bill of Sale PDF</a></li>
                <li><a href="/templates/business-letter-of-intent-pdf/" className="hover:text-cyan-400 transition">Business Letter of Intent</a></li>
              </ul>
            </div>

            <div>
              <div className={`font-extrabold uppercase tracking-wider text-[11px] pb-2.5 mb-3 border-b ${isLight ? 'text-slate-900 border-slate-200' : 'text-slate-200 border-slate-800'}`}>
                Industries
              </div>
              <ul className="flex flex-col space-y-2">
                <li><a href="/for-doctors-hipaa-pdf/" className="hover:text-cyan-400 transition">Healthcare &amp; HIPAA</a></li>
                <li><a href="/for-pharma-life-sciences/" className="hover:text-cyan-400 transition">Pharma &amp; Life Sciences</a></li>
                <li><a href="/for-law-firms-legal-redaction/" className="hover:text-cyan-400 transition">Law Firms &amp; Legal Redaction</a></li>
                <li><a href="/india-dpdp-act-compliance/" className="hover:text-cyan-400 transition">India DPDP Act Compliance</a></li>
                <li><a href="/for-film-tv-producers/" className="hover:text-cyan-400 transition">Film, TV &amp; VFX Studios</a></li>
                <li><a href="/for-founders-ceos/" className="hover:text-cyan-400 transition">Founders &amp; Executives</a></li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* 7. Comprehensive Footer */}
      <footer className={`mt-auto ${isLight ? 'bg-white border-t border-slate-200 text-slate-800' : 'bg-slate-950 border-t border-slate-800/80 text-slate-400'} px-4 sm:px-8 lg:px-10 pt-8 ${isNativeApp ? 'pb-[max(3.5rem,env(safe-area-inset-bottom)+2rem)]' : 'pb-10'}`}>
        <div className={`w-full max-w-[1680px] mx-auto flex flex-col ${isNativeApp ? 'items-center text-center gap-5' : 'lg:flex-row items-center justify-between gap-6 lg:gap-12'} text-xs font-normal`}>
          <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
            <div className="inline-flex items-center justify-center space-x-2.5">
              <div className="p-1.5 bg-cyan-500/10 text-cyan-500 rounded-lg shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <span className={`font-semibold whitespace-nowrap ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>ISASecuredPDF © 2026</span>
            </div>

            {/* App Store & Directory Badges (Rendered on Web; hidden on iOS/Android native apps per Guideline 2.3.10) */}
            {!isNativeApp && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {/* Apple App Store Badge */}
                <a
                  href="https://apps.apple.com/us/app/isa-secured-pdf-editor-scanner/id6808373104"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-2.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-850 text-white rounded-xl border border-slate-800 hover:border-cyan-500/60 transition shadow-md group"
                  title="Download ISASecuredPDF on the Apple App Store"
                >
                  <svg className="w-4 h-4 flex-shrink-0 fill-current text-white group-hover:text-cyan-400 transition" viewBox="0 0 24 24">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 0.92-2.87-.9.04-2 .6-2.65 1.35-.56.64-1.06 1.7-0.92 2.74 1.02.08 2.04-.47 2.65-1.22z" />
                  </svg>
                  <div className="text-left leading-none">
                    <span className="text-[8px] uppercase tracking-wider text-slate-400 font-semibold block group-hover:text-cyan-400 transition">DOWNLOAD ON THE</span>
                    <span className="text-xs font-bold text-white tracking-tight">App Store</span>
                  </div>
                </a>

                {/* Google Play Store Badge Button */}
                <a
                  href="https://play.google.com/store/apps/details?id=com.isasecuredpdf.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-2.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-850 text-white rounded-xl border border-slate-800 hover:border-emerald-500/60 transition shadow-md group"
                  title="Download ISASecuredPDF on Google Play Store"
                >
                  <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M3.6 1.4L13.8 11.6 3.6 21.8C3.2 21.4 3 20.8 3 20V3.2C3 2.4 3.2 1.8 3.6 1.4z" />
                    <path fill="#FBBC04" d="M17.4 8L13.8 11.6 17.4 15.2 21.4 12.9C22.2 12.4 22.2 11.6 21.4 11.1L17.4 8z" />
                    <path fill="#34A853" d="M13.8 11.6L3.6 21.8C4.1 22.3 4.8 22.4 5.6 22L17.4 15.2 13.8 11.6z" />
                    <path fill="#EA4335" d="M3.6 1.4C4.1 0.9 4.8 1 5.6 1.4L17.4 8.2 13.8 11.8 3.6 1.4z" />
                  </svg>
                  <div className="text-left leading-none">
                    <span className="text-[8px] uppercase tracking-wider text-slate-400 font-semibold block group-hover:text-emerald-400 transition">GET IT ON</span>
                    <span className="text-xs font-bold text-white tracking-tight">Google Play</span>
                  </div>
                </a>

                {/* AlternativeTo Verified Listing Badge */}
                <a
                  href="https://alternativeto.net/software/isa-sign-and-secured-pdf/about/?utm_source=badge&utm_medium=referral"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center hover:opacity-90 transition shadow-md rounded-xl overflow-hidden"
                  title="ISA Sign & Secured PDF on AlternativeTo"
                >
                  <img
                    src="https://alternativeto.net/static/badges/badge-compact-color.svg"
                    alt="ISA Sign & Secured PDF | AlternativeTo"
                    width={118}
                    height={38}
                    loading="lazy"
                    className="h-[38px] w-auto block"
                  />
                </a>

                {/* SaaSHub Official Approved Listing Badge */}
                <a
                  href="https://www.saashub.com/isa-secured-pdf?utm_source=badge&utm_campaign=badge&utm_content=isa-secured-pdf&badge_variant=color&badge_kind=approved"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center hover:opacity-90 transition shadow-md rounded-xl overflow-hidden bg-white"
                  title="ISA Secured PDF — Approved on SaaSHub"
                >
                  <img
                    src="https://cdn-b.saashub.com/img/badges/approved-color.png"
                    alt="ISA Secured PDF — Approved on SaaSHub"
                    height={38}
                    loading="lazy"
                    className="h-[38px] w-auto block"
                  />
                </a>
              </div>
            )}
          </div>

          <div className={`flex flex-wrap items-center justify-center gap-x-5 gap-y-3 font-medium ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>
            {!isNativeApp && (
              <button type="button" onClick={() => setIsPricingModalOpen(true)} className="hover:text-cyan-400 transition">Pricing</button>
            )}
            {isNativeApp && (
              <button
                onClick={async () => {
                  const res = await restoreNativePurchases();
                  alert(res.message);
                }}
                className="hover:text-cyan-500 transition font-semibold underline text-cyan-400"
              >
                ↺ Restore Purchases
              </button>
            )}
            <button onClick={() => setActiveModal('privacy')} className="hover:text-cyan-600 transition">Privacy Policy</button>
            <button onClick={() => setActiveModal('terms')} className="hover:text-cyan-600 transition">Terms of Service</button>
            <button onClick={() => setActiveModal('refund')} className="hover:text-cyan-600 transition">Refund & Cancellation Policy</button>
            <button onClick={() => setActiveModal('contact')} className="hover:text-cyan-600 transition">Contact & Support</button>
          </div>
        </div>
      </footer>

      {/* LEGAL MODAL OVERLAYS */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
              <div className="flex items-center space-x-2 text-white font-bold text-sm">
                <ShieldCheck className="w-5 h-5 text-cyan-400" />
                <span>
                  {activeModal === 'privacy' && 'Privacy Policy'}
                  {activeModal === 'terms' && 'Terms of Service'}
                  {activeModal === 'refund' && 'Refund & Cancellation Policy'}
                  {activeModal === 'contact' && 'Contact & Support'}
                </span>
              </div>
              <button onClick={closeModal} className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 text-xs text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto space-y-4">
              {activeModal === 'privacy' && (
                <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
                  <div>
                    <h4 className="font-bold text-white mb-1">1. Zero Document Data Collection</h4>
                    <p>
                      ISASecuredPDF (PDF Engine Studio) operates 100% client-side. We do NOT collect, store, transmit, or process your PDF files, document text, signatures, form entries, or metadata on external cloud servers. All document rendering and manipulation happen entirely in your local browser memory or desktop operating system RAM.
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-white mb-1">2. Local Data Storage</h4>
                    <p>
                      Temporary workspace preferences or cached file states may be saved locally within your device's browser memory (via Local Storage or IndexedDB). This data never leaves your workstation and can be cleared at any time by clearing your browser cache.
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-white mb-1">3. Billing & Payments</h4>
                    <p>
                      Any payment or subscription details provided during purchase are processed securely by our Merchant of Record and are subject to their respective privacy standards and PCI-DSS compliance. We do not store or process payment card numbers on our servers.
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-white mb-1">4. Third-Party Analytics & Advertising</h4>
                    <p>
                      We may utilize privacy-compliant third-party analytics and advertising networks (such as Google AdSense) that collect non-personally identifiable usage metrics using browser cookies to display contextual advertisements.
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-white mb-1">5. Contact Us</h4>
                    <p>
                      If you have any questions regarding this Privacy Policy, please contact us at <a href="mailto:support@isasecuredpdf.com" className="text-cyan-400 font-bold hover:underline">support@isasecuredpdf.com</a>.
                    </p>
                  </div>
                </div>
              )}

              {activeModal === 'terms' && (
                <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
                  <div>
                    <h4 className="font-bold text-white mb-1">1. Acceptance of Terms of Service</h4>
                    <p>
                      By downloading, installing, accessing, or using ISASecuredPDF (PDF Engine Studio), you agree to be bound by these Terms of Service. The software is provided "as-is" without warranties of any kind. You are granted a non-exclusive, non-transferable license to use the software for personal or commercial document editing in accordance with your selected plan tier. You agree not to reverse engineer or illegally redistribute licensed binaries.
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-white mb-1">2. Free Starter Usage Limit (3 Documents/Month · 6 per 3 Months)**</h4>
                    <p>
                      Free Starter tier users are permitted to use <b>Sign Document (Digital Signatures)</b>, <b>Split PDF / Extract Multiple PDFs</b>, and <b>Add Image / Logo</b> on up to <b>3 documents per month (maximum 6 documents every 3 months)</b> across the web and mobile app. Once the free limit is reached, an active <b>Pro Monthly</b>, <b>Pro Annual</b>, or <b>Lifetime VIP</b> license is required to continue using unlimited signatures, document splitting, image/logo placement, and advanced Pro tools.
                    </p>
                  </div>

                  <div>
                    <h4 className="font-bold text-white mb-1">3. Pro Subscriptions, Desktop Apps & Lifetime VIP**</h4>
                    <p>
                      <b>Pro Monthly</b> unlocks unlimited web and mobile PDF editing, signing, splitting, image/logo insertion, watermarking, password protection, and Office format exports. <b>Pro Annual</b> and <b>Lifetime VIP</b> plans additionally include access to the standalone <b>Windows & Mac Offline Desktop Apps</b>.
                    </p>
                  </div>

                  <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl text-[11px] text-amber-300/90">
                    <b>Right to Modify Terms, Usage Limits & Pricing:</b> Please note that these <b>Terms of Service</b>, free-tier monthly document limits, included features, and subscription or lifetime pricing are subject to change, update, or modification at any time at our sole discretion. Continued use of the software following any changes constitutes acceptance of the revised Terms of Service.
                  </div>
                </div>
              )}

              {activeModal === 'refund' && (
                <div className="space-y-4 text-xs text-slate-300">
                  <div>
                    <h4 className="font-bold text-white mb-1">1. How to Cancel Your Subscription</h4>
                    <p className="mb-2">You can cancel your recurring subscription at any time with a single click:</p>
                    <div className="space-y-2.5">
                      <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 space-y-1">
                        <strong className="text-cyan-400 block">🍏 iOS (Apple App Store):</strong>
                        <p className="text-[11px] text-slate-400">Open iOS <strong>Settings app</strong> → Tap Apple ID Name → <strong>Subscriptions</strong> → <strong>Cancel Subscription</strong>.</p>
                      </div>

                      {!isIOSPlatform() && (
                        <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 space-y-2">
                          <strong className="text-cyan-400 block">🤖 Android (Google Play Subscriptions):</strong>
                          <p className="text-[11px] text-slate-400">Manage or cancel your Google Play subscription directly in your Google Account:</p>
                          <a
                            href="https://play.google.com/store/account/subscriptions"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 px-3 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 font-bold rounded-lg transition inline-flex items-center space-x-1.5 text-xs block text-center"
                          >
                            <span>🔗 Manage Google Play Subscriptions ↗</span>
                          </a>
                        </div>
                      )}

                      <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 space-y-2">
                        <strong className="text-cyan-400 block">💳 Web & Desktop Purchases:</strong>
                        <p className="text-[11px] text-slate-400">Cancel web billing instantly by emailing our 24/7 support team with your receipt or email address:</p>
                        <a
                          href="mailto:support@isasecuredpdf.com?subject=Cancel%20My%20Subscription"
                          className="mt-1 px-3 py-2 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300 font-bold rounded-lg transition inline-flex items-center space-x-1.5 text-xs block text-center"
                        >
                          <span>✉️ Email Support to Cancel (support@isasecuredpdf.com)</span>
                        </a>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-white mb-1">2. 14-Day Money-Back Guarantee</h4>
                    <p>
                      We offer a 14-day money-back guarantee for all Pro licenses (minus non-refundable third-party transaction processing fees). If the software does not meet your workflow requirements, email <a href="mailto:support@isasecuredpdf.com" className="text-cyan-400 font-bold hover:underline">support@isasecuredpdf.com</a> within 14 days of purchase to request your refund.
                    </p>
                  </div>
                </div>
              )}

              {activeModal === 'contact' && (
                <div className="space-y-3">
                  <p>
                    <b>Support & Inquiries:</b> For enterprise licensing, IT security documentation, desktop installation, or software support, email our team directly at:
                  </p>
                  <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-xl flex items-center space-x-3 w-fit">
                    <Mail className="w-5 h-5 text-cyan-400 flex-shrink-0" />
                    <a href="mailto:support@isasecuredpdf.com" className="text-sm font-bold text-cyan-400 hover:underline">
                      support@isasecuredpdf.com
                    </a>
                  </div>
                  <p className="text-slate-400 text-[11px]">
                    Official support response time is within 24 business hours.
                  </p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/50 flex justify-end">
              <button
                onClick={closeModal}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP DOWNLOAD MODAL (Rendered on Web only; hidden inside native mobile apps) */}
      {!isNativeApp && isDownloadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center space-x-2.5">
                <Download className="w-5 h-5 text-cyan-400" />
                <h3 className="text-base font-bold text-white">Download Apps & Platforms</h3>
              </div>
              <button onClick={() => setIsDownloadModalOpen(false)} className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Desktop Subscription Benefit Badge */}
            <div className="px-3 py-2 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/30 rounded-xl flex items-center space-x-2 text-xs font-semibold text-cyan-300">
              <Sparkles className="w-4 h-4 text-yellow-300 flex-shrink-0" />
              <span>Cross-Platform • Mobile & Offline Standalone Desktop</span>
            </div>

            <div className="space-y-3">
              {/* Apple App Store Card */}
              <a
                href="https://apps.apple.com/us/app/isa-secured-pdf-editor-scanner/id6808373104"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between p-4 bg-slate-950/60 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/50 rounded-xl transition group text-left"
              >
                <div className="flex items-center space-x-3">
                  <svg className="w-5 h-5 flex-shrink-0 fill-current text-white group-hover:text-cyan-400 transition" viewBox="0 0 24 24">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 0.92-2.87-.9.04-2 .6-2.65 1.35-.56.64-1.06 1.7-0.92 2.74 1.02.08 2.04-.47 2.65-1.22z" />
                  </svg>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center space-x-2">
                      <span>iOS App on Apple App Store</span>
                      <span className="text-[10px] bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-1.5 py-0.5 rounded font-semibold">Active</span>
                    </div>
                    <div className="text-[11px] text-slate-400">iPhone & iPad • 100% On-Device Privacy</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-cyan-400 transition" />
              </a>

              {/* Android Google Play Store Card (Rendered on Web only; hidden on iOS) */}
              {!isIOSPlatform() && (
                <a
                  href="https://play.google.com/store/apps/details?id=com.isasecuredpdf.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-between p-4 bg-slate-950/60 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/50 rounded-xl transition group text-left"
                >
                  <div className="flex items-center space-x-3">
                    <Smartphone className="w-5 h-5 text-emerald-400" />
                    <div>
                      <div className="text-xs font-bold text-white flex items-center space-x-2">
                        <span>Android App on Google Play</span>
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 rounded font-semibold">Active</span>
                      </div>
                      <div className="text-[11px] text-slate-400">Official Store • 100% On-Device Privacy</div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-emerald-400 transition" />
                </a>
              )}

              <button
                onClick={() => handleDesktopDownload('windows')}
                className="w-full flex items-center justify-between p-4 bg-slate-950/60 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/50 rounded-xl transition group text-left"
              >
                <div className="flex items-center space-x-3">
                  <Monitor className="w-5 h-5 text-cyan-400" />
                  <div>
                    <div className="text-xs font-bold text-white">Windows Standalone Portable App (.zip)</div>
                    <div className="text-[11px] text-slate-400">145 MB • Zero Install Required • Pro Sub Required</div>
                  </div>
                </div>
                <Download className="w-4 h-4 text-slate-400 group-hover:text-cyan-400 transition" />
              </button>

              <button
                onClick={() => handleDesktopDownload('mac')}
                className="w-full flex items-center justify-between p-4 bg-slate-950/60 hover:bg-slate-800 border border-slate-800 hover:border-indigo-500/50 rounded-xl transition group text-left"
              >
                <div className="flex items-center space-x-3">
                  <Monitor className="w-5 h-5 text-indigo-400" />
                  <div>
                    <div className="text-xs font-bold text-white">macOS Standalone Portable App (.zip)</div>
                    <div className="text-[11px] text-slate-400">114 MB • Native App Bundle • Pro Sub Required</div>
                  </div>
                </div>
                <Download className="w-4 h-4 text-slate-400 group-hover:text-indigo-400 transition" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRO MONTHLY CHECKOUT / 7-DAY FREE TRIAL MODAL */}
      {isProMonthlyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md bg-slate-900 border border-cyan-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden text-slate-100">
            <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl -z-10" />
            <button onClick={() => setIsProMonthlyModalOpen(false)} className="absolute top-5 right-5 p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition">
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3 mb-4">
              <div className="p-3 bg-gradient-to-tr from-cyan-500 to-blue-600 rounded-2xl shadow-lg shadow-cyan-500/20">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">{isNativeApp ? 'Pro Monthly Subscription' : 'Founder Monthly Plan'}</h3>
                <p className="text-xs text-cyan-400 font-semibold">
                  {isNativeApp ? (livePrices[PLAY_PRODUCT_IDS.monthly] || initialPricing.monthly) : '$9 USD'} / month • Cancel Anytime
                </p>
              </div>
            </div>

            <div className="px-3 py-2 mb-4 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/30 rounded-xl flex items-center space-x-2 text-xs font-semibold text-cyan-300">
              <Sparkles className="w-4 h-4 text-yellow-300 flex-shrink-0" />
              <span>Includes Standalone Offline Desktop Apps (.exe & .dmg)</span>
            </div>

            <div className="space-y-4 my-6">
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-2.5 text-xs text-slate-300">
                <div className="flex items-center space-x-2"><CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0" /><span>Includes Standalone Offline Desktop Apps (.exe & .dmg)</span></div>
                <div className="flex items-center space-x-2"><CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0" /><span>Zero ads & unlimited PDF web tools</span></div>
                <div className="flex items-center space-x-2"><CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0" /><span>High-DPI 4K supersampling & batch processing</span></div>
              </div>

              <div className="space-y-2.5">
                <button
                  onClick={() => {
                    setIsProMonthlyModalOpen(false);
                    try {
                      localStorage.setItem('isa_pro_trial_active', 'true');
                      localStorage.setItem('isa_trial_start', Date.now().toString());
                    } catch (e) {}
                    handleGateCheckAndLaunch();
                  }}
                  className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/25 transition"
                >
                  🚀 Activate 7-Day Free Trial & Start
                </button>

                <button
                  onClick={() => {
                    setIsProMonthlyModalOpen(false);
                    if (onOpenCheckout) {
                      onOpenCheckout('monthly');
                    } else {
                      handleGateCheckAndLaunch();
                    }
                  }}
                  className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition text-center block"
                >
                  💳 Unlock Pro Access ({isNativeApp ? (livePrices[PLAY_PRODUCT_IDS.monthly] || initialPricing.monthly) : '$9 USD'}/mo)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRO ANNUAL CHECKOUT & DESKTOP DOWNLOAD MODAL */}
      {isProAnnualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md bg-slate-900 border border-cyan-500/50 rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden text-slate-100">
            <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl -z-10" />
            <button onClick={() => setIsProAnnualModalOpen(false)} className="absolute top-5 right-5 p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition">
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3 mb-4">
              <div className="p-3 bg-gradient-to-tr from-cyan-500 to-blue-600 rounded-2xl shadow-lg shadow-cyan-500/20">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {isNativeApp
                    ? `Annual Pass (${livePrices[PLAY_PRODUCT_IDS.annual] || initialPricing.annual}/yr)`
                    : 'Founder Annual Plan ($6 USD/mo)'}
                </h3>
                <p className="text-xs text-emerald-400 font-bold">
                  {isNativeApp ? 'Best Value • 360 ISA Sign™ / yr' : 'Billed $72 USD/yr (Save 33%) • Web & Desktop Access'}
                </p>
              </div>
            </div>

            <div className="px-3 py-2 mb-4 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/30 rounded-xl flex items-center space-x-2 text-xs font-semibold text-cyan-300">
              <Sparkles className="w-4 h-4 text-yellow-300 flex-shrink-0" />
              <span>Includes Standalone Offline Desktop Apps (.exe & .dmg)</span>
            </div>

            <div className="space-y-4 my-6">
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-2 text-xs text-slate-300">
                <div className="flex items-center space-x-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" /><span>Full Web Editor &amp; 360 ISA Sign™ Documents / Year</span></div>
                <div className="flex items-center space-x-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" /><span>Includes Standalone Offline Desktop Apps (.exe &amp; .dmg)</span></div>
                <div className="flex items-center space-x-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" /><span>14-Day Free Trial • Cancel Anytime</span></div>
              </div>

              <button
                onClick={() => {
                  setIsProAnnualModalOpen(false);
                  if (onOpenCheckout) {
                    onOpenCheckout('annual');
                  } else {
                    handleGateCheckAndLaunch();
                  }
                }}
                className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/25 transition text-center block"
              >
                💳 {isNativeApp
                  ? `Unlock Annual Pass (${livePrices[PLAY_PRODUCT_IDS.annual] || initialPricing.annual}/yr)`
                  : 'Unlock Web & Desktop ($6/mo · Billed $72/yr)'} →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIFETIME VIP CHECKOUT & DESKTOP DOWNLOAD MODAL */}
      {isLifetimeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md bg-slate-900 border border-purple-500/50 rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden text-slate-100">
            <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl -z-10" />
            <button onClick={() => setIsLifetimeModalOpen(false)} className="absolute top-5 right-5 p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition">
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3 mb-4">
              <div className="p-3 bg-gradient-to-tr from-purple-500 to-indigo-600 rounded-2xl shadow-lg shadow-purple-500/20">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">Lifetime VIP License</h3>
                <p className="text-xs text-purple-400 font-bold">
                  {livePrices[PLAY_PRODUCT_IDS.lifetime] || initialPricing.lifetime} One-Time • Own Forever
                </p>
              </div>
            </div>

            <div className="space-y-4 my-6">
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-2 text-xs text-slate-300">
                <div className="flex items-center space-x-2"><CheckCircle2 className="w-4 h-4 text-purple-400 flex-shrink-0" /><span>Zero recurring fees forever</span></div>
                <div className="flex items-center space-x-2"><CheckCircle2 className="w-4 h-4 text-purple-400 flex-shrink-0" /><span>Lifetime access to Web & Desktop App updates**</span></div>
                <div className="flex items-center space-x-2"><CheckCircle2 className="w-4 h-4 text-purple-400 flex-shrink-0" /><span>Priority IT Support & Enterprise Specs</span></div>
                <p className="text-[10px] text-slate-500 mt-2 font-normal leading-tight">
                  **Subject to core application updates and standard software maintenance; optional premium add-on services or external cloud APIs may be offered separately.
                </p>
              </div>

              <button
                onClick={() => {
                  setIsLifetimeModalOpen(false);
                  if (onOpenCheckout) {
                    onOpenCheckout('lifetime');
                  } else {
                    handleGateCheckAndLaunch();
                  }
                }}
                className="w-full py-3.5 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-purple-500/25 transition text-center block"
              >
                💎 Unlock Lifetime VIP Access ({livePrices[PLAY_PRODUCT_IDS.lifetime] || initialPricing.lifetime}) →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

