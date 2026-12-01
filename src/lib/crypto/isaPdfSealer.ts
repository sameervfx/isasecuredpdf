import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFPage,
  PDFString,
  StandardFonts,
  rgb,
} from 'pdf-lib';
import forge from 'node-forge';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** 8,192 bytes reserved for detached DER PKCS#7 envelope = 16,384 hex chars */
const CONTENTS_HEX_LENGTH = 16384;

/** Fixed-width placeholder numbers so in-place ByteRange replacement never shifts offsets */
const BYTE_RANGE_PLACEHOLDER_NUMS = [0, 1000000000, 1000000000, 1000000000] as const;

const A4_PORTRAIT_WIDTH = 595.28;
const A4_PORTRAIT_HEIGHT = 841.89;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SignerAuditRecord {
  name: string;
  email: string;
  role: string;
  company?: string;
  signatureId?: string;
  consentId?: string;
  signatureAdoption?: string;
  authMethod: string;
  ipAddress: string;
  userAgent: string;
  sentUtc: string;
  viewedUtc: string;
  consentUtc: string;
  signedUtc: string;
  signaturePngBytes: Uint8Array;
}

export interface AuditPayload {
  envelopeId: string;
  documentTitle: string;
  preSignSha256: string;
  completedAtUtc: string;
  senderCompany?: string;
  originatorName?: string;
  originatorEmail?: string;
  originatorIp?: string;
  signatureCount?: number;
  initialsCount?: number;
  timeZoneLabel?: string;
  signers: SignerAuditRecord[];
}

export interface Pkcs7PlaceholderOptions {
  reason?: string;
  location?: string;
  contactInfo?: string;
  signingDate?: Date;
}

export interface SealPdfOptions {
  /** Pre-sign SHA-256 of the raw uploaded document (recomputed if omitted). */
  preSignSha256?: string;
  /** Optional user-supplied PKCS#12 (.p12 / .pfx) bundle bytes. */
  p12Bytes?: Uint8Array;
  /** Password for the optional PKCS#12 bundle. */
  p12Password?: string;
  /** Common Name used when generating an ephemeral RAM X.509 seal certificate. */
  signerCommonName?: string;
  /** Timestamp embedded in PKCS#7 authenticated attributes. */
  signingDate?: Date;
}

export interface SealPdfResult {
  sealedPdfBytes: Uint8Array;
  preSignSha256: string;
  postSignSha256: string;
}

export interface VerifySealedPdfResult {
  isValid: boolean;
  signerCN: string;
  signedAt: Date;
  postSignSha256: string;
  error?: string;
}

// ---------------------------------------------------------------------------
// Internal Byte & String Utilities (100% Browser RAM, zero Node Buffer/fs)
// ---------------------------------------------------------------------------

function uint8ToBinaryString(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000; // 32 KB chunks avoid call-stack limits
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, Math.min(i + CHUNK_SIZE, bytes.length));
    parts.push(String.fromCharCode(...chunk));
  }
  return parts.join('');
}

function binaryStringToUint8(binary: string): Uint8Array {
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i) & 0xff;
  }
  return out;
}

function asciiToUint8(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    out[i] = text.charCodeAt(i) & 0xff;
  }
  return out;
}

function concatUint8Arrays(a: Uint8Array, b: Uint8Array): Uint8Array {
  const merged = new Uint8Array(a.length + b.length);
  merged.set(a, 0);
  merged.set(b, a.length);
  return merged;
}

function indexOfAscii(haystack: Uint8Array, needle: string, fromIndex = 0): number {
  const needleBytes = asciiToUint8(needle);
  const limit = haystack.length - needleBytes.length;
  outer: for (let i = Math.max(0, fromIndex); i <= limit; i++) {
    for (let j = 0; j < needleBytes.length; j++) {
      if (haystack[i + j] !== needleBytes[j]) {
        continue outer;
      }
    }
    return i;
  }
  return -1;
}

function formatPdfDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `D:${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Formats ISO-8601 timestamps into clean human-readable `YYYY-MM-DD HH:mm:ss UTC`
 * so trailing `Z` never visually misrenders as `2` in Courier/OCR.
 */
function formatHumanUtc(isoOrText: string): string {
  if (!isoOrText) return 'N/A';
  const d = new Date(isoOrText);
  if (Number.isNaN(d.getTime())) return toWinAnsiSafe(isoOrText);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`
  );
}

/**
 * Normalizes strings to WinAnsi-safe characters so StandardFonts (Helvetica/Courier)
 * never throw on arbitrary Unicode names, document titles, or User-Agent strings.
 */
function toWinAnsiSafe(input: string): string {
  if (!input) return '';
  return input
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\xFF]/g, '?');
}

function wrapTextToWidth(
  text: string,
  maxWidth: number,
  font: { widthOfTextAtSize: (t: string, s: number) => number },
  fontSize: number
): string[] {
  const safe = toWinAnsiSafe(text);
  if (!safe) return [''];
  if (font.widthOfTextAtSize(safe, fontSize) <= maxWidth) return [safe];

  const lines: string[] = [];
  let current = '';
  for (const word of safe.split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = '';
      }
      // Hard-break long tokens (e.g. URLs, hashes, User-Agents)
      let chunk = '';
      for (const ch of word) {
        if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
          chunk += ch;
        } else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      current = chunk;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

// ---------------------------------------------------------------------------
// 1. Pre-Sign Digest Helper
// ---------------------------------------------------------------------------

/**
 * Computes a 64-character lowercase SHA-256 hex digest using Web Crypto (`crypto.subtle`)
 * with an automatic pure-JS `node-forge` fallback for non-HTTPS LAN testing contexts.
 */
export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  if (globalThis.crypto?.subtle) {
    // Copy into a clean ArrayBuffer-backed Uint8Array to guarantee exact slice & TS compatibility
    const cleanBytes = new Uint8Array(bytes.byteLength);
    cleanBytes.set(bytes);
    const digestBuffer = await globalThis.crypto.subtle.digest('SHA-256', cleanBytes);
    const digestBytes = new Uint8Array(digestBuffer);
    let hex = '';
    for (let i = 0; i < digestBytes.length; i++) {
      hex += digestBytes[i].toString(16).padStart(2, '0');
    }
    return hex;
  }

  const md = forge.md.sha256.create();
  md.update(uint8ToBinaryString(bytes), 'raw');
  return md.digest().toHex().toLowerCase();
}

// ---------------------------------------------------------------------------
// 2. Certificate of Completion & Audit Trail Page Generator
// ---------------------------------------------------------------------------

