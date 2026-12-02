/**
 * Vercel Serverless Function: /api/isa-sign/send-email
 * Dispatches branded ISA Sign™ signing invitation emails via Resend REST API
 * when RESEND_API_KEY is configured in Vercel Environment Variables.
 *
 * Zero-Knowledge Note: Only metadata + the signing link are passed to the email provider
 * so the recipient receives their invitation automatically; the encrypted PDF stays on the relay
 * and the decryption key lives only in the URL #fragment.
 */

interface SendEmailPayload {
  to?: string;
  recipientName?: string;
  senderName?: string;
  senderEmail?: string;
  senderCompany?: string;
  docTitle?: string;
  signingUrl?: string;
  envelopeId?: string;
  subject?: string;
  message?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEmailHtml(
  p: Required<Pick<SendEmailPayload, 'recipientName' | 'senderName' | 'docTitle' | 'signingUrl' | 'envelopeId'>> & {
    message: string;
    senderCompany: string;
    senderEmail: string;
  }
): string {
  const safeRecipient = escapeHtml(p.recipientName || 'Signer');
  const safeSender = escapeHtml(p.senderName || 'ISA Sign User');
  const safeCompany = escapeHtml(p.senderCompany || '');
  const safeSenderEmail = escapeHtml(p.senderEmail || '');
  const safeTitle = escapeHtml(p.docTitle || 'Document');
  const safeEnvelope = escapeHtml(p.envelopeId || '');
  const safeUrl = escapeHtml(p.signingUrl);
  const safeMsg = escapeHtml(p.message || 'Please review and sign this document securely via ISA Sign™.').replace(/\n/g, '<br/>');
  const senderDisplay = safeCompany ? `<strong>${safeSender}</strong> (${safeCompany})` : `<strong>${safeSender}</strong>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Signature Requested — ISA Sign™</title>
</head>
<body style="margin:0;padding:0;background-color:#0b1120;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b1120;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#0f172a;border:1px solid #1e293b;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;background:linear-gradient(135deg,#0f172a 0%,#162447 100%);border-bottom:1px solid #1e293b;">
              <div style="font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.02em;">
                ISA Sign<span style="color:#38bdf8;">™</span>
                <span style="display:inline-block;margin-left:10px;padding:3px 10px;font-size:11px;font-weight:700;color:#34d399;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.35);border-radius:999px;vertical-align:middle;">Tamper-Proof Sealed</span>
              </div>
              ${safeCompany ? `<div style="font-size:13px;font-weight:700;color:#38bdf8;margin-top:6px;">${safeCompany}</div>` : ''}
              <div style="font-size:11px;color:#94a3b8;margin-top:4px;">
                Zero-Knowledge eSignature Request · ESIGN · UETA · PIPEDA · eIDAS Compliant
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 14px;font-size:15px;color:#f8fafc;">Hi <strong>${safeRecipient}</strong>,</p>
              <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                ${senderDisplay} has invited you to review and electronically sign <strong style="color:#ffffff;">${safeTitle}</strong>.
              </p>
              <div style="margin:0 0 22px;padding:14px 16px;background-color:#1e293b;border-left:3px solid #38bdf8;border-radius:8px;font-size:13px;line-height:1.6;color:#e2e8f0;">
                ${safeMsg}
              </div>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 22px;">
                <tr>
                  <td align="center" style="border-radius:12px;background:linear-gradient(90deg,#10b981,#0d9488);">
                    <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">
                      Review &amp; Sign Document →
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-size:12px;color:#94a3b8;">
                Or paste this secure link into your browser:
              </p>
              <p style="margin:0 0 20px;padding:10px 12px;background:#020617;border:1px solid #1e293b;border-radius:8px;font-family:monospace;font-size:11px;color:#38bdf8;word-break:break-all;">
                ${safeUrl}
              </p>
              <div style="padding-top:16px;border-top:1px solid #1e293b;font-size:11px;line-height:1.6;color:#64748b;">
                <div style="margin-bottom:6px;"><strong>Envelope ID:</strong> ${safeEnvelope}${safeSenderEmail ? ` &nbsp;|&nbsp; <strong>Sender:</strong> ${safeSenderEmail}` : ''}</div>
                <div style="margin-bottom:6px;"><strong>Do Not Share This Email:</strong> This email contains a private, end-to-end encrypted link to your document. Please do not forward it to others.</div>
                <div><strong>Legal &amp; Privacy Disclaimer:</strong> Electronic signatures executed through ISA Sign™ are legally binding under the U.S. ESIGN Act, UETA, Canadian PIPEDA, and EU eIDAS. Decryption occurs locally in your browser; once signed, a Tamper-Proof Sealed copy will be emailed automatically to all parties. If you received this email in error, please delete it and notify the sender.</div>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body: SendEmailPayload = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const to = String(body.to || '').trim();
    const signingUrl = String(body.signingUrl || '').trim();
    const docTitle = String(body.docTitle || 'Agreement').trim();
    const recipientName = String(body.recipientName || 'Signer').trim();
    const senderName = String(body.senderName || 'ISA Sign User').trim();
    const senderEmail = String(body.senderEmail || '').trim();
    const senderCompany = String(body.senderCompany || '').trim();
    const envelopeId = String(body.envelopeId || '').trim();
    const subject = String(
      body.subject || `Signature Requested: ${docTitle}${senderCompany ? ` — ${senderCompany}` : ''}`
    ).trim();
    const message = String(body.message || `Please review and sign "${docTitle}" via ISA Sign™.`).trim();

    if (!to || !signingUrl) {
      res.status(400).json({ sent: false, error: 'Missing recipient email or signing URL.' });
      return;
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      res.status(200).json({
        sent: false,
        fallback: 'mailto',
        reason: 'RESEND_API_KEY not configured on server',
      });
      return;
    }

    const fromAddress = process.env.ISA_SIGN_FROM_EMAIL || 'ISA Sign <noreply@sign.isasecuredpdf.com>';
    const html = buildEmailHtml({
      recipientName,
      senderName,
      senderCompany,
      senderEmail,
      docTitle,
      signingUrl,
      envelopeId,
      message,
    });

    const resendPayload: Record<string, any> = {
      from: fromAddress,
      to: [to],
      subject,
      html,
      text: `Hi ${recipientName},\n\n${senderName} has invited you to review and sign "${docTitle}" via ISA Sign™.\n\n${message}\n\nReview & Sign:\n${signingUrl}\n\nEnvelope ID: ${envelopeId}`,
    };
    if (senderEmail && senderEmail.includes('@')) {
      resendPayload.reply_to = senderEmail;
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(resendPayload),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      res.status(200).json({
        sent: false,
        fallback: 'mailto',
        reason: data?.message || `Email provider returned ${response.status}`,
      });
      return;
    }

    res.status(200).json({
      sent: true,
      provider: 'resend',
      id: data?.id || null,
    });
  } catch (err: any) {
    res.status(200).json({
      sent: false,
      fallback: 'mailto',
      reason: String(err?.message || err),
    });
  }
}
