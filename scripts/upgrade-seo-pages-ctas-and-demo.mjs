import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

const MONITOR_CSS = `
    /* ISA Live Demo Monitor Showcase */
    .demo-monitor-section { margin: 0 0 46px; }
    .demo-monitor-shell { background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%); border: 1px solid rgba(56,189,248,0.32); border-radius: 22px; padding: 12px 12px 14px; box-shadow: 0 24px 60px rgba(0,0,0,0.6), 0 0 40px rgba(16,185,129,0.08); }
    .demo-monitor-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 8px 12px; }
    .demo-monitor-left { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 800; color: #e2e8f0; }
    .demo-dot-live { width: 9px; height: 9px; border-radius: 999px; background: #10b981; box-shadow: 0 0 10px #10b981; display: inline-block; }
    .demo-tabs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .demo-tab { padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; border: 1px solid rgba(148,163,184,0.28); background: rgba(2,6,23,0.7); color: #cbd5e1; cursor: pointer; transition: all .15s; }
    .demo-tab.active { background: linear-gradient(135deg,#10b981,#06b6d4); color: #020617; border-color: transparent; }
    .demo-screen { position: relative; width: 100%; border-radius: 14px; overflow: hidden; background: #020617; border: 1px solid rgba(148,163,184,0.2); aspect-ratio: 16 / 9; }
    .demo-screen video { position: absolute; inset: 0; width: 100%; height: 100%; display: block; object-fit: contain; background: #020617; }
    .demo-screen video:fullscreen, .demo-screen video:-webkit-full-screen { object-fit: contain !important; background: #000 !important; }
    .demo-monitor-stand { width: 130px; height: 14px; margin: 0 auto; background: linear-gradient(180deg,#334155,#1e293b); border-radius: 0 0 10px 10px; }
    .demo-monitor-base { width: 220px; height: 7px; margin: 0 auto; background: #1e293b; border-radius: 999px; border: 1px solid rgba(148,163,184,0.2); }
    .demo-monitor-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 6px 2px; font-size: 12px; color: #94a3b8; }
`;

const MONITOR_HTML = `
    <!-- ISA_LIVE_DEMO_MONITOR_START -->
    <section class="demo-monitor-section" aria-label="Interactive Product Walkthrough Video">
      <div class="demo-monitor-shell">
        <div class="demo-monitor-bar">
          <div class="demo-monitor-left">
            <span class="demo-dot-live"></span>
            <span>Live Product Demo Monitor — Watch ISA Sign™ &amp; Offline PDF Editor in Action</span>
          </div>
          <div class="demo-tabs">
            <button type="button" class="demo-tab active" data-demo-src="/videos/isa-sign-walkthrough-demo.mp4" data-demo-poster="/videos/isa-sign-walkthrough-poster.jpg">ISA Sign™ Video Demo</button>
            <button type="button" class="demo-tab" data-demo-src="/videos/isa-editor-walkthrough-demo.mp4" data-demo-poster="/videos/isa-editor-walkthrough-poster.jpg">PDF Editor Video Demo</button>
          </div>
        </div>
        <div class="demo-screen">
          <video id="isa-seo-demo-video" src="/videos/isa-sign-walkthrough-demo.mp4" poster="/videos/isa-sign-walkthrough-poster.jpg" controls playsinline preload="metadata"></video>
        </div>
        <div class="demo-monitor-actions">
          <span>Click play for guided voiceover &amp; fullscreen controls — zero account needed to watch.</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a class="btn btn-primary btn-sm" href="/isa-sign#signup">Start 3 Free ISA Sign™ Docs →</a>
            <a class="btn btn-secondary btn-sm" href="/?editor=true">Open Offline PDF Editor →</a>
          </div>
        </div>
      </div>
      <div class="demo-monitor-stand"></div>
      <div class="demo-monitor-base"></div>
      <script>
        (function(){
          var v = document.getElementById('isa-seo-demo-video');
          if (!v) return;
          var tabs = document.querySelectorAll('.demo-tab[data-demo-src]');
          tabs.forEach(function(btn){
            btn.addEventListener('click', function(){
              tabs.forEach(function(b){ b.classList.remove('active'); });
              btn.classList.add('active');
              var src = btn.getAttribute('data-demo-src');
              var poster = btn.getAttribute('data-demo-poster') || '';
              if (poster) v.setAttribute('poster', poster); else v.removeAttribute('poster');
              v.src = src;
              v.load();
              v.play().catch(function(){});
            });
          });
        })();
      </script>
    </section>
    <!-- ISA_LIVE_DEMO_MONITOR_END -->`;

