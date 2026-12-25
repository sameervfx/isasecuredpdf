import crypto from 'crypto';
import dns from 'dns';

const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gnail.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'iclod.com': 'icloud.com',
};

async function validateMailDomain(domain: string): Promise<{ valid: boolean; error?: string }> {
  const lower = domain.toLowerCase().trim();
  if (COMMON_DOMAIN_TYPOS[lower]) {
    return {
      valid: false,
      error: `Did you mean @${COMMON_DOMAIN_TYPOS[lower]}? Please check your email spelling.`,
    };
  }
  try {
    const records = await Promise.race([
      dns.promises.resolveMx(lower),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    if (records === null) {
      // Timeout — don't block legitimate users on slow DNS
      return { valid: true };
    }
    if (!Array.isArray(records) || records.length === 0) {
      return {
        valid: false,
        error: `The email domain "@${lower}" cannot receive emails. Please enter a real email address.`,
      };
    }
    return { valid: true };
  } catch (err: any) {
    const code = String(err?.code || '');
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') {
      return {
        valid: false,
        error: `The email domain "@${lower}" does not exist. Please check your email address.`,
      };
    }
    return { valid: true };
  }
}

function signOtpPayload(email: string, name: string, code: string, exp: number, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`otp|${email.toLowerCase()}|${name}|${code}|${exp}`)
    .digest('hex');
}

function signSessionToken(email: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`session|${email.toLowerCase().trim()}`)
    .digest('hex');
}

interface StoredUserRecord {
  email: string;
  name: string;
  isPro: boolean;
  plan: string;
  expiresAt: number | null;
  verifiedAt: number;
  lastLoginAt: number;
  updatedAt: number;
}

const memUserStore = new Map<string, StoredUserRecord>();

