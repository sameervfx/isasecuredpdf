/**
 * Vercel Serverless Function: /api/isa-sign/send-completed
 * Automatically emails the completed, Tamper-Proof Sealed PDF (with Certificate of Completion)
 * as an attachment to BOTH the Sender (Party 1) and the Signer (Party 2) via Resend.
 */

interface SendCompletedPayload {
  senderEmail?: string;
  senderName?: string;
  senderCompany?: string;
  recipientEmail?: string;
  recipientName?: string;
  docTitle?: string;
  envelopeId?: string;
  completedUtc?: string;
  postSignSha256?: string;
  pdfBase64?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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
    const body: SendCompletedPayload = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const senderEmail = String(body.senderEmail || '').trim();
    const recipientEmail = String(body.recipientEmail || '').trim();
    const pdfBase64 = String(body.pdfBase64 || '').trim();
    const docTitle = String(body.docTitle || 'Agreement.pdf').trim();
    const senderName = String(body.senderName || 'Sender').trim();
    const senderCompany = String(body.senderCompany || '').trim();
    const recipientName = String(body.recipientName || 'Signer').trim();
    const envelopeId = String(body.envelopeId || '').trim();
    const completedUtc = String(body.completedUtc || new Date().toISOString()).trim();
    const postSignSha256 = String(body.postSignSha256 || '').trim();

    const toList = Array.from(
      new Set([senderEmail, recipientEmail].filter((e) => e && e.includes('@')))
    );

    if (toList.length === 0 || !pdfBase64) {
      res.status(400).json({ sent: false, error: 'Missing recipient emails or sealed PDF data.' });
      return;
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      res.status(200).json({
        sent: false,
        fallback: 'download',
        reason: 'RESEND_API_KEY not configured on server',
      });
      return;
    }

    const fromAddress = process.env.ISA_SIGN_FROM_EMAIL || 'ISA Sign <noreply@sign.isasecuredpdf.com>';
    const baseName = docTitle.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9._ -]/g, '_');
    const filename = `${baseName}_Completed_TamperProof_Sealed.pdf`;
    const orgLine = senderCompany ? `${escapeHtml(senderName)} (${escapeHtml(senderCompany)})` : escapeHtml(senderName);

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><title>Completed: ${escapeHtml(docTitle)}</title></head>
<body style="margin:0;padding:0;background-color:#0b1120;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b1120;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#0f172a;border:1px solid #1e293b;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;background:linear-gradient(135deg,#064e3b 0%,#0f172a 100%);border-bottom:1px solid #1e293b;">
              <div style="font-size:20px;font-weight:800;color:#ffffff;">
                ISA Sign<span style="color:#38bdf8;">™</span>
                <span style="display:inline-block;margin-left:10px;padding:3px 10px;font-size:11px;font-weight:700;color:#34d399;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.4);border-radius:999px;vertical-align:middle;">Completed &amp; Tamper-Proof Sealed</span>
              </div>
              ${senderCompany ? `<div style="font-size:12px;color:#a7f3d0;margin-top:6px;font-weight:600;">Originated by ${escapeHtml(senderCompany)}</div>` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 14px;font-size:15px;color:#f8fafc;">
                All parties have finished signing <strong style="color:#ffffff;">${escapeHtml(docTitle)}</strong>.
              </p>
              <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                Your final <strong>Tamper-Proof Sealed PDF</strong> (including the full Certificate of Completion &amp; Electronic Record Disclosure) is attached to this email for your records.
              </p>
              <div style="margin:0 0 20px;padding:16px;background-color:#020617;border:1px solid #1e293b;border-radius:10px;font-size:12px;line-height:1.7;color:#cbd5e1;">
                <div><strong style="color:#94a3b8;">Document:</strong> ${escapeHtml(docTitle)}</div>
                <div><strong style="color:#94a3b8;">Originator:</strong> ${orgLine}</div>
                <div><strong style="color:#94a3b8;">Signer:</strong> ${escapeHtml(recipientName)} (${escapeHtml(recipientEmail)})</div>
                <div><strong style="color:#94a3b8;">Envelope ID:</strong> <span style="font-family:monospace;color:#38bdf8;">${escapeHtml(envelopeId)}</span></div>
                <div><strong style="color:#94a3b8;">Completed (UTC):</strong> ${escapeHtml(completedUtc)}</div>
                ${postSignSha256 ? `<div style="word-break:break-all;"><strong style="color:#94a3b8;">Tamper-Proof Hash (SHA-256):</strong> <span style="font-family:monospace;font-size:11px;color:#34d399;">${escapeHtml(postSignSha256)}</span></div>` : ''}
              </div>
              <div style="padding-top:16px;border-top:1px solid #1e293b;font-size:11px;line-height:1.6;color:#64748b;">
                <p style="margin:0 0 8px;"><strong>Legal &amp; Verification Notice:</strong> This executed record complies with the U.S. ESIGN Act, UETA, Canadian PIPEDA, and EU eIDAS electronic signature frameworks. Any modification to the attached PDF after signing is immediately flagged by Adobe Acrobat and ISA Verify.</p>
                <p style="margin:0;"><strong>Confidentiality Disclaimer:</strong> This email and its attached document are intended solely for the named parties. If you received this message in error, please delete it and notify the sender immediately. Powered by ISASecuredPDF (Zero Plaintext Server Storage).</p>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const resendPayload: Record<string, any> = {
      from: fromAddress,
      to: toList,
      subject: `Completed & Sealed: ${docTitle}${senderCompany ? ` — ${senderCompany}` : ''}`,
      html,
      text: `All parties have completed signing "${docTitle}".\n\nOriginator: ${senderName}${senderCompany ? ` (${senderCompany})` : ''}\nSigner: ${recipientName} (${recipientEmail})\nEnvelope ID: ${envelopeId}\nCompleted (UTC): ${completedUtc}\n\nThe final Tamper-Proof Sealed PDF with Certificate of Completion is attached to this email.\n\nConfidentiality Disclaimer: Intended solely for the named parties. Powered by ISA Sign (ISASecuredPDF).`,
      attachments: [
        {
          filename,
          content: pdfBase64,
        },
      ],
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
        fallback: 'download',
        reason: data?.message || `Email provider returned ${response.status}`,
      });
      return;
    }

    res.status(200).json({
      sent: true,
      recipients: toList,
      id: data?.id || null,
    });
  } catch (err: any) {
    res.status(200).json({
      sent: false,
      fallback: 'download',
      reason: String(err?.message || err),
    });
  }
}
