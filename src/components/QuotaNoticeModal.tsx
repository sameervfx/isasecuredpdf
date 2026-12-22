import React from 'react';
import { Sparkles, CheckCircle2, X } from 'lucide-react';
import { IS_IOS_APPSTORE } from '../config/runtimeConfig';

interface QuotaNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

export const QuotaNoticeModal: React.FC<QuotaNoticeModalProps> = ({
  isOpen,
  onClose,
  onUpgrade,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-cyan-500/40 rounded-3xl p-6 shadow-2xl overflow-hidden text-slate-100">
        <div className="absolute top-0 right-0 w-56 h-56 bg-cyan-500/10 rounded-full blur-3xl -z-10" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 to-emerald-500 flex items-center justify-center shadow-lg shadow-cyan-500/20 shrink-0">
              <Sparkles className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400">
                Free Starter Limit Reached
              </span>
              <h3 className="text-base font-extrabold text-white leading-tight mt-0.5">
                3 of 3 Free Documents Used
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed mt-3.5">
          {IS_IOS_APPSTORE
            ? 'You have used your 3 free documents for this month. Start a 14-day free trial ($0.00 due today via Apple ID) for unlimited on-device PDF editing, scanning, signing, and exports.'
            : 'You have used your 3 free documents for this month (6 per 3 months). Upgrade to Pro for unlimited on-device PDF editing, scanning, signing, and exports.'}
        </p>

        <div className="mt-4 rounded-2xl bg-slate-950/80 border border-slate-800 p-3 space-y-1.5 text-[11px] text-slate-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Unlimited PDF edits, splits, redactions &amp; exports</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>100% On-Device Privacy — files never leave your device</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              {IS_IOS_APPSTORE
                ? 'Cancel anytime in iOS Settings before trial ends'
                : 'Cancel anytime with zero lock-in'}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onUpgrade}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500 hover:from-emerald-300 hover:to-cyan-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/20 transition active:scale-[0.98]"
          >
            {IS_IOS_APPSTORE ? 'Start 14-Day Free Trial' : 'View Pro Plans'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/70 text-xs font-semibold transition"
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
};
