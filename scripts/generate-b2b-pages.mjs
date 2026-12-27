import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

const ORIGIN = 'https://www.isasecuredpdf.com';

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const SHARED_STYLES = `
    :root { --bg:#020617; --panel:#0f172a; --panel2:#0b1224; --border:rgba(148,163,184,0.18); --text:#f8fafc; --muted:#94a3b8; --emerald:#10b981; --cyan:#22d3ee; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,sans-serif; background:radial-gradient(circle at 20% 0%,rgba(16,185,129,0.12),transparent 42%),radial-gradient(circle at 85% 10%,rgba(34,211,238,0.10),transparent 38%),var(--bg); color:var(--text); line-height:1.6; }
    a { color:inherit; text-decoration:none; }
    .nav { position:sticky; top:0; z-index:40; background:rgba(2,6,23,0.92); backdrop-filter:blur(12px); border-bottom:1px solid var(--border); }
    .nav-inner { max-width:1080px; margin:0 auto; padding:14px 20px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .brand { display:flex; align-items:center; gap:10px; font-weight:800; font-size:16px; letter-spacing:-0.01em; }
    .brand img { width:32px; height:32px; border-radius:8px; }
    .nav-links { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
    .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:11px 18px; border-radius:12px; font-weight:700; font-size:14px; transition:transform .15s,opacity .15s; cursor:pointer; border:none; }
    .btn:hover { transform:translateY(-1px); opacity:.95; }
    .btn-primary { background:linear-gradient(135deg,#10b981,#06b6d4); color:#020617; }
    .btn-secondary { background:rgba(30,41,59,0.85); color:#e2e8f0; border:1px solid var(--border); }
    .btn-sm { padding:8px 14px; font-size:13px; border-radius:10px; }
    .wrap { max-width:1080px; margin:0 auto; padding:48px 20px 72px; }
    .badge { display:inline-block; font-size:11px; font-weight:800; letter-spacing:.08em; color:#34d399; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.35); padding:6px 12px; border-radius:999px; margin-bottom:18px; }
    h1 { font-size:clamp(28px,4.2vw,46px); line-height:1.12; font-weight:900; letter-spacing:-0.025em; margin-bottom:16px; max-width:880px; }
    .sub { font-size:17px; color:var(--muted); max-width:760px; margin-bottom:28px; }
    .cta-row { display:flex; flex-wrap:wrap; gap:12px; margin-bottom:20px; }
    .store-row { display:flex; flex-wrap:wrap; align-items:center; gap:10px; font-size:13px; color:var(--muted); margin-bottom:44px; }
    .pill-link { padding:6px 12px; border-radius:999px; background:rgba(15,23,42,0.9); border:1px solid var(--border); color:#cbd5e1; font-weight:600; font-size:12px; }
    .pill-link:hover { border-color:#34d399; color:#fff; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:16px; margin-bottom:48px; }
    .grid-3 { display:grid; grid-template-columns:repeat(auto-fit,minmax(290px,1fr)); gap:16px; margin-bottom:48px; }
    .card { background:rgba(15,23,42,0.75); border:1px solid var(--border); border-radius:18px; padding:22px; }
    .card h3 { font-size:16px; font-weight:800; margin-bottom:8px; color:#f1f5f9; }
    .card p { font-size:14px; color:var(--muted); }
    .code-chip { display:inline-block; margin-top:10px; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; padding:5px 10px; border-radius:8px; background:#020617; border:1px solid rgba(34,211,238,0.3); color:#67e8f9; }
    .sec-title { font-size:24px; font-weight:800; margin-bottom:16px; letter-spacing:-0.015em; }
    .table-wrap { overflow-x:auto; border:1px solid var(--border); border-radius:16px; background:var(--panel2); margin-bottom:48px; }
    table { width:100%; border-collapse:collapse; font-size:14px; text-align:left; }
    th, td { padding:14px 16px; border-bottom:1px solid var(--border); }
    th { font-size:12px; text-transform:uppercase; letter-spacing:.06em; color:#94a3b8; background:rgba(15,23,42,0.9); }
    td.isa { color:#34d399; font-weight:700; }
    tr:last-child td { border-bottom:none; }
    .faq-list { display:grid; gap:14px; margin-bottom:48px; }
    .faq { background:rgba(15,23,42,0.7); border:1px solid var(--border); border-radius:14px; padding:18px 20px; }
    .faq h3 { font-size:15px; font-weight:800; margin-bottom:6px; color:#e2e8f0; }
    .faq p { font-size:14px; color:var(--muted); }
    .pilot-box { background:linear-gradient(135deg,rgba(15,23,42,0.96),rgba(6,78,59,0.22)); border:1px solid rgba(16,185,129,0.4); border-radius:22px; padding:30px; margin-bottom:48px; }
    .form-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:12px; margin-bottom:12px; }
    .field { width:100%; padding:11px 14px; border-radius:12px; background:#020617; border:1px solid rgba(148,163,184,0.28); color:#f8fafc; font-size:14px; font-family:inherit; }
    .field:focus { outline:none; border-color:#22d3ee; }
    .status-msg { margin-top:12px; font-size:13px; font-weight:700; }
    .footer-cta { background:linear-gradient(135deg,rgba(16,185,129,0.14),rgba(6,182,212,0.12)); border:1px solid rgba(16,185,129,0.35); border-radius:20px; padding:28px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:18px; }
    .footer-meta { margin-top:36px; padding-top:20px; border-top:1px solid var(--border); font-size:12px; color:#64748b; display:flex; flex-wrap:wrap; justify-content:space-between; gap:12px; }
    .related-links { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
    @media (max-width:640px) { .wrap { padding:28px 16px 56px; } .nav-links .hide-sm { display:none; } }
`;

