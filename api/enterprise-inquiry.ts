/**
 * Vercel Serverless Function: /api/enterprise-inquiry
 * Sends Enterprise / Demo requests directly to support@isasecuredpdf.com via Resend
 * (eliminates browser mailto: popups).
 */

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const company = String(body.company || '').trim();
    const seats = String(body.seats || '10–50 seats').trim();
    const notes = String(body.notes || '').trim();
    const source = String(body.source || 'web_enterprise_modal').trim();

    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid name and work email.' });
      return;
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    const fromAddress = process.env.ISA_SIGN_FROM_EMAIL || 'ISA Sign <noreply@sign.isasecuredpdf.com>';

    if (!resendApiKey) {
      res.status(200).json({ ok: true, sent: false, note: 'Captured locally (Resend key missing).' });
      return;
    }

    const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#0b1120;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
  <div style="max-width:560px;margin:0 auto;background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:26px;">
    <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#34d399;margin-bottom:6px;">New Enterprise / Demo Request</div>
    <h2 style="margin:0 0 16px;color:#ffffff;font-size:20px;">${escapeHtml(company || name)}</h2>
    <table style="width:100%;border-collapse:collapse;font-size:13px;color:#cbd5e1;">
      <tr><td style="padding:6px 0;color:#94a3b8;width:120px;">Name:</td><td style="padding:6px 0;font-weight:700;color:#fff;">${escapeHtml(name)}</td></tr>
      <tr><td style="padding:6px 0;color:#94a3b8;">Work Email:</td><td style="padding:6px 0;font-weight:700;color:#38bdf8;">${escapeHtml(email)}</td></tr>
      <tr><td style="padding:6px 0;color:#94a3b8;">Company:</td><td style="padding:6px 0;font-weight:700;color:#fff;">${escapeHtml(company || 'Not specified')}</td></tr>
      <tr><td style="padding:6px 0;color:#94a3b8;">Seats / Volume:</td><td style="padding:6px 0;font-weight:700;color:#34d399;">${escapeHtml(seats)}</td></tr>
      <tr><td style="padding:6px 0;color:#94a3b8;">Page Source:</td><td style="padding:6px 0;">${escapeHtml(source)}</td></tr>
    </table>
    <div style="margin-top:16px;padding:14px;background:#020617;border:1px solid #1e293b;border-radius:10px;font-size:13px;line-height:1.5;color:#e2e8f0;">
      ${escapeHtml(notes || 'Requested an Enterprise / Volume walkthrough.').replace(/\n/g, '<br/>')}
    </div>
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
        to: ['support@isasecuredpdf.com'],
        reply_to: email,
        subject: `Enterprise Demo Request: ${company || name} (${seats})`,
        html,
        text: `Enterprise Demo Request\n\nName: ${name}\nEmail: ${email}\nCompany: ${company}\nSeats: ${seats}\nSource: ${source}\n\nNotes:\n${notes}`,
      }),
    });

    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      res.status(500).json({ ok: false, error: errData?.message || 'Failed to submit inquiry.' });
      return;
    }

    res.status(200).json({ ok: true, sent: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
}