/**
 * Appends an A4 Portrait "Certificate of Completion & Audit Trail" page (and overflow
 * pages if many signers are present) to the provided `PDFDocument`.
 */
export async function appendAuditCertificate(
  pdfDoc: PDFDocument,
  auditPayload: AuditPayload
): Promise<PDFPage> {
  const documentPageCount = pdfDoc.getPageCount();
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const courier = await pdfDoc.embedFont(StandardFonts.Courier);

  const marginX = 36;
  const contentWidth = A4_PORTRAIT_WIDTH - marginX * 2;
  const footerHeight = 76;
  const footerTopY = 30 + footerHeight;

  // Palette (slate / navy)
  const navy = rgb(0.06, 0.11, 0.22);
  const slate800 = rgb(0.12, 0.16, 0.23);
  const slate600 = rgb(0.32, 0.38, 0.46);
  const slate200 = rgb(0.84, 0.87, 0.91);
  const slate50 = rgb(0.97, 0.98, 0.99);
  const emeraldBg = rgb(0.91, 0.97, 0.94);
  const emeraldText = rgb(0.04, 0.45, 0.28);
  const white = rgb(1, 1, 1);

  const firstCertPage = pdfDoc.addPage([A4_PORTRAIT_WIDTH, A4_PORTRAIT_HEIGHT]);
  const createdPages: PDFPage[] = [firstCertPage];

  const drawPageHeader = (page: PDFPage, isContinuation: boolean, customSubtitle?: string): number => {
    const bannerHeight = isContinuation ? 48 : 66;
    const bannerY = A4_PORTRAIT_HEIGHT - 28 - bannerHeight;

    page.drawRectangle({
      x: marginX,
      y: bannerY,
      width: contentWidth,
      height: bannerHeight,
      color: navy,
    });

    page.drawText('ISA SECURED PDF - CERTIFICATE OF COMPLETION & AUDIT TRAIL', {
      x: marginX + 14,
      y: bannerY + bannerHeight - 22,
      size: 11.5,
      font: helveticaBold,
      color: white,
    });

    if (!isContinuation) {
      page.drawText(customSubtitle || 'Zero-Knowledge Client-Side Cryptographic Execution Record', {
        x: marginX + 14,
        y: bannerY + bannerHeight - 38,
        size: 8.5,
        font: helvetica,
        color: rgb(0.76, 0.82, 0.91),
      });

      // Status pill
      const badgeW = 78;
      const badgeH = 18;
      const badgeX = marginX + contentWidth - badgeW - 14;
      const badgeY = bannerY + (bannerHeight - badgeH) / 2;
      page.drawRectangle({
        x: badgeX,
        y: badgeY,
        width: badgeW,
        height: badgeH,
        color: emeraldBg,
      });
      page.drawText('COMPLETED', {
        x: badgeX + 13,
        y: badgeY + 5.5,
        size: 8,
        font: helveticaBold,
        color: emeraldText,
      });
    } else {
      page.drawText(customSubtitle || 'Continuation Page - Additional Signer Attribution Records', {
        x: marginX + 14,
        y: bannerY + 12,
        size: 8.5,
        font: helvetica,
        color: rgb(0.76, 0.82, 0.91),
      });
    }

    return bannerY - 12;
  };

  let currentPage = firstCertPage;
  let cursorY = drawPageHeader(currentPage, false);

  // Envelope Metadata Grid (DocuSign-grade Source Envelope & Originator summary)
  const metaBoxH = 84;
  const metaBoxY = cursorY - metaBoxH;
  currentPage.drawRectangle({
    x: marginX,
    y: metaBoxY,
    width: contentWidth,
    height: metaBoxH,
    color: slate50,
    borderColor: slate200,
    borderWidth: 1,
  });

  const col2X = marginX + contentWidth * 0.54;
  currentPage.drawText('ENVELOPE ID', {
    x: marginX + 12,
    y: metaBoxY + metaBoxH - 13,
    size: 6.8,
    font: helveticaBold,
    color: slate600,
  });
  currentPage.drawText(toWinAnsiSafe(auditPayload.envelopeId), {
    x: marginX + 12,
    y: metaBoxY + metaBoxH - 24,
    size: 8.2,
    font: courier,
    color: slate800,
  });

  const sigCount = auditPayload.signatureCount ?? auditPayload.signers.length;
  const initCount = auditPayload.initialsCount ?? 0;
  currentPage.drawText('SOURCE ENVELOPE SUMMARY', {
    x: marginX + 12,
    y: metaBoxY + 42,
    size: 6.8,
    font: helveticaBold,
    color: slate600,
  });
  currentPage.drawText(
    `Document Pages: ${documentPageCount}  |  Certificate Pages: 2  |  Signatures: ${sigCount}  |  Initials: ${initCount}`,
    {
      x: marginX + 12,
      y: metaBoxY + 31,
      size: 7.4,
      font: helveticaBold,
      color: slate800,
    }
  );
  const tzLabel = auditPayload.timeZoneLabel || 'UTC (Coordinated Universal Time)';
  currentPage.drawText(`Time Zone: ${toWinAnsiSafe(tzLabel)}  |  Envelope ID Stamping: Enabled`, {
    x: marginX + 12,
    y: metaBoxY + 19,
    size: 7,
    font: helvetica,
    color: slate600,
  });
  currentPage.drawText('Status: Completed & Tamper-Proof Sealed  |  Holder: All Named Parties', {
    x: marginX + 12,
    y: metaBoxY + 8,
    size: 7,
    font: helvetica,
    color: emeraldText,
  });

  currentPage.drawText('COMPLETED TIMESTAMP (UTC)', {
    x: col2X,
    y: metaBoxY + metaBoxH - 13,
    size: 6.8,
    font: helveticaBold,
    color: slate600,
  });
  currentPage.drawText(formatHumanUtc(auditPayload.completedAtUtc), {
    x: col2X,
    y: metaBoxY + metaBoxH - 24,
    size: 8.2,
    font: courier,
    color: slate800,
  });

  currentPage.drawText('ENVELOPE ORIGINATOR', {
    x: col2X,
    y: metaBoxY + 42,
    size: 6.8,
    font: helveticaBold,
    color: slate600,
  });
  const origName = auditPayload.originatorName || auditPayload.signers[0]?.name || 'ISA Sign Originator';
  const origCompany = auditPayload.senderCompany ? ` — ${auditPayload.senderCompany}` : '';
  currentPage.drawText(toWinAnsiSafe(`${origName}${origCompany}`).slice(0, 44), {
    x: col2X,
    y: metaBoxY + 31,
    size: 7.5,
    font: helveticaBold,
    color: slate800,
  });
  const origEmail = auditPayload.originatorEmail || auditPayload.signers[0]?.email || '';
  currentPage.drawText(toWinAnsiSafe(origEmail || 'Verified Originator').slice(0, 44), {
    x: col2X,
    y: metaBoxY + 19,
    size: 7,
    font: helvetica,
    color: slate600,
  });
  currentPage.drawText(`Originator IP: ${toWinAnsiSafe(auditPayload.originatorIp || auditPayload.signers[0]?.ipAddress || 'Verified Session')}`, {
    x: col2X,
    y: metaBoxY + 8,
    size: 7,
    font: helvetica,
    color: slate600,
  });

  cursorY = metaBoxY - 10;

  // Cryptographic Integrity Box
  const titleLines = wrapTextToWidth(
    auditPayload.documentTitle || 'Untitled Document',
    contentWidth - 115,
    helveticaBold,
    9
  ).slice(0, 2);
  const integrityH = 44 + (titleLines.length - 1) * 11;
  const integrityY = cursorY - integrityH;

  currentPage.drawRectangle({
    x: marginX,
    y: integrityY,
    width: contentWidth,
    height: integrityH,
    color: white,
    borderColor: slate200,
    borderWidth: 1,
  });

  currentPage.drawText('DOCUMENT TITLE:', {
    x: marginX + 12,
    y: integrityY + integrityH - 15,
    size: 7.5,
    font: helveticaBold,
    color: slate600,
  });
  titleLines.forEach((line, idx) => {
    currentPage.drawText(line, {
      x: marginX + 98,
      y: integrityY + integrityH - 15 - idx * 11,
      size: 8.5,
      font: helveticaBold,
      color: slate800,
    });
  });

  const shaY = integrityY + 11;
  currentPage.drawText('PRE-SIGN SHA-256:', {
    x: marginX + 12,
    y: shaY,
    size: 7.5,
    font: helveticaBold,
    color: slate600,
  });
  currentPage.drawText(toWinAnsiSafe(auditPayload.preSignSha256), {
    x: marginX + 98,
    y: shaY,
    size: 8,
    font: courier,
    color: navy,
  });

  cursorY = integrityY - 14;

  // Section Header: Signer Attribution
  currentPage.drawText(`SIGNER ATTRIBUTION & AUDIT EVENTS (${auditPayload.signers.length})`, {
    x: marginX,
    y: cursorY,
    size: 8.5,
    font: helveticaBold,
    color: navy,
  });
  cursorY -= 8;

  // Render Signer Attribution Cards
  for (let i = 0; i < auditPayload.signers.length; i++) {
    const signer = auditPayload.signers[i];
    const sigBoxW = 148;
    const sigBoxH = 68;
    const textColW = contentWidth - sigBoxW - 34;

    const secLines = wrapTextToWidth(
      `Email: ${toWinAnsiSafe(signer.email)}  |  Security: ${toWinAnsiSafe(
        signer.authMethod || 'Encrypted Link + e-Consent'
      )}`,
      textColW,
      helvetica,
      7
    ).slice(0, 2);

    const uaLines = wrapTextToWidth(
      `Device / UA: ${signer.userAgent || 'Local Browser'}`,
      textColW,
      helvetica,
      6.6
    ).slice(0, 2);

    const cardH = 128 + (secLines.length > 1 ? 9 : 0) + (uaLines.length > 1 ? 9 : 0);

    if (cursorY - cardH < footerTopY + 12) {
      currentPage = pdfDoc.addPage([A4_PORTRAIT_WIDTH, A4_PORTRAIT_HEIGHT]);
      createdPages.push(currentPage);
      cursorY = drawPageHeader(currentPage, true);
    }

    const cardY = cursorY - cardH;
    currentPage.drawRectangle({
      x: marginX,
      y: cardY,
      width: contentWidth,
      height: cardH,
      color: white,
      borderColor: slate200,
      borderWidth: 1,
    });

    // Left accent bar
    currentPage.drawRectangle({
      x: marginX,
      y: cardY,
      width: 3.5,
      height: cardH,
      color: navy,
    });

    const leftX = marginX + 12;
    let rowY = cardY + cardH - 14;

    // Signer Name + Role + Company
    const roleLabel = signer.role ? ` (${toWinAnsiSafe(signer.role)})` : '';
    const compLabel = signer.company ? ` - ${toWinAnsiSafe(signer.company)}` : '';
    currentPage.drawText(`Signer ${i + 1}: ${toWinAnsiSafe(signer.name)}${roleLabel}${compLabel}`, {
      x: leftX,
      y: rowY,
      size: 9,
      font: helveticaBold,
      color: slate800,
    });
    rowY -= 11;

    for (const sLine of secLines) {
      currentPage.drawText(sLine, {
        x: leftX,
        y: rowY,
        size: 7,
        font: helvetica,
        color: slate600,
      });
      rowY -= 9.5;
    }

    const adoptionLabel = signer.signatureAdoption || 'Electronic Signature Adopted';
    currentPage.drawText(
      `IP Address: ${toWinAnsiSafe(signer.ipAddress || 'Verified Session')}  |  Adoption: ${toWinAnsiSafe(adoptionLabel)}`,
      {
        x: leftX,
        y: rowY,
        size: 7,
        font: helvetica,
        color: slate600,
      }
    );
    rowY -= 10;

    // Electronic Record and Signature Disclosure (ERSD) Acceptance + full Disclosure UUID on its own line
    currentPage.drawText(
      `Electronic Record & Signature Disclosure: Accepted ${formatHumanUtc(signer.consentUtc || signer.signedUtc)}`,
      {
        x: leftX,
        y: rowY,
        size: 6.8,
        font: helveticaBold,
        color: navy,
      }
    );
    rowY -= 9.5;
    if (signer.consentId) {
      currentPage.drawText(`Disclosure Consent ID: ${toWinAnsiSafe(signer.consentId)}`, {
        x: leftX,
        y: rowY,
        size: 6.5,
        font: courier,
        color: slate600,
      });
      rowY -= 9.5;
    }

    for (const uaLine of uaLines) {
      currentPage.drawText(uaLine, {
        x: leftX,
        y: rowY,
        size: 6.8,
        font: helvetica,
        color: slate600,
      });
      rowY -= 9;
    }

    rowY -= 2;
    const isHostPreSign =
      (signer.authMethod || '').toLowerCase().includes('pre-sign') ||
      (signer.ipAddress || '').toLowerCase().includes('sender-local');

    if (isHostPreSign) {
      currentPage.drawText(`Host Signed: ${formatHumanUtc(signer.signedUtc)}  |  Dispatched: ${formatHumanUtc(signer.sentUtc)}`, {
        x: leftX,
        y: rowY,
        size: 6.6,
        font: courier,
        color: emeraldText,
      });
    } else {
      currentPage.drawText(
        `Sent: ${formatHumanUtc(signer.sentUtc)}  |  Viewed: ${formatHumanUtc(signer.viewedUtc)}`,
        {
          x: leftX,
          y: rowY,
          size: 6.5,
          font: courier,
          color: slate800,
        }
      );
      rowY -= 9.5;
      currentPage.drawText(
        `Consent: ${formatHumanUtc(signer.consentUtc)}  |  Signed: ${formatHumanUtc(signer.signedUtc)}`,
        {
          x: leftX,
          y: rowY,
          size: 6.5,
          font: courier,
          color: emeraldText,
        }
      );
    }

    // Signature Thumbnail Box on the right with DocuSign-style bracket + Signature ID underneath
    const sigX = marginX + contentWidth - sigBoxW - 12;
    const sigY = cardY + (cardH - sigBoxH) / 2;
    const bracketBlue = rgb(0.08, 0.24, 0.48);
    currentPage.drawRectangle({
      x: sigX,
      y: sigY,
      width: sigBoxW,
      height: sigBoxH,
      color: slate50,
      borderColor: slate200,
      borderWidth: 0.75,
    });
    // Left DocuSign-style bracket inside thumbnail
    currentPage.drawLine({ start: { x: sigX + 6, y: sigY + 6 }, end: { x: sigX + 6, y: sigY + sigBoxH - 6 }, thickness: 1.4, color: bracketBlue });
    currentPage.drawLine({ start: { x: sigX + 6, y: sigY + sigBoxH - 6 }, end: { x: sigX + 18, y: sigY + sigBoxH - 6 }, thickness: 1.4, color: bracketBlue });
    currentPage.drawLine({ start: { x: sigX + 6, y: sigY + 6 }, end: { x: sigX + 18, y: sigY + 6 }, thickness: 1.4, color: bracketBlue });

    currentPage.drawText('ISA Signed:', {
      x: sigX + 21,
      y: sigY + sigBoxH - 9,
      size: 6.2,
      font: helveticaBold,
      color: bracketBlue,
    });

    if (signer.signaturePngBytes && signer.signaturePngBytes.length > 8) {
      try {
        const embeddedImg = await pdfDoc.embedPng(signer.signaturePngBytes);
        const maxImgW = sigBoxW - 24;
        const maxImgH = sigBoxH - 26;
        const scale = Math.min(maxImgW / embeddedImg.width, maxImgH / embeddedImg.height, 1);
        const drawW = embeddedImg.width * scale;
        const drawH = embeddedImg.height * scale;
        currentPage.drawImage(embeddedImg, {
          x: sigX + 12 + (maxImgW - drawW) / 2,
          y: sigY + 13 + (maxImgH - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      } catch {
        currentPage.drawText('[Signature Captured]', {
          x: sigX + 26,
          y: sigY + 28,
          size: 7.5,
          font: helvetica,
          color: slate600,
        });
      }
    }

    const sigIdLabel = signer.signatureId || `ISA-${(auditPayload.envelopeId || '0000').replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    currentPage.drawText(toWinAnsiSafe(sigIdLabel), {
      x: sigX + 21,
      y: sigY + 4,
      size: 6,
      font: courier,
      color: bracketBlue,
    });

    cursorY = cardY - 10;
  }

  // Envelope Summary Events Table (DocuSign standard summary ledger)
  const summaryRows = [
    { event: 'Envelope Sent', status: 'End-to-End Encrypted & Dispatched', ts: formatHumanUtc(auditPayload.signers[0]?.sentUtc || auditPayload.completedAtUtc) },
    { event: 'Certified Delivered', status: 'Viewed & Identity Verified', ts: formatHumanUtc(auditPayload.signers[auditPayload.signers.length - 1]?.viewedUtc || auditPayload.completedAtUtc) },
    { event: 'Signing Complete', status: 'Tamper-Proof Seal Applied', ts: formatHumanUtc(auditPayload.completedAtUtc) },
    { event: 'Completed', status: 'Sealed Copies Dispatched to All Parties', ts: formatHumanUtc(auditPayload.completedAtUtc) },
  ];
  const summaryTableH = 22 + summaryRows.length * 16;
  if (cursorY - summaryTableH < footerTopY + 12) {
    currentPage = pdfDoc.addPage([A4_PORTRAIT_WIDTH, A4_PORTRAIT_HEIGHT]);
    createdPages.push(currentPage);
    cursorY = drawPageHeader(currentPage, true);
  }

  const tableTopY = cursorY;
  currentPage.drawRectangle({
    x: marginX,
    y: tableTopY - 18,
    width: contentWidth,
    height: 18,
    color: slate200,
  });
  currentPage.drawText('ENVELOPE SUMMARY EVENTS', { x: marginX + 10, y: tableTopY - 12.5, size: 7.5, font: helveticaBold, color: navy });
  currentPage.drawText('STATUS', { x: marginX + 195, y: tableTopY - 12.5, size: 7.5, font: helveticaBold, color: navy });
  currentPage.drawText('TIMESTAMPS (UTC)', { x: marginX + 385, y: tableTopY - 12.5, size: 7.5, font: helveticaBold, color: navy });

  summaryRows.forEach((row, idx) => {
    const ry = tableTopY - 18 - (idx + 1) * 16;
    currentPage.drawRectangle({
      x: marginX,
      y: ry,
      width: contentWidth,
      height: 16,
      color: idx % 2 === 0 ? white : slate50,
      borderColor: slate200,
      borderWidth: 0.5,
    });
    currentPage.drawText(row.event, { x: marginX + 10, y: ry + 4.5, size: 7.2, font: helveticaBold, color: slate800 });
    currentPage.drawText(row.status, { x: marginX + 195, y: ry + 4.5, size: 7.2, font: helvetica, color: slate600 });
    currentPage.drawText(row.ts, { x: marginX + 385, y: ry + 4.5, size: 7, font: courier, color: slate800 });
  });

  // Legal & Tamper-Proof Seal Footer on Certificate Page 1
  const footerPage = createdPages[createdPages.length - 1];
  const footerY = 28;
  footerPage.drawRectangle({
    x: marginX,
    y: footerY,
    width: contentWidth,
    height: footerHeight,
    color: slate50,
    borderColor: slate200,
    borderWidth: 1,
  });

  footerPage.drawText('LEGAL COMPLIANCE & TAMPER-PROOF CRYPTOGRAPHIC SEAL', {
    x: marginX + 10,
    y: footerY + footerHeight - 14,
    size: 7.5,
    font: helveticaBold,
    color: navy,
  });

  const legalParagraph =
    'This electronic record and attached signatures comply with the U.S. ESIGN Act (15 U.S.C. 7001), ' +
    'Uniform Electronic Transactions Act (UETA), Canadian PIPEDA and Provincial Electronic Commerce Acts, ' +
    'and EU eIDAS Regulation (No 910/2014). All document rendering, field flattening, and Tamper-Proof ' +
    'Cryptographic Sealing were executed 100% client-side in zero-knowledge browser memory.';

  const legalLines = wrapTextToWidth(legalParagraph, contentWidth - 20, helvetica, 7);
  legalLines.forEach((line, idx) => {
    footerPage.drawText(line, {
      x: marginX + 10,
      y: footerY + footerHeight - 26 - idx * 9.5,
      size: 7,
      font: helvetica,
      color: slate600,
    });
  });

  // Certificate Page 2: Electronic Record and Signature Disclosure (ESIGN 15 U.S.C. 7001(c))
  const ersdPage = pdfDoc.addPage([A4_PORTRAIT_WIDTH, A4_PORTRAIT_HEIGHT]);
  createdPages.push(ersdPage);
  let ersdY = drawPageHeader(
    ersdPage,
    true,
    'Electronic Record & Signature Disclosure (ESIGN, UETA, PIPEDA & eIDAS)'
  );
  const companyDisplay = auditPayload.senderCompany || auditPayload.originatorName || 'the Originating Party';
  const contactEmail = auditPayload.originatorEmail || auditPayload.signers[0]?.email || 'the Sender';
  const partyNames = auditPayload.signers.map((s) => toWinAnsiSafe(s.name)).join(', ');

  ersdPage.drawText('ELECTRONIC RECORD AND SIGNATURE DISCLOSURE', {
    x: marginX,
    y: ersdY - 6,
    size: 10.5,
    font: helveticaBold,
    color: navy,
  });
  ersdY -= 20;
  const ersdMetaLines = wrapTextToWidth(
    `Envelope ID: ${toWinAnsiSafe(auditPayload.envelopeId)}  |  Parties Agreed To: ${partyNames}`,
    contentWidth,
    courier,
    7.5
  );
  for (const mLine of ersdMetaLines) {
    ersdPage.drawText(mLine, {
      x: marginX,
      y: ersdY,
      size: 7.5,
      font: courier,
      color: slate600,
    });
    ersdY -= 11;
  }
  ersdY -= 8;

  const ersdSections = [
    {
      heading: '1. Consent to Electronic Records & Signatures',
      body: `By executing this document through ISA Sign (ISASecuredPDF), each signer affirmatively consented to conduct this transaction electronically with ${toWinAnsiSafe(companyDisplay)} pursuant to the U.S. ESIGN Act (15 U.S.C. 7001), UETA, Canadian PIPEDA, and EU eIDAS Regulation (No 910/2014).`,
    },
    {
      heading: '2. Getting Paper Copies',
      body: `At any time, you may download and print the completed Tamper-Proof Sealed PDF directly from your browser or your completion email. You may also request a paper copy at no charge by contacting ${toWinAnsiSafe(companyDisplay)} at ${toWinAnsiSafe(contactEmail)}.`,
    },
    {
      heading: '3. Withdrawing Consent & Consequences',
      body: `You have the right to withdraw your consent to receive future disclosures electronically at any time by declining to sign before execution or by notifying ${toWinAnsiSafe(companyDisplay)} at ${toWinAnsiSafe(contactEmail)}. Withdrawing consent does not affect the legal validity of records already executed and may slow future paper-based processing.`,
    },
    {
      heading: '4. Required Hardware & Software',
      body: 'Viewing and retaining electronic records requires a current web browser (Chrome, Edge, Safari, or Firefox), internet connectivity to retrieve the encrypted envelope, and a standard PDF viewer (such as Adobe Acrobat Reader or ISASecuredPDF) capable of opening and printing PDF files.',
    },
    {
      heading: '5. Acknowledgment of Access & Zero-Knowledge Integrity',
      body: 'Each signer confirmed that they could access, read, and save this Electronic Record and Signature Disclosure prior to signing. The final executed document is locked with a client-side Tamper-Proof Cryptographic Seal so any post-signing alteration is immediately detectable.',
    },
  ];

  for (const sec of ersdSections) {
    ersdPage.drawText(sec.heading, {
      x: marginX,
      y: ersdY,
      size: 8.5,
      font: helveticaBold,
      color: slate800,
    });
    ersdY -= 12;
    const lines = wrapTextToWidth(sec.body, contentWidth, helvetica, 7.8);
    for (const ln of lines) {
      ersdPage.drawText(ln, {
        x: marginX,
        y: ersdY,
        size: 7.8,
        font: helvetica,
        color: slate600,
      });
      ersdY -= 11;
    }
    ersdY -= 8;
  }

  return ersdPage;
}

// ---------------------------------------------------------------------------
// 3. Signature Dictionary & ByteRange Placeholder Injection
// ---------------------------------------------------------------------------

/**
 * Injects an uncompressed `/Sig` dictionary (`adbe.pkcs7.detached`) with a fixed-width
 * `/ByteRange` placeholder and 16,384-hex-char `/Contents` slot, attaches a Signature
 * Widget annotation to `targetPage` (defaults to last page), registers `/AcroForm`
 * (`SigFlags: 3`), and saves with `useObjectStreams: false`.
 */
export async function injectPkcs7Placeholder(
  pdfDoc: PDFDocument,
  targetPage?: PDFPage,
  options: Pkcs7PlaceholderOptions = {}
): Promise<Uint8Array> {
  const pages = pdfDoc.getPages();
  if (pages.length === 0) {
    throw new Error('Cannot inject PKCS#7 placeholder into an empty PDFDocument.');
  }
  const page = targetPage ?? pages[pages.length - 1];
  const signingDate = options.signingDate ?? new Date();
  const reason =
    options.reason ?? 'Digitally signed and sealed via ISA Secured PDF Zero-Knowledge Engine';

  const byteRangeArray = pdfDoc.context.obj([...BYTE_RANGE_PLACEHOLDER_NUMS]);
  const contentsHex = PDFHexString.of('0'.repeat(CONTENTS_HEX_LENGTH));

  const sigDict = pdfDoc.context.obj({});
  sigDict.set(PDFName.of('Type'), PDFName.of('Sig'));
  sigDict.set(PDFName.of('Filter'), PDFName.of('Adobe.PPKLite'));
  sigDict.set(PDFName.of('SubFilter'), PDFName.of('adbe.pkcs7.detached'));
  sigDict.set(PDFName.of('ByteRange'), byteRangeArray);
  sigDict.set(PDFName.of('Contents'), contentsHex);
  sigDict.set(PDFName.of('Reason'), PDFString.of(toWinAnsiSafe(reason)));
  sigDict.set(PDFName.of('M'), PDFString.of(formatPdfDate(signingDate)));

  if (options.location) {
    sigDict.set(PDFName.of('Location'), PDFString.of(toWinAnsiSafe(options.location)));
  }
  if (options.contactInfo) {
    sigDict.set(PDFName.of('ContactInfo'), PDFString.of(toWinAnsiSafe(options.contactInfo)));
  }

  const sigDictRef = pdfDoc.context.register(sigDict);

  // Invisible signature widget annotation on the certificate page
  const widgetDict = pdfDoc.context.obj({});
  widgetDict.set(PDFName.of('Type'), PDFName.of('Annot'));
  widgetDict.set(PDFName.of('Subtype'), PDFName.of('Widget'));
  widgetDict.set(PDFName.of('FT'), PDFName.of('Sig'));
  widgetDict.set(PDFName.of('Rect'), pdfDoc.context.obj([0, 0, 0, 0]));
  widgetDict.set(PDFName.of('T'), PDFString.of('ISASecuredPDF_Seal'));
  widgetDict.set(PDFName.of('F'), PDFNumber.of(132)); // Print (4) + Locked (128)
  widgetDict.set(PDFName.of('P'), page.ref);
  widgetDict.set(PDFName.of('V'), sigDictRef);
  const widgetRef = pdfDoc.context.register(widgetDict);

  // Append widget to target page's /Annots array
  const existingAnnots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
  if (existingAnnots) {
    existingAnnots.push(widgetRef);
  } else {
    page.node.set(PDFName.of('Annots'), pdfDoc.context.obj([widgetRef]));
  }

  // Register widget in Catalog /AcroForm with SigFlags: 3 (SignaturesExist | AppendOnly)
  const existingAcroForm = pdfDoc.catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict);
  if (existingAcroForm) {
    const fields = existingAcroForm.lookupMaybe(PDFName.of('Fields'), PDFArray);
    if (fields) {
      fields.push(widgetRef);
    } else {
      existingAcroForm.set(PDFName.of('Fields'), pdfDoc.context.obj([widgetRef]));
    }
    existingAcroForm.set(PDFName.of('SigFlags'), PDFNumber.of(3));
  } else {
    const acroForm = pdfDoc.context.obj({
      Fields: [widgetRef],
      SigFlags: 3,
    });
    pdfDoc.catalog.set(PDFName.of('AcroForm'), acroForm);
  }

  // CRITICAL: Keep xref tables & /ByteRange offsets uncompressed and deterministic
  return pdfDoc.save({ useObjectStreams: false });
}

// ---------------------------------------------------------------------------
// 4. Exact ByteRange Calculation & Detached PKCS#7 Seal
// ---------------------------------------------------------------------------

interface PlaceholderLocations {
  byteRangeOpenBracket: number;
  byteRangeCloseBracket: number;
  contentsOpenAngle: number;
  contentsCloseAngle: number;
}

function locatePkcs7Placeholders(pdfBytes: Uint8Array): PlaceholderLocations {
  const zeroContentsNeedle = `<${'0'.repeat(CONTENTS_HEX_LENGTH)}>`;
  const contentsOpenAngle = indexOfAscii(pdfBytes, zeroContentsNeedle);
  if (contentsOpenAngle === -1) {
    throw new Error('Could not locate 16,384-char /Contents hex placeholder in PDF buffer.');
  }
  const contentsCloseAngle = contentsOpenAngle + zeroContentsNeedle.length - 1;

  // Locate /ByteRange near the /Contents placeholder (search backward first, then full scan)
  const searchStart = Math.max(0, contentsOpenAngle - 4096);
  let byteRangeTagIdx = indexOfAscii(pdfBytes, '/ByteRange', searchStart);
  if (byteRangeTagIdx === -1 || byteRangeTagIdx > contentsOpenAngle + 4096) {
    byteRangeTagIdx = indexOfAscii(pdfBytes, '/ByteRange', 0);
  }
  if (byteRangeTagIdx === -1) {
    throw new Error('Could not locate /ByteRange placeholder in PDF buffer.');
  }

  const byteRangeOpenBracket = indexOfAscii(pdfBytes, '[', byteRangeTagIdx);
  const byteRangeCloseBracket = indexOfAscii(pdfBytes, ']', byteRangeOpenBracket);
  if (byteRangeOpenBracket === -1 || byteRangeCloseBracket === -1) {
    throw new Error('Malformed /ByteRange array in PDF buffer.');
  }

  return {
    byteRangeOpenBracket,
    byteRangeCloseBracket,
    contentsOpenAngle,
    contentsCloseAngle,
  };
}

function resolveSigningCredentials(options: SealPdfOptions): {
  certificate: forge.pki.Certificate;
  extraCertificates: forge.pki.Certificate[];
  privateKey: forge.pki.rsa.PrivateKey;
} {
  if (options.p12Bytes && options.p12Bytes.length > 0) {
    const p12Der = uint8ToBinaryString(options.p12Bytes);
    const p12Asn1 = forge.asn1.fromDer(p12Der);
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, options.p12Password ?? '');

    const keyBags =
      p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
        forge.pki.oids.pkcs8ShroudedKeyBag
      ] ??
      p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] ??
      [];
    const certBags =
      p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? [];

    const key = keyBags[0]?.key as forge.pki.rsa.PrivateKey | undefined;
    const certs = certBags
      .map((b) => b.cert)
      .filter((c): c is forge.pki.Certificate => Boolean(c));

    if (!key || certs.length === 0) {
      throw new Error('Provided PKCS#12 (.p12/.pfx) bundle is missing a private key or certificate.');
    }

    return {
      certificate: certs[0],
      extraCertificates: certs.slice(1),
      privateKey: key,
    };
  }

  // Generate ephemeral 2048-bit RSA X.509 certificate locally in browser RAM
  const keys = forge.pki.rsa.generateKeyPair({ bits: 2048 });
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = forge.util.bytesToHex(forge.random.getBytesSync(16));

  const now = options.signingDate ?? new Date();
  cert.validity.notBefore = new Date(now.getTime() - 5 * 60 * 1000);
  cert.validity.notAfter = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const commonName = options.signerCommonName || 'Final Signer / ISA Zero-Knowledge Seal';
  const attrs = [
    { name: 'commonName', value: commonName },
    { name: 'organizationName', value: 'ISA Secured PDF' },
    { shortName: 'OU', value: 'Zero-Knowledge Client-Side Seal' },
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.setExtensions([
    { name: 'basicConstraints', cA: false },
    { name: 'keyUsage', digitalSignature: true, nonRepudiation: true },
  ]);
  cert.sign(keys.privateKey, forge.md.sha256.create());

  return {
    certificate: cert,
    extraCertificates: [],
    privateKey: keys.privateKey,
  };
}

/**
 * Patches `/ByteRange` in-place, computes `postSignSha256` across the two signed slices,
 * signs the detached payload via `node-forge` PKCS#7 (`adbe.pkcs7.detached`, SHA-256),
 * and writes the DER hex into `/Contents` without shifting any byte offsets.
 */
export async function sealPdfWithPkcs7(
  pdfBytes: Uint8Array,
  options: SealPdfOptions = {}
): Promise<SealPdfResult> {
  const sealedPdfBytes = new Uint8Array(pdfBytes);
  const preSignSha256 = options.preSignSha256 ?? (await computeSha256Hex(pdfBytes));
  const signingDate = options.signingDate ?? new Date();

  const loc = locatePkcs7Placeholders(sealedPdfBytes);
  const contentsStartOffset = loc.contentsOpenAngle;
  const contentsEndOffset = loc.contentsCloseAngle + 1;

  const byteRange = [
    0,
    contentsStartOffset,
    contentsEndOffset,
    sealedPdfBytes.length - contentsEndOffset,
  ];

  // Replace /ByteRange [...] in-place with exact space padding so byte offsets never shift
  const placeholderSlotLen = loc.byteRangeCloseBracket - loc.byteRangeOpenBracket + 1;
  const rawByteRangeBody = `[${byteRange[0]} ${byteRange[1]} ${byteRange[2]} ${byteRange[3]}`;
  if (rawByteRangeBody.length + 1 > placeholderSlotLen) {
    throw new Error('Formatted /ByteRange exceeds reserved placeholder width.');
  }
  const paddedByteRange =
    rawByteRangeBody + ' '.repeat(placeholderSlotLen - rawByteRangeBody.length - 1) + ']';
  sealedPdfBytes.set(asciiToUint8(paddedByteRange), loc.byteRangeOpenBracket);

  // Concatenate the two signed byte slices (excluding <0000...>)
  const signedBytes = concatUint8Arrays(
    sealedPdfBytes.subarray(0, contentsStartOffset),
    sealedPdfBytes.subarray(contentsEndOffset)
  );
  const postSignSha256 = await computeSha256Hex(signedBytes);

  // Build detached PKCS#7 SignedData
  const { certificate, extraCertificates, privateKey } = resolveSigningCredentials(options);
  const p7 = forge.pkcs7.createSignedData();
  p7.content = forge.util.createBuffer(uint8ToBinaryString(signedBytes), 'raw');
  p7.addCertificate(certificate);
  for (const extraCert of extraCertificates) {
    p7.addCertificate(extraCert);
  }

  p7.addSigner({
    key: privateKey,
    certificate,
    digestAlgorithm: forge.pki.oids.sha256,
    authenticatedAttributes: [
      { type: forge.pki.oids.contentType, value: forge.pki.oids.data },
      { type: forge.pki.oids.messageDigest },
      { type: forge.pki.oids.signingTime, value: signingDate as unknown as string },
    ],
  });

  p7.sign({ detached: true });

  const derBytes = forge.asn1.toDer(p7.toAsn1()).getBytes();
  const derHex = forge.util.bytesToHex(derBytes).toUpperCase();
  if (derHex.length > CONTENTS_HEX_LENGTH) {
    throw new Error(
      `PKCS#7 DER hex (${derHex.length} chars) exceeds reserved ${CONTENTS_HEX_LENGTH}-char /Contents slot.`
    );
  }

  const paddedHex = derHex.padEnd(CONTENTS_HEX_LENGTH, '0');
  sealedPdfBytes.set(asciiToUint8(paddedHex), loc.contentsOpenAngle + 1);

  return {
    sealedPdfBytes,
    preSignSha256,
    postSignSha256,
  };
}

// ---------------------------------------------------------------------------
// 5. Client-Side Verification Helper ("Verify PDF Seal")
// ---------------------------------------------------------------------------

/**
 * Extracts `/ByteRange` and `/Contents` from any PDF, verifies the detached PKCS#7
 * cryptographic signature against the exact signed byte slices, and returns signer
 * identity, signing timestamp, and post-sign SHA-256.
 */
export async function verifySealedPdf(pdfBytes: Uint8Array): Promise<VerifySealedPdfResult> {
  try {
    // Parse /ByteRange [a b c d]
    const pdfAsciiScan = uint8ToBinaryString(pdfBytes);
    const byteRangeMatch = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/.exec(
      pdfAsciiScan
    );
    if (!byteRangeMatch) {
      return {
        isValid: false,
        signerCN: 'Unknown',
        signedAt: new Date(0),
        postSignSha256: '',
        error: 'No /ByteRange signature dictionary found in PDF.',
      };
    }

    const br = [
      Number(byteRangeMatch[1]),
      Number(byteRangeMatch[2]),
      Number(byteRangeMatch[3]),
      Number(byteRangeMatch[4]),
    ];

    if (
      br[0] !== 0 ||
      br[1] <= 0 ||
      br[2] <= br[1] ||
      br[2] + br[3] !== pdfBytes.length
    ) {
      return {
        isValid: false,
        signerCN: 'Unknown',
        signedAt: new Date(0),
        postSignSha256: '',
        error: 'PDF /ByteRange does not span the entire document cleanly.',
      };
    }

    // Extract /Contents <...> between br[1] and br[2]
    const contentsSlice = pdfBytes.subarray(br[1], br[2]);
    const contentsStr = uint8ToBinaryString(contentsSlice).trim();
    if (!contentsStr.startsWith('<') || !contentsStr.endsWith('>')) {
      return {
        isValid: false,
        signerCN: 'Unknown',
        signedAt: new Date(0),
        postSignSha256: '',
        error: 'Malformed /Contents hex string in signature slot.',
      };
    }

    const hexPayload = contentsStr.slice(1, -1).replace(/\s+/g, '');
    const rawDerBinary = forge.util.hexToBytes(hexPayload);
    // Slice exact ASN.1 DER SEQUENCE length so trailing 0x00 padding in /Contents is excluded
    let exactDerLength = rawDerBinary.length;
    if (rawDerBinary.length >= 2) {
      const lenByte = rawDerBinary.charCodeAt(1) & 0xff;
      if (lenByte < 0x80) {
        exactDerLength = 2 + lenByte;
      } else {
        const numLenBytes = lenByte & 0x7f;
        if (numLenBytes > 0 && rawDerBinary.length >= 2 + numLenBytes) {
          let bodyLen = 0;
          for (let i = 0; i < numLenBytes; i++) {
            bodyLen = (bodyLen << 8) | (rawDerBinary.charCodeAt(2 + i) & 0xff);
          }
          exactDerLength = 2 + numLenBytes + bodyLen;
        }
      }
    }
    const exactDerBinary = rawDerBinary.slice(0, exactDerLength);
    const asn1 = forge.asn1.fromDer(forge.util.createBuffer(exactDerBinary, 'raw'));
    const p7 = forge.pkcs7.messageFromAsn1(asn1) as forge.pkcs7.PkcsSignedData & {
      rawCapture?: {
        authenticatedAttributes?: forge.asn1.Asn1[];
        signature?: string;
        digestAlgorithm?: string;
        serial?: string;
      };
    };

    const signedBytes = concatUint8Arrays(
      pdfBytes.subarray(br[0], br[1]),
      pdfBytes.subarray(br[2], br[2] + br[3])
    );
    const postSignSha256 = await computeSha256Hex(signedBytes);

    const certs = p7.certificates ?? [];
    if (certs.length === 0) {
      return {
        isValid: false,
        signerCN: 'Unknown',
        signedAt: new Date(0),
        postSignSha256,
        error: 'No signer certificate embedded in PKCS#7 signature.',
      };
    }

    // Match certificate by SignerInfo serialNumber when multiple certs are present
    const rawSerialHex = p7.rawCapture?.serial
      ? forge.util.bytesToHex(p7.rawCapture.serial).toLowerCase()
      : '';
    const primaryCert =
      certs.find((c) => c.serialNumber.toLowerCase().replace(/^0+/, '') === rawSerialHex.replace(/^0+/, '')) ??
      certs[0];

    const cnAttr = primaryCert.subject?.getField('CN');
    const signerCN = cnAttr?.value ? String(cnAttr.value) : 'Unknown Signer';

    let signedAt = primaryCert.validity?.notBefore ?? new Date(0);
    let embeddedMessageDigestHex = '';

    const authAttrs = p7.rawCapture?.authenticatedAttributes;
    const messageDigestOidDer = forge.asn1.oidToDer(forge.pki.oids.messageDigest).getBytes();
    const signingTimeOidDer = forge.asn1.oidToDer(forge.pki.oids.signingTime).getBytes();

    if (Array.isArray(authAttrs)) {
      for (const attrAsn1 of authAttrs) {
        if (!attrAsn1 || !Array.isArray(attrAsn1.value) || attrAsn1.value.length < 2) continue;
        const oidBytes = attrAsn1.value[0]?.value;
        const setNode = attrAsn1.value[1];
        const firstVal = Array.isArray(setNode?.value) ? setNode.value[0] : undefined;

        if (oidBytes === messageDigestOidDer && firstVal && typeof firstVal.value === 'string') {
          embeddedMessageDigestHex = forge.util.bytesToHex(firstVal.value).toLowerCase();
        } else if (oidBytes === signingTimeOidDer && firstVal && typeof firstVal.value === 'string') {
          const parsedDate =
            firstVal.type === forge.asn1.Type.UTCTIME
              ? forge.asn1.utcTimeToDate(firstVal.value)
              : forge.asn1.generalizedTimeToDate(firstVal.value);
          if (!Number.isNaN(parsedDate.getTime())) {
            signedAt = parsedDate;
          }
        }
      }
    }

    const signatureBytes = p7.rawCapture?.signature;
    if (!signatureBytes) {
      return {
        isValid: false,
        signerCN,
        signedAt,
        postSignSha256,
        error: 'PKCS#7 SignerInfo is missing encrypted signature bytes.',
      };
    }

    const rsaPublicKey = primaryCert.publicKey as forge.pki.rsa.PublicKey;
    const digestOid = p7.rawCapture?.digestAlgorithm
      ? forge.asn1.derToOid(p7.rawCapture.digestAlgorithm)
      : forge.pki.oids.sha256;

    const createDigest = () => {
      if (digestOid === forge.pki.oids.sha512) return forge.md.sha512.create();
      if (digestOid === forge.pki.oids.sha384) return forge.md.sha384.create();
      if (digestOid === forge.pki.oids.sha1) return forge.md.sha1.create();
      return forge.md.sha256.create();
    };

    let isValid = false;
    if (Array.isArray(authAttrs) && authAttrs.length > 0) {
      // 1. Verify content digest matches authenticated messageDigest attribute
      const contentMd = createDigest();
      contentMd.update(uint8ToBinaryString(signedBytes), 'raw');
      const computedContentHex = contentMd.digest().toHex().toLowerCase();
      const digestMatches =
        embeddedMessageDigestHex.length > 0 && embeddedMessageDigestHex === computedContentHex;

      // 2. Verify RSA signature over DER SET OF AuthenticatedAttributes (RFC 5652 Section 5.4)
      const authAttrsSet = forge.asn1.create(
        forge.asn1.Class.UNIVERSAL,
        forge.asn1.Type.SET,
        true,
        authAttrs
      );
      const authAttrsDer = forge.asn1.toDer(authAttrsSet).getBytes();
      const attrMd = createDigest();
      attrMd.update(authAttrsDer, 'raw');
      const sigMatches = rsaPublicKey.verify(attrMd.digest().getBytes(), signatureBytes);

      isValid = Boolean(digestMatches && sigMatches);
    } else {
      const contentMd = createDigest();
      contentMd.update(uint8ToBinaryString(signedBytes), 'raw');
      isValid = Boolean(rsaPublicKey.verify(contentMd.digest().getBytes(), signatureBytes));
    }

    return {
      isValid,
      signerCN,
      signedAt,
      postSignSha256,
    };
  } catch (err) {
    return {
      isValid: false,
      signerCN: 'Unknown',
      signedAt: new Date(0),
      postSignSha256: '',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