const RELATED_FOOTER_LINKS = [
  { href: '/enterprise/', label: 'Enterprise Offline Desktop' },
  { href: '/isa-sign', label: 'ISA Sign™ eSignatures' },
  { href: '/offline-pdf-redactor/', label: 'Offline PDF Redactor' },
  { href: '/for-pharma-life-sciences/', label: 'Pharma & Life Sciences' },
  { href: '/for-law-firms-legal-redaction/', label: 'Law Firms & Legal Redaction' },
  { href: '/india-dpdp-act-compliance/', label: 'India DPDP Act Compliance' },
  { href: '/for-doctors-hipaa-pdf/', label: 'Healthcare & HIPAA' },
  { href: '/for-film-tv-producers/', label: 'Film, TV & VFX' },
  { href: '/for-founders-ceos/', label: 'Founders & Executives' },
  { href: '/canadian-docusign-alternative/', label: 'Canadian DocuSign Alternative' },
  { href: '/privacy.html', label: 'Privacy Policy' },
];

const PAGES = [
  {
    slug: 'enterprise',
    title: 'Enterprise Offline Desktop PDF Suite & IT Security Packet | ISA Secured PDF',
    description:
      'Deploy the 100% air-gapped Windows & macOS Offline Desktop PDF Editor & Redactor with Microsoft Azure Artifact Signing, Ed25519 offline (.lic) licensing, silent /S IT deployment, and SHA-256 verification.',
    badge: 'ENTERPRISE OFFLINE DESKTOP & IT SECURITY PACKET',
    h1: '100% Air-Gapped Offline Desktop PDF Suite for Regulated Enterprises',
    sub: 'Equip legal, healthcare, life sciences, finance, and defence teams with a zero-telemetry Windows & macOS PDF editor, permanent byte-level redactor, and Offline OCR workstation—verified by Microsoft Azure Artifact Signing and Ed25519 offline license keys.',
    primaryCta: { href: '#request-pilot', label: 'Request Pilot / IT Security Packet →' },
    secondaryCta: { href: '/isa-sign', label: 'Explore ISA Sign™ Private eSignatures' },
    cardsGridClass: 'grid-3',
    cards: [
      {
        title: '100% Air-Gapped Windows & macOS Suite',
        body: 'Runs strictly inside workstation RAM with zero outbound cloud uploads, zero telemetry, and zero browser extension dependencies. Full PDF editing, redaction, form filling, merging, and Offline OCR work completely disconnected from the internet.',
        chip: '0 KB Cloud Egress · Air-Gap Ready',
      },
      {
        title: 'Microsoft Azure Artifact Signing',
        body: 'Windows installers (.exe) are digitally signed via Microsoft Azure Artifact Signing (Trusted Signing), eliminating Windows SmartScreen warnings and validating publisher integrity for enterprise endpoint security controls.',
        chip: 'Authenticode Signed · Verified Publisher',
      },
      {
        title: 'Ed25519 Offline Licensing (.lic)',
        body: 'Seat and site-wide deployments activate using cryptographically signed Ed25519 local license files (.lic). Zero cloud license-server phone-home required—workstations verify entitlement strictly offline.',
        chip: 'Offline Ed25519 Public-Key Verification',
      },
      {
        title: 'Silent /S Enterprise IT Deployment',
        body: 'Package and push across hundreds or thousands of managed endpoints using Microsoft Intune, SCCM / MECM, Group Policy, or Jamf Pro with zero end-user prompts or manual activation steps.',
        chip: 'ISASecuredPDF-Setup.exe /S',
      },
      {
        title: 'SHA-256 Binary Verification',
        body: 'Every enterprise release ships with published SHA-256 checksum manifests so InfoSec teams can verify exact installer integrity prior to staging in internal software repositories.',
        chip: 'certutil -hashfile installer.exe SHA256',
      },
      {
        title: 'Permanent Byte-Level Redaction & Offline OCR',
        body: 'Burn sensitive text and images permanently out of PDF content streams locally (not reversible visual boxes) and run English/French searchable OCR with zero third-party data custody.',
        chip: 'Destructive Redaction + Local OCR',
      },
    ],
    tableTitle: 'Enterprise Deployment Architecture Comparison',
    tableHeaders: ['IT & Security Requirement', 'ISA Secured PDF Enterprise Offline', 'Cloud-Tethered PDF Suites'],
    tableRows: [
      ['Air-Gapped Network Operation', '100% offline — zero outbound connections required', 'Requires periodic cloud login / license check-in'],
      ['Windows Installer Code Signing', 'Microsoft Azure Artifact Signing (Authenticode)', 'Varies; many lightweight tools ship unsigned'],
      ['Offline Seat Licensing', 'Cryptographic Ed25519 .lic files (zero phone-home)', 'Cloud identity / SSO seat sync required'],
      ['Silent Endpoint Rollout', 'Silent /S NSIS flag (Intune / SCCM / Jamf ready)', 'Heavy multi-GB cloud updater daemons'],
      ['Document & Redaction Custody', '0 KB leaves workstation RAM or local storage', 'Cloud sync, auto-backup, or remote OCR services'],
      ['Release Integrity Checksums', 'Published SHA-256 verification per build', 'Auto-updating cloud binaries'],
    ],
    includePilotForm: true,
    faqs: [
      {
        q: 'What is included in the ISA Secured PDF Enterprise IT Security Packet?',
        a: 'The Security Packet includes our air-gap architecture overview, Microsoft Azure Artifact Signing publisher details, Ed25519 offline (.lic) specification, silent /S deployment commands for Intune/SCCM, SHA-256 release hashes, and an evaluation installer for IT sandbox testing.',
      },
      {
        q: 'Does the Enterprise Offline Desktop app ever connect to the internet?',
        a: 'No. The dedicated Enterprise Offline build disables cloud checkout, remote relay hooks, and update pings at compile time. All PDF editing, permanent redaction, encryption, merging, and OCR execute 100% locally.',
      },
      {
        q: 'How does Ed25519 offline (.lic) licensing work across an organization?',
        a: 'We issue an organization-bound cryptographically signed .lic file (single-seat, department, or site-wide). Your IT team deploys the .lic file alongside the silent /S installer so workstations validate the signature locally with zero internet access.',
      },
      {
        q: 'Can we bundle ISA Sign™ private eSignatures alongside the Offline Desktop Suite?',
        a: 'Yes. Regulated teams can deploy the air-gapped Offline Desktop Suite for internal document handling and optionally pair it with ISA Sign™ for client-side AES-256-GCM encrypted external signing.',
      },
    ],
  },
  {
    slug: 'for-pharma-life-sciences',
    title: 'Air-Gapped Offline PDF Editor & Redactor for Pharma & Life Sciences | ISA Secured PDF',
    description:
      'Protect clinical trial IP, IND/NDA regulatory submissions, and batch records with 100% air-gapped offline desktop PDF editing, permanent byte-level redaction, Microsoft-signed installers, and zero cloud data custody.',
    badge: 'PHARMA, BIOTECH & LIFE SCIENCES',
    h1: 'Protect Clinical Trial IP & Regulatory Submissions — 100% Air-Gapped Offline',
    sub: 'Built for pharmaceutical R&D, biotech teams, CROs, and regulatory affairs specialists who must edit, compile, and permanently redact clinical protocols, investigator brochures, and submission dossiers with zero cloud data custody.',
    primaryCta: { href: '/enterprise/', label: 'Request Enterprise Offline Pilot & Security Packet →' },
    secondaryCta: { href: '/', label: 'Try Free Zero-Upload Web Editor' },
    cardsGridClass: 'grid',
    cards: [
      {
        title: 'Zero Cloud Data Custody for Clinical IP',
        body: 'Keep pre-clinical data, formulation dossiers, investigator brochures, and clinical trial protocols strictly inside your local workstation or validated internal network—0 KB ever touches external PDF servers.',
      },
      {
        title: 'Permanent Byte-Level Redaction',
        body: 'Strip confidential compound identifiers, patient trial IDs, and proprietary CMC tables directly out of underlying PDF bytes before regulatory disclosure or partner review.',
      },
      {
        title: 'Microsoft Azure Artifact-Signed Installers',
        body: 'Deploy digitally signed Windows (.exe) and macOS (.dmg) offline desktop builds verified with SHA-256 checksums and Ed25519 offline (.lic) licensing—ready for locked-down lab and corporate IT environments.',
      },
      {
        title: 'Offline Compilation, Forms & Searchable OCR',
        body: 'Merge multi-part submission appendices, fill regulatory PDF forms, and run 100% Offline OCR on scanned lab records locally without exposing sensitive documents to remote cloud OCR APIs.',
      },
    ],
    tableTitle: 'Why Life Sciences IT Teams Prefer Air-Gapped Local Processing',
    tableHeaders: ['Workflow Requirement', 'ISA Secured PDF (Air-Gapped)', 'Cloud PDF Platforms'],
    tableRows: [
      ['Clinical Protocol & Dossier Custody', '0 KB uploaded — stays strictly on workstation', 'Uploaded to vendor cloud storage for processing'],
      ['Redaction Integrity', 'Permanent byte-level removal of underlying data', 'Basic tools often leave selectable text under boxes'],
      ['Offline Lab / Clean-Room Workstation Use', 'Full offline operation + Ed25519 .lic licensing', 'Requires internet login & third-party cloud sync'],
      ['Endpoint Security & IT Packaging', 'Microsoft Azure Artifact Signed + Silent /S + SHA-256', 'Cloud-connected updater agents & telemetry'],
    ],
    faqs: [
      {
        q: 'Does ISA Secured PDF claim formal FDA 21 CFR Part 11 certification?',
        a: 'No—we do not make overstated certification claims. Software vendors cannot unilaterally certify a regulated company’s Part 11 compliance. Instead, ISA Secured PDF eliminates third-party cloud data custody risk by giving pharma and life sciences teams a 100% air-gapped offline desktop PDF editor, permanent byte-level redactor, and digitally signed installer that fits cleanly inside your internal quality and document control processes.',
      },
      {
        q: 'Can regulatory teams permanently redact proprietary CMC or patient trial details before external sharing?',
        a: 'Yes. Redactions execute strictly on-device and strip underlying text and image bytes from the exported PDF rather than merely placing a removable visual rectangle over sensitive data.',
      },
      {
        q: 'How can our IT & InfoSec team evaluate the offline desktop build?',
        a: 'Visit our Enterprise page to request an air-gapped evaluation installer, SHA-256 checksum manifest, Microsoft Azure Artifact Signing details, and Ed25519 offline license specifications.',
      },
    ],
  },
  {
    slug: 'for-law-firms-legal-redaction',
    title: 'Permanent Byte-Level PDF Redaction & Offline Editor for Law Firms | ISA Secured PDF',
    description:
      'Protect attorney-client privilege with permanent byte-level PDF redaction that strips underlying text and metadata from PDF bytes—100% offline with zero cloud uploads.',
    badge: 'LAW FIRMS & LEGAL REDACTION',
    h1: 'Permanent Byte-Level PDF Redaction Built to Protect Attorney-Client Privilege',
    sub: 'Never risk a copy-paste redaction leak in court filings, discovery productions, or M&A data rooms. ISA Secured PDF strips redacted text and metadata directly out of PDF bytes—100% locally with zero cloud uploads.',
    primaryCta: { href: '/enterprise/', label: 'Request Law Firm Offline Desktop Pilot →' },
    secondaryCta: { href: '/offline-pdf-redactor/', label: 'See How Permanent Redaction Works' },
    cardsGridClass: 'grid',
    cards: [
      {
        title: 'True Byte-Level Removal (Not Visual Overlays)',
        body: 'Drawing a black box in a basic viewer leaves the hidden text selectable and copy-pasteable underneath. ISA Secured PDF permanently removes underlying text and pixel data from the exported PDF bytes locally.',
      },
      {
        title: 'Preserves Attorney-Client Privilege',
        body: 'Privileged memos, witness statements, settlement agreements, and sealed exhibits never leave your workstation RAM—eliminating third-party cloud vendor exposure and accidental disclosure risk.',
      },
      {
        title: 'E-Discovery Compilation, Splitting & Offline OCR',
        body: 'Merge exhibit bundles, extract Bates-numbered page ranges, convert scanned court filings into searchable PDFs with 100% Offline OCR, and lock exports with AES-256 encryption.',
      },
      {
        title: 'Predictable Firm-Wide Offline Licensing',
        body: 'Deploy digitally signed Windows & macOS offline desktop apps across attorneys and paralegals via silent /S rollout and Ed25519 (.lic) keys—without Adobe Acrobat Pro per-seat subscription bloat.',
      },
    ],
    tableTitle: 'Legal Redaction & Privilege Comparison',
    tableHeaders: ['Legal Practice Requirement', 'ISA Secured PDF Suite', 'Free Online PDF Tools / Basic Viewers'],
    tableRows: [
      ['Underlying Text After Redaction', 'Permanently stripped from exported PDF bytes', 'Often remains selectable beneath visual black boxes'],
      ['Client File Cloud Uploads', '0 KB uploaded (100% local workstation RAM)', 'Files uploaded to third-party remote servers'],
      ['Scanned Exhibit Searchability', '100% Offline OCR (English & French)', 'Remote cloud OCR servers'],
      ['Client Engagement Letter Signing', 'Optional ISA Sign™ (AES-256-GCM encrypted)', 'Separate $25–$45/mo per-attorney eSign tool'],
    ],
    faqs: [
      {
        q: 'How is byte-level PDF redaction different from drawing a black rectangle?',
        a: 'A visual overlay merely hides text on screen—anyone can select behind the box, copy-paste the confidential content, or inspect the raw PDF stream. ISA Secured PDF permanently burns redactions out of the exported page bytes locally so the redacted information no longer exists in the output file.',
      },
      {
        q: 'Do client filings ever touch external servers when using ISA Secured PDF?',
        a: 'No. Local editing, redaction, merging, splitting, form filling, AES-256 password protection, and Offline OCR all execute strictly inside local device memory with zero server uploads.',
      },
      {
        q: 'Can law firms deploy ISA Secured PDF offline across all paralegal and partner workstations?',
        a: 'Yes. Our Enterprise Offline Desktop Suite ships with Microsoft Azure Artifact-signed Windows installers, macOS bundles, silent /S deployment, SHA-256 verification, and offline Ed25519 (.lic) licensing.',
      },
    ],
  },
  {
    slug: 'india-dpdp-act-compliance',
    title: 'India DPDP Act Ready Offline PDF Editor & PII Redaction Suite | ISA Secured PDF',
    description:
      'Support India DPDP Act & Rules readiness by stopping employees from uploading PAN, Aadhaar, KYC, and payroll PDFs to free online websites—100% on-device editing, AES-256 encryption, and permanent PII masking.',
    badge: 'INDIA DPDP ACT & DATA FIDUCIARY READINESS',
    h1: 'Stop PAN, Aadhaar & KYC PDF Uploads — Built for India DPDP Act Readiness',
    sub: 'Help Indian enterprises, NBFCs, fintechs, CA firms, and HR teams align with India’s Digital Personal Data Protection (DPDP) Act & Rules by keeping every PDF edit, PII redaction, and encryption workflow 100% on-device with zero third-party Data Processor risk.',
    primaryCta: { href: '/enterprise/', label: 'Request Enterprise Offline Deployment →' },
    secondaryCta: { href: '/', label: 'Open Free Zero-Upload Web Editor' },
    cardsGridClass: 'grid',
    cards: [
      {
        title: 'Stop Shadow-IT Uploads of PAN & Aadhaar PDFs',
        body: 'Employees routinely upload customer KYC packets, Aadhaar/PAN copies, bank statements, and salary slips to free online PDF converters. ISA Secured PDF eliminates that leak completely with 100% local processing.',
      },
      {
        title: 'Zero Third-Party Data Processor Risk',
        body: 'Under India’s DPDP framework, Data Fiduciaries remain accountable for Data Processors handling personal data. Because 0 KB of your PDF leaves the employee’s device, ISA Secured PDF never takes custody of customer PII.',
      },
      {
        title: 'Built-In AES-256 Encryption & Permanent PII Masking',
        body: 'Permanently mask Aadhaar numbers, PAN details, phone numbers, and bank account IDs at the byte level before sharing KYC files, and apply AES-256 password protection locally.',
      },
      {
        title: 'Offline Desktop Rollout for Indian Enterprises & CA Firms',
        body: 'Deploy digitally signed Windows & macOS offline builds via silent /S rollout and Ed25519 offline (.lic) keys—ideal for BFSI, healthcare, IT services, BPOs, and chartered accountancy practices.',
      },
    ],
    tableTitle: 'DPDP Act Risk Reduction: On-Device vs. Free Online PDF Sites',
    tableHeaders: ['DPDP Data Governance Factor', 'ISA Secured PDF Suite', 'Free Online PDF Websites'],
    tableRows: [
      ['PAN / Aadhaar / KYC File Uploads', '0 KB uploaded — stays strictly on employee device', 'Uploaded to overseas / third-party cloud servers'],
      ['Third-Party Data Processor Custody', 'Eliminated for all local PDF editing & redaction', 'Creates external Data Processor & retention exposure'],
      ['Permanent PII Masking & Encryption', 'Built-in byte-level redaction + AES-256 encryption', 'Often paywalled or processed on remote servers'],
      ['IT Rollout & Governance', 'Air-gapped signed desktop app + silent /S install', 'Unmonitored browser shadow-IT uploads'],
    ],
    faqs: [
      {
        q: 'How does ISA Secured PDF help organizations prepare for India’s DPDP Act and Rules?',
        a: 'It removes one of the most common enterprise data-leak vectors: staff uploading customer KYC, PAN, Aadhaar, medical, or HR PDFs to third-party online PDF tools. By running editing, permanent PII redaction, compression, merging, and OCR 100% locally on the employee’s device, no third-party PDF server ever receives or stores personal data.',
      },
      {
        q: 'Can HR, finance, and KYC teams permanently mask Aadhaar and PAN numbers before sharing PDFs?',
        a: 'Yes. Permanent redaction strips underlying sensitive characters and pixels from the exported PDF locally so masked identifiers cannot be copied or recovered.',
      },
      {
        q: 'Is an air-gapped Windows desktop version available for BFSI, BPO, and corporate networks in India?',
        a: 'Yes. Our Enterprise Offline Desktop Suite includes Microsoft Azure Artifact-signed Windows installers, silent /S deployment, SHA-256 checksums, and offline Ed25519 (.lic) licensing with zero internet dependency.',
      },
    ],
  },
];

