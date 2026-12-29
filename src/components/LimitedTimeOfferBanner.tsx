import React, { useEffect, useState } from 'react';
import { Flame, Sparkles, X, ChevronRight, CheckCircle2 } from 'lucide-react';
import { IS_ENTERPRISE_OFFLINE, IS_IOS_APPSTORE } from '../config/runtimeConfig';
import { SUPPORTED_CURRENCIES, detectUserCurrency, detectUserCurrencyByIP } from '../utils/currencyFormatter';
import { PLAY_PRODUCT_IDS, subscribeToPriceUpdates, initPlayStore } from '../utils/playBilling';

export interface LimitedTimeOfferBannerProps {
  variant: 'dashboard' | 'editor-strip' | 'post-action';
  isProActive: boolean;
  isLight?: boolean;
  visible?: boolean;
  onDismiss?: () => void;
  onUpgrade: (plan?: 'monthly' | 'annual' | 'lifetime') => void;
}

const SNOOZE_KEY = 'isa_lto_editor_snooze_until';
const SNOOZE_DURATION_MS = 3 * 60 * 1000; // Reappear gently every 3 minutes on the go

function trackOfferEvent(eventName: string, params: Record<string, string>) {
  try {
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === 'function') {
      w.gtag('event', eventName, params);
    }
  } catch {}
}

