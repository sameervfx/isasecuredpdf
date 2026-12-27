import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const distIndexPath = path.join(distDir, 'index.html');

// Keep Electron offline & iOS App Store builds 100% untouched
if (process.env.VITE_ENTERPRISE_OFFLINE === 'true' || process.env.VITE_IOS_APPSTORE === 'true') {
  console.log('[prerender-spa-routes] Skipping web SPA prerender for native/offline build.');
  process.exit(0);
}

if (!fs.existsSync(distIndexPath)) {
  console.error('[prerender-spa-routes] dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(distIndexPath, 'utf8');

const ISA_SIGN_TITLE = 'ISA Sign™ | Privacy-First eSignatures — Zero Plaintext Cloud Storage & Tamper-Proof Sealed';
const ISA_SIGN_DESC =
  'Send legally binding, tamper-proof sealed eSignatures with zero plaintext cloud storage (client-side AES-256-GCM encryption). Start free with 3 web documents—no credit card required. ESIGN, UETA, PIPEDA & eIDAS ready.';
const ISA_SIGN_CANONICAL = 'https://www.isasecuredpdf.com/isa-sign';

const ISA_SIGN_FALLBACK = `<div id="root">
      <main style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;opacity:0;pointer-events:none;">
        <nav aria-label="Primary">
          <a href="/">ISA Secured PDF Editor</a>
          <a href="/isa-sign">ISA Sign</a>
          <a href="/enterprise/">Enterprise Offline Desktop</a>
          <a href="/canadian-docusign-alternative/">Canadian DocuSign Alternative</a>
          <a href="/private-docusign-alternative/">Private DocuSign Alternative</a>
          <a href="/templates/free-nda-template-pdf/">Free Contract Templates</a>
        </nav>
        <h1>ISA Sign™ — Privacy-First eSignatures with Zero Plaintext Cloud Storage</h1>
        <p>Send multi-party signing requests (up to 10 recipients) encrypted client-side with AES-256-GCM before transit so no plaintext contracts sit on cloud servers. Every completed PDF is cryptographically Tamper-Proof Sealed (RFC 5652 / SHA-256) with a Certificate of Completion.</p>
        <h2>Compliance &amp; Security Standards</h2>
        <ul>
          <li>US ESIGN Act &amp; UETA compliant electronic signature workflows</li>
          <li>Canada PIPEDA &amp; Quebec Law 25 aligned data minimization</li>
          <li>EU eIDAS, GDPR &amp; CCPA privacy-by-design architecture</li>
          <li>Independently verifiable Tamper-Proof Seal in Adobe Acrobat or ISA Verify</li>
        </ul>
        <h2>Simple, Transparent Pricing</h2>
        <p>Start free with 3 web ISA Sign documents (no credit card required). Paid Web &amp; Desktop plans include full local PDF editing, permanent redaction, Offline OCR, and ISA Sign starting at $6/mo ($72/yr) or $9/mo ($108/yr unlimited). Regulated teams can deploy our air-gapped <a href="/enterprise/">Enterprise Offline Desktop Suite</a>.</p>
      </main>
    </div>`;

let isaSignHtml = baseHtml;

// Ensure root-relative asset paths (/assets/...) so React boots cleanly on /isa-sign
isaSignHtml = isaSignHtml
  .replace(/src="\.\/assets\//g, 'src="/assets/')
  .replace(/href="\.\/assets\//g, 'href="/assets/');

// Replace primary SEO meta tags for /isa-sign
isaSignHtml = isaSignHtml
  .replace(/<title>[\s\S]*?<\/title>/i, `<title>${ISA_SIGN_TITLE}</title>`)
  .replace(/<meta\s+name="title"\s+content="[^"]*"\s*\/?>/i, `<meta name="title" content="${ISA_SIGN_TITLE}" />`)
  .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${ISA_SIGN_DESC}" />`)
  .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${ISA_SIGN_CANONICAL}" />`)
  .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${ISA_SIGN_CANONICAL}" />`)
  .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${ISA_SIGN_TITLE}" />`)
  .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${ISA_SIGN_DESC}" />`)
  .replace(/<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:url" content="${ISA_SIGN_CANONICAL}" />`)
  .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${ISA_SIGN_TITLE}" />`)
  .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${ISA_SIGN_DESC}" />`);

// Replace root fallback HTML block cleanly
const rootPattern = /<div id="root">[\s\S]*?<\/div>\s*(?=<\/body>|<script)/i;
if (!rootPattern.test(isaSignHtml)) {
  console.error('[prerender-spa-routes] Could not locate <div id="root">...</div> in dist/index.html');
  process.exit(1);
}
isaSignHtml = isaSignHtml.replace(rootPattern, `${ISA_SIGN_FALLBACK}\n`);

const isaSignDir = path.join(distDir, 'isa-sign');
fs.mkdirSync(isaSignDir, { recursive: true });
const outPath = path.join(isaSignDir, 'index.html');
fs.writeFileSync(outPath, isaSignHtml, 'utf8');
console.log(`[prerender-spa-routes] Generated ${outPath} (${isaSignHtml.length} bytes)`);