function renderPage(p) {
  const canonicalUrl = `${ORIGIN}/${p.slug}/`;
  const softwareLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'ISA Secured PDF & ISA Sign',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, Windows, macOS, iOS, Android',
    url: canonicalUrl,
    publisher: {
      '@type': 'Organization',
      name: '9476-7449 Quebec Inc.',
      url: `${ORIGIN}/`,
    },
    offers: [
      { '@type': 'Offer', name: 'Starter Free', price: '0', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'Founder Annual (360 ISA Sign Docs/Yr)', price: '72', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'Growth Unlimited Annual', price: '108', priceCurrency: 'USD' },
    ],
  };

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: p.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  const cardsHtml = p.cards
    .map(
      (c) => `
      <div class="card">
        <h3>${esc(c.title)}</h3>
        <p>${esc(c.body)}</p>
        ${c.chip ? `<span class="code-chip">${esc(c.chip)}</span>` : ''}
      </div>`
    )
    .join('');

  const rowsHtml = p.tableRows
    .map(
      (r) => `
          <tr><td>${esc(r[0])}</td><td class="isa">${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`
    )
    .join('');

  const faqsHtml = p.faqs
    .map(
      (f) => `
      <div class="faq"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`
    )
    .join('');

  const pilotFormHtml = p.includePilotForm
    ? `
    <section id="request-pilot" class="pilot-box">
      <span class="badge" style="margin-bottom:12px;">1-CLICK IT EVALUATION &amp; SECURITY REVIEW</span>
      <h2 class="sec-title" style="margin-bottom:8px;">Request Your Enterprise Pilot &amp; IT Security Packet</h2>
      <p style="font-size:14px;color:#cbd5e1;margin-bottom:20px;max-width:740px;">
        Receive an air-gapped Windows (.exe) / macOS (.dmg) evaluation build, SHA-256 verification hashes, Microsoft Azure Artifact Signing details, Ed25519 offline (.lic) documentation, and silent <code>/S</code> rollout commands within 1 business day.
      </p>
      <form id="enterprise-pilot-form">
        <div class="form-grid">
          <input class="field" type="text" name="name" required placeholder="Your Full Name" />
          <input class="field" type="email" name="email" required placeholder="Work Email Address" />
          <input class="field" type="text" name="company" required placeholder="Company / Organization" />
          <select class="field" name="seats">
            <option value="10-50 seats">10–50 Workstations</option>
            <option value="50-250 seats">50–250 Workstations</option>
            <option value="250-1000 seats">250–1,000 Workstations</option>
            <option value="1000+ site-wide">1,000+ Site-Wide License</option>
          </select>
        </div>
        <textarea class="field" name="notes" rows="3" placeholder="Tell us your OS environment (Windows/macOS), air-gap or Intune/SCCM requirements, or request our IT Security Packet..." style="margin-bottom:14px;resize:vertical;"></textarea>
        <div class="cta-row" style="margin-bottom:0;align-items:center;">
          <button type="submit" class="btn btn-primary" id="pilot-submit-btn">Request Pilot &amp; Security Packet →</button>
          <a class="btn btn-secondary" href="mailto:support@isasecuredpdf.com?subject=Enterprise%20Offline%20Pilot%20%26%20IT%20Security%20Packet">Or Email support@isasecuredpdf.com</a>
        </div>
        <div id="pilot-status" class="status-msg" role="status"></div>
      </form>
      <script>
        (function() {
          var form = document.getElementById('enterprise-pilot-form');
          if (!form) return;
          form.addEventListener('submit', function(e) {
            e.preventDefault();
            var btn = document.getElementById('pilot-submit-btn');
            var status = document.getElementById('pilot-status');
            var fd = new FormData(form);
            btn.disabled = true;
            btn.textContent = 'Sending Request...';
            status.textContent = '';
            fetch('/api/enterprise-inquiry', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: fd.get('name'),
                email: fd.get('email'),
                company: fd.get('company'),
                seats: fd.get('seats'),
                notes: fd.get('notes'),
                source: 'enterprise_static_page'
              })
            }).then(function(r) { return r.json().then(function(d) { return { ok: r.ok, d: d }; }); })
              .then(function(res) {
                if (res.ok && res.d && res.d.ok) {
                  status.style.color = '#34d399';
                  status.textContent = 'Request received! Our team will send your IT Security Packet & Pilot details within 1 business day.';
                  form.reset();
                } else {
                  status.style.color = '#fbbf24';
                  status.textContent = (res.d && res.d.error) || 'Could not submit online — please email support@isasecuredpdf.com directly.';
                }
              })
              .catch(function() {
                status.style.color = '#fbbf24';
                status.textContent = 'Network error — please email support@isasecuredpdf.com directly.';
              })
              .finally(function() {
                btn.disabled = false;
                btn.textContent = 'Request Pilot & Security Packet →';
              });
          });
        })();
      </script>
    </section>`
    : '';

  const relatedHtml = RELATED_FOOTER_LINKS.filter((l) => l.href !== `/${p.slug}/`)
    .map((l) => `<a class="pill-link" href="${l.href}">${esc(l.label)}</a>`)
    .join('\n        ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.description)}" />
  <link rel="canonical" href="${canonicalUrl}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.description)}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image" content="${ORIGIN}/app_logo.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(p.description)}" />
  <meta name="twitter:image" content="${ORIGIN}/app_logo.jpg" />
  <link rel="icon" type="image/png" href="/app_logo.png" />
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-N5PQZTXWDZ"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-N5PQZTXWDZ');
  </script>
  <script type="application/ld+json">${JSON.stringify(softwareLd)}</script>
  <script type="application/ld+json">${JSON.stringify(faqLd)}</script>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <header class="nav">
    <div class="nav-inner">
      <a class="brand" href="/">
        <img src="/app_logo.png" alt="ISA Secured PDF" />
        <span>ISA Secured PDF</span>
      </a>
      <div class="nav-links">
        <a class="btn btn-secondary btn-sm hide-sm" href="/">Offline PDF Editor</a>
        <a class="btn btn-secondary btn-sm hide-sm" href="/enterprise/">Enterprise</a>
        <a class="btn btn-primary btn-sm" href="/isa-sign">Launch ISA Sign™ →</a>
      </div>
    </div>
  </header>

  <main class="wrap">
    <span class="badge">${esc(p.badge)}</span>
    <h1>${esc(p.h1)}</h1>
    <p class="sub">${esc(p.sub)}</p>

    <div class="cta-row">
      <a class="btn btn-primary" href="${p.primaryCta.href}">${esc(p.primaryCta.label)}</a>
      <a class="btn btn-secondary" href="${p.secondaryCta.href}">${esc(p.secondaryCta.label)}</a>
    </div>

    <div class="store-row">
      <span>Available across every platform:</span>
      <a class="pill-link" href="/enterprise/">Windows (.exe) &amp; macOS (.dmg) Offline Desktop</a>
      <a class="pill-link" href="https://apps.apple.com/us/app/isa-secured-pdf-editor-scanner/id6808373104" target="_blank" rel="noopener">iPhone &amp; iPad (App Store)</a>
      <a class="pill-link" href="https://play.google.com/store/apps/details?id=com.isasecuredpdf.app" target="_blank" rel="noopener">Android (Google Play)</a>
    </div>

    <section class="${p.cardsGridClass}">${cardsHtml}
    </section>

    <h2 class="sec-title">${esc(p.tableTitle)}</h2>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>${esc(p.tableHeaders[0])}</th>
            <th>${esc(p.tableHeaders[1])}</th>
            <th>${esc(p.tableHeaders[2])}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}
        </tbody>
      </table>
    </div>
