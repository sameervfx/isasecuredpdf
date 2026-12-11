import crypto from 'crypto';

/**
 * Vercel Serverless Function: /api/auth/verify-email
 * Real 6-digit OTP email verification using Resend + stateless HMAC-SHA256 challenge token.
 * Zero database required; prevents fake/disposable emails on Web Starter / ISA Sign™ sign-ups.
 */

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com',
  'yopmail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com',
  'dispostable.com', 'fakeinbox.com', 'throwawaymail.com', 'temp-mail.org',
]);

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function signChallenge(email: string, code: string, exp: number, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase()}|${code}|${exp}`)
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
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = String(body.action || '').trim();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const source = String(body.source || 'web_starter').trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }

    const domain = email.split('@')[1] || '';
    if (DISPOSABLE_DOMAINS.has(domain)) {
      res.status(400).json({ ok: false, error: 'Please use a real work or personal email address (disposable emails are not supported).' });
      return;
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    const fromAddress = process.env.ISA_SIGN_FROM_EMAIL || 'ISA Sign <noreply@sign.isasecuredpdf.com>';
    const secret = process.env.ISA_OTP_SECRET || resendApiKey || 'isa-secured-pdf-otp-fallback-secret';

    if (action === 'send_code') {
      if (name.length < 2) {
        res.status(400).json({ ok: false, error: 'Please enter your full name.' });
        return;
      }

      if (!resendApiKey) {
        res.status(503).json({ ok: false, error: 'Email verification service is temporarily unavailable. Please try again shortly.' });
        return;
      }

      const code = String(crypto.randomInt(100000, 999999));
      const exp = Date.now() + 10 * 60 * 1000; // 10 minutes
      const sig = signChallenge(email, code, exp, secret);
      const token = Buffer.from(JSON.stringify({ email, exp, sig })).toString('base64');

      const safeName = escapeHtml(name);
      const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:28px 16px;background:#0b1120;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
  <div style="max-width:480px;margin:0 auto;background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:28px;">
    <div style="font-size:12px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#34d399;margin-bottom:8px;">ISA Sign™ Email Verification</div>
    <h2 style="margin:0 0 12px;color:#ffffff;font-size:20px;">Verify your email address</h2>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#cbd5e1;">Hi ${safeName}, enter this 6-digit verification code to unlock your <strong>3 Free ISA Sign™ Documents</strong> on isasecuredpdf.com:</p>
    <div style="background:#020617;border:1px solid #334155;border-radius:12px;padding:18px;text-align:center;font-size:32px;font-weight:900;letter-spacing:0.28em;color:#34d399;margin-bottom:20px;">${code}</div>
    <p style="margin:0;font-size:12px;color:#94a3b8;">This code expires in 10 minutes. Zero plaintext cloud storage — your PDFs stay private.</p>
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
          subject: `${code} is your ISA Sign™ verification code`,
          html,
          text: `Hi ${name},\n\nYour ISA Sign verification code is: ${code}\n\nThis code expires in 10 minutes.\n\n— ISA Secured PDF (isasecuredpdf.com)`,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        res.status(500).json({ ok: false, error: errData?.message || 'Could not send verification email. Please verify your email address.' });
        return;
      }

      res.status(200).json({ ok: true, token });
      return;
    }

    if (action === 'verify_code') {
      const code = String(body.code || '').replace(/\D/g, '');
      const tokenRaw = String(body.token || '');

      if (code.length !== 6 || !tokenRaw) {
        res.status(400).json({ ok: false, verified: false, error: 'Please enter the 6-digit code sent to your email.' });
        return;
      }

      let parsed: { email: string; exp: number; sig: string };
      try {
        parsed = JSON.parse(Buffer.from(tokenRaw, 'base64').toString('utf8'));
      } catch {
        res.status(400).json({ ok: false, verified: false, error: 'Invalid verification session. Please request a new code.' });
        return;
      }

      if (parsed.email !== email) {
        res.status(400).json({ ok: false, verified: false, error: 'Email mismatch. Please request a new code.' });
        return;
      }
      if (Date.now() > parsed.exp) {
        res.status(400).json({ ok: false, verified: false, error: 'Code expired. Please click Resend Code.' });
        return;
      }

      const expectedSig = signChallenge(email, code, parsed.exp, secret);
      const isMatch =
        expectedSig.length === parsed.sig.length &&
        crypto.timingSafeEqual(Buffer.from(expectedSig), Buffer.from(parsed.sig));

      if (!isMatch) {
        res.status(400).json({ ok: false, verified: false, error: 'Incorrect 6-digit code. Please double-check your email.' });
        return;
      }

      // Notify support@isasecuredpdf.com of the verified lead (non-blocking)
      if (resendApiKey) {
        fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: ['support@isasecuredpdf.com'],
            reply_to: email,
            subject: `New Verified Web Sign-Up: ${name || email}`,
            text: `Verified Web User Sign-Up\n\nName: ${name}\nEmail: ${email}\nSource: ${source}\nVerified At: ${new Date().toISOString()}`,
          }),
        }).catch(() => {});
      }

      res.status(200).json({ ok: true, verified: true });
      return;
    }

    res.status(400).json({ ok: false, error: 'Unknown action.' });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
}
