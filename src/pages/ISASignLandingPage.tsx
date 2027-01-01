import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileCheck2,
  FileText,
  Globe2,
  HeartPulse,
  HelpCircle,
  Landmark,
  Lock,
  Mail,
  PenTool,
  Play,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import appLogo from '../assets/app_logo.png';
import type { ISASignStudioTab } from '../components/ISASignStudio';
import { isAndroidPlatform, isIOSPlatform, isNativeMobileApp } from '../utils/platform';
import { CONTRACT_TEMPLATES, generateContractTemplatePdf, type ContractTemplateDef } from '../utils/contractTemplates';
import { ISASignLiveDemoModal } from '../components/ISASignLiveDemoModal';
import { EmailVerifySignUpModal, readVerifiedWebUser, clearVerifiedWebUser, type VerifiedWebUser } from '../components/EmailVerifySignUpModal';
import { EnterpriseDemoModal } from '../components/EnterpriseDemoModal';

interface ISASignLandingPageProps {
  onBack: () => void;
  onLaunchStudio: (tab?: ISASignStudioTab) => void;
  onOpenCheckout?: (plan?: 'monthly' | 'annual' | 'lifetime') => void;
}

const ISA_SIGN_TRIAL_STORAGE_KEY = 'isa_sign_trial_enrollment';
const TRIAL_DAYS = isIOSPlatform() ? 14 : 18;
const TRIAL_LABEL = `${TRIAL_DAYS}-Day Free Trial`;

interface TrialEnrollment {
  name: string;
  email: string;
  enrolledAt: number;
  trialEndsAt: number;
}

