import React, { useState } from 'react';
import { Star, ShieldCheck, CheckCircle2, ExternalLink, MessageSquare, Linkedin, Smartphone, Award, Globe, Users } from 'lucide-react';
import { isIOSPlatform } from '../utils/platform';

interface ReviewsSectionProps {
  isLight: boolean;
  sectionBgClass: string;
  cardBgClass: string;
  cardTitleClass: string;
  cardDescClass: string;
  headingTextClass: string;
}

interface Testimonial {
  name: string;
  role: string;
  source: 'linkedin' | 'playstore' | 'appstore';
  device?: string;
  stars: number;
  highlight: string;
  quote: string;
  verified: boolean;
  avatarBg: string;
  initials: string;
}

const TESTIMONIALS: Testimonial[] = [
  {
    name: 'Hunter Lee Harrington',
    role: 'Verified Store Review',
    device: 'Android 14',
    source: 'playstore',
    stars: 5,
    highlight: 'Community Favorite & Zero Tracking',
    quote: 'we luv ya CIA',
    verified: true,
    avatarBg: 'from-blue-500 to-cyan-600',
    initials: 'HH'
  },
  {
    name: 'Saniya Khalidv',
    role: 'Verified Store Review',
    device: 'Samsung Galaxy M55 5G',
    source: 'playstore',
    stars: 5,
    highlight: 'Very Good and Safe App',
    quote: 'very good and safe app',
    verified: true,
    avatarBg: 'from-emerald-500 to-teal-600',
    initials: 'SK'
  },
  {
    name: 'Abdulwadood AbdulGhafoor',
    role: 'Verified Store Review',
    device: 'Motorola moto g57',
    source: 'playstore',
    stars: 5,
    highlight: 'Good App, Safe App',
    quote: 'good app safe app',
    verified: true,
    avatarBg: 'from-purple-500 to-indigo-600',
    initials: 'AA'
  },
  {
    name: 'Farhan Farooqui',
    role: 'Verified Store Review',
    device: 'Samsung Galaxy A22',
    source: 'playstore',
    stars: 5,
    highlight: 'Reliable On-Device Editing',
    quote: 'good app.',
    verified: true,
    avatarBg: 'from-amber-500 to-yellow-600',
    initials: 'FF'
  },
  {
    name: 'Akhil Pokle',
    role: 'Senior Manager – IT @ DNEG Creative Services',
    source: 'linkedin',
    stars: 5,
    highlight: 'Studio-Grade On-Device Privacy',
    quote: 'Really liked ISA Secure PDF. The privacy-first approach is a big plus, especially keeping sensitive PDFs on-device. Loved the range of features too—editing, signing, scanning, encryption, compression, and form filling, all in one place. Clean and useful product. Great work Sameer!',
    verified: true,
    avatarBg: 'from-blue-600 to-indigo-700',
    initials: 'AP'
  },
  {
    name: 'Hamza Ehtisham',
    role: 'Head Resources, Execution & Competence @ Siemens',
    source: 'linkedin',
    stars: 5,
    highlight: 'Enterprise Usability & Workflow Agility',
    quote: 'The usability is really good. Will be using the same. Thanks Sameer Malik',
    verified: true,
    avatarBg: 'from-teal-600 to-cyan-700',
    initials: 'HE'
  },
  {
    name: 'Adeel Malik',
    role: '6th Generation Perfumer & Formulator',
    device: 'OnePlus 11 5G',
    source: 'playstore',
    stars: 5,
    highlight: 'Safeguarding Generational Trade Secrets',
    quote: 'Safe for our secret attar recipe notes. Our family is making shamama and ruh khas for 6 generations. All my raw material mixing notes and formulas are in PDF—other apps upload files on internet which is risky. This app keeps everything inside my phone only. Very safe.',
    verified: true,
    avatarBg: 'from-amber-500 to-orange-600',
    initials: 'AM'
  },
  {
    name: 'Syed Ala',
    role: 'Verified App User',
    device: 'Redmi Note 10T 5G',
    source: 'playstore',
    stars: 5,
    highlight: 'Modern Technology & Precious Privacy Sector',
    quote: "Nice application, easy to use... Developer already knows about the precious privacy sector, that's why they worked really well on it. Keep growing guys! Perfect example of modern technology and privacy with premium features.",
    verified: true,
    avatarBg: 'from-rose-500 to-pink-600',
    initials: 'SA'
  },
  {
    name: 'Shivam Srivastava',
    role: 'Verified App User',
    device: 'OnePlus Nord2 5G',
    source: 'playstore',
    stars: 5,
    highlight: 'User-Friendly & Clean Interface',
    quote: 'User-friendly app...clean UI',
    verified: true,
    avatarBg: 'from-sky-500 to-indigo-600',
    initials: 'SS'
  },
  {
    name: 'Abdullah Mushtaq',
    role: 'VFX Paint Artist',
    source: 'linkedin',
    stars: 5,
    highlight: 'Zero Server Ingestion for Sensitive Files',
    quote: "It's an amazing tool! I love that it is 100% privacy first and edits documents completely on device without uploading them to servers. It makes handling sensitive files incredibly safe and easy. Great work!",
    verified: true,
    avatarBg: 'from-cyan-600 to-blue-700',
    initials: 'AM'
  },
  {
    name: 'Santosh Mishra',
    role: 'Senior Compositor (15+ Years in VFX)',
    source: 'linkedin',
    stars: 5,
    highlight: 'Exceptional UX with Social Purpose',
    quote: "Really impressive work, Sameer Bhai. It's great to see you transforming a personal need into a meaningful and practical solution, while keeping privacy and social impact at the core. The overall usability and user experience are exceptionally well thought out.",
    verified: true,
    avatarBg: 'from-emerald-600 to-teal-700',
    initials: 'SM'
  },
  {
    name: 'Amol Dani',
    role: 'Senior Customer Experience & Service Operations Leader',
    source: 'linkedin',
    stars: 5,
    highlight: 'Genuinely Useful with True Privacy',
    quote: 'Really impressive, Sameer! Great to see you turning a personal need into something genuinely useful, with privacy and a great cause behind it. 👏',
    verified: true,
    avatarBg: 'from-purple-600 to-indigo-800',
    initials: 'AD'
  },
  {
    name: 'Irtiza Ali',
    role: 'Verified App User',
    device: 'Xiaomi Redmi Note 7 Pro',
    source: 'playstore',
    stars: 5,
    highlight: 'Free, Fast & Easy to Use',
    quote: 'Very good PDF reader. Free and easy to use, love it... 👍 Smooth on-device performance.',
    verified: true,
    avatarBg: 'from-sky-500 to-blue-600',
    initials: 'IA'
  },
  {
    name: 'Abdul Rahman',
    role: 'Filmmaker | VFX Head & Supervisor | Producer',
    source: 'linkedin',
    stars: 5,
    highlight: 'Built for Production Workflows',
    quote: 'Amazing Sameer Malik! The usability and purpose behind this is nothing but praiseworthy. Keep up the great work!',
    verified: true,
    avatarBg: 'from-teal-600 to-emerald-700',
    initials: 'AR'
  },
  {
    name: 'Fuzal Ali',
    role: 'Verified App User',
    device: 'Samsung Galaxy S25 Ultra',
    source: 'playstore',
    stars: 5,
    highlight: 'Clean & Ad-Free Experience',
    quote: 'Good app. Fast, reliable on-device processing and completely ad-free.',
    verified: true,
    avatarBg: 'from-violet-600 to-purple-700',
    initials: 'FA'
  },
  {
    name: 'Mariyam Ehtisham',
    role: 'Verified App Store Review',
    device: 'iOS · Canada (v1.7.5)',
    source: 'appstore',
    stars: 5,
    highlight: 'Ad free pdf editor & scanner',
    quote: 'I was searching for a ad free pdf editor and found this. Clearly mentioned about the free pages. I love the developers transparency and smooth editing tools.',
    verified: true,
    avatarBg: 'from-cyan-500 to-blue-600',
    initials: 'ME'
  },
  {
    name: 'dwivediamit84',
    role: 'Verified App Store Review',
    device: 'iOS · India (v1.7.5)',
    source: 'appstore',
    stars: 5,
    highlight: 'One word fantastic',
    quote: 'The app is extremely user-friendly and convenient, and its security features are truly unmatched.',
    verified: true,
    avatarBg: 'from-indigo-500 to-violet-600',
    initials: 'DA'
  },
  {
    name: 'Thanks and the developer',
    role: 'Verified App Store Review',
    device: 'iOS · India (v1.7.1)',
    source: 'appstore',
    stars: 5,
    highlight: 'Review for app developer',
    quote: 'The app is very nice, thank you developer for making my work so easy and secure',
    verified: true,
    avatarBg: 'from-teal-500 to-emerald-600',
    initials: 'TD'
  }
];

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({
  isLight,
  sectionBgClass,
  cardBgClass,
  cardTitleClass,
  cardDescClass,
  headingTextClass
}) => {
  const [filter, setFilter] = useState<'all' | 'enterprise' | 'playstore'>('all');

  const filteredTestimonials = TESTIMONIALS.filter((item) => {
    if (filter === 'enterprise') return item.source === 'linkedin';
    if (filter === 'playstore') return item.source === 'playstore' || item.source === 'appstore';
    return true;
  });

  return (
    <section id="reviews" className={`scroll-mt-24 py-20 ${sectionBgClass} px-4 lg:px-8 relative overflow-hidden`}>
      {/* Background ambient accents */}
      <div className="absolute top-1/4 left-10 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-wider mb-4 shadow-sm">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span>Official Store Milestone • 100% 5.0 ★ Rating</span>
          </div>
          <h2 className={`text-3xl sm:text-4xl font-extrabold ${headingTextClass} tracking-tight`}>
            100% Five-Star Reviews. Zero Compromises.
          </h2>
          <p className={`mt-3 text-sm sm:text-base ${cardDescClass} leading-relaxed`}>
            From Tier-1 film studio managers safeguarding pre-release scripts to verified smartphone users across Canada, Germany, India, and the United States—users award ISASecuredPDF a flawless 5.0 out of 5.0.
          </p>

          {/* Social Proof Stats Bar */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-3xl mx-auto">
            <div className={`p-4 rounded-2xl ${cardBgClass} border border-amber-500/30 shadow-md flex flex-col items-center justify-center text-center`}>
              <div className="w-full flex items-center justify-center text-amber-400 mb-1.5">
                <Star className="w-4 h-4 fill-amber-400 shrink-0 mr-1.5" />
                <span className="text-xl sm:text-2xl font-black text-white tracking-tight leading-none">5.0 / 5.0</span>
                <span className="w-4 h-4 shrink-0 ml-1.5 opacity-0 pointer-events-none select-none aria-hidden" aria-hidden="true" />
              </div>
              <span className="text-[11px] font-bold text-amber-300">Average Rating</span>
            </div>

            <div className={`p-4 rounded-2xl ${cardBgClass} border border-emerald-500/30 shadow-md flex flex-col items-center justify-center text-center`}>
              <div className="w-full flex items-center justify-center text-emerald-400 mb-1.5">
                <Award className="w-4 h-4 shrink-0 mr-1.5" />
                <span className="text-xl sm:text-2xl font-black text-white tracking-tight leading-none">23 of 23</span>
                <span className="w-4 h-4 shrink-0 ml-1.5 opacity-0 pointer-events-none select-none aria-hidden" aria-hidden="true" />
              </div>
              <span className="text-[11px] font-bold text-emerald-300">100% 5-Star Ratings</span>
            </div>

            <div className={`p-4 rounded-2xl ${cardBgClass} border border-cyan-500/30 shadow-md flex flex-col items-center justify-center text-center`}>
              <div className="w-full flex items-center justify-center text-cyan-400 mb-1.5">
                <Globe className="w-4 h-4 shrink-0 mr-1.5" />
                <span className="text-xl sm:text-2xl font-black text-white tracking-tight leading-none">Countries</span>
                <span className="w-4 h-4 shrink-0 ml-1.5 opacity-0 pointer-events-none select-none aria-hidden" aria-hidden="true" />
              </div>
              <span className="text-[11px] font-bold text-cyan-300">US, CA, Germany & IN</span>
            </div>

            <div className={`p-4 rounded-2xl ${cardBgClass} border border-purple-500/30 shadow-md flex flex-col items-center justify-center text-center`}>
              <div className="w-full flex items-center justify-center text-purple-400 mb-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0 mr-1.5" />
                <span className="text-xl sm:text-2xl font-black text-white tracking-tight leading-none">0.00 KB</span>
                <span className="w-4 h-4 shrink-0 ml-1.5 opacity-0 pointer-events-none select-none aria-hidden" aria-hidden="true" />
              </div>
              <span className="text-[11px] font-bold text-purple-300">Cloud Data Egress</span>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-8">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                filter === 'all'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25'
                  : isLight
                  ? 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>All Community Reviews ({TESTIMONIALS.length})</span>
            </button>

            <button
              onClick={() => setFilter('playstore')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                filter === 'playstore'
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25'
                  : isLight
                  ? 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Verified Store 5.0 ★ Reviews</span>
            </button>

            <button
              onClick={() => setFilter('enterprise')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                filter === 'enterprise'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : isLight
                  ? 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <Linkedin className="w-3.5 h-3.5 text-blue-400" />
              <span>Industry & VFX Leaders</span>
            </button>
          </div>
        </div>

        {/* Testimonials Masonry / Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTestimonials.map((t, idx) => (
            <div
              key={idx}
              className={`${cardBgClass} p-6 rounded-2xl flex flex-col justify-between hover:border-cyan-500/50 hover:shadow-xl transition-all duration-300 group`}
            >
              <div>
                {/* Header: Avatar, Info, Badge */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className={`w-11 h-11 rounded-xl bg-gradient-to-tr ${t.avatarBg} text-white font-extrabold flex items-center justify-center text-sm shadow-md flex-shrink-0`}>
                      {t.initials}
                    </div>
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <span className={`text-sm font-bold ${cardTitleClass}`}>{t.name}</span>
                        {t.verified && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400/20" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 font-medium leading-tight mt-0.5 line-clamp-1">
                        {t.role}
                      </p>
                    </div>
                  </div>

                  {/* Source Icon Badge */}
                  {t.source === 'linkedin' ? (
                    <span className="p-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-lg flex-shrink-0" title="Verified LinkedIn Connection">
                      <Linkedin className="w-4 h-4" />
                    </span>
                  ) : t.source === 'appstore' ? (
                    <span className="p-1.5 bg-sky-500/10 text-sky-400 border border-sky-500/20 rounded-lg flex-shrink-0" title="Verified Apple App Store Review">
                      <Smartphone className="w-4 h-4" />
                    </span>
                  ) : (
                    <span className="p-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg flex-shrink-0" title="Verified Google Play Review">
                      <Smartphone className="w-4 h-4" />
                    </span>
                  )}
                </div>

                {/* Star Rating & Highlight */}
                <div className="flex items-center space-x-1 mb-2">
                  {[...Array(t.stars)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 text-amber-400 fill-amber-400" />
                  ))}
                  <span className="text-[11px] font-bold text-amber-400 ml-1.5">5.0</span>
                </div>

                <div className="text-xs font-bold text-cyan-400 mb-2">
                  "{t.highlight}"
                </div>

                {/* Quote */}
                <p className={`text-xs ${cardDescClass} leading-relaxed italic`}>
                  "{t.quote}"
                </p>
              </div>

              {/* Card Footer: Metadata */}
              <div className="mt-5 pt-3 border-t border-slate-800/40 flex items-center justify-between text-[10px] text-slate-500">
                <span>{t.device ? `Device: ${t.device}` : 'Enterprise Endorsement'}</span>
                <span className="font-semibold text-slate-400">
                  {t.source === 'linkedin'
                    ? 'LinkedIn Verified'
                    : t.source === 'appstore'
                    ? 'App Store 5.0 ★'
                    : isIOSPlatform()
                    ? 'Verified Store Review'
                    : 'Google Play 5.0 ★'}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Proof Strip */}
        <div className="mt-12 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900/90 via-cyan-950/40 to-slate-900/90 border border-cyan-500/30 shadow-xl shadow-cyan-950/20">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 w-full md:w-auto">
              <div className="p-2.5 sm:p-3 bg-cyan-500/10 text-cyan-400 rounded-xl border border-cyan-500/30 shrink-0">
                <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="text-left min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-white tracking-tight">
                    100% Client-Side Privacy Guarantee
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-full font-bold shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    0.00 KB Egress
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Air-gapped local processing: your PDF files never leave your device, with zero remote server data transmission.
                </p>
              </div>
            </div>

            {isIOSPlatform() ? (
              <a
                href="https://apps.apple.com/us/app/isa-secured-pdf-editor-scanner/id6808373104"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full md:w-auto px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/20 transition flex items-center justify-center space-x-2 shrink-0"
              >
                <Star className="w-4 h-4 fill-white" />
                <span>Rate 5.0 ★ on App Store</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <a
                href="https://play.google.com/store/apps/details?id=com.isasecuredpdf.app"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full md:w-auto px-4 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center justify-center space-x-2 shrink-0"
              >
                <Star className="w-4 h-4 fill-slate-950" />
                <span>Read Verified Store Reviews</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
