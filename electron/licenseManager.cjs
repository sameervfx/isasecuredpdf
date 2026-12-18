const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

// Official 9476-7449 Quebec Inc. Ed25519 Public Key (Verification-Only; Private Key Never Ships)
const ENTERPRISE_LICENSE_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAcXyCduNKg+L0EZiPUwB4DEC1nshH/F9dyz1rh9kFfLQ=
-----END PUBLIC KEY-----`;

let cachedMachineId = null;

function readRawHardwareUuid() {
  try {
    if (process.platform === 'win32') {
      const out = execFileSync(
        'reg',
        ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'],
        { encoding: 'utf8', timeout: 3000, windowsHide: true }
      );
      const match = out.match(/MachineGuid\s+REG_SZ\s+([0-9a-fA-F-]+)/i);
      if (match && match[1]) return `win:${match[1].trim().toLowerCase()}`;
    } else if (process.platform === 'darwin') {
      const out = execFileSync(
        'ioreg',
        ['-rd1', '-c', 'IOPlatformExpertDevice'],
        { encoding: 'utf8', timeout: 3000 }
      );
      const match = out.match(/"IOPlatformUUID"\s*=\s*"([^"]+)"/i);
      if (match && match[1]) return `mac:${match[1].trim().toLowerCase()}`;
    }
  } catch {
    // Safe local fallback below
  }
  const cpuModel = (os.cpus() && os.cpus()[0] && os.cpus()[0].model) || 'cpu';
  return `fallback:${process.platform}:${os.arch()}:${os.hostname()}:${cpuModel}`;
}

function getMachineId() {
  if (cachedMachineId) return cachedMachineId;
  const raw = readRawHardwareUuid();
  const digest = crypto
    .createHash('sha256')
    .update(`ISA_ENTERPRISE_MACHINE_V1::${raw}`)
    .digest('hex')
    .toUpperCase();
  cachedMachineId = `ISA-${digest.slice(0, 4)}-${digest.slice(4, 8)}`;
  return cachedMachineId;
}

function canonicalizePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return JSON.stringify(payload);
  }
  const sorted = {};
  for (const key of Object.keys(payload).sort()) {
    sorted[key] = payload[key];
  }
  return JSON.stringify(sorted);
}

function verifyLicenseContent(rawText, machineId) {
  let parsed;
  try {
    parsed = JSON.parse(String(rawText || '').trim());
  } catch {
    return { valid: false, reason: 'invalid_format', message: 'License file is not valid JSON (.isalic).' };
  }

  if (!parsed || typeof parsed !== 'object' || !parsed.payload || typeof parsed.signature !== 'string') {
    return { valid: false, reason: 'missing_fields', message: 'License file is missing required payload or signature.' };
  }

  const payload = parsed.payload;
  const canonical = canonicalizePayload(payload);

  let sigOk = false;
  try {
    sigOk = crypto.verify(
      null,
      Buffer.from(canonical, 'utf8'),
      ENTERPRISE_LICENSE_PUBLIC_KEY_PEM,
      Buffer.from(parsed.signature, 'base64')
    );
  } catch {
    sigOk = false;
  }

  if (!sigOk) {
    return { valid: false, reason: 'invalid_signature', message: 'Cryptographic signature verification failed. This license file was altered or is not authentic.' };
  }

  // Validate expiry date (YYYY-MM-DD inclusive through end of local day)
  const expiresStr = String(payload.expiresAt || '').trim();
  const dateMatch = expiresStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) {
    return { valid: false, reason: 'invalid_expiry', message: 'License file has an invalid expiration date.' };
  }
  const expYear = Number(dateMatch[1]);
  const expMonth = Number(dateMatch[2]) - 1;
  const expDay = Number(dateMatch[3]);
  const expiryEndMs = new Date(expYear, expMonth, expDay, 23, 59, 59, 999).getTime();
  const nowMs = Date.now();
  const msRemaining = expiryEndMs - nowMs;
  const daysRemaining = Math.ceil(msRemaining / (24 * 60 * 60 * 1000));

  // Optional machine-ID binding (strict seat lock when allowedMachineIds is populated)
  const allowed = Array.isArray(payload.allowedMachineIds)
    ? payload.allowedMachineIds.map((id) => String(id || '').trim().toUpperCase()).filter(Boolean)
    : [];
  const normalizedMachineId = String(machineId || '').trim().toUpperCase();
  if (allowed.length > 0 && !allowed.includes(normalizedMachineId)) {
    return {
      valid: false,
      reason: 'machine_mismatch',
      message: `This license is hardware-locked to specific workstation(s) and does not include this Machine ID (${normalizedMachineId}).`,
      license: payload,
      daysRemaining,
    };
  }

  if (msRemaining < 0) {
    return {
      valid: false,
      reason: 'expired',
      message: `Enterprise license for ${payload.company || 'your organization'} expired on ${expiresStr}. Contact support@isasecuredpdf.com to renew.`,
      license: payload,
      daysRemaining: 0,
    };
  }

  return {
    valid: true,
    reason: 'ok',
    license: {
      licenseId: String(payload.licenseId || ''),
      company: String(payload.company || 'Enterprise Organization'),
      plan: String(payload.plan || 'Enterprise Annual'),
      seats: Number(payload.seats || 1),
      issuedAt: String(payload.issuedAt || ''),
      expiresAt: expiresStr,
      machineLocked: allowed.length > 0,
    },
    daysRemaining,
    expiringSoon: daysRemaining <= 30,
  };
}

function getLicenseSearchPaths(app) {
  const candidates = [];
  if (process.platform === 'win32') {
    candidates.push(path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'ISASecuredPDF', 'license.isalic'));
  } else if (process.platform === 'darwin') {
    candidates.push('/Library/Application Support/ISASecuredPDF/license.isalic');
  }
  try {
    candidates.push(path.join(app.getPath('userData'), 'license.isalic'));
  } catch {}
  try {
    const exeDir = path.dirname(app.getPath('exe'));
    candidates.push(path.join(exeDir, 'license.isalic'));
    if (process.platform === 'darwin' && exeDir.includes('.app/Contents/MacOS')) {
      const appParent = path.resolve(exeDir, '..', '..', '..');
      candidates.push(path.join(appParent, 'license.isalic'));
    }
  } catch {}
  return candidates;
}

function getUserLicensePath(app) {
  return path.join(app.getPath('userData'), 'license.isalic');
}

function getLicenseStatus(app) {
  const machineId = getMachineId();
  const paths = getLicenseSearchPaths(app);
  let lastErrorResult = null;

  for (const licPath of paths) {
    try {
      if (fs.existsSync(licPath)) {
        const raw = fs.readFileSync(licPath, 'utf8');
        const check = verifyLicenseContent(raw, machineId);
        if (check.valid) {
          return {
            ...check,
            machineId,
            sourcePath: licPath,
          };
        }
        lastErrorResult = { ...check, machineId, sourcePath: licPath };
      }
    } catch {
      // Continue checking other candidate locations
    }
  }

  if (lastErrorResult) {
    return lastErrorResult;
  }

  return {
    valid: false,
    reason: 'not_installed',
    message: 'No Enterprise license file (.isalic) detected on this workstation.',
    machineId,
    sourcePath: null,
  };
}

function installLicenseText(app, rawText) {
  const machineId = getMachineId();
  const check = verifyLicenseContent(rawText, machineId);
  if (!check.valid) {
    return { ...check, machineId };
  }
  const destPath = getUserLicensePath(app);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, String(rawText).trim() + '\n', 'utf8');
  return {
    ...check,
    machineId,
    sourcePath: destPath,
  };
}

module.exports = {
  getMachineId,
  canonicalizePayload,
  verifyLicenseContent,
  getLicenseStatus,
  installLicenseText,
  ENTERPRISE_LICENSE_PUBLIC_KEY_PEM,
};
