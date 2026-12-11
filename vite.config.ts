import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isaSignDevRelayPlugin(env: Record<string, string>): Plugin {
  const relayDir = path.resolve(process.cwd(), '.isa-sign-relay');
  return {
    name: 'isa-sign-dev-relay',
    configureServer(server) {
      server.middlewares.use('/api/isa-sign/envelopes', (req, res) => {
        if (!fs.existsSync(relayDir)) {
          fs.mkdirSync(relayDir, { recursive: true });
        }
        if (req.method === 'POST') {
          const url = new URL(req.url || '/', 'http://localhost');
          const isCompleted = url.searchParams.get('completed') === '1';
          const chunks: Buffer[] = [];
          req.on('data', (c: Buffer) => chunks.push(c));
          req.on('end', () => {
            try {
              const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
              const id = String(body?.envelopeId || '').replace(/[^a-zA-Z0-9_-]/g, '');
              if (!id) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Missing envelopeId' }));
                return;
              }
              const suffix = isCompleted ? '.completed.json' : '.json';
              fs.writeFileSync(path.join(relayDir, `${id}${suffix}`), JSON.stringify(body));
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, envelopeId: id }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }
        if (req.method === 'GET') {
          const url = new URL(req.url || '/', 'http://localhost');
          const id = String(url.searchParams.get('id') || '').replace(/[^a-zA-Z0-9_-]/g, '');
          const isCompleted = url.searchParams.get('completed') === '1';
          const suffix = isCompleted ? '.completed.json' : '.json';
          const filePath = path.join(relayDir, `${id}${suffix}`);
          if (!id || !fs.existsSync(filePath)) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Envelope not found' }));
            return;
          }
          res.setHeader('Content-Type', 'application/json');
          res.statusCode = 200;
          res.end(fs.readFileSync(filePath, 'utf8'));
          return;
        }
        res.statusCode = 405;
        res.end();
      });

      server.middlewares.use('/api/isa-sign/client-ip', (req, res) => {
        const xff = req.headers['x-forwarded-for'];
        let ip = 'Local Session';
        if (typeof xff === 'string' && xff.trim()) {
          ip = xff.split(',')[0].trim();
        } else if (req.socket?.remoteAddress) {
          ip = String(req.socket.remoteAddress).replace(/^::ffff:/, '');
        }
        res.setHeader('Content-Type', 'application/json');
        res.statusCode = 200;
        res.end(JSON.stringify({ ip }));
      });

      server.middlewares.use('/api/isa-sign/send-email', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', async () => {
          res.setHeader('Content-Type', 'application/json');
          try {
            const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
            const to = String(body?.to || '').trim();
            const signingUrl = String(body?.signingUrl || '').trim();
            const senderCompany = String(body?.senderCompany || '').trim();
            const senderName = String(body?.senderName || 'ISA Sign User').trim();
            const senderEmail = String(body?.senderEmail || '').trim();
            if (!to || !signingUrl) {
              res.statusCode = 400;
              res.end(JSON.stringify({ sent: false, error: 'Missing recipient email or signingUrl' }));
              return;
            }
            const resendApiKey = env.RESEND_API_KEY || process.env.RESEND_API_KEY;
            if (resendApiKey) {
              const fromAddress =
                env.ISA_SIGN_FROM_EMAIL ||
                process.env.ISA_SIGN_FROM_EMAIL ||
                'ISA Sign <noreply@sign.isasecuredpdf.com>';
              const senderDisplay = senderCompany ? `<strong>${escapeHtml(senderName)}</strong> (${escapeHtml(senderCompany)})` : `<strong>${escapeHtml(senderName)}</strong>`;
              const payload: Record<string, any> = {
                from: fromAddress,
                to: [to],
                subject: body.subject || `Signature Requested: ${body.docTitle || 'Agreement'}${senderCompany ? ` — ${senderCompany}` : ''}`,
                html: `<div style="font-family:sans-serif;background:#0b1120;color:#e2e8f0;padding:24px;border-radius:12px;max-width:580px;"><h2 style="color:#fff;margin:0 0 4px;">ISA Sign™ — Signature Requested</h2>${senderCompany ? `<div style="color:#38bdf8;font-size:13px;font-weight:700;margin-bottom:10px;">${escapeHtml(senderCompany)}</div>` : ''}<p>Hi <strong>${escapeHtml(body.recipientName || 'Signer')}</strong>,</p><p>${senderDisplay} invited you to review and electronically sign <strong>${escapeHtml(body.docTitle || 'Agreement')}</strong>.</p>${body.message ? `<div style="padding:12px;background:#1e293b;border-left:3px solid #38bdf8;border-radius:6px;margin:14px 0;font-size:13px;">${escapeHtml(body.message).replace(/\n/g, '<br/>')}</div>` : ''}<p style="margin:24px 0;"><a href="${escapeHtml(signingUrl)}" style="background:#10b981;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;">Review &amp; Sign Document →</a></p><p style="font-size:12px;color:#94a3b8;word-break:break-all;">Direct link: ${escapeHtml(signingUrl)}</p><hr style="border:none;border-top:1px solid #1e293b;margin:18px 0;"/><p style="font-size:11px;color:#64748b;line-height:1.6;"><strong>Envelope ID:</strong> ${escapeHtml(body.envelopeId || '')}${senderEmail ? ` | <strong>Sender:</strong> ${escapeHtml(senderEmail)}` : ''}<br/><strong>Do Not Share This Email:</strong> This message contains a private, end-to-end encrypted link. Do not forward it.<br/><strong>Legal &amp; Privacy Disclaimer:</strong> Electronic signatures via ISA Sign™ comply with ESIGN, UETA, PIPEDA, and eIDAS. Once signed, a Tamper-Proof Sealed copy will be emailed automatically to all parties. If received in error, please delete and notify the sender.</p></div>`,
                text: `Hi ${body.recipientName || 'Signer'},\n\n${senderName}${senderCompany ? ` (${senderCompany})` : ''} invited you to review and sign "${body.docTitle || 'Agreement'}" via ISA Sign:\n\n${signingUrl}\n\nEnvelope ID: ${body.envelopeId || ''}\n\nDo Not Share: This link is confidential. Legal Notice: Compliant with ESIGN, UETA, PIPEDA & eIDAS.`,
              };
              if (senderEmail && senderEmail.includes('@')) {
                payload.reply_to = senderEmail;
              }
              const r = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${resendApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
              });
              const data = await r.json().catch(() => ({}));
              if (r.ok) {
                res.statusCode = 200;
                res.end(JSON.stringify({ sent: true, provider: 'resend', id: (data as any)?.id || null }));
                return;
              }
              res.statusCode = 200;
              res.end(
                JSON.stringify({
                  sent: false,
                  fallback: 'mailto',
                  reason: (data as any)?.message || `Resend returned ${r.status}`,
                })
              );
              return;
            }
            res.statusCode = 200;
            res.end(
              JSON.stringify({
                sent: false,
                fallback: 'mailto',
                devMode: true,
                reason: 'Add RESEND_API_KEY to .env.local to test live automated emails locally.',
              })
            );
          } catch (err) {
            res.statusCode = 200;
            res.end(JSON.stringify({ sent: false, fallback: 'mailto', reason: String(err) }));
          }
        });
      });

      server.middlewares.use('/api/isa-sign/send-completed', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', async () => {
          res.setHeader('Content-Type', 'application/json');
          try {
            const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
            const senderEmail = String(body?.senderEmail || '').trim();
            const recipientEmail = String(body?.recipientEmail || '').trim();
            const senderName = String(body?.senderName || 'Sender').trim();
            const senderCompany = String(body?.senderCompany || '').trim();
            const recipientName = String(body?.recipientName || 'Signer').trim();
            const docTitle = String(body?.docTitle || 'Agreement.pdf').trim();
            const envelopeId = String(body?.envelopeId || '').trim();
            const completedUtc = String(body?.completedUtc || new Date().toISOString()).trim();
            const postSignSha256 = String(body?.postSignSha256 || '').trim();
            const pdfBase64 = String(body?.pdfBase64 || '').trim();

            const toList = Array.from(new Set([senderEmail, recipientEmail].filter((e) => e && e.includes('@'))));
            if (toList.length === 0 || !pdfBase64) {
              res.statusCode = 400;
              res.end(JSON.stringify({ sent: false, error: 'Missing recipient emails or PDF bytes' }));
              return;
            }
            const resendApiKey = env.RESEND_API_KEY || process.env.RESEND_API_KEY;
            if (!resendApiKey) {
              res.statusCode = 200;
              res.end(JSON.stringify({ sent: false, fallback: 'download', reason: 'RESEND_API_KEY not configured' }));
              return;
            }
            const fromAddress =
              env.ISA_SIGN_FROM_EMAIL ||
              process.env.ISA_SIGN_FROM_EMAIL ||
              'ISA Sign <noreply@sign.isasecuredpdf.com>';
            const baseName = docTitle.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9._ -]/g, '_');
            const filename = `${baseName}_Completed_TamperProof_Sealed.pdf`;
            const payload: Record<string, any> = {
              from: fromAddress,
              to: toList,
              subject: `Completed & Sealed: ${docTitle}${senderCompany ? ` — ${senderCompany}` : ''}`,
              html: `<div style="font-family:sans-serif;background:#0b1120;color:#e2e8f0;padding:24px;border-radius:12px;max-width:600px;"><h2 style="color:#34d399;margin:0 0 6px;">ISA Sign™ — Completed &amp; Tamper-Proof Sealed</h2>${senderCompany ? `<div style="color:#a7f3d0;font-size:13px;font-weight:700;margin-bottom:12px;">Originated by ${senderCompany}</div>` : ''}<p>All parties have finished signing <strong>${docTitle}</strong>. Your final <strong>Tamper-Proof Sealed PDF</strong> (including the Certificate of Completion &amp; Electronic Record Disclosure) is attached.</p><div style="background:#020617;border:1px solid #1e293b;border-radius:8px;padding:14px;font-size:12px;line-height:1.7;"><div><strong>Originator:</strong> ${senderName}${senderCompany ? ` (${senderCompany})` : ''}</div><div><strong>Signer:</strong> ${recipientName} (${recipientEmail})</div><div><strong>Envelope ID:</strong> <span style="font-family:monospace;color:#38bdf8;">${envelopeId}</span></div><div><strong>Completed (UTC):</strong> ${completedUtc}</div>${postSignSha256 ? `<div style="word-break:break-all;"><strong>Tamper-Proof Hash (SHA-256):</strong> <span style="font-family:monospace;color:#34d399;">${postSignSha256}</span></div>` : ''}</div><p style="font-size:11px;color:#64748b;margin-top:16px;line-height:1.6;"><strong>Confidentiality &amp; Legal Disclaimer:</strong> Compliant with U.S. ESIGN Act, UETA, Canadian PIPEDA, and EU eIDAS. Intended solely for the named parties. Powered by ISASecuredPDF.</p></div>`,
              text: `All parties have finished signing "${docTitle}". The Tamper-Proof Sealed PDF with Certificate of Completion is attached.\n\nEnvelope ID: ${envelopeId}\nCompleted (UTC): ${completedUtc}`,
              attachments: [{ filename, content: pdfBase64 }],
            };
            if (senderEmail && senderEmail.includes('@')) {
              payload.reply_to = senderEmail;
            }
            const r = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${resendApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(payload),
            });
            const data = await r.json().catch(() => ({}));
            if (r.ok) {
              res.statusCode = 200;
              res.end(JSON.stringify({ sent: true, recipients: toList, id: (data as any)?.id || null }));
              return;
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ sent: false, fallback: 'download', reason: (data as any)?.message || `Resend returned ${r.status}` }));
          } catch (err) {
            res.statusCode = 200;
            res.end(JSON.stringify({ sent: false, fallback: 'download', reason: String(err) }));
          }
        });
      });
    },
  };
}

