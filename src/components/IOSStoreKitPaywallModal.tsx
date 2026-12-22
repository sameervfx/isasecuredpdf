import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, CheckCircle2, Sparkles, Check, Lock } from 'lucide-react';
import { trackEvent } from '../utils/analytics';
import { SUPPORTED_CURRENCIES, detectUserCurrency } from '../utils/currencyFormatter';
import {
  handleNativePurchase,
  restoreNativePurchases,
  PLAY_PRODUCT_IDS,
  subscribeToPriceUpdates,
  initPlayStore,
} from '../utils/playBilling';

export interface IOSStoreKitPaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPaymentSuccess: (planName: string) => void;
  initialPlan?: 'monthly' | 'annual' | 'lifetime';
}

/**
 * Apple App Store In-App Purchase Paywall (StoreKit-only).
 * Used exclusively in iOS App Store builds (`VITE_IOS_APPSTORE=true`)
 * so zero web-only payment gateways or external checkout code exist in the iOS binary.
 */
export const IOSStoreKitPaywallModal: React.FC<IOSStoreKitPaywallModalProps> = ({
  isOpen,
  onClose,
  onPaymentSuccess,
  initialPlan = 'annual',
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'annual' | 'lifetime'>(initialPlan);
  const detectedCurr = detectUserCurrency();
  const initialPricing = SUPPORTED_CURRENCIES[detectedCurr] || SUPPORTED_CURRENCIES.USD;

  const [livePrices, setLivePrices] = useState<Record<string, string>>(() => ({
    [PLAY_PRODUCT_IDS.monthly]: initialPricing.monthly,
    [PLAY_PRODUCT_IDS.annual]: initialPricing.annual,
    [PLAY_PRODUCT_IDS.lifetime]: initialPricing.lifetime,
  }));

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [activeLegalModal, setActiveLegalModal] = useState<'terms' | 'privacy' | null>(null);

  useEffect(() => {
    if (isOpen && initialPlan) {
      setSelectedPlan(initialPlan);
    }
  }, [isOpen, initialPlan]);

  useEffect(() => {
    initPlayStore();
    const unsubscribe = subscribeToPriceUpdates((updatedPrices) => {
      setLivePrices((prev) => ({ ...prev, ...updatedPrices }));
    });
    return () => unsubscribe();
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-7 shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[92vh]">
        {/* Glow backdrop */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl -z-10" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl -z-10" />

        {/* Modal Header */}
        <div className="flex items-start justify-between pb-3.5 border-b border-slate-800">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="p-2.5 rounded-2xl shadow-lg shrink-0 bg-gradient-to-tr from-emerald-500 to-teal-600 shadow-emerald-500/20">
              <Lock className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                  Unlock PDF Pro + ISA Sign™
                </h3>
              </div>
              <p className="text-[11px] text-slate-400 leading-tight mt-1">
                All-in-One On-Device PDF Suite &amp; Legally Binding eSignatures
              </p>
              <p className="text-[10.5px] font-semibold text-emerald-400 leading-tight mt-0.5">
                Limited-Time Introductory Offer** • 14-Day Free Trial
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
              <h4 className="text-xl font-extrabold text-white">Purchase Complete!</h4>
              <p className="text-xs text-emerald-400 font-semibold">Pro Access Activated on this device</p>
            </div>
          ) : (
            <>
              {/* Apple StoreKit Plan Selection Cards */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Select Plan
                </label>

                <div className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch">
                  {/* Monthly Pass */}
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
                        <h4 className="font-bold text-white text-[11px] sm:text-xs leading-tight whitespace-nowrap">
                          Monthly Pass
                        </h4>
                        <span className="inline-flex items-center justify-center bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-extrabold text-[8px] leading-none px-2 py-1 rounded-md whitespace-nowrap">
                          Standard
                        </span>
                      </div>
                      <div className="mt-2 pt-1">
                        <div className="text-xs sm:text-sm font-extrabold text-cyan-300 whitespace-nowrap leading-tight">
                          {livePrices[PLAY_PRODUCT_IDS.monthly] || '$5'}
                          <span className="text-[9px] font-medium text-slate-400">/mo</span>
                        </div>
                        <p className="text-[9px] sm:text-[10px] text-slate-400 font-semibold mt-0.5 whitespace-nowrap">
                          20 ISA Sign / mo
                        </p>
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
                        <h4 className="font-bold text-white text-[11px] sm:text-xs leading-tight whitespace-nowrap">
                          Annual Pass
                        </h4>
                        <span className="inline-flex items-center justify-center bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-extrabold text-[8px] leading-none px-2 py-1 rounded-md shadow-sm whitespace-nowrap">
                          Best Value
                        </span>
                      </div>
                      <div className="mt-2 pt-1">
                        <div className="text-xs sm:text-sm font-extrabold text-emerald-300 whitespace-nowrap leading-tight">
                          {livePrices[PLAY_PRODUCT_IDS.annual] || '$50'}
                          <span className="text-[9px] font-medium text-emerald-400">/yr</span>
                        </div>
                        <p className="text-[9px] sm:text-[10px] text-emerald-400 font-semibold mt-0.5 whitespace-nowrap">
                          360 ISA Sign / yr
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Lifetime VIP */}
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
                        <h4 className="font-bold text-white text-[11px] sm:text-xs leading-tight whitespace-nowrap">
                          Lifetime VIP
                        </h4>
                        <span className="inline-flex items-center justify-center bg-purple-500/20 text-purple-300 border border-purple-500/30 font-extrabold text-[8px] leading-none px-2 py-1 rounded-md shadow-sm whitespace-nowrap">
                          VIP Access
                        </span>
                      </div>
                      <div className="mt-2 pt-1">
                        <div className="text-xs sm:text-sm font-extrabold text-purple-300 whitespace-nowrap leading-tight">
                          {livePrices[PLAY_PRODUCT_IDS.lifetime] || '$149'}
                        </div>
                        <p className="text-[9px] sm:text-[10px] text-purple-300 font-semibold mt-0.5 whitespace-nowrap">
                          180 ISA Sign / yr
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pro Feature Highlights */}
              <div className="space-y-3.5 my-3">
                <div className="bg-slate-950/70 p-3 sm:p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-800/80 gap-2">
                    <span className="text-[11px] font-bold text-white flex items-center space-x-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>
                        {selectedPlan === 'monthly'
                          ? 'Monthly Pass Includes:'
                          : selectedPlan === 'annual'
                            ? 'Annual Pass Includes:'
                            : 'Lifetime VIP Includes:'}
                      </span>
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

                {/* Paywall Trial & Billing Transparency Notice Card (Apple Guideline 3.1.2) */}
                <div
                  className={`rounded-2xl border px-3.5 py-2.5 flex items-start gap-2.5 ${
                    selectedPlan === 'lifetime'
                      ? 'bg-purple-500/10 border-purple-400/35'
                      : 'bg-cyan-500/10 border-cyan-400/35'
                  }`}
                >
                  <ShieldCheck
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      selectedPlan === 'lifetime' ? 'text-purple-300' : 'text-cyan-300'
                    }`}
                  />
                  <div className="text-[11px] leading-snug">
                    <div
                      className={`font-extrabold ${
                        selectedPlan === 'lifetime' ? 'text-purple-200' : 'text-cyan-200'
                      }`}
                    >
                      {selectedPlan === 'lifetime'
                        ? 'One-Time Purchase • Never Renews'
                        : '$0.00 Due Today • 14-Day Free Trial'}
                    </div>
                    <p className="text-[10.5px] text-slate-300 mt-0.5">
                      {selectedPlan === 'lifetime'
                        ? 'Pay once via your Apple ID for permanent PDF Pro access — zero recurring charges.'
                        : 'Try all Pro PDF tools & ISA Sign™ free for 14 days. Cancel anytime in iOS Settings before your trial ends.'}
                    </p>
                  </div>
                </div>

                {/* Primary Apple StoreKit Purchase Button */}
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={async () => {
                    setIsProcessing(true);
                    trackEvent('pricing_checkout_clicked', `apple_iap_${selectedPlan}`);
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
                        console.log('[AppleStoreKit] Purchase dismissed or cancelled by user.');
                      } else {
                        alert(res.error || 'Unable to complete purchase. Please try again.');
                      }
                    } catch {
                      setIsProcessing(false);
                      alert('App Store connection error. Please try again.');
                    }
                  }}
                  className="w-full py-3.5 bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500 hover:from-emerald-300 hover:to-cyan-400 text-slate-950 font-black text-sm rounded-2xl shadow-xl shadow-emerald-500/20 transition transform active:scale-95 flex items-center justify-center space-x-2"
                >
                  {isProcessing ? (
                    <span className="flex items-center space-x-2 text-slate-950">
                      <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                      <span>Connecting to App Store...</span>
                    </span>
                  ) : (
                    <span>
                      {selectedPlan === 'lifetime'
                        ? 'Unlock Lifetime VIP (One-Time)'
                        : 'Start 14-Day Free Trial'}
                    </span>
                  )}
                </button>

                {/* Apple Auto-Renewal & Billing Disclosure */}
                <p className="text-[10px] text-slate-400 text-center leading-normal px-2">
                  {selectedPlan === 'lifetime'
                    ? 'One-time In-App Purchase billed to your Apple ID. No recurring charges. **Limited-time introductory bundle offer; terms & quotas subject to change for new signups.'
                    : '14-day (2-week) free trial if eligible, then auto-renews via your Apple ID unless cancelled at least 24 hours before the end of the current period. Manage or cancel anytime in iOS Settings > Subscriptions. **Limited-time introductory bundle offer.'}
                </p>

                {/* Footer: Restore Purchases • Terms of Use (EULA) • Privacy Policy */}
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
                      } catch {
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
            </>
          )}
        </div>

        {/* In-App Terms of Use (EULA) & Privacy Policy Overlay */}
        {activeLegalModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
            <div className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
                <div className="flex items-center space-x-2 text-white font-bold text-sm">
                  <ShieldCheck className="w-5 h-5 text-cyan-400" />
                  <span>
                    {activeLegalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Use (EULA)'}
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
                        ISASecuredPDF operates 100% on-device. We do NOT collect, store, transmit, or process your PDF files, document text, signatures, form entries, or metadata on external cloud servers. All document rendering and manipulation happen entirely in your device memory.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-white mb-1">2. Local Data Storage</h4>
                      <p>
                        Temporary workspace preferences or cached file states may be saved locally on your device. This data never leaves your device and can be cleared at any time.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-white mb-1">3. In-App Purchases &amp; Billing</h4>
                      <p>
                        All subscriptions and one-time purchases on iOS are processed exclusively through Apple App Store In-App Purchases (StoreKit) and are governed by Apple&apos;s privacy policy. We never access or store your payment information.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-white mb-1">4. Contact Us</h4>
                      <p>
                        If you have any questions regarding this Privacy Policy, please contact us at{' '}
                        <a href="mailto:support@isasecuredpdf.com" className="text-cyan-400 font-bold hover:underline">
                          support@isasecuredpdf.com
                        </a>.
                      </p>
                    </div>
                  </div>
                )}

                {activeLegalModal === 'terms' && (
                  <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
                    <div>
                      <h4 className="font-bold text-white mb-1">1. Free Starter Tier</h4>
                      <p>
                        Under the Free Starter tier, users can edit, sign, split documents, and add images to up to <b>3 documents per month (maximum 6 documents every 3 months)</b>. Upgrading to <b>Monthly Pass</b>, <b>Annual Pass</b>, or <b>Lifetime VIP</b> unlocks unlimited on-device PDF processing and all premium features.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-white mb-1">2. Subscriptions &amp; Auto-Renewal</h4>
                      <p>
                        Monthly Pass and Annual Pass subscriptions automatically renew through your Apple ID unless cancelled at least 24 hours prior to the end of the current billing period. Manage or cancel anytime in your Apple ID Account Settings.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-white mb-1">3. Terms of Use &amp; Apple Standard EULA</h4>
                      <p>
                        By downloading, installing, or using ISASecuredPDF, you agree to be bound by these Terms of Use and Apple&apos;s Standard End User License Agreement:{' '}
                        <a
                          href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-400 underline font-semibold"
                        >
                          https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
                        </a>.
                      </p>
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
      </div>
    </div>
  );
};