function collectStaticSeoPages(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (['assets', 'ocr', 'videos'].includes(entry.name)) continue;
    const sub = path.join(dir, entry.name);
    const idx = path.join(sub, 'index.html');
    if (fs.existsSync(idx)) out.push(idx);
    if (entry.name === 'templates') {
      for (const tplEntry of fs.readdirSync(sub, { withFileTypes: true })) {
        if (!tplEntry.isDirectory()) continue;
        const tplIdx = path.join(sub, tplEntry.name, 'index.html');
        if (fs.existsSync(tplIdx)) out.push(tplIdx);
      }
    }
  }
  return out;
}

const files = collectStaticSeoPages(publicDir);
console.log(`FOUND_STATIC_SEO_PAGES=${files.length}`);

let updatedCount = 0;

for (const file of files) {
  let html = fs.readFileSync(file, 'utf8');
  const orig = html;

  // 1) Replace or inject demo monitor CSS so updates always apply cleanly
  if (html.includes('/* ISA Live Demo Monitor Showcase */')) {
    html = html.replace(/\s*\/\* ISA Live Demo Monitor Showcase \*\/[\s\S]*?(?=\s*<\/style>)/, `\n${MONITOR_CSS}\n  `);
  } else {
    html = html.replace('</style>', `${MONITOR_CSS}\n  </style>`);
  }

  // 2) Replace existing monitor block if re-running, otherwise inject right before the first <section class="grid or <h2 class="sec-title
  if (html.includes('<!-- ISA_LIVE_DEMO_MONITOR_START -->')) {
    html = html.replace(/<!-- ISA_LIVE_DEMO_MONITOR_START -->[\s\S]*?<!-- ISA_LIVE_DEMO_MONITOR_END -->/, MONITOR_HTML.trim());
  } else {
    const gridIdx = html.search(/<section\s+class="grid/i);
    if (gridIdx !== -1) {
      html = html.slice(0, gridIdx) + MONITOR_HTML + '\n\n    ' + html.slice(gridIdx);
    } else {
      const h2Idx = html.search(/<h2\s+class="sec-title"/i);
      if (h2Idx !== -1) {
        html = html.slice(0, h2Idx) + MONITOR_HTML + '\n\n    ' + html.slice(h2Idx);
      }
    }
  }

  // 3) Upgrade CTA links across the page (preserving brand logo href="/" and canonicals!)
  // Any <a> button linking to /isa-sign or https://www.isasecuredpdf.com/isa-sign (without #demo/#signup) -> /isa-sign#signup
  html = html.replace(
    /<a(\s+[^>]*class="[^"]*\bbtn\b[^"]*"[^>]*?)href="(?:https:\/\/www\.isasecuredpdf\.com)?\/isa-sign\/?"/gi,
    '<a$1href="/isa-sign#signup"'
  );
  html = html.replace(
    /<a(\s+[^>]*?)href="(?:https:\/\/www\.isasecuredpdf\.com)?\/isa-sign\/?"([^>]*class="[^"]*\bbtn\b[^"]*")/gi,
    '<a$1href="/isa-sign#signup"$2'
  );

  // Any <a> button (class contains "btn") linking to root "/" or "https://www.isasecuredpdf.com/" -> "/?editor=true"
  html = html.replace(
    /<a(\s+[^>]*class="[^"]*\bbtn\b[^"]*"[^>]*?)href="(?:https:\/\/www\.isasecuredpdf\.com\/|\/)"/gi,
    '<a$1href="/?editor=true"'
  );
  html = html.replace(
    /<a(\s+[^>]*?)href="(?:https:\/\/www\.isasecuredpdf\.com\/|\/)"([^>]*class="[^"]*\bbtn\b[^"]*")/gi,
    '<a$1href="/?editor=true"$2'
  );

  if (html !== orig) {
    fs.writeFileSync(file, html, 'utf8');
    updatedCount++;
  }
}

console.log(`UPDATED_PAGES=${updatedCount} / ${files.length}`);