function enterpriseOfflineHtmlPlugin(isEnterpriseOffline: boolean): Plugin {
  return {
    name: 'enterprise-offline-html-hardening',
    transformIndexHtml(html) {
      if (!isEnterpriseOffline) return html;
      let cleaned = html;
      // 1. Strip Google Analytics 4 (external script + inline gtag init)
      cleaned = cleaned.replace(/<!--\s*Google Analytics 4[\s\S]*?<\/script>\s*<script>[\s\S]*?G-N5PQZTXWDZ[\s\S]*?<\/script>/gi, '');
      cleaned = cleaned.replace(/<script[^>]*googletagmanager\.com[^>]*><\/script>/gi, '');
      // 2. Strip LemonSqueezy external payment script
      cleaned = cleaned.replace(/<script[^>]*lemonsqueezy\.com[^>]*><\/script>/gi, '');
      // 3. Strip external Google Fonts links (local @fontsource + system fonts used offline)
      cleaned = cleaned.replace(/<link[^>]*fonts\.googleapis\.com[^>]*>/gi, '');
      cleaned = cleaned.replace(/<link[^>]*fonts\.gstatic\.com[^>]*>/gi, '');
      // 4. Inject strict air-gapped Content-Security-Policy meta tag
      const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none';" />`;
      cleaned = cleaned.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    ${cspMeta}`);
      return cleaned;
    },
    closeBundle() {
      if (!isEnterpriseOffline) return;
      // Purge web-only marketing static files from dist/ so zero external font CDN references remain
      const distDir = path.resolve(process.cwd(), 'dist');
      for (const extra of ['global_pricing.html', 'showcase.html', 'video.html', 'unicorn_and_yeti_coloring_page.jpg', 'unicorn_and_yeti_printable.pdf']) {
        const p = path.join(distDir, extra);
        try {
          if (fs.existsSync(p)) fs.unlinkSync(p);
        } catch {}
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isEnterpriseOffline =
    process.env.VITE_ENTERPRISE_OFFLINE === 'true' ||
    env.VITE_ENTERPRISE_OFFLINE === 'true';
  return {
  plugins: [
    react(),
    enterpriseOfflineHtmlPlugin(isEnterpriseOffline),
    ...(!isEnterpriseOffline ? [isaSignDevRelayPlugin(env)] : []),
    {
      name: 'mupdf-browser-stub',
      resolveId(id) {
        if (id === 'node:fs' || id === 'fs' || id === 'module') {
          return `\0virtual:${id}`;
        }
        return null;
      },
      load(id) {
        if (id.startsWith('\0virtual:')) {
          return 'export default {}; export const createRequire = () => () => ({});';
        }
        return null;
      },
    },
  ],
  base: '/',
  server: {
    port: 3005,
    host: '0.0.0.0',
    allowedHosts: true,
    open: false,
  },
  optimizeDeps: {
    include: ['pdf-lib', 'pdfjs-dist', 'mupdf'],
    esbuildOptions: {
      target: 'esnext',
      supported: { 'top-level-await': true },
    },
  },
  esbuild: {
    target: 'esnext',
    supported: { 'top-level-await': true },
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
    commonjsOptions: {
      include: [/mupdf/, /node_modules/],
    },
    rollupOptions: {
      output: {
        chunkFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'mupdf') {
            return 'assets/mupdf.js';
          }
          return 'assets/[name]-[hash].js';
        },
        // Chunk splitting for faster load and stable vendor URLs across deployments
        manualChunks: {
          'mupdf': ['mupdf'],
          'pdfjs': ['pdfjs-dist'],
          'pdflib': ['pdf-lib'],
          'react-core': ['react', 'react-dom'],
        },
      },
    },
  },
  };
});