${pilotFormHtml}
    <h2 class="sec-title">Frequently Asked Questions</h2>
    <section class="faq-list">${faqsHtml}
    </section>

    <section class="footer-cta">
      <div>
        <h2 style="font-size:20px;font-weight:800;margin-bottom:4px;">Ready to deploy zero-upload PDF editing &amp; private eSignatures?</h2>
        <p style="font-size:14px;color:#cbd5e1;">Test the free on-device web editor immediately or request our Enterprise Offline Desktop Pilot.</p>
      </div>
      <div class="cta-row" style="margin-bottom:0;">
        <a class="btn btn-primary" href="/enterprise/">Enterprise Security Packet →</a>
        <a class="btn btn-secondary" href="/">Open Free Editor</a>
      </div>
    </section>

    <footer class="footer-meta">
      <div>
        <strong>ISA Secured PDF &amp; ISA Sign™</strong> · Operated by 9476-7449 Quebec Inc. · 100% On-Device PDF Processing
        <div class="related-links">
        ${relatedHtml}
        </div>
      </div>
    </footer>
  </main>
</body>
</html>
`;
}

for (const p of PAGES) {
  const dir = path.join(publicDir, p.slug);
  fs.mkdirSync(dir, { recursive: true });
  const outFile = path.join(dir, 'index.html');
  fs.writeFileSync(outFile, renderPage(p), 'utf8');
  console.log(`GENERATED: ${outFile}`);
}
