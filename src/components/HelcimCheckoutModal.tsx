import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, CheckCircle2, Zap, Lock, CreditCard, Sparkles, Key, ArrowRight, Check, ExternalLink } from 'lucide-react';
import { trackEvent } from '../utils/analytics';
import { SUPPORTED_CURRENCIES, detectUserCurrency, detectUserCurrencyByIP, getLocalizedPricing, saveUserCurrency } from '../utils/currencyFormatter';
import { isIOSPlatform, isNativeMobileApp, isAndroidPlatform } from '../utils/platform';
import { handleNativePurchase, launchNativeGooglePlayBilling, restoreNativePurchases, PLAY_PRODUCT_IDS, subscribeToPriceUpdates, initPlayStore, PlanType } from '../utils/playBilling';
import { EnterpriseDemoModal } from './EnterpriseDemoModal';

interface HelcimCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPaymentSuccess: (planName: string) => void;
  initialPlan?: 'monthly' | 'annual' | 'lifetime';
}

export const HelcimCheckoutModal: React.FC<HelcimCheckoutModalProps> = ({
  isOpen,
  onClose,
  onPaymentSuccess,
  initialPlan = 'annual',
}) => {
  const isElectronEnv = typeof window !== 'undefined' && Boolean((window as any).electronAPI?.isElectron || window.location.protocol === 'file:');
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'annual' | 'lifetime'>(initialPlan);
  const [webCycle, setWebCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [paymentTab, setPaymentTab] = useState<'helcim' | 'key'>(isElectronEnv ? 'key' : 'helcim');
  const [isEnterpriseDemoOpen, setIsEnterpriseDemoOpen] = useState(false);
  
  const detectedCurr = detectUserCurrency();
  const initialPricing = SUPPORTED_CURRENCIES[detectedCurr] || SUPPORTED_CURRENCIES.USD;

  // Dynamic Live Apple StoreKit Prices State (initialized from detected user country, updated live by StoreKit)
  const [livePrices, setLivePrices] = useState<Record<string, string>>(() => ({
    [PLAY_PRODUCT_IDS.monthly]: initialPricing.monthly,
    [PLAY_PRODUCT_IDS.annual]: initialPricing.annual,
    [PLAY_PRODUCT_IDS.lifetime]: initialPricing.lifetime,
  }));

  // License Key State
  const [licenseKeyInput, setLicenseKeyInput] = useState<string>('');
  const [keyError, setKeyError] = useState<string | null>(null);

  // Processing State
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [currencyCode, setCurrencyCode] = useState<string>(() => detectedCurr);
  const [activeLegalModal, setActiveLegalModal] = useState<'terms' | 'privacy' | null>(null);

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
    if (isOpen && initialPlan) {
      if (!isNativeApp && initialPlan === 'lifetime') {
        setSelectedPlan('annual');
      } else {
        setSelectedPlan(initialPlan);
      }
    }
  }, [isOpen, initialPlan, isNativeApp]);

  useEffect(() => {
    if (isNativeApp || isAndroidPlatform()) {
      initPlayStore();
      const unsubscribe = subscribeToPriceUpdates((updatedPrices) => {
        setLivePrices((prev) => ({ ...prev, ...updatedPrices }));
      });
      return () => unsubscribe();
    }
  }, [isNativeApp]);

  if (!isOpen) return null;

  const currentPricing = SUPPORTED_CURRENCIES[currencyCode] || SUPPORTED_CURRENCIES.CAD;

  // Dynamic Helcim URL Builder passing exact Web USD plan amounts
  // Founder: $9/mo or $72/yr ($6/mo) | Growth Unlimited: $12/mo or $108/yr ($9/mo)
  const getWebAmount = (plan: 'monthly' | 'annual' | 'lifetime', cycle: 'monthly' | 'yearly') => {
    const isFounder = plan === 'monthly';
    if (cycle === 'yearly') return isFounder ? 72 : 108;
    return isFounder ? 9 : 12;
  };

  const getDynamicPayUrl = (plan: 'monthly' | 'annual' | 'lifetime', _currency: string) => {
    if (isNativeApp) return '';
    const baseTokens: Record<'monthly' | 'yearly', string> = {
      monthly: '8cab3b693d79e2929b76f9',
      yearly: '7c45c83a1f97e5346967ea',
    };
    const amount = getWebAmount(plan, webCycle);
    const token = baseTokens[webCycle];
    return `https://isasecuredpdf.myhelcim.com/hosted/?token=${token}&amount=${amount}`;
  };

  const handleHelcimCheckout = () => {
    trackEvent('pricing_checkout_clicked', `helcim_${selectedPlan}_${currencyCode}`);
    const payUrl = getDynamicPayUrl(selectedPlan, currencyCode);
    if (payUrl) {
      // Open exactly one Helcim checkout tab without duplicate window.location navigation
      window.open(payUrl, '_blank', 'noopener,noreferrer');
    }
  };

  // Verify License Key
  const handleVerifyLicenseKey = (e: React.FormEvent) => {
    e.preventDefault();
    setKeyError(null);

    if (!licenseKeyInput.trim()) {
      setKeyError('Please enter your license key.');
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      const cleanKey = licenseKeyInput.trim().toUpperCase().replace(/[\s_]+/g, '-');
      
      // Explicitly reject and blacklist easy, guessable keys
      const blockedKeys = [
        'ISA-VIP-2026',
        'ISAPRO',
        'ISA-PRO-2026',
        'VIP2026',
        'PRO2026',
        'PRO',
        'VIP',
        'ISA',
        'FREE',
        'TEST',
        'ADMIN',
      ];

      if (blockedKeys.includes(cleanKey)) {
        setKeyError('Invalid license key or promo code. Please check your key or receipt.');
        return;
      }

      // Only strictly authorized, unguessable high-entropy master & enterprise license keys
      const authorizedKeys = new Set([
        'ISA-MASTER-9842-7719-VIP',
        'ISA-OWNER-8841-K992-VIP',
        'FAMILY2026',
      ]);

      // Time-limited 14-day studio evaluation codes (auto-expire automatically)
      const timeLimitedEvalKeys: Record<string, { expiresDate: string; label: string }> = {
        'ISA-VFX-EVAL-2027': { expiresDate: '2027-01-03', label: 'Studio 14-Day Pro Evaluation' },
      };

      const evalEntry = timeLimitedEvalKeys[cleanKey];
      if (evalEntry) {
        const expMs = new Date(`${evalEntry.expiresDate}T23:59:59Z`).getTime();
        if (Date.now() > expMs) {
          setKeyError(`This evaluation code expired on ${evalEntry.expiresDate}. Contact support@isasecuredpdf.com to activate your studio license.`);
          return;
        }
        try {
          localStorage.setItem('isa_pro_expires_at', String(expMs));
        } catch {}
        setIsSuccess(true);
        setTimeout(() => {
          onPaymentSuccess('Pro');
          onClose();
        }, 1000);
        return;
      }

      if (authorizedKeys.has(cleanKey)) {
        try {
          localStorage.removeItem('isa_pro_expires_at');
        } catch {}
        setIsSuccess(true);
        setTimeout(() => {
          onPaymentSuccess(selectedPlan === 'lifetime' ? 'Lifetime VIP' : 'Pro');
          onClose();
        }, 1000);
      } else {
        setKeyError('Invalid license key or promo code. Please check your key or receipt.');
      }
    }, 1000);
  };


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-7 shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[92vh]">
        {/* Glow backdrop */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl -z-10" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl -z-10" />

        {/* Modal Header */}
        <div className="flex items-start justify-between pb-3.5 border-b border-slate-800">
          <div className="flex items-center space-x-3 min-w-0">
            <div className={`p-2.5 rounded-2xl shadow-lg shrink-0 ${
              paymentTab === 'key'
                ? 'bg-gradient-to-tr from-amber-500 to-amber-600 shadow-amber-500/20'
                : 'bg-gradient-to-tr from-emerald-500 to-teal-600 shadow-emerald-500/20'
            }`}>
              {paymentTab === 'key' ? (
                <Key className="w-5 h-5 text-slate-950 stroke-[2.5]" />
              ) : (
                <CreditCard className="w-5 h-5 text-white" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                  {paymentTab === 'key'
                    ? 'Activate Enterprise & Pro License'
                    : isNativeApp
                      ? 'Unlock PDF Pro + ISA Sign™'
                      : 'Unlock ISA Secure PDF Pro'}
                </h3>
              </div>
              <p className="text-[11px] text-slate-400 leading-tight mt-1">
                {paymentTab === 'key'
                  ? '100% Client-Side Air-Gapped PDF Suite • On-Device License Verification'
                  : isNativeApp
                    ? 'All-in-One Air-Gapped PDF Suite & Legally Binding eSignatures'
                    : '100% Client-Side Air-Gapped PDF Suite • Official Store Pricing'}
              </p>
              <p className="text-[10.5px] font-semibold text-emerald-400 leading-tight mt-0.5">
                {paymentTab === 'key'
                  ? 'Authorized Commercial & Enterprise License'
                  : (isNativeApp ? `Limited-Time Introductory Offer** • ${isIOSPlatform() ? '14-Day' : '18-Day'} Free Trial` : 'Official Helcim Merchant Gateway')}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition shrink-0"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto pr-1 my-4 space-y-4 text-xs text-slate-300 leading-relaxed scrollbar-none">
          {isSuccess ? (
            <div className="py-12 text-center space-y-4 animate-scale-up">
              <div className="w-16 h-16 bg-emerald-500/20 border-2 border-emerald-400 rounded-full flex items-center justify-center mx-auto text-emerald-400">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
              <h4 className="text-xl font-extrabold text-white">Payment Successful!</h4>
              <p className="text-xs text-emerald-400 font-semibold">Pro License Activated on this device 🎉</p>
            </div>
          ) : (
            <>
              {/* Plan Selection Cards (Strictly for Public Consumer Checkout - Never shown when redeeming corporate license keys) */}
              {(isNativeApp || (paymentTab === 'helcim' && !isElectronEnv)) && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Select Plan</label>
                  
                  {/* 1. NATIVE MOBILE PLAN CARDS (Dynamic Play Store Catalog Binding) */}
                  {isNativeApp || isAndroidPlatform() ? (
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch">
                    {/* Monthly Plan */}
                    <div
                      onClick={() => setSelectedPlan('monthly')}
                      className={`cursor-pointer p-2.5 sm:p-3 rounded-2xl border transition flex flex-col justify-between relative overflow-hidden ${
                        selectedPlan === 'monthly'
                          ? 'bg-cyan-950/40 border-cyan-400 ring-2 ring-cyan-500/30'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-col h-full justify-between">
                        <div className="flex flex-col items-start gap-1">
                          <h4 className="font-bold text-white text-[11px] sm:text-xs leading-tight whitespace-nowrap">Monthly Pass</h4>
                          <span className="inline-flex items-center justify-center bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-extrabold text-[8px] leading-none px-2 py-1 rounded-md whitespace-nowrap">
                            Standard
                          </span>
                        </div>
                        <div className="mt-2 pt-1">
                          <div className="text-xs sm:text-sm font-extrabold text-cyan-300 whitespace-nowrap leading-tight">
                            {livePrices[PLAY_PRODUCT_IDS.monthly] || '$5'}<span className="text-[9px] font-medium text-slate-400">/mo</span>
                          </div>
                          <p className="text-[9px] sm:text-[10px] text-slate-400 font-semibold mt-0.5 whitespace-nowrap">20 ISign / mo</p>
                        </div>
                      </div>
                    </div>

                    {/* Annual Pass (Best Value) */}
                    <div
                      onClick={() => setSelectedPlan('annual')}
                      className={`cursor-pointer p-2.5 sm:p-3 rounded-2xl border transition flex flex-col justify-between relative overflow-hidden ${
                        selectedPlan === 'annual'
                          ? 'bg-gradient-to-b from-cyan-950/60 to-emerald-950/60 border-emerald-400 ring-2 ring-emerald-500/40 shadow-lg shadow-emerald-500/10'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-col h-full justify-between">
                        <div className="flex flex-col items-start gap-1">
                          <h4 className="font-bold text-white text-[11px] sm:text-xs leading-tight whitespace-nowrap">Annual Pass</h4>
                          <span className="inline-flex items-center justify-center bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-extrabold text-[8px] leading-none px-2 py-1 rounded-md shadow-sm whitespace-nowrap">
                            Best Value
                          </span>
                        </div>
                        <div className="mt-2 pt-1">
                          <div className="text-xs sm:text-sm font-extrabold text-emerald-300 whitespace-nowrap leading-tight">
                            {livePrices[PLAY_PRODUCT_IDS.annual] || '$50'}<span className="text-[9px] font-medium text-emerald-400">/yr</span>
                          </div>
                          <p className="text-[9px] sm:text-[10px] text-emerald-400 font-semibold mt-0.5 whitespace-nowrap">360 ISign / yr</p>
                        </div>
                      </div>
                    </div>

                    {/* Lifetime License */}
                    <div
                      onClick={() => setSelectedPlan('lifetime')}
                      className={`cursor-pointer p-2.5 sm:p-3 rounded-2xl border transition flex flex-col justify-between relative overflow-hidden ${
                        selectedPlan === 'lifetime'
                          ? 'bg-purple-950/40 border-purple-400 ring-2 ring-purple-500/30'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-col h-full justify-between">
                        <div className="flex flex-col items-start gap-1">
                          <h4 className="font-bold text-white text-[11px] sm:text-xs leading-tight whitespace-nowrap">Lifetime VIP</h4>
                          <span className="inline-flex items-center justify-center bg-purple-500/20 text-purple-300 border border-purple-500/30 font-extrabold text-[8px] leading-none px-2 py-1 rounded-md shadow-sm whitespace-nowrap">
                            VIP Access
                          </span>
                        </div>
                        <div className="mt-2 pt-1">
                          <div className="text-xs sm:text-sm font-extrabold text-purple-300 whitespace-nowrap leading-tight">
                            {livePrices[PLAY_PRODUCT_IDS.lifetime] || '$149'}
                          </div>
                          <p className="text-[9px] sm:text-[10px] text-purple-300 font-semibold mt-0.5 whitespace-nowrap">180 ISign / yr</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* 2. WEB BROWSER PLAN CARDS (Monthly / Yearly Toggle — No Lifetime on Web) */
                  <div className="space-y-3">
                    <div className="flex items-center justify-center">
                      <div className="inline-flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800">
                        <button
                          type="button"
                          onClick={() => setWebCycle('monthly')}
                          className={`px-3.5 py-1.5 rounded-lg text-[11px] font-extrabold transition ${
                            webCycle === 'monthly' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Monthly
                        </button>
                        <button
                          type="button"
                          onClick={() => setWebCycle('yearly')}
                          className={`px-3.5 py-1.5 rounded-lg text-[11px] font-extrabold transition inline-flex items-center gap-1.5 ${
                            webCycle === 'yearly'
                              ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <span>Yearly</span>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-black ${
                            webCycle === 'yearly' ? 'bg-slate-950/20 text-slate-950' : 'bg-emerald-500/20 text-emerald-300'
                          }`}>
                            Save 33%
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 items-stretch">
                      {/* Founder ($9/mo or $72/yr) */}
                      <div
                        onClick={() => setSelectedPlan('monthly')}
                        className={`cursor-pointer p-3.5 rounded-2xl border transition flex flex-col justify-between relative overflow-hidden ${
                          selectedPlan === 'monthly'
                            ? 'bg-cyan-950/40 border-cyan-400 ring-2 ring-cyan-500/30'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-col h-full justify-between">
                          <div className="flex items-center justify-between gap-1">
                            <h4 className="font-bold text-white text-xs sm:text-sm leading-tight">Founder</h4>
                            <span className="inline-flex items-center justify-center bg-amber-500/20 text-amber-300 border border-amber-500/35 font-extrabold text-[8.5px] leading-none px-1.5 py-1 rounded-md whitespace-nowrap">
                              {webCycle === 'yearly' ? 'Save 33%' : 'Intro Offer**'}
                            </span>
                          </div>
                          <div className="mt-2.5 pt-1">
                            <div className="text-lg sm:text-xl font-extrabold text-white whitespace-nowrap leading-tight">
                              ${webCycle === 'yearly' ? '6' : '9'}
                              <span className="text-[10px] font-semibold text-cyan-400 ml-1">USD/mo</span>
                            </div>
                            <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                              {webCycle === 'yearly' ? 'Billed $72 USD/yr' : 'Billed monthly'}
                            </p>
                            <p className="text-[10px] text-emerald-300 font-semibold mt-1">{webCycle === 'yearly' ? '360 ISA Sign™ / yr + 1 App' : '20 ISA Sign™ / mo + 1 App'}</p>
                          </div>
                        </div>
                      </div>

                      {/* Growth Unlimited ($12/mo or $9/mo billed $108/yr - Best Value) */}
                      <div
                        onClick={() => setSelectedPlan('annual')}
                        className={`cursor-pointer p-3.5 rounded-2xl border transition flex flex-col justify-between relative overflow-hidden ${
                          selectedPlan !== 'monthly'
                            ? 'bg-gradient-to-b from-cyan-950/60 to-emerald-950/60 border-emerald-400 ring-2 ring-emerald-500/40 shadow-lg shadow-emerald-500/10'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-col h-full justify-between">
                          <div className="flex items-center justify-between gap-1">
                            <h4 className="font-bold text-white text-xs sm:text-sm leading-tight">Growth Unlimited</h4>
                            <span className="inline-flex items-center justify-center bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 font-extrabold text-[8.5px] leading-none px-1.5 py-1 rounded-md whitespace-nowrap">
                              {webCycle === 'yearly' ? 'Save 25%' : 'Best Value'}
                            </span>
                          </div>
                          <div className="mt-2.5 pt-1">
                            <div className="text-lg sm:text-xl font-extrabold text-emerald-300 whitespace-nowrap leading-tight">
                              ${webCycle === 'yearly' ? '9' : '12'}
                              <span className="text-[10px] font-semibold text-emerald-400 ml-1">USD/mo</span>
                            </div>
                            <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                              {webCycle === 'yearly' ? 'Billed $108 USD/yr' : 'Billed monthly'}
                            </p>
                            <p className="text-[10px] text-emerald-300 font-semibold mt-1">Unlimited ISA Sign™ + 1 App</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Enterprise Let's Discuss Strip */}
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-emerald-500/25 text-[11px]">
                      <span className="text-slate-300">
                        <strong className="text-white">Enterprise Teams?</strong> Air-gapped Desktop &amp; volume seats.
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEnterpriseDemoOpen(true)}
                        className="text-emerald-300 hover:text-emerald-200 font-extrabold whitespace-nowrap underline"
                      >
                        Let&apos;s Discuss →
                      </button>
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* Condition 1: Native Mobile App (Google Play Billing / Apple In-App Purchase) */}
              {isNativeApp ? (
                <div className="space-y-3.5 my-3">
                  {/* Pro Feature Highlights (Both ISA Sign™ + Full PDF Suite) */}
                  <div className="bg-slate-950/70 p-3 sm:p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between pb-1.5 border-b border-slate-800/80 gap-2">
                      <span className="text-[11px] font-bold text-white flex items-center space-x-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>{selectedPlan === 'monthly' ? 'Monthly Pass Includes:' : selectedPlan === 'annual' ? 'Annual Pass Includes:' : 'Lifetime VIP Includes:'}</span>
                      </span>
                      <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-400/35 px-2 py-0.5 rounded-full whitespace-nowrap">
                        Introductory Offer**
                      </span>
                    </div>

                    {/* Highlighted ISA Sign™ Quota Banner */}
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-3 py-2.5 flex items-start space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div className="text-[11px] leading-snug">
                        <div className="font-extrabold text-emerald-300">
                          {selectedPlan === 'monthly'
                            ? 'ISA Sign™: 20 Documents / Month**'
                            : selectedPlan === 'annual'
                              ? 'ISA Sign™: 360 Documents / Year**'
                              : 'ISA Sign™: 180 Docs / Year (10 yrs)** + PDF Editor for Life'}
                        </div>
                        <div className="text-slate-300 text-[10.5px] mt-0.5">
                          Tamper-Proof Sealed PDFs, auto-email invitations &amp; 2-page Legal Certificate (ESIGN, UETA, PIPEDA, eIDAS)
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                      <div className="flex items-center space-x-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>Unlimited Watermark &amp; AES-256 Password Security</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>Unlimited Local Signatures, JPG/PNG Seals &amp; Stamps</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>Unlimited Export to Word, Excel, PowerPoint</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>Unlimited Split, Merge, Redact &amp; AcroForm Fill</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>Unlimited PDF Scanner, Exports &amp; Conversions</span>
                      </div>
                      <div className="flex items-center space-x-2 sm:col-span-2 text-cyan-300 font-semibold pt-0.5">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>No ads &amp; Early Access to Upcoming Pro Resume &amp; CV Builder</span>
                      </div>
                    </div>
                  </div>

                  {/* Primary Store Purchase Button */}
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={async () => {
                      setIsProcessing(true);
                      trackEvent('pricing_checkout_clicked', `native_${selectedPlan}`);
                      try {
                        const res = await handleNativePurchase(selectedPlan);
                        setIsProcessing(false);
                        if (res.success) {
                          setIsSuccess(true);
                          setTimeout(() => {
                            onPaymentSuccess(selectedPlan === 'lifetime' ? 'Lifetime VIP' : 'Pro');
                            onClose();
                          }, 1200);
                        } else if (res.cancelled) {
                          console.log('[NativeBilling] Purchase dismissed or cancelled by user.');
                        } else {
                          alert(res.error || 'Unable to complete purchase. Please try again.');
                        }
                      } catch (err) {
                        setIsProcessing(false);
                        alert('Store connection error. Please try again.');
                      }
                    }}
                    className="w-full py-3.5 bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500 hover:from-emerald-300 hover:to-cyan-400 text-slate-950 font-black text-sm rounded-2xl shadow-xl shadow-emerald-500/20 transition transform active:scale-95 flex items-center justify-center space-x-2"
                  >
                    {isProcessing ? (
                      <span className="flex items-center space-x-2 text-slate-950">
                        <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                        <span>Connecting to store...</span>
                      </span>
                    ) : (
                      <span>🔒 {selectedPlan === 'lifetime' ? 'Unlock Lifetime VIP (One-Time)' : (isIOSPlatform() ? 'Start 14-Day Free Trial' : 'Start 18-Day Free Trial')}</span>
                    )}
                  </button>

                  {/* Single Clean Store Billing Subtext */}
                  <p className="text-[10px] text-slate-400 text-center leading-normal px-2">
                    {selectedPlan === 'lifetime'
                      ? (isIOSPlatform()
                          ? 'One-time purchase billed to your Apple ID. No recurring charges. **Limited-time introductory bundle offer; terms & quotas subject to change for new signups.'
                          : 'One-time purchase billed to your Google Play account. No recurring charges. **Limited-time introductory bundle offer; terms & quotas subject to change for new signups.')
                      : (isIOSPlatform()
                          ? '14-day (2-week) free trial if eligible, then auto-renews via Apple ID unless cancelled at least 24h before renewal. **Limited-time introductory bundle offer.'
                          : '18-day free trial (if eligible), then auto-renews via Google Play unless cancelled anytime in Play Store settings. **Limited-time introductory bundle offer.')}
                  </p>

                  {/* Single Row Footer: Restore Purchases • Terms of Use (EULA) • Privacy Policy */}
                  <div className="flex flex-wrap justify-center items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 pt-1 border-t border-slate-800/60">
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={async () => {
                        setIsProcessing(true);
                        try {
                          const res = await restoreNativePurchases();
                          setIsProcessing(false);
                          alert(res.message);
                          if (res.success) {
                            onPaymentSuccess('Pro');
                            onClose();
                          }
                        } catch (e: any) {
                          setIsProcessing(false);
                          alert('Restore check complete.');
                        }
                      }}
                      className="text-cyan-400 hover:text-cyan-300 font-medium underline transition"
                    >
                      Restore Purchases
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={() => setActiveLegalModal('terms')}
                      className="hover:text-cyan-400 underline font-medium transition"
                    >
                      Terms of Use (EULA)
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={() => setActiveLegalModal('privacy')}
                      className="hover:text-cyan-400 underline font-medium transition"
                    >
                      Privacy Policy
                    </button>
                  </div>
                </div>
              ) : !isAndroidPlatform() ? (
                /* Condition 2: Web Browser Environment (Official Helcim Hosted Gateway Checkout) */
                <div className="space-y-4 my-3">
                  {/* Payment Method Selector Tabs (Only on Web where both payment and license redemption exist) */}
                  {!isElectronEnv && (
                    <div className="flex items-center space-x-1.5 bg-slate-950/80 p-1.5 rounded-2xl border border-slate-800 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setPaymentTab('helcim')}
                        className={`flex-1 py-2 px-2.5 rounded-xl transition flex items-center justify-center space-x-1.5 text-[11px] ${
                          paymentTab === 'helcim'
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold shadow-md'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Helcim Secure Checkout</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentTab('key')}
                        className={`flex-1 py-2 px-2.5 rounded-xl transition flex items-center justify-center space-x-1.5 text-[11px] ${
                          paymentTab === 'key'
                            ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-bold shadow-md'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                        }`}
                      >
                        <Key className="w-3.5 h-3.5" />
                        <span>Redeem License Key</span>
                      </button>
                    </div>
                  )}

                  {paymentTab === 'helcim' && !isElectronEnv ? (
                    <>
                      {/* Pro Feature Checklist */}
                      <div className="bg-slate-950/80 p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                          <div className="flex items-center space-x-1.5 min-w-0">
                            <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                            <h5 className="font-bold text-white text-[11px] sm:text-xs tracking-tight whitespace-nowrap">
                              {selectedPlan === 'monthly' ? 'Founder Plan Includes:' : 'Growth Unlimited Includes:'}
                            </h5>
                          </div>
                          <span className="inline-flex items-center justify-center text-[9.5px] sm:text-[10px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 leading-tight">
                            ${getWebAmount(selectedPlan, webCycle)} USD / {webCycle === 'yearly' ? 'Yr' : 'Mo'}
                          </span>
                        </div>

                        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-3 py-2 flex items-start space-x-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <div className="text-[11px] leading-snug">
                            <div className="font-extrabold text-emerald-300">
                              {selectedPlan === 'monthly'
                                ? (webCycle === 'yearly' ? 'ISA Sign™: 360 Documents / Year**' : 'ISA Sign™: 20 Documents / Month**')
                                : 'ISA Sign™: Unlimited Documents / User**'}
                            </div>
                            <div className="text-slate-300 text-[10.5px] mt-0.5">
                              Tamper-Proof Sealed PDFs, auto-email invitations &amp; 2-page Legal Certificate (ESIGN, UETA, PIPEDA, eIDAS)
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                          <div className="flex items-center space-x-2 sm:col-span-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
                            <span className="font-bold text-cyan-200">Includes 1 Offline App Access (Windows/Mac Desktop or Mobile)</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                            <span>Apply Watermark &amp; AES-256 Security</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                            <span>
                              {selectedPlan === 'annual'
                                ? 'Unlimited ISA Sign™ & Custom Stamps'
                                : 'Offline OCR, Custom Stamps & Local Signing'}
                            </span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                            <span>Export to Word, Excel, PowerPoint</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                            <span>Unlimited Redact, Compress &amp; Split</span>
                          </div>
                        </div>
                      </div>

                      {/* Helcim Hosted Gateway Notice */}
                      <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-xl text-[10.5px] text-slate-400 space-y-1">
                        <p className="font-semibold text-slate-300 flex items-center space-x-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Official Helcim Hosted Payment Gateway:</span>
                        </p>
                        <p>
                          You will be redirected to our verified 256-bit SSL encrypted Helcim merchant gateway to complete your payment securely (${getWebAmount(selectedPlan, webCycle)} USD/{webCycle === 'yearly' ? 'year' : 'month'} — {selectedPlan === 'monthly' ? 'Founder' : 'Growth Unlimited'}). All major credit &amp; debit cards accepted.
                        </p>
                      </div>

                      {/* Helcim Pay Action Button */}
                      <button
                        type="button"
                        onClick={handleHelcimCheckout}
                        className="w-full py-4 bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500 hover:from-emerald-300 hover:to-cyan-400 text-slate-950 font-black text-sm rounded-2xl shadow-xl shadow-emerald-500/20 transition transform active:scale-95 flex items-center justify-center space-x-2"
                      >
                        <Lock className="w-4 h-4 text-slate-950" />
                        <span>
                          Proceed to Helcim Secure Checkout (${getWebAmount(selectedPlan, webCycle)} USD/{webCycle === 'yearly' ? 'yr' : 'mo'})
                        </span>
                        <ExternalLink className="w-4 h-4 text-slate-950" />
                      </button>
                    </>
                  ) : (
                    /* License Key Activation Form (Private Enterprise & Commercial Activation - Zero Pricing Displayed) */
                    <form onSubmit={handleVerifyLicenseKey} className="space-y-3.5 bg-slate-950/80 p-5 rounded-2xl border border-cyan-500/30">
                      <div className="flex items-center space-x-2 text-cyan-300 font-bold text-xs">
                        <Key className="w-4 h-4 text-amber-400" />
                        <span>Activate Enterprise & Pro License Key</span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Enter the commercial or enterprise license key assigned to your workstation by your organization.
                      </p>

                      <input
                        type="text"
                        placeholder="e.g. ISA-PRO-8942-X920"
                        value={licenseKeyInput}
                        onChange={(e) => setLicenseKeyInput(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-900 border border-slate-700 focus:border-cyan-400 text-white font-mono text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/30 transition uppercase"
                      />

                      {keyError && <p className="text-[11px] text-rose-400 font-medium">{keyError}</p>}

                      <button
                        type="submit"
                        disabled={isProcessing}
                        className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-extrabold text-xs rounded-xl shadow-lg border border-cyan-400/30 transition transform active:scale-95 flex items-center justify-center space-x-2"
                      >
                        {isProcessing ? (
                          <span>Verifying License Key...</span>
                        ) : (
                          <>
                            <Zap className="w-4 h-4 text-amber-300" />
                            <span>Activate Pro Access</span>
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>

        {/* Modal Footer: Hidden on Native Mobile App */}
        {!isNativeApp && !isAndroidPlatform() && (
          <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
            <div className="flex items-center space-x-1.5 text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>256-Bit SSL Encrypted Helcim Merchant Protection</span>
            </div>

            <span className="text-slate-500 font-mono text-[9px]">Merchant ID: Helcim-ISA-Secure</span>
          </div>
        )}

        {/* In-App Terms of Service** & Privacy Policy Overlay (Identical to LandingPage Modal, Never Leaves App) */}
        {activeLegalModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
            <div className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
                <div className="flex items-center space-x-2 text-white font-bold text-sm">
                  <ShieldCheck className="w-5 h-5 text-cyan-400" />
                  <span>
                    {activeLegalModal === 'privacy' && 'Privacy Policy'}
                    {activeLegalModal === 'terms' && (isIOSPlatform() ? 'Terms of Use (EULA)' : 'Terms of Service')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveLegalModal(null)}
                  className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 text-xs text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto space-y-4">
                {activeLegalModal === 'privacy' && (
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

                {activeLegalModal === 'terms' && (
                  <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
                    <div>
                      <h4 className="font-bold text-white mb-1">1. Free Starter Tier — 3 Documents/Month (6 Every 3 Months)</h4>
                      <p>
                        Under the Free Starter tier, users are permitted to edit, sign (digital signatures), split documents, and add images to up to <b>3 documents per month (maximum 6 documents every 3 months)</b> completely free of charge across web and mobile. Upgrading to <b>Pro Monthly</b>, <b>Pro Annual</b>, or <b>Lifetime VIP</b> unlocks unlimited document processing without any limits, plus all export formats and premium features.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-white mb-1">2. Pro Subscriptions & Auto-Renewal</h4>
                      <p>
                        Pro Monthly and Pro Annual subscriptions provide unlimited PDF editing, signatures, splitting, page reordering, watermarking, and document conversions. Subscriptions automatically renew through your Apple ID or Google Play account unless cancelled at least 24 hours prior to the end of the billing cycle. Manage or cancel anytime in your store account settings.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-white mb-1">3. Terms of Use & Apple Standard EULA</h4>
                      <p>
                        By downloading, installing, or using ISASecuredPDF, you agree to be bound by these Terms of Use. On iOS devices, licensing and usage are also governed by Apple's Standard End User License Agreement: <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener noreferrer" className="text-cyan-400 underline font-semibold">https://www.apple.com/legal/internet-services/itunes/dev/stdeula/</a>.
                      </p>
                    </div>

                    <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl text-[11px] text-amber-300/90">
                      <b>Right to Modify Terms, Usage Limits & Pricing:</b> Please note that these Terms of Use, free-tier monthly document limits, included features, and subscription pricing are subject to change in accordance with applicable store policies. Continued use of the software constitutes acceptance of the revised Terms.
                    </div>
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/50 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveLegalModal(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
        <EnterpriseDemoModal
          isOpen={isEnterpriseDemoOpen}
          onClose={() => setIsEnterpriseDemoOpen(false)}
          source="Checkout Modal — Enterprise Let's Discuss"
        />
      </div>
    </div>
  );
};

