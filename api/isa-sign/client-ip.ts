/**
 * Vercel Serverless Function: /api/isa-sign/client-ip
 * Returns the caller's public IP address for legal eSignature audit trail attribution
 * (ESIGN / UETA / PIPEDA / eIDAS Certificate of Completion).
 */
export default function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  const xff = req.headers?.['x-forwarded-for'];
  const realIp = req.headers?.['x-real-ip'];
  let ip = 'Unknown';
  if (typeof xff === 'string' && xff.trim()) {
    ip = xff.split(',')[0].trim();
  } else if (Array.isArray(xff) && xff.length > 0) {
    ip = String(xff[0]).split(',')[0].trim();
  } else if (typeof realIp === 'string' && realIp.trim()) {
    ip = realIp.trim();
  } else if (req.socket?.remoteAddress) {
    ip = String(req.socket.remoteAddress).replace(/^::ffff:/, '');
  }
  res.status(200).json({ ip });
}