function readTrialEnrollment(): TrialEnrollment | null {
  try {
    const raw = localStorage.getItem(ISA_SIGN_TRIAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.email === 'string' && typeof parsed.trialEndsAt === 'number') {
      return parsed as TrialEnrollment;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

const COMPARISON_ROWS = [
  {
    feature: 'Starting Individual Plan',
    isa: `Starter: 3 Free Docs · Founder $6/mo ($72/yr · 360 docs) · Growth Unlimited $9/mo ($108/yr) — Full PDF Pro + 1 Offline App Included`,
    docusign: '$15/mo Personal (5/mo cap) · $45/mo Standard',
    pandadoc: '$19/mo Essentials · $49/mo Business',
    highlight: true,
  },
  {
    feature: 'Document Privacy & Cloud Custody',
    isa: 'Zero Plaintext Cloud Storage (Browser-Encrypted Relay)',
    docusign: 'Cloud-hosted envelopes stored on vendor servers',
    pandadoc: 'Cloud-hosted documents stored on vendor servers',
    highlight: true,
  },
  {
    feature: 'Automated Signing Emails',
    isa: 'Included — Auto-emailed with 1-click signing link',
    docusign: 'Included',
    pandadoc: 'Included',
    highlight: false,
  },
  {
    feature: 'Tamper-Proof Seal & Audit Trail',
    isa: 'Included Free — Verifiable in Adobe Acrobat & ISA Verify',
    docusign: 'Included',
    pandadoc: 'Included',
    highlight: false,
  },
  {
    feature: 'Built-In PDF Editor & True Byte Redaction',
    isa: 'Included — Edit, redact & scan locally before signing',
    docusign: 'Not included (eSignature only)',
    pandadoc: 'Document builder only (no local bytecode redaction)',
    highlight: true,
  },
  {
    feature: 'Multi-Format Upload (PDF, Word, Images)',
    isa: 'Included — Local browser conversion to PDF',
    docusign: 'Included (server-side conversion)',
    pandadoc: 'Included (server-side conversion)',
    highlight: false,
  },
  {
    feature: 'Reusable Templates & Multi-Party Fields',
    isa: 'Included — Sign, Initials, Date, Name, Text, Checkbox',
    docusign: 'Standard plan ($45/mo) and above',
    pandadoc: 'Included',
    highlight: false,
  },
  {
    feature: 'Signer Account Required?',
    isa: 'No — Instant 1-click browser signing',
    docusign: 'No',
    pandadoc: 'No',
    highlight: false,
  },
];

const COMPLIANCE_CARDS = [
  {
    badge: 'United States',
    title: 'ESIGN Act Compliant',
    desc: 'Captures affirmative electronic consent, signer intent, UTC timestamps, and a complete Certificate of Completion bound to every signed PDF.',
  },
  {
    badge: 'US States',
    title: 'UETA Compliant',
    desc: 'Satisfies Uniform Electronic Transactions Act attribution and record-integrity requirements for commercial, legal, and real estate agreements.',
  },
  {
    badge: 'Canada',
    title: 'PIPEDA Aligned',
    desc: 'Minimizes personal data exposure by keeping unencrypted documents on-device instead of retaining plaintext copies in third-party cloud vaults.',
  },
  {
    badge: 'European Union',
    title: 'eIDAS Standard Ready',
    desc: 'Supports electronic execution workflows with cryptographic tamper-evident sealing so recipients can independently verify document integrity.',
  },
  {
    badge: 'EU & California Privacy',
    title: 'GDPR & CCPA Privacy-by-Design',
    desc: 'Encryption keys stay in the URL fragment and plaintext PDFs are never stored in our cloud databases — aligning directly with data-minimization principles.',
  },
  {
    badge: 'Independent Verification',
    title: 'Tamper-Proof Sealed',
    desc: 'Locks the exact binary bytes of the completed PDF (RFC 5652 / SHA-256). Any post-signing edit is instantly flagged in Adobe Acrobat or ISA Verify.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Are signatures created with ISA Sign™ legally binding?',
    a: 'Yes. ISA Sign™ workflows are designed for compliance with the US ESIGN Act, UETA, Canada’s PIPEDA, and EU eIDAS electronic signature standards. Every completed document includes a Tamper-Proof Seal and Certificate of Completion.',
  },
  {
    q: 'How is ISA Sign™ different from DocuSign and PandaDoc?',
    a: `Traditional platforms upload your unencrypted contracts to their cloud servers and charge $15–$49/user/month for eSignatures alone. ISA Sign™ encrypts your document on-device, keeps the decryption key in the URL fragment so our relay cannot read your files, lets you start free with zero credit card, and is included all-in-one with ISA Secured PDF Pro (Editor, Scanner, Offline OCR, Redaction & eSign in one plan).`,
  },
  {
    q: 'Does ISA Sign™ automatically email my client like DocuSign?',
    a: 'Yes. As soon as you place your fields and click "Seal & Send Email", ISA Sign™ automatically dispatches a branded signing invitation email with a 1-click signing link directly to your recipient, plus gives you a copyable link and instant email client fallback.',
  },
  {
    q: 'Does my client need to create an account or install software?',
    a: 'No. Your recipient simply clicks the signing link in their email, reviews the full document in their browser, draws or types their signature, and downloads their Tamper-Proof Sealed copy in seconds.',
  },
  {
    q: 'How does anyone verify a sealed PDF later?',
    a: 'Open the completed PDF in Adobe Acrobat or drop it into our free "Verify Seal" tab inside ISA Sign™. If even a single character or pixel was altered after signing, the Tamper-Proof Seal immediately flags the file as modified.',
  },
];

export const ISASignLandingPage: React.FC<ISASignLandingPageProps> = ({
  onBack,
  onLaunchStudio,
  onOpenCheckout,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showSealTooltip, setShowSealTooltip] = useState(false);
  const [enrollment, setEnrollment] = useState<TrialEnrollment | null>(() => readTrialEnrollment());
  const [verifiedWebUser, setVerifiedWebUser] = useState<VerifiedWebUser | null>(() => readVerifiedWebUser());
  const [showSignInModal, setShowSignInModal] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const h = window.location.hash.toLowerCase();
        const isNative = isAndroidPlatform() || isIOSPlatform() || isNativeMobileApp();
        if ((h === '#signup' || h === '#start-free' || h === '#signin') && !isNative && !readVerifiedWebUser()) {
          return true;
        }
      }
    } catch {}
    return false;
  });
  const [showEnterpriseModal, setShowEnterpriseModal] = useState(false);
  const [showLiveDemo, setShowLiveDemo] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const h = window.location.hash.toLowerCase();
        if (h === '#demo') return true;
        if (h === '#signup' || h === '#start-free' || h === '#signin') return false;
      }
      const pending = sessionStorage.getItem('isa_sign_auto_demo_pending') === '1';
      const seen = sessionStorage.getItem('isa_sign_auto_demo_seen') === '1';
      const alreadySignedIn = Boolean(readVerifiedWebUser());
      const isNative = isAndroidPlatform() || isIOSPlatform() || isNativeMobileApp();
      if (pending) {
        sessionStorage.removeItem('isa_sign_auto_demo_pending');
      }
      if (pending && !seen && !alreadySignedIn && !isNative) {
        sessionStorage.setItem('isa_sign_auto_demo_seen', '1');
        return true;
      }
    } catch {}
    return false;
  });
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateCategory, setTemplateCategory] = useState<'All' | ContractTemplateDef['category']>('All');
  const [downloadingTplId, setDownloadingTplId] = useState<string | null>(null);
  const [signInName, setSignInName] = useState('');
  const [signInEmail, setSignInEmail] = useState('');
  const [signInError, setSignInError] = useState<string | null>(null);

  const isNativeMobile = isAndroidPlatform() || isIOSPlatform() || isNativeMobileApp();

  const isProUnlocked =
    typeof window !== 'undefined' && localStorage.getItem('isa_pro_active') === 'true';

  // On Web, require verified email sign-in before entering ISA Sign Studio (even if isa_pro_active was set locally)
  const isWebSignedIn = Boolean(verifiedWebUser);

  const daysRemaining = enrollment
    ? Math.max(0, Math.ceil((enrollment.trialEndsAt - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;
  const isTrialActive = Boolean(enrollment && Date.now() <= enrollment.trialEndsAt);

  useEffect(() => {
    try {
      const h = window.location.hash.toLowerCase();
      if ((h === '#signup' || h === '#start-free' || h === '#signin') && !isNativeMobile && verifiedWebUser) {
        onLaunchStudio('home');
      }
    } catch {}
  }, [isNativeMobile, verifiedWebUser, onLaunchStudio]);

  const handleRequestISignAccess = () => {
    if (!isNativeMobile) {
      if (verifiedWebUser) {
        onLaunchStudio('home');
      } else {
        setShowSignInModal(true);
      }
      return;
    }
    if (isProUnlocked) {
      onLaunchStudio('home');
      return;
    }
    if (onOpenCheckout) {
      onOpenCheckout('annual');
    } else {
      onLaunchStudio('home');
    }
  };

  const handleDownloadTemplate = async (tpl: ContractTemplateDef, openInSignAfter = false) => {
    setDownloadingTplId(tpl.id);
    try {
      const pdfBytes = await generateContractTemplatePdf(tpl);
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = tpl.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      if (openInSignAfter) {
        handleRequestISignAccess();
      }
    } finally {
      setDownloadingTplId(null);
    }
  };

  const filteredTemplates = CONTRACT_TEMPLATES.filter((t) => {
    const matchesCat = templateCategory === 'All' || t.category === templateCategory;
    const q = templateSearch.trim().toLowerCase();
    const matchesQ = !q || t.title.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  const handleConfirmTrialSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = signInName.trim();
    const cleanEmail = signInEmail.trim().toLowerCase();
    if (cleanName.length < 2) {
      setSignInError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setSignInError('Please enter a valid email address.');
      return;
    }
    const now = Date.now();
    const record: TrialEnrollment = {
      name: cleanName,
      email: cleanEmail,
      enrolledAt: now,
      trialEndsAt: now + TRIAL_DAYS * 24 * 60 * 60 * 1000,
    };
    try {
      localStorage.setItem(ISA_SIGN_TRIAL_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore storage errors
    }
    setEnrollment(record);
    setShowSignInModal(false);
    if (!isNativeMobile) {
      onLaunchStudio('home');
      return;
    }
    if (onOpenCheckout) {
      onOpenCheckout('annual');
    } else {
      onLaunchStudio('home');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-cyan-500/30 pb-[max(3.5rem,env(safe-area-inset-bottom)+2rem)]">
      {/* Sticky Top Navbar matching LandingPage safe-area height (zero jump on iOS/Android) */}
      <header
        style={{ paddingTop: 'max(env(safe-area-inset-top, 12px), 12px)' }}
        className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur-xl border-b border-slate-800/80 pb-2.5"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5 min-w-0">
            <button
              onClick={onBack}
              className="flex items-center space-x-2.5 group text-left min-w-0"
              title="Back to ISA Secured PDF Home"
            >
              <img
                src={appLogo}
                alt="ISA Secured PDF"
                className="w-8 h-8 rounded-xl border border-cyan-500/30 shadow shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="text-sm sm:text-base font-extrabold text-white tracking-tight whitespace-nowrap">
                    ISA Sign<span className="text-cyan-400">™</span>
                  </span>
                  <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                    Tamper-Proof Sealed
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 block -mt-0.5 truncate">
                  by ISASecuredPDF
                </span>
              </div>
            </button>
          </div>

          <nav className="hidden lg:flex items-center gap-5 text-[11.5px] font-semibold text-slate-300 whitespace-nowrap">
            <a href="#compliance" className="hover:text-cyan-300 transition">Compliance</a>
            <a href="#compare" className="hover:text-cyan-300 transition">Compare</a>
            {!isNativeMobile && <a href="/enterprise/" className="text-emerald-300 font-bold hover:text-emerald-200 transition">Enterprise</a>}
            {!isNativeMobile && <a href="#templates" className="hover:text-cyan-300 transition">Templates</a>}
            <a href="#how-it-works" className="hover:text-cyan-300 transition">How It Works</a>
            <a href="#faq" className="hover:text-cyan-300 transition">FAQ</a>
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isNativeMobile && isWebSignedIn && (
              <button
                type="button"
                onClick={() => {
                  clearVerifiedWebUser();
                  setVerifiedWebUser(null);
                }}
                className="hidden sm:inline-flex items-center px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 hover:text-white transition whitespace-nowrap"
                title={`Signed in as ${verifiedWebUser?.email}`}
              >
                Sign Out
              </button>
            )}
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-[11px] font-extrabold text-cyan-300 transition whitespace-nowrap"
            >
              <ArrowLeft className="w-3 h-3 shrink-0" />
              <span>PDF Editor</span>
            </button>
            <button
              onClick={handleRequestISignAccess}
              className="hidden sm:flex px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-[11px] font-extrabold shadow-lg shadow-emerald-500/20 items-center gap-1 transition whitespace-nowrap"
            >
              <PenTool className="w-3 h-3 shrink-0" />
              <span>
                {!isNativeMobile
                  ? (isWebSignedIn ? 'Open ISA Sign™' : 'Sign In · 3 Free Docs')
                  : (isProUnlocked ? 'Open ISA Sign™' : TRIAL_LABEL)}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section (PandaDoc-inspired Split Conversion Layout) */}
      <section className="relative overflow-hidden pt-8 pb-14 sm:pt-16 sm:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.14),rgba(14,165,233,0.06)_45%,transparent_75%)]"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-emerald-500/30 text-[11px] sm:text-xs font-bold text-emerald-300 max-w-full">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="leading-snug">ESIGN · UETA · PIPEDA · eIDAS Compliant eSignatures</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-[1.1]">
              The Privacy-First Alternative to{' '}
              <span className="bg-gradient-to-r from-emerald-400 via-cyan-300 to-sky-400 bg-clip-text text-transparent">
                DocuSign &amp; PandaDoc
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Send, sign, and seal legally binding agreements with automated email delivery and{' '}
              <strong className="text-white">zero plaintext cloud storage</strong> — at a fraction of legacy per-seat pricing.
            </p>

            <ul className="space-y-2.5 text-sm text-slate-200">
              {[
                'Automated signing invitation emails sent directly to recipients',
                'Full-page drag & drop field studio (Sign, Initials, Date, Name, Text, Checkbox)',
                'Tamper-Proof Sealed locally — independently verifiable in Adobe Acrobat',
                'Built-in PDF editor, scanner & permanent redaction included in one suite',
              ].map((item) => (
                <li key={item} className="flex items-start space-x-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={handleRequestISignAccess}
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-sm sm:text-base shadow-xl shadow-emerald-500/25 flex items-center space-x-2 transition"
              >
                <span>
                  {!isNativeMobile
                    ? (isWebSignedIn ? 'Open ISA Sign™ Studio' : 'Start 3 Free Docs (No Card)')
                    : (isProUnlocked ? 'Open ISA Sign™ Studio' : `Start ${TRIAL_LABEL}`)}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              {!isNativeMobile && (
                <button
                  type="button"
                  onClick={() => setShowLiveDemo(true)}
                  className="px-5 py-3.5 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 font-bold text-sm flex items-center space-x-2 transition"
                >
                  <Play className="w-4 h-4 text-cyan-300 shrink-0 fill-cyan-300" />
                  <span>Try Live Demo</span>
                </button>
              )}
              <button
                onClick={() => onLaunchStudio('verify')}
                className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm flex items-center space-x-2 transition"
              >
                <FileCheck2 className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Verify a Sealed PDF</span>
              </button>
            </div>

            <p className="text-xs text-slate-400">
              {isProUnlocked
                ? 'ISA Secured PDF Pro + ISA Sign™ All-in-One active'
                : !isNativeMobile
                  ? 'Starter: 3 Free ISA Sign™ docs (email only, no credit card) · Upgrade anytime to Founder ($6/mo · $72/yr) or Growth Unlimited ($9/mo · $108/yr)'
                  : `${TRIAL_DAYS} days free, then auto-renews on your chosen Monthly or Yearly All-in-One plan · Cancel anytime`}
            </p>
          </div>

          {/* Right Hero Visual Preview Card */}
          <div className="lg:col-span-6">
            <div className="relative rounded-3xl bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 p-5 sm:p-6 shadow-2xl">
              {/* Top Mini Bar */}
              <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-800">
                <div className="flex items-center space-x-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 shrink-0" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80 shrink-0" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80 shrink-0" />
                  <span className="ml-2 text-xs font-mono text-slate-400 truncate">
                    Mutual_NDA_Agreement.pdf
                  </span>
                </div>
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowSealTooltip((v) => !v)}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-bold text-emerald-300 whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Tamper-Proof Sealed</span>
                    <HelpCircle className="w-3 h-3 opacity-80 shrink-0" />
                  </button>
                  {showSealTooltip && (
                    <div className="absolute right-0 top-full mt-2 w-72 p-3 rounded-xl bg-slate-900 border border-emerald-500/40 shadow-2xl z-30 text-[11px] text-slate-300 leading-relaxed">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-emerald-300">How Tamper-Proof Sealing Works</span>
                        <button onClick={() => setShowSealTooltip(false)} className="text-slate-400 hover:text-white">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      Locks the exact binary bytes of the PDF locally. Adobe Acrobat and ISA Verify instantly detect any post-signing edits.
                    </div>
                  )}
                </div>
              </div>

              {/* Simulated Agreement Card */}
              <div className="rounded-2xl bg-white text-slate-900 p-5 shadow-inner space-y-4">
                <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Standard Commercial Execution
                    </div>
                    <div className="text-sm sm:text-base font-black text-slate-900">
                      Mutual Non-Disclosure Agreement
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                    ESIGN · UETA · eIDAS
                  </span>
                </div>

                <div className="space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
                  <div className="h-2.5 w-11/12 rounded bg-slate-200" />
                  <div className="h-2.5 w-full rounded bg-slate-200" />
                  <div className="h-2.5 w-4/5 rounded bg-slate-200" />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="rounded-xl border-2 border-indigo-400 bg-indigo-50/70 p-3">
                    <div className="text-[10px] font-bold uppercase text-indigo-700 mb-1">
                      Party 1 · Signed
                    </div>
                    <div className="font-serif italic text-lg text-slate-900 leading-none">
                      A. Rivera
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">Horizon Group · Verified</div>
                  </div>
                  <div className="rounded-xl border-2 border-dashed border-amber-400 bg-amber-50/80 p-3 flex flex-col justify-between">
                    <div className="text-[10px] font-bold uppercase text-amber-800">
                      Party 2 · Sign Here
                    </div>
                    <div className="inline-flex items-center space-x-1 text-xs font-extrabold text-amber-900 mt-1">
                      <PenTool className="w-3.5 h-3.5 text-amber-600" />
                      <span>Click to Sign</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Automated Email Delivery Pill */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3">
                <div className="flex items-center space-x-2.5">
                  <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="text-xs">
                    <span className="font-bold text-emerald-300">Auto-Email Dispatched ✓</span>
                    <span className="text-slate-400 ml-1.5 hidden sm:inline">
                      Direct signing invitation sent to recipient
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-cyan-300">Zero Plaintext Server Storage</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Embedded Guided Walkthrough Video Demo Section (#demo) */}
      <section id="demo" className="py-16 border-t border-slate-800/80 bg-[#050914]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="text-center max-w-3xl mx-auto space-y-2.5">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
              <Play className="w-3.5 h-3.5 fill-emerald-300" />
              <span>60-Second Guided Voiceover Walkthrough</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              Watch ISA Sign™ in Action — Real Studio Pages
            </h2>
            <p className="text-sm sm:text-base text-slate-400">
              See every step from loading a PDF in browser RAM, placing Signature &amp; Date fields, and AES-256-GCM encryption to independent SHA-256 seal verification.
            </p>
          </div>

          <div className="rounded-3xl border border-emerald-500/35 bg-slate-950 p-2 sm:p-3 shadow-2xl shadow-emerald-500/10">
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-video">
              <video
                src="/videos/isa-sign-walkthrough-demo.mp4"
                poster="/videos/isa-sign-walkthrough-poster.jpg"
                controls
                playsInline
                preload="metadata"
                className="w-full h-full object-contain bg-black"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Compliance & Legal Validity Section */}
      <section id="compliance" className="py-16 border-t border-slate-800/80 bg-slate-900/35">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-bold">
              <Globe2 className="w-3.5 h-3.5" />
              <span>Global Legal Validity &amp; Privacy Architecture</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              Where ISA Sign™ Is Compliant &amp; How It Protects You
            </h2>
            <p className="text-sm sm:text-base text-slate-400">
              Built to meet global electronic signature statutes while eliminating the single biggest risk of legacy cloud eSign platforms: unencrypted server storage.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {COMPLIANCE_CARDS.map((card) => (
              <div
                key={card.title}
                className="rounded-2xl bg-slate-900 border border-slate-800 hover:border-emerald-500/40 p-5 space-y-2.5 transition"
              >
                <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  {card.badge}
                </span>
                <h3 className="text-base font-extrabold text-white">{card.title}</h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Fact-Checked Comparison Table: ISA Sign™ vs DocuSign vs PandaDoc */}
      <section id="compare" className="py-16 sm:py-20 border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              ISA Sign™ vs. DocuSign vs. PandaDoc
            </h2>
            <p className="text-sm sm:text-base text-slate-400">
              Stop paying $15–$49/user/month just to send signatures — and stop uploading confidential contracts in plaintext to third-party servers.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/80 shadow-2xl">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/90 text-xs uppercase tracking-wider">
                  <th className="py-4 px-5 text-slate-400 font-bold w-[26%]">Capability</th>
                  <th className="py-4 px-5 text-emerald-300 font-extrabold bg-emerald-500/10 border-x border-emerald-500/25 w-[28%]">
                    <div className="flex items-center space-x-1.5">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      <span>ISA Sign™ (ISASecuredPDF)</span>
                    </div>
                  </th>
                  <th className="py-4 px-5 text-slate-300 font-bold w-[23%]">DocuSign</th>
                  <th className="py-4 px-5 text-slate-300 font-bold w-[23%]">PandaDoc</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs sm:text-sm">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-800/30 transition">
                    <td className="py-4 px-5 font-bold text-slate-200">{row.feature}</td>
                    <td className="py-4 px-5 bg-emerald-500/[0.06] border-x border-emerald-500/20 text-emerald-200 font-semibold">
                      <div className="flex items-start space-x-2">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{row.isa}</span>
                      </div>
                    </td>
                    <td className="py-4 px-5 text-slate-400">{row.docusign}</td>
                    <td className="py-4 px-5 text-slate-400">{row.pandadoc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            Competitor pricing reflects publicly listed annual-billed entry &amp; standard tiers (DocuSign Personal/Standard, PandaDoc Essentials/Business).
          </p>
        </div>
      </section>

      {/* Unified 18-Day Free Trial Section (No Separate ISign Monthly/Business Price Cards) */}
      <section id="pricing" className="py-16 sm:py-20 border-t border-slate-800/80 bg-slate-900/45">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center space-y-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>All-in-One With ISA Secured PDF</span>
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              {!isNativeMobile ? 'Start Free With 3 ISA Sign™ Documents' : `Try ISA Sign™ Free for ${TRIAL_DAYS} Days`}
            </h2>
            <p className="text-sm sm:text-base text-slate-400">
              {!isNativeMobile
                ? 'Verify your email with 1 click (no credit card required) to send 3 free documents — or upgrade anytime to Founder ($6/mo billed $72/yr) or Growth Unlimited ($9/mo billed $108/yr).'
                : `No separate e-signature subscription required. Try ISA Sign™ free for ${TRIAL_DAYS} days — and keep both the full PDF Suite + ISA Sign™ together under one unified Pro plan.`}
            </p>
          </div>

          <div className="rounded-3xl bg-gradient-to-b from-emerald-950/60 to-slate-900 border-2 border-emerald-500/50 p-6 sm:p-8 shadow-2xl shadow-emerald-500/10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-5">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  {!isNativeMobile ? 'Web Starter · No Credit Card Required' : `${TRIAL_LABEL} · Full Access`}
                </span>
                <div className="mt-1 text-3xl sm:text-4xl font-black text-white">
                  {!isNativeMobile ? '3 Free Docs · $0' : `${TRIAL_DAYS} Days Free`}
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {!isNativeMobile
                    ? 'Upgrade anytime: Founder $6/mo ($72/yr · 360 docs + 1 App) · Growth Unlimited $9/mo ($108/yr · Unlimited/user + 1 App)'
                    : 'Choose Monthly or Yearly All-in-One plan · Cancel anytime before renewal'}
                </p>
              </div>
              {isNativeMobile && isTrialActive && (
                <span className="inline-flex items-center gap-1.5 self-start sm:self-center px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-extrabold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{daysRemaining} Days Remaining</span>
                </span>
              )}
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-200">
              {(isNativeMobile
                ? [
                    `Full ${TRIAL_DAYS}-day access to ISA Sign™ Studio`,
                    'Automated signing & completed-PDF emails',
                    'Tamper-Proof Seal + 2-Page Legal Certificate',
                    'ESIGN, UETA, PIPEDA & eIDAS compliant',
                    'Included All-in-One with ISA Secured PDF Pro',
                    'Full local PDF Editor, Scanner & Redaction',
                  ]
                : [
                    '3 Free ISA Sign™ documents on Web Starter ($0)',
                    'Founder: $6/mo ($72/yr) for 360 docs/yr + 1 Offline App',
                    'Growth Unlimited: $9/mo ($108/yr) Unlimited/user + 1 App',
                    'Tamper-Proof Seal + 2-Page Legal Certificate',
                    'ESIGN, UETA, PIPEDA & eIDAS compliant',
                    'Full local PDF Editor, Scanner & Redaction included',
                  ]
              ).map((f) => (
                <li key={f} className="flex items-start space-x-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <button
                onClick={handleRequestISignAccess}
                className="flex-1 py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-sm shadow-lg transition flex items-center justify-center space-x-2"
              >
                <span>
                  {!isNativeMobile
                    ? (isWebSignedIn ? 'Open ISA Sign™ Studio →' : 'Start 3 Free Docs (No Card) →')
                    : (isProUnlocked ? 'Open ISA Sign™ Studio →' : `Start ${TRIAL_LABEL} →`)}
                </span>
              </button>
              {onOpenCheckout && (
                <button
                  onClick={() => onOpenCheckout('annual')}
                  className="py-3.5 px-5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 font-bold text-xs sm:text-sm transition"
                >
                  {!isNativeMobile ? 'View Paid Plans ($6 / $9 mo)' : 'View All-in-One Plans'}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step How It Works */}
      <section id="how-it-works" className="py-16 border-t border-slate-800/80 bg-slate-900/35">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              From Upload to Tamper-Proof Sealed in 60 Seconds
            </h2>
            <p className="text-sm sm:text-base text-slate-400">
              Clean left-sidebar field studio, full-page document view, and automated email delivery out of the box.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                icon: Upload,
                title: 'Upload Any Contract',
                desc: 'Drop a PDF, Word (.docx), or image scan. Everything converts and prepares locally inside your browser — zero plaintext upload.',
              },
              {
                step: '02',
                icon: PenTool,
                title: 'Place Fields in Full-Page View',
                desc: 'Pick Party 1 or Party 2 from the left tool rail and drop Sign, Initials, Date, Name, Text, or Checkbox fields anywhere on the page.',
              },
              {
                step: '03',
                icon: Send,
                title: 'Auto-Email & Tamper-Proof Seal',
                desc: 'ISA Sign™ encrypts your envelope, emails your client automatically, and seals the returned PDF with a verifiable Certificate of Completion.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-2xl font-black text-slate-700">{item.step}</span>
                  </div>
                  <h3 className="text-lg font-extrabold text-white">{item.title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Industries Section */}
      <section id="industries" className="py-16 border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              Built for Privacy-Sensitive Teams
            </h2>
            <p className="text-sm sm:text-base text-slate-400">
              When client confidentiality matters as much as speed, zero-plaintext workflows win.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Building2,
                title: 'Real Estate & Brokerages',
                desc: 'Buyer representation agreements, disclosures, and leases signed on any phone with reusable templates.',
              },
              {
                icon: Scale,
                title: 'Legal & Compliance',
                desc: 'NDAs, engagement letters, and settlements with local redaction + Tamper-Proof Sealed execution.',
              },
              {
                icon: Landmark,
                title: 'Accounting, Tax & Finance',
                desc: 'Tax authorizations and advisory contracts without exposing sensitive financial records to cloud crawlers.',
              },
              {
                icon: HeartPulse,
                title: 'Healthcare & Clinics',
                desc: 'Patient intake and consent forms designed for HIPAA Privacy-by-Design with zero plaintext server retention.',
              },
            ].map((ind) => {
              const Icon = ind.icon;
              return (
                <div
                  key={ind.title}
                  className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-white">{ind.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{ind.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-16 border-t border-slate-800/80 bg-slate-900/35">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-white">Frequently Asked Questions</h2>
            <p className="text-sm text-slate-400">
              Everything you need to know about switching to ISA Sign™.
            </p>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4"
                  >
                    <span className="text-sm sm:text-base font-bold text-white">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-emerald-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/70 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Free Ready-to-Sign Contract Templates Gallery (Web Only) */}
      {!isNativeMobile && (
        <section id="templates" className="py-16 border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-xs font-bold mb-3">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Free Ready-to-Sign PDF Templates</span>
                </div>
                <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
                  Start From a Ready-to-Sign Contract Template
                </h2>
                <p className="text-sm text-slate-400 mt-2 max-w-2xl">
                  Generated 100% locally in your browser. Download a clean PDF or open directly in ISA Sign™ to send and seal in under 60 seconds.
                </p>
              </div>
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  placeholder="Search templates (NDA, Lease...)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 mb-6">
              {(['All', 'Legal', 'Business', 'Real Estate', 'HR', 'Sales'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTemplateCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                    templateCategory === cat
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/45 p-5 flex flex-col justify-between transition"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">
                        {tpl.category}
                      </span>
                      <span className="text-[10px] font-bold text-emerald-400">{tpl.badge}</span>
                    </div>
                    <h3 className="text-sm font-extrabold text-white leading-snug mb-2">{tpl.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed mb-4">{tpl.summary}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-800/80">
                    <button
                      type="button"
                      disabled={downloadingTplId === tpl.id}
                      onClick={() => handleDownloadTemplate(tpl, false)}
                      className="flex-1 py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold border border-slate-700 inline-flex items-center justify-center gap-1 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      disabled={downloadingTplId === tpl.id}
                      onClick={() => handleDownloadTemplate(tpl, true)}
                      className="flex-[1.5] py-2 px-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Sign Free</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Enterprise Volume Banner ("Tell us your volume") — Web Only */}
      {!isNativeMobile && (
        <section className="py-10 border-t border-slate-800/80">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="rounded-3xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 p-7 sm:p-10 text-slate-950 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-2xl">
              <div className="max-w-xl space-y-2">
                <div className="text-[11px] font-black uppercase tracking-widest text-emerald-950/80">
                  Enterprise &amp; Regulated Teams
                </div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                  Tell us your volume. We will give you your rate.
                </h2>
                <p className="text-sm font-medium text-slate-800">
                  Schedule a walkthrough for air-gapped Windows &amp; Mac Desktop deployment, custom ISA Sign™ volume, SSO, and compliance review.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEnterpriseModal(true)}
                className="px-6 py-3.5 rounded-2xl bg-slate-950 hover:bg-slate-800 text-white font-extrabold text-sm shadow-xl whitespace-nowrap inline-flex items-center gap-2 transition"
              >
                <span>Request a Demo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Bottom CTA Banner */}
      <section className="py-16 border-t border-slate-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl bg-gradient-to-r from-emerald-950/90 via-slate-900 to-cyan-950/90 border border-emerald-500/30 p-8 sm:p-12 text-center space-y-5 shadow-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>Tamper-Proof Sealed · Zero Plaintext Cloud Storage</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              Ready to Send Your First Document with ISA Sign™?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
              Upload a PDF or Word document, place your signature fields in our full-page studio, and email it to your recipient in under a minute.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={handleRequestISignAccess}
                className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-sm sm:text-base shadow-xl shadow-emerald-500/25 flex items-center space-x-2 transition"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>
                  {!isNativeMobile
                    ? (isWebSignedIn ? 'Open ISA Sign™ Studio' : 'Start 3 Free Docs (No Card)')
                    : (isProUnlocked ? 'Open ISA Sign™ Studio' : `Start ${TRIAL_LABEL}`)}
                </span>
              </button>
              <button
                onClick={onBack}
                className="px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm transition"
              >
                ← Back to ISASecuredPDF
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Live Interactive Demo Modal */}
      <ISASignLiveDemoModal
        isOpen={showLiveDemo}
        onClose={() => setShowLiveDemo(false)}
        onStartFree={handleRequestISignAccess}
      />

      {/* Enterprise Demo / Volume Modal (Same Resend-powered modal as Landing Page) */}
      <EnterpriseDemoModal
        isOpen={showEnterpriseModal}
        onClose={() => setShowEnterpriseModal(false)}
        source="isa_sign_page"
      />

      {/* Web Free 3-Doc 1-Click Email Verification Sign-Up Modal (No Credit Card Required) */}
      <EmailVerifySignUpModal
        isOpen={showSignInModal}
        onClose={() => setShowSignInModal(false)}
        onVerified={(user) => {
          setVerifiedWebUser(user);
          setShowSignInModal(false);
          onLaunchStudio('home');
        }}
        title="Start with 3 Free ISA Sign™ Docs"
        subtitle="Create your free account — we'll send a 1-click confirmation link to your email."
        source="isa_sign_web_starter"
      />
    </div>
  );
};
