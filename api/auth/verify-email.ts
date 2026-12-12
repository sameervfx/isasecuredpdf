import crypto from 'crypto';

/**
 * Vercel Serverless Function: /api/auth/verify-email
 * SignNow-style 1-Click "Verify your email" link verification via Resend + stateless HMAC-SHA256 token.
 * Blocks disposable temp email domains and notifies support@isasecuredpdf.com on verified activation.
 */

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com',
  'yopmail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com',
  'dispostable.com', 'fakeinbox.com', 'throwawaymail.com', 'temp-mail.org',
]);

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function signLinkPayload(email: string, name: string, exp: number, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`link|${email.toLowerCase()}|${name}|${exp}`)
    .digest('hex');
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = String(body.action || 'send_link').trim();
    const resendApiKey = process.env.RESEND_API_KEY;
    const fromAddress = process.env.ISA_SIGN_FROM_EMAIL || 'ISA Sign <noreply@sign.isasecuredpdf.com>';
    const secret = process.env.ISA_OTP_SECRET || resendApiKey || 'isa-secured-pdf-verify-fallback-secret';

    if (action === 'send_link') {
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const origin = String(body.origin || 'https://www.isasecuredpdf.com').replace(/\/+$/, '');
      const source = String(body.source || 'web_starter').trim();

      if (name.length < 2) {
        res.status(400).json({ ok: false, error: 'Please enter your full name.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
        return;
      }
      const domain = email.split('@')[1] || '';
      if (DISPOSABLE_DOMAINS.has(domain)) {
        res.status(400).json({ ok: false, error: 'Please use a real work or personal email address.' });
        return;
      }
      if (!resendApiKey) {
        res.status(503).json({ ok: false, error: 'Email verification service is temporarily unavailable.' });
        return;
      }

      const exp = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
      const sig = signLinkPayload(email, name, exp, secret);
      const token = Buffer.from(JSON.stringify({ email, name, exp, sig, source })).toString('base64url');
      const verifyUrl = `${origin}/?isa_verify=${encodeURIComponent(token)}`;

      const safeName = escapeHtml(name);
      const safeUrl = escapeHtml(verifyUrl);
      const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:32px 16px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:36px 32px;text-align:center;">
    <div style="font-size:13px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;color:#059669;margin-bottom:10px;">ISA Sign™ by ISASecuredPDF</div>
    <h1 style="margin:0 0 12px;font-size:24px;font-weight:800;color:#0f172a;">Thank you for signing up!</h1>
    <p style="margin:0 0 26px;font-size:14px;line-height:1.6;color:#475569;">
      Hi ${safeName}, please click the button below to verify your email address and activate your <strong>3 Free ISA Sign™ Documents</strong>.
    </p>
    <a href="${safeUrl}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 36px;border-radius:10px;">
      Verify your email
    </a>
    <p style="margin:24px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
      Zero plaintext cloud storage — your PDFs stay private inside your browser.<br/>
      This link expires in 24 hours.
    </p>
  </div>
</body>
</html>`;

      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [email],
          subject: 'Verify your email — ISA Sign™',
          html,
          text: `Hi ${name},\n\nThank you for signing up with ISA Sign!\n\nClick the link below to verify your email address and activate your 3 Free ISA Sign documents:\n${verifyUrl}\n\n— ISA Secured PDF (isasecuredpdf.com)`,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        res.status(500).json({ ok: false, error: errData?.message || 'Could not send verification email.' });
        return;
      }

      // Immediately notify support@isasecuredpdf.com when a user fills out the sign-up form (never include password)
      try {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: ['support@isasecuredpdf.com'],
            reply_to: email,
            subject: `New Web Sign-Up Lead (Pending Verification): ${name} (${email})`,
            text: `A user just filled out the ISA Sign Web Starter sign-up form.\n\nName: ${name}\nEmail: ${email}\nSource: ${source}\nSubmitted At: ${new Date().toISOString()}\nStatus: Verification link sent (pending click)`,
          }),
        });
      } catch {
        // Non-blocking: user verification email already succeeded
      }

      res.status(200).json({ ok: true, sent: true });
      return;
    }

    if (action === 'verify_link') {
      const tokenRaw = String(body.token || '').trim();
      if (!tokenRaw) {
        res.status(400).json({ ok: false, verified: false, error: 'Missing verification token.' });
        return;
      }
      let parsed: { email: string; name: string; exp: number; sig: string; source?: string };
      try {
        parsed = JSON.parse(Buffer.from(tokenRaw, 'base64url').toString('utf8'));
      } catch {
        res.status(400).json({ ok: false, verified: false, error: 'Invalid verification link.' });
        return;
      }
      if (!parsed.email || !parsed.name || !parsed.exp || !parsed.sig) {
        res.status(400).json({ ok: false, verified: false, error: 'Incomplete verification link.' });
        return;
      }
      if (Date.now() > parsed.exp) {
        res.status(400).json({ ok: false, verified: false, error: 'Verification link expired. Please sign up again.' });
        return;
      }
      const expectedSig = signLinkPayload(parsed.email, parsed.name, parsed.exp, secret);
      const isMatch =
        expectedSig.length === parsed.sig.length &&
        crypto.timingSafeEqual(Buffer.from(expectedSig), Buffer.from(parsed.sig));
      if (!isMatch) {
        res.status(400).json({ ok: false, verified: false, error: 'Invalid verification signature.' });
        return;
      }

      if (resendApiKey) {
        try {
          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromAddress,
              to: ['support@isasecuredpdf.com'],
              reply_to: parsed.email,
              subject: `New Verified Web User: ${parsed.name} (${parsed.email})`,
              text: `Verified 1-Click Email Activation\n\nName: ${parsed.name}\nEmail: ${parsed.email}\nSource: ${parsed.source || 'web'}\nVerified At: ${new Date().toISOString()}`,
            }),
          });
        } catch {
          // Non-blocking
        }
      }

      res.status(200).json({ ok: true, verified: true, name: parsed.name, email: parsed.email });
      return;
    }

    res.status(400).json({ ok: false, error: 'Unknown action.' });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
}