async function kvGetUser(email: string): Promise<StoredUserRecord | null> {
  const clean = email.toLowerCase().trim();
  const key = `isa_user:${clean}`;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    try {
      const r = await fetch(`${url.replace(/\/$/, '')}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r.ok) {
        const data = await r.json();
        if (typeof data?.result === 'string' && data.result) {
          const parsed = JSON.parse(data.result) as StoredUserRecord;
          memUserStore.set(clean, parsed);
          return parsed;
        }
      }
    } catch {
      // fall through to warm memory
    }
  }
  return memUserStore.get(clean) || null;
}

async function kvSetUser(email: string, record: StoredUserRecord): Promise<boolean> {
  const clean = email.toLowerCase().trim();
  memUserStore.set(clean, record);
  const key = `isa_user:${clean}`;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return false;
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/set/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'text/plain',
      },
      body: JSON.stringify(record),
    });
    return r.ok;
  } catch {
    return false;
  }
}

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
    const geoCountry = String(req.headers['x-vercel-ip-country'] || '').trim();
    const geoRegion = String(req.headers['x-vercel-ip-country-region'] || '').trim();
    const geoCity = decodeURIComponent(String(req.headers['x-vercel-ip-city'] || '').trim());
    const locationStr = [geoCity, geoRegion, geoCountry].filter(Boolean).join(', ') || 'Unknown';

    if (action === 'mobile_send_otp') {
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const source = String(body.source || 'mobile_isa_sign_2free').trim();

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
      const mxCheck = await validateMailDomain(domain);
      if (!mxCheck.valid) {
        res.status(400).json({ ok: false, error: mxCheck.error || 'Invalid email domain.' });
        return;
      }
      if (!resendApiKey) {
        res.status(503).json({ ok: false, error: 'Email verification service is temporarily unavailable.' });
        return;
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const exp = Date.now() + 10 * 60 * 1000; // 10 minutes
      const sig = signOtpPayload(email, name, code, exp, secret);
      const challengeToken = Buffer.from(JSON.stringify({ email, name, exp, sig, source })).toString('base64url');

      const safeName = escapeHtml(name);
      const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:32px 16px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px 28px;text-align:center;">
    <div style="font-size:12px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;color:#059669;margin-bottom:8px;">ISA Sign™ by ISASecuredPDF</div>
    <h1 style="margin:0 0 10px;font-size:22px;font-weight:800;color:#0f172a;">Your Verification Code</h1>
    <p style="margin:0 0 22px;font-size:14px;line-height:1.5;color:#475569;">
      Hi ${safeName}, enter this 6-digit code in the ISA Secured PDF app to activate your <strong>2 Free ISA Sign™ Sends</strong>:
    </p>
    <div style="display:inline-block;background:#f1f5f9;border:2px solid #059669;border-radius:12px;padding:14px 28px;font-size:32px;font-weight:900;letter-spacing:0.25em;color:#0f172a;font-family:monospace;">
      ${code}
    </div>
    <p style="margin:22px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
      This code expires in 10 minutes.<br/>
      Zero plaintext cloud storage — your PDFs stay private on your device.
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
          subject: `${code} is your ISA Sign™ verification code`,
          html,
          text: `Hi ${name},\n\nYour 6-digit ISA Sign verification code is: ${code}\n\nEnter this code in the ISA Secured PDF app to activate your 2 free sends. Expires in 10 minutes.`,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        res.status(500).json({ ok: false, error: errData?.message || 'Could not send verification code.' });
        return;
      }

      res.status(200).json({ ok: true, sent: true, challengeToken, expiresInSeconds: 600 });
      return;
    }

    if (action === 'mobile_verify_otp') {
      const challengeToken = String(body.challengeToken || '').trim();
      const code = String(body.code || '').replace(/\D/g, '').trim();
      if (!challengeToken || code.length !== 6) {
        res.status(400).json({ ok: false, verified: false, error: 'Please enter the 6-digit code from your email.' });
        return;
      }

      let parsed: { email: string; name: string; exp: number; sig: string; source?: string };
      try {
        parsed = JSON.parse(Buffer.from(challengeToken, 'base64url').toString('utf8'));
      } catch {
        res.status(400).json({ ok: false, verified: false, error: 'Invalid verification session. Please request a new code.' });
        return;
      }

      if (!parsed.email || !parsed.name || !parsed.exp || !parsed.sig) {
        res.status(400).json({ ok: false, verified: false, error: 'Incomplete verification session.' });
        return;
      }
      if (Date.now() > parsed.exp) {
        res.status(400).json({ ok: false, verified: false, error: 'Code expired. Tap Resend Code to get a fresh one.' });
        return;
      }

      const expectedSig = signOtpPayload(parsed.email, parsed.name, code, parsed.exp, secret);
      const sigBuf = Buffer.from(parsed.sig, 'utf8');
      const expBuf = Buffer.from(expectedSig, 'utf8');
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(400).json({ ok: false, verified: false, error: 'Incorrect 6-digit code. Please double-check your email.' });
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
              subject: `Verified Mobile ISA Sign User: ${parsed.name} (${geoCountry || 'Global'})`,
              text: `A mobile user verified their email via 6-digit OTP and activated ISA Sign™ (2 Free Sends).\n\nName: ${parsed.name}\nEmail: ${parsed.email} (VERIFIED)\nLocation: ${locationStr}\nSource: ${parsed.source || 'mobile_isa_sign_2free'}\nVerified At: ${new Date().toISOString()}`,
            }),
          });
        } catch {
          // Non-blocking
        }
      }

      res.status(200).json({
        ok: true,
        verified: true,
        name: parsed.name,
        email: parsed.email,
        country: geoCountry || null,
        city: geoCity || null,
      });
      return;
    }

    if (action === 'mobile_register') {
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const source = String(body.source || 'mobile_isa_sign').trim();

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
      const mxCheck = await validateMailDomain(domain);
      if (!mxCheck.valid) {
        res.status(400).json({ ok: false, error: mxCheck.error || 'Invalid email domain.' });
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
              reply_to: email,
              subject: `New Mobile ISA Sign User: ${name} (${geoCountry || 'Global'})`,
              text: `A new mobile user just registered to use ISA Sign™ (2 Free Sends).\n\nName: ${name}\nEmail: ${email}\nLocation: ${locationStr}\nSource: ${source}\nRegistered At: ${new Date().toISOString()}`,
            }),
          });
        } catch {
          // Non-blocking
        }
      }

      res.status(200).json({
        ok: true,
        registered: true,
        name,
        email,
        country: geoCountry || null,
        city: geoCity || null,
      });
      return;
    }

    if (action === 'send_link') {
      const mode = body.mode === 'signin' ? 'signin' : 'signup';
      const email = String(body.email || '').trim().toLowerCase();
      const origin = String(body.origin || 'https://www.isasecuredpdf.com').replace(/\/+$/, '');
      const source = String(body.source || (mode === 'signin' ? 'web_signin' : 'web_starter')).trim();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
        return;
      }

      const existingUser = await kvGetUser(email);
      let name = String(body.name || '').trim();
      if (!name) {
        if (mode === 'signin') {
          name = existingUser?.name || email.split('@')[0] || 'User';
        } else {
          res.status(400).json({ ok: false, error: 'Please enter your full name.' });
          return;
        }
      }
      if (mode === 'signup' && name.length < 2) {
        res.status(400).json({ ok: false, error: 'Please enter your full name.' });
        return;
      }
      const domain = email.split('@')[1] || '';
      if (DISPOSABLE_DOMAINS.has(domain)) {
        res.status(400).json({ ok: false, error: 'Please use a real work or personal email address.' });
        return;
      }
      const mxCheck = await validateMailDomain(domain);
      if (!mxCheck.valid) {
        res.status(400).json({ ok: false, error: mxCheck.error || 'Invalid email domain.' });
        return;
      }
      if (!resendApiKey) {
        res.status(503).json({ ok: false, error: 'Email verification service is temporarily unavailable.' });
        return;
      }

      const exp = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
      const sig = signLinkPayload(email, name, exp, secret);
      const token = Buffer.from(JSON.stringify({ email, name, exp, sig, source, mode })).toString('base64url');
      const verifyUrl = `${origin}/?isa_verify=${encodeURIComponent(token)}`;

      const safeName = escapeHtml(name);
      const safeUrl = escapeHtml(verifyUrl);
      const isSignIn = mode === 'signin';
      const emailHeading = isSignIn ? 'Sign in to ISA Secured PDF' : 'Thank you for signing up!';
      const emailIntro = isSignIn
        ? `Hi ${safeName}, click the button below to sign in to your <strong>ISA Secured PDF &amp; ISA Sign™</strong> account on this device and sync your plan.`
        : `Hi ${safeName}, please click the button below to verify your email address and activate your <strong>3 Free ISA Sign™ Documents</strong>.`;
      const emailBtn = isSignIn ? 'Sign In to My Account' : 'Verify your email';
      const emailSubject = isSignIn ? 'Your 1-Click Sign-In Link — ISA Secured PDF' : 'Verify your email — ISA Sign™';

      const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:32px 16px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:36px 32px;text-align:center;">
    <div style="font-size:13px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;color:#059669;margin-bottom:10px;">ISA Sign™ by ISASecuredPDF</div>
    <h1 style="margin:0 0 12px;font-size:24px;font-weight:800;color:#0f172a;">${emailHeading}</h1>
    <p style="margin:0 0 26px;font-size:14px;line-height:1.6;color:#475569;">
      ${emailIntro}
    </p>
    <a href="${safeUrl}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 36px;border-radius:10px;">
      ${emailBtn}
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
          subject: emailSubject,
          html,
          text: `Hi ${name},\n\nClick the link below to ${isSignIn ? 'sign in to your ISA Secured PDF & ISA Sign account on this device' : 'verify your email address and activate your 3 Free ISA Sign documents'}:\n${verifyUrl}\n\n— ISA Secured PDF (isasecuredpdf.com)`,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        res.status(500).json({ ok: false, error: errData?.message || 'Could not send verification email.' });
        return;
      }

      if (!isSignIn) {
        // Notify support@isasecuredpdf.com on new web sign-ups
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
              text: `A user just filled out the ISA Sign Web Starter sign-up form.\n\nName: ${name}\nEmail: ${email}\nLocation: ${locationStr}\nSource: ${source}\nSubmitted At: ${new Date().toISOString()}\nStatus: Verification link sent (pending click)`,
            }),
          });
        } catch {
          // Non-blocking
        }
      }

      res.status(200).json({ ok: true, sent: true, mode });
      return;
    }

    if (action === 'verify_link') {
      const tokenRaw = String(body.token || '').trim();
      if (!tokenRaw) {
        res.status(400).json({ ok: false, verified: false, error: 'Missing verification token.' });
        return;
      }
      let parsed: { email: string; name: string; exp: number; sig: string; source?: string; mode?: 'signup' | 'signin' };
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
        res.status(400).json({ ok: false, verified: false, error: 'Verification link expired. Please request a new link.' });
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

      const existing = await kvGetUser(parsed.email);
      const isExpiredPro = Boolean(existing?.expiresAt && Date.now() > existing.expiresAt);
      const activePro = Boolean(existing?.isPro && !isExpiredPro);
      const now = Date.now();
      const updatedRecord: StoredUserRecord = {
        email: parsed.email.toLowerCase(),
        name: existing?.name || parsed.name,
        isPro: activePro,
        plan: activePro ? (existing?.plan || 'Pro') : 'free',
        expiresAt: activePro ? (existing?.expiresAt || null) : null,
        verifiedAt: existing?.verifiedAt || now,
        lastLoginAt: now,
        updatedAt: now,
      };
      await kvSetUser(parsed.email, updatedRecord);

      if (resendApiKey && parsed.mode !== 'signin') {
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
              subject: `New Verified Web User: ${updatedRecord.name} (${parsed.email})`,
              text: `Verified 1-Click Email Activation\n\nName: ${updatedRecord.name}\nEmail: ${parsed.email}\nSource: ${parsed.source || 'web'}\nVerified At: ${new Date().toISOString()}`,
            }),
          });
        } catch {
          // Non-blocking
        }
      }

      const sessionToken = signSessionToken(parsed.email, secret);
      res.status(200).json({
        ok: true,
        verified: true,
        mode: parsed.mode || 'signup',
        name: updatedRecord.name,
        email: updatedRecord.email,
        isPro: updatedRecord.isPro,
        plan: updatedRecord.plan,
        expiresAt: updatedRecord.expiresAt,
        sessionToken,
      });
      return;
    }

    if (action === 'sync_pro') {
      const email = String(body.email || '').trim().toLowerCase();
      const sessionToken = String(body.sessionToken || '').trim();
      const plan = String(body.plan || 'Pro').trim();
      const expiresAt = typeof body.expiresAt === 'number' && Number.isFinite(body.expiresAt) ? body.expiresAt : null;

      if (!email || !sessionToken) {
        res.status(400).json({ ok: false, error: 'Missing email or sessionToken.' });
        return;
      }
      const expected = signSessionToken(email, secret);
      const valid =
        expected.length === sessionToken.length &&
        crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sessionToken));
      if (!valid) {
        res.status(403).json({ ok: false, error: 'Invalid session token.' });
        return;
      }
      const existing = await kvGetUser(email);
      const now = Date.now();
      await kvSetUser(email, {
        email,
        name: existing?.name || String(body.name || email.split('@')[0] || 'Pro Member'),
        isPro: true,
        plan,
        expiresAt,
        verifiedAt: existing?.verifiedAt || now,
        lastLoginAt: now,
        updatedAt: now,
      });
      res.status(200).json({ ok: true, synced: true, isPro: true, plan });
      return;
    }

    res.status(400).json({ ok: false, error: 'Unknown action.' });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
}
