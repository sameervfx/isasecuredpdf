import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  Globe2,
  HeartPulse,
  HelpCircle,
  Landmark,
  Lock,
  Mail,
  PenTool,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import appLogo from '../assets/app_logo.png';
import type { ISASignStudioTab } from '../components/ISASignStudio';

interface ISASignLandingPageProps {
  onBack: () => void;
  onLaunchStudio: (tab?: ISASignStudioTab) => void;
}

const COMPARISON_ROWS = [
  {
    feature: 'Starting Individual Plan',
    isa: 'Free 1-Month Starter (15 docs) · $14.99/mo Pro (annual) · $19.99/mo monthly · $24.99/seat Business',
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
    a: 'Traditional platforms upload your unencrypted contracts to their cloud servers and charge $45–$49/user/month for standard business features. ISA Sign™ encrypts your document in your browser, keeps the decryption key in the URL fragment so our relay cannot read your files, includes a full local PDF editor and redaction suite, and starts with a completely free 1-month Starter trial (15 documents), then $14.99/mo billed annually ($19.99/mo monthly) or $24.99/seat Business.',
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
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showSealTooltip, setShowSealTooltip] = useState(false);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-cyan-500/30">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-xl border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <button
              onClick={onBack}
              className="flex items-center space-x-2.5 group text-left"
              title="Back to ISA Secured PDF Home"
            >
              <img
                src={appLogo}
                alt="ISA Secured PDF"
                className="w-8 h-8 rounded-xl border border-cyan-500/30 shadow"
              />
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="text-base font-extrabold text-white tracking-tight">
                    ISA Sign<span className="text-cyan-400">™</span>
                  </span>
                  <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Tamper-Proof Sealed
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 block -mt-0.5">
                  by ISASecuredPDF
                </span>
              </div>
            </button>
          </div>

          <nav className="hidden md:flex items-center space-x-6 text-xs font-semibold text-slate-300">
            <a href="#compliance" className="hover:text-cyan-300 transition">Compliance</a>
            <a href="#compare" className="hover:text-cyan-300 transition">Compare</a>
            <a href="#pricing" className="hover:text-cyan-300 transition">Pricing</a>
            <a href="#how-it-works" className="hover:text-cyan-300 transition">How It Works</a>
            <a href="#faq" className="hover:text-cyan-300 transition">FAQ</a>
          </nav>

          <div className="flex items-center space-x-2.5">
            <button
              onClick={onBack}
              className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>PDF Suite</span>
            </button>
            <button
              onClick={() => onLaunchStudio('home')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-extrabold shadow-lg shadow-emerald-500/20 flex items-center space-x-1.5 transition"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Launch ISA Sign™ Free</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section (PandaDoc-inspired Split Conversion Layout) */}
      <section className="relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.14),rgba(14,165,233,0.06)_45%,transparent_75%)]"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-emerald-500/30 text-xs font-bold text-emerald-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>ESIGN · UETA · PIPEDA · eIDAS Compliant eSignatures</span>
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
                onClick={() => onLaunchStudio('home')}
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-sm sm:text-base shadow-xl shadow-emerald-500/25 flex items-center space-x-2 transition"
              >
                <span>Start Signing Free</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onLaunchStudio('verify')}
                className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm flex items-center space-x-2 transition"
              >
                <FileCheck2 className="w-4 h-4 text-cyan-400" />
                <span>Verify a Sealed PDF</span>
              </button>
            </div>

            <p className="text-xs text-slate-400">
              No credit card required · No signer account needed · Works in Chrome, Edge, Safari &amp; Mobile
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

      {/* ISA Sign™ Pricing Section */}
      <section id="pricing" className="py-16 sm:py-20 border-t border-slate-800/80 bg-slate-900/45">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              Transparent USD Pricing
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              Simple Plans — Up to 65% Less Than DocuSign &amp; PandaDoc
            </h2>
            <p className="text-sm sm:text-base text-slate-400">
              Start completely free for a full month with 15 documents. Upgrade anytime for unlimited Tamper-Proof Sealed envelopes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {/* Free Starter */}
            <div className="rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">Free Starter</span>
                  <div className="mt-2 flex items-baseline space-x-1">
                    <span className="text-4xl font-black text-white">$0</span>
                    <span className="text-xs font-semibold text-slate-400">/ first month</span>
                  </div>
                  <p className="text-xs text-emerald-300 font-semibold mt-1">
                    Completely free for 1 month · 15 documents included
                  </p>
                </div>
                <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300">
                  {[
                    'Up to 15 documents free for 1 full month',
                    'Automated signing & completed-PDF emails',
                    'Tamper-Proof Seal + 2-Page Legal Certificate',
                    'ESIGN, UETA, PIPEDA & eIDAS compliant',
                    'Full local PDF Editor & Scanner included',
                  ].map((f) => (
                    <li key={f} className="flex items-start space-x-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                onClick={() => onLaunchStudio('home')}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-sm transition"
              >
                Start Free 1-Month Trial →
              </button>
            </div>

            {/* ISA Sign Pro */}
            <div className="rounded-3xl bg-gradient-to-b from-emerald-950/60 to-slate-900 border-2 border-emerald-500/60 p-6 sm:p-7 flex flex-col justify-between space-y-6 shadow-2xl shadow-emerald-500/10 relative">
              <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow">
                Most Popular · Save 25% Annually
              </span>
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">ISA Sign™ Pro</span>
                  <div className="mt-2 flex items-baseline space-x-1.5">
                    <span className="text-4xl font-black text-white">$14.99</span>
                    <span className="text-xs font-semibold text-slate-300">USD / mo (billed annually)</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Or <strong className="text-white">$19.99 USD / mo</strong> billed monthly
                  </p>
                </div>
                <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
                  {[
                    'Unlimited Tamper-Proof Sealed envelopes',
                    'Custom Company Name on emails & legal certificates',
                    'Reusable multi-page templates & saved signatures',
                    'Automated completed-PDF email to all parties',
                    'Full ISASecuredPDF Pro Suite (Edit, Redact, OCR, Scan)',
                  ].map((f) => (
                    <li key={f} className="flex items-start space-x-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                onClick={() => onLaunchStudio('home')}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-sm shadow-lg transition"
              >
                Get Started with ISA Sign™ Pro →
              </button>
            </div>

            {/* ISA Sign Business */}
            <div className="rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">ISA Sign™ Business</span>
                  <div className="mt-2 flex items-baseline space-x-1">
                    <span className="text-4xl font-black text-white">$24.99</span>
                    <span className="text-xs font-semibold text-slate-400">USD / seat / mo</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Built for brokerages, law firms, clinics &amp; teams
                  </p>
                </div>
                <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300">
                  {[
                    'Everything in ISA Sign™ Pro included',
                    'Shared organization templates & branding',
                    'Multi-seat team management & centralized audit logs',
                    'HIPAA & GDPR Privacy-by-Design zero-plaintext workflow',
                    'Priority onboarding & dedicated support',
                  ].map((f) => (
                    <li key={f} className="flex items-start space-x-2">
                      <Check className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                onClick={() => onLaunchStudio('home')}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm transition"
              >
                Launch Business Workspace →
              </button>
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
                onClick={() => onLaunchStudio('home')}
                className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-sm sm:text-base shadow-xl shadow-emerald-500/25 flex items-center space-x-2 transition"
              >
                <FileText className="w-4 h-4" />
                <span>Launch ISA Sign™ Free</span>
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
    </div>
  );
};