export const LimitedTimeOfferBanner: React.FC<LimitedTimeOfferBannerProps> = ({
  variant,
  isProActive,
  isLight = false,
  visible = true,
  onDismiss,
  onUpgrade,
}) => {
  const detectedCurr = detectUserCurrency();
  const initialPricing = SUPPORTED_CURRENCIES[detectedCurr] || SUPPORTED_CURRENCIES.USD;
  const [livePrices, setLivePrices] = useState<Record<string, string>>(() => ({
    [PLAY_PRODUCT_IDS.monthly]: initialPricing.monthly,
    [PLAY_PRODUCT_IDS.annual]: initialPricing.annual,
    [PLAY_PRODUCT_IDS.lifetime]: initialPricing.lifetime,
  }));
  const [currencyCode, setCurrencyCode] = useState<string>(detectedCurr);
  const [isSnoozed, setIsSnoozed] = useState<boolean>(() => {
    if (variant !== 'editor-strip') return false;
    try {
      const until = Number(sessionStorage.getItem(SNOOZE_KEY) || '0');
      return Date.now() < until;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isProActive || IS_ENTERPRISE_OFFLINE) return;
    let mounted = true;
    detectUserCurrencyByIP()
      .then((ipCurr) => {
        if (!mounted || !ipCurr || !SUPPORTED_CURRENCIES[ipCurr]) return;
        const p = SUPPORTED_CURRENCIES[ipCurr];
        setCurrencyCode(ipCurr);
        setLivePrices((prev) => ({
          [PLAY_PRODUCT_IDS.monthly]: prev[PLAY_PRODUCT_IDS.monthly] || p.monthly,
          [PLAY_PRODUCT_IDS.annual]: prev[PLAY_PRODUCT_IDS.annual] || p.annual,
          [PLAY_PRODUCT_IDS.lifetime]: prev[PLAY_PRODUCT_IDS.lifetime] || p.lifetime,
        }));
      })
      .catch(() => {});

    try {
      initPlayStore();
    } catch {}
    const unsub = subscribeToPriceUpdates((updated) => {
      if (!mounted) return;
      setLivePrices((prev) => ({ ...prev, ...updated }));
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, [isProActive]);

  // Automatically un-snooze the editor-strip after 3 minutes so it reappears naturally on the go
  useEffect(() => {
    if (variant !== 'editor-strip' || !isSnoozed) return;
    let delay = SNOOZE_DURATION_MS;
    try {
      const until = Number(sessionStorage.getItem(SNOOZE_KEY) || '0');
      delay = Math.max(1000, until - Date.now());
    } catch {}
    const t = setTimeout(() => {
      setIsSnoozed(false);
    }, delay);
    return () => clearTimeout(t);
  }, [variant, isSnoozed]);

  if (isProActive || IS_ENTERPRISE_OFFLINE || !visible) return null;
  if (variant === 'editor-strip' && isSnoozed) return null;

  const annualPrice = livePrices[PLAY_PRODUCT_IDS.annual] || initialPricing.annual;
  const lifetimePrice = livePrices[PLAY_PRODUCT_IDS.lifetime] || initialPricing.lifetime;

  const handleClaim = (plan: 'annual' | 'lifetime') => {
    trackOfferEvent('limited_time_offer_click', {
      placement: variant,
      plan,
      currency: currencyCode,
      platform: IS_IOS_APPSTORE ? 'ios' : 'android_or_web',
    });
    onUpgrade(plan);
  };

  if (variant === 'dashboard') {
    return (
      <section
        className={`relative overflow-hidden rounded-2xl border p-3.5 transition shadow-lg ${
          isLight
            ? 'bg-gradient-to-r from-amber-50 via-emerald-50 to-cyan-50 border-amber-300/90 shadow-amber-500/10'
            : 'bg-gradient-to-r from-amber-950/60 via-slate-900/95 to-emerald-950/55 border-amber-400/45 shadow-amber-500/10'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9.5px] font-black uppercase tracking-wider shadow-sm">
                <Flame className="w-3 h-3 shrink-0" />
                <span>Limited-Time Offer</span>
              </span>
              <span
                className={`text-[10px] font-extrabold ${
                  isLight ? 'text-emerald-700' : 'text-emerald-300'
                }`}
              >
                Special Pricing Active
              </span>
            </div>

            <h3
              className={`text-xs sm:text-sm font-extrabold mt-1.5 leading-snug ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              Unlock Unlimited PDF Tools &amp; ISA Sign™
            </h3>
            <p
              className={`text-[11px] mt-0.5 leading-snug ${
                isLight ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              Annual from <strong className={isLight ? 'text-emerald-700' : 'text-emerald-300'}>{annualPrice}/yr</strong>
              {' · '}
              Lifetime <strong className={isLight ? 'text-amber-700' : 'text-amber-300'}>{lifetimePrice}</strong> one-time.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleClaim('lifetime')}
            className="shrink-0 self-center inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400 hover:opacity-95 text-slate-950 text-[11px] font-black shadow-md shadow-amber-500/20 active:scale-95 transition whitespace-nowrap"
          >
            <span>Claim Offer</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    );
  }

  if (variant === 'editor-strip') {
    return (
      <div className="w-full shrink-0 bg-gradient-to-r from-amber-950/90 via-slate-900 to-emerald-950/90 border-b border-amber-400/35 px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2 z-30">
        <button
          type="button"
          onClick={() => handleClaim('lifetime')}
          className="flex items-center gap-2 min-w-0 flex-1 text-left group"
        >
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[9px] font-black uppercase tracking-wider shrink-0">
            <Flame className="w-2.5 h-2.5" />
            <span>Limited Offer</span>
          </span>
          <span className="text-[11px] sm:text-xs font-bold text-slate-100 truncate">
            Unlock Unlimited PDF &amp; ISA Sign™ —{' '}
            <span className="text-emerald-300 font-extrabold">{annualPrice}/yr</span>
            <span className="hidden sm:inline text-slate-300">
              {' '}or Lifetime <strong className="text-amber-300">{lifetimePrice}</strong>
            </span>
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleClaim('lifetime')}
            className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-400 to-emerald-400 hover:opacity-95 text-slate-950 text-[10px] sm:text-[11px] font-black shadow transition active:scale-95 whitespace-nowrap"
          >
            {IS_IOS_APPSTORE ? '14-Day Trial' : 'Upgrade Now'}
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                sessionStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DURATION_MS));
              } catch {}
              setIsSnoozed(true);
              if (onDismiss) onDismiss();
            }}
            aria-label="Snooze Offer Banner"
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // variant === 'post-action': Floating bottom upgrade toast right after Save / Export / Scan
  return (
    <div className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-[70] animate-fade-in">
      <div className="rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-amber-400/50 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] text-slate-100">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-400 to-emerald-400 flex items-center justify-center text-slate-950 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[9.5px] font-black uppercase tracking-wider text-amber-300 block">
                Document Saved · Limited-Time Offer
              </span>
              <h4 className="text-xs font-extrabold text-white leading-tight">
                Go Unlimited with Pro + ISA Sign™
              </h4>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close Offer Toast"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-slate-300 mt-2 leading-snug">
          Special offer active now: Annual <strong className="text-emerald-300">{annualPrice}/yr</strong> or Lifetime{' '}
          <strong className="text-amber-300">{lifetimePrice}</strong> one-time — zero cloud uploads.
        </p>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (onDismiss) onDismiss();
              handleClaim('lifetime');
            }}
            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400 hover:opacity-95 text-slate-950 text-[11px] font-black shadow-md active:scale-[0.98] transition text-center"
          >
            {IS_IOS_APPSTORE ? 'Start 14-Day Free Trial →' : 'Claim Limited Offer →'}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="px-2.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 text-[11px] font-semibold transition"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  );
};

interface PaywallDismissPollProps {
  isOpen: boolean;
  onComplete: () => void;
}

const POLL_ANSWERED_KEY = 'isa_paywall_poll_answered_v1';

export function hasAnsweredPaywallPoll(): boolean {
  try {
    return localStorage.getItem(POLL_ANSWERED_KEY) === '1';
  } catch {
    return false;
  }
}

export const PaywallDismissFeedbackPoll: React.FC<PaywallDismissPollProps> = ({
  isOpen,
  onComplete,
}) => {
  const [selected, setSelected] = useState<string | null>(null);

  if (!isOpen) return null;

  const options = [
    { id: 'price_too_high', label: 'Price is too high' },
    { id: 'one_time_only', label: 'Only needed 1 quick PDF' },
    { id: 'missing_feature', label: 'Missing a feature' },
  ];

  const handleSelect = (id: string) => {
    setSelected(id);
    try {
      localStorage.setItem(POLL_ANSWERED_KEY, '1');
      const curr = detectUserCurrency();
      trackOfferEvent('paywall_dismiss_reason', {
        reason: id,
        currency: curr,
        platform: IS_IOS_APPSTORE ? 'ios' : 'android_or_web',
      });
    } catch {}
    setTimeout(onComplete, 650);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700/90 p-5 shadow-2xl text-slate-100">
        {selected ? (
          <div className="py-3 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <p className="text-xs font-bold text-white">Thanks — your feedback helps us improve!</p>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400">
                  Quick 1-Tap Question
                </span>
                <h4 className="text-sm font-extrabold text-white mt-0.5">
                  What stopped you from upgrading today?
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem(POLL_ANSWERED_KEY, '1');
                  } catch {}
                  onComplete();
                }}
                aria-label="Skip feedback"
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelect(opt.id)}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-950/80 hover:bg-cyan-500/15 border border-slate-800 hover:border-cyan-400/50 text-xs font-bold text-slate-200 hover:text-white transition"
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.setItem(POLL_ANSWERED_KEY, '1');
                } catch {}
                onComplete();
              }}
              className="mt-3 w-full py-1.5 text-[11px] font-semibold text-slate-400 hover:text-slate-200 transition"
            >
              Skip
            </button>
          </>
        )}
      </div>
    </div>
  );
};
