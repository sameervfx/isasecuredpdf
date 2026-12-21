import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  Mail,
  PenTool,
  ShieldCheck,
  Sparkles,
  X,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import SignaturePad from 'signature_pad';
import appLogo from '../assets/app_logo.png';
import { SignatureUploadAlphaBox } from './SignatureUploadAlphaBox';
import {
  base64ToUint8,
  decryptEnvelopePayload,
  fetchClientIpAddress,
  fetchEncryptedEnvelope,
  generateEnvelopeUuid,
  generateFieldVerificationCode,
  getIsaSignApiBase,
  publishCompletedSealedPdf,
  uint8ToBase64,
  type IsaSignEnvelopePayload,
  type IsaSignField,
} from '../lib/crypto/isaEnvelopeCrypto';
import {
  appendAuditCertificate,
  injectPkcs7Placeholder,
  sealPdfWithPkcs7,
  verifySealedPdf,
} from '../lib/crypto/isaPdfSealer';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
}

interface ISASignRecipientViewProps {
  envelopeId: string;
  keyBase64Url: string;
  onExit: () => void;
}

export const ISASignRecipientView: React.FC<ISASignRecipientViewProps> = ({
  envelopeId,
  keyBase64Url,
  onExit,
}) => {
  const [payload, setPayload] = useState<IsaSignEnvelopePayload | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [loadError, setLoadError] = useState('');
  const [viewedUtc] = useState(() => new Date().toISOString());
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentUtc, setConsentUtc] = useState('');

  // Multi-page continuous rendering
  const [numPages, setNumPages] = useState(1);
  const canvasRefs = useRef<Record<number, HTMLCanvasElement | null>>({});
  const fieldRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Per-field signing state (supports multi-page sequential auto-scroll)
  const [signatureDataUrl, setSignatureDataUrl] = useState<string>('');
  const [signaturePngBytes, setSignaturePngBytes] = useState<Uint8Array | null>(null);
  const [signedFieldIds, setSignedFieldIds] = useState<Set<string>>(() => new Set());
  const [pendingFieldId, setPendingFieldId] = useState<string | null>(null);
  const [signedDateStr] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [typedFullName, setTypedFullName] = useState('');
  const [recipientInitials, setRecipientInitials] = useState('');
  const [textFieldValues, setTextFieldValues] = useState<Record<string, string>>({});
  const [checkboxValues, setCheckboxValues] = useState<Record<string, boolean>>({});

  // Signature pad modal
  const [isPadOpen, setIsPadOpen] = useState(false);
  const [isDisclosureOpen, setIsDisclosureOpen] = useState(false);
  const [padMode, setPadMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [typedSigText, setTypedSigText] = useState('');
  const [uploadedAlphaUrl, setUploadedAlphaUrl] = useState('');
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigPadRef = useRef<SignaturePad | null>(null);

  // Finalization state
  const [isSealing, setIsSealing] = useState(false);
  const [sealedResult, setSealedResult] = useState<{
    bytes: Uint8Array;
    postSignSha256: string;
    isValid: boolean;
    signedUtc: string;
    emailedTo?: string[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const blob = await fetchEncryptedEnvelope(envelopeId);
        if (!blob) {
          setLoadError('Envelope not found or expired. Make sure you opened the complete signing link.');
          return;
        }
        const decrypted = await decryptEnvelopePayload(blob, keyBase64Url);
        if (cancelled) return;
        setPayload(decrypted);
        setTypedFullName(decrypted.manifest.recipientName);
        setTypedSigText(decrypted.manifest.recipientName);
        const derivedInit = decrypted.manifest.recipientName
          .trim()
          .split(/\s+/)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('')
          .slice(0, 3);
        setRecipientInitials(derivedInit || 'IN');
        const bytes = base64ToUint8(decrypted.pdfBase64);
        setPdfBytes(bytes);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? `Decryption failed: ${err.message}`
              : 'Could not decrypt Zero-Knowledge envelope.'
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [envelopeId, keyBase64Url]);

  // Render ALL PDF pages vertically for continuous DocuSign-style scrolling
  useEffect(() => {
    if (!pdfBytes) return;
    let cancelled = false;
    (async () => {
      try {
        const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
        if (cancelled) return;
        setNumPages(pdf.numPages);

        // Wait one frame for all page <canvas> elements to mount
        await new Promise((r) => requestAnimationFrame(r));
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) return;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 1.3 });
          const canvas = canvasRefs.current[pageNum];
          if (!canvas) continue;
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          await page.render({ canvasContext: ctx, viewport }).promise;
        }
      } catch (err) {
        if (!cancelled) {
          console.error('ISASignRecipientView render error:', err);
          setLoadError(err instanceof Error ? err.message : 'Failed to render PDF pages.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfBytes, numPages]);

  useEffect(() => {
    if (!isPadOpen || padMode !== 'draw' || !sigCanvasRef.current) return;
    const canvas = sigCanvasRef.current;
    canvas.width = canvas.offsetWidth * 2;
    canvas.height = canvas.offsetHeight * 2;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.scale(2, 2);
    const pad = new SignaturePad(canvas, {
      penColor: '#0f172a',
      minWidth: 1.5,
      maxWidth: 3.2,
    });
    sigPadRef.current = pad;
    return () => {
      pad.off();
    };
  }, [isPadOpen, padMode]);

  const signatureFields: IsaSignField[] = (payload?.manifest.fields ?? [])
    .filter((f) => f.type === 'signature' || f.type === 'initials')
    .sort((a, b) => a.pageNumber - b.pageNumber || a.yPct - b.yPct);

  const nextUnsignedField = signatureFields.find((f) => !signedFieldIds.has(f.id)) ?? null;
  const allSignatureFieldsDone =
    signatureFields.length > 0 && signatureFields.every((f) => signedFieldIds.has(f.id));

  const scrollToField = (fieldId: string) => {
    const el = fieldRefs.current[fieldId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const markFieldSignedAndAdvance = (fieldId: string) => {
    const nextSet = new Set(signedFieldIds);
    nextSet.add(fieldId);
    setSignedFieldIds(nextSet);

    const upcoming = signatureFields.find((f) => !nextSet.has(f.id));
    if (upcoming) {
      setTimeout(() => scrollToField(upcoming.id), 180);
    }
  };

  const handleFieldClick = (field: IsaSignField) => {
    if (field.type !== 'signature' && field.type !== 'initials') return;
    if (signaturePngBytes) {
      // Signature & initials already adopted -> 1-click stamp and auto-scroll to next field!
      markFieldSignedAndAdvance(field.id);
    } else {
      setPendingFieldId(field.id);
      setIsPadOpen(true);
    }
  };

  const trimSignatureCanvasWithPadding = (source: HTMLCanvasElement, pad = 14): string => {
    const w = source.width;
    const h = source.height;
    const ctx = source.getContext('2d');
    if (!ctx || w === 0 || h === 0) return source.toDataURL('image/png');
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = 0, maxY = 0;
    let found = false;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }
    if (!found) return source.toDataURL('image/png');
    const cropW = Math.max(1, maxX - minX + 1);
    const cropH = Math.max(1, maxY - minY + 1);
    const out = document.createElement('canvas');
    out.width = cropW + pad * 2;
    out.height = cropH + pad * 2;
    const octx = out.getContext('2d');
    if (octx) {
      octx.drawImage(source, minX, minY, cropW, cropH, pad, pad, cropW, cropH);
    }
    return out.toDataURL('image/png');
  };

  const handleApplySignature = async () => {
    let dataUrl = '';
    if (padMode === 'draw' && sigPadRef.current && sigCanvasRef.current) {
      if (sigPadRef.current.isEmpty()) return;
      dataUrl = trimSignatureCanvasWithPadding(sigCanvasRef.current, 14);
    } else if (padMode === 'upload') {
      if (!uploadedAlphaUrl) return;
      dataUrl = uploadedAlphaUrl;
    } else {
      const name = typedSigText.trim() || payload?.manifest.recipientName || 'Signed';
      const c = document.createElement('canvas');
      c.width = 560;
      c.height = 170;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'italic 46px Georgia, "Times New Roman", serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, 24, 88);
      }
      dataUrl = trimSignatureCanvasWithPadding(c, 14);
    }

    const res = await fetch(dataUrl);
    const pngBytes = new Uint8Array(await res.arrayBuffer());
    setSignatureDataUrl(dataUrl);
    setSignaturePngBytes(pngBytes);
    setIsPadOpen(false);

    const targetId = pendingFieldId || nextUnsignedField?.id;
    setPendingFieldId(null);
    if (targetId) {
      markFieldSignedAndAdvance(targetId);
    }
  };

  const handleJumpToNextField = () => {
    if (!nextUnsignedField) return;
    scrollToField(nextUnsignedField.id);
    if (!signaturePngBytes) {
      setPendingFieldId(nextUnsignedField.id);
      setIsPadOpen(true);
    }
  };

  const handleFinishAndSeal = async () => {
    if (!payload || !pdfBytes || !signaturePngBytes || !consentChecked) return;
    setIsSealing(true);
    try {
      const signedUtc = new Date().toISOString();
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pages = pdfDoc.getPages();
      const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const sigImg = await pdfDoc.embedPng(signaturePngBytes);

      for (const field of payload.manifest.fields) {
        const page = pages[Math.min(Math.max(0, field.pageNumber - 1), pages.length - 1)];
        const { width, height } = page.getSize();
        const fx = field.xPct * width;
        const fw = field.wPct * width;
        const fh = field.hPct * height;
        const fy = height - (field.yPct + field.hPct) * height;

        if (field.type === 'signature') {
          const topPad = 9;
          const bottomPad = 9;
          const availH = Math.max(10, fh - topPad - bottomPad);
          const availW = Math.max(16, fw - 14);
          const scale = Math.min(availW / sigImg.width, availH / sigImg.height);
          const drawW = sigImg.width * scale;
          const drawH = sigImg.height * scale;
          const bracketColor = rgb(0.08, 0.24, 0.48);
          page.drawLine({ start: { x: fx, y: fy + 4 }, end: { x: fx, y: fy + fh - 4 }, thickness: 1.2, color: bracketColor });
          page.drawLine({ start: { x: fx, y: fy + fh - 4 }, end: { x: fx + 14, y: fy + fh - 4 }, thickness: 1.2, color: bracketColor });
          page.drawLine({ start: { x: fx, y: fy + 4 }, end: { x: fx + 14, y: fy + 4 }, thickness: 1.2, color: bracketColor });
          page.drawText('ISA Signed:', {
            x: fx + 16,
            y: fy + fh - 6.5,
            size: 5.5,
            font: helvetica,
            color: bracketColor,
          });
          page.drawImage(sigImg, {
            x: fx + 6 + (availW - drawW) / 2,
            y: fy + bottomPad + (availH - drawH) / 2,
            width: drawW,
            height: drawH,
          });
          const sigCode = generateFieldVerificationCode(
            payload.manifest.envelopeId,
            payload.manifest.recipientEmail || payload.manifest.recipientName,
            field.id
          );
          page.drawText(sigCode, {
            x: fx + 16,
            y: fy + 2,
            size: 5.5,
            font: helvetica,
            color: bracketColor,
          });
        } else if (field.type === 'initials') {
          const initText = (recipientInitials || 'IN').trim().toUpperCase().slice(0, 3);
          const bracketColor = rgb(0.08, 0.24, 0.48);
          page.drawLine({ start: { x: fx, y: fy + 2 }, end: { x: fx, y: fy + fh - 2 }, thickness: 1.1, color: bracketColor });
          page.drawLine({ start: { x: fx, y: fy + fh - 2 }, end: { x: fx + 10, y: fy + fh - 2 }, thickness: 1.1, color: bracketColor });
          page.drawLine({ start: { x: fx, y: fy + 2 }, end: { x: fx + 10, y: fy + 2 }, thickness: 1.1, color: bracketColor });
          page.drawText('Initial', { x: fx + 12, y: fy + fh - 4.5, size: 5, font: helvetica, color: bracketColor });
          page.drawText(initText, {
            x: fx + 8,
            y: fy + fh * 0.28,
            size: 11,
            font: helvetica,
            color: rgb(0.06, 0.11, 0.22),
          });
        } else if (field.type === 'date') {
          page.drawText(signedDateStr, {
            x: fx + 4,
            y: fy + fh * 0.3,
            size: 10,
            font: helvetica,
            color: rgb(0.06, 0.11, 0.22),
          });
        } else if (field.type === 'name') {
          page.drawText(typedFullName || payload.manifest.recipientName, {
            x: fx + 4,
            y: fy + fh * 0.3,
            size: 10,
            font: helvetica,
            color: rgb(0.06, 0.11, 0.22),
          });
        } else if (field.type === 'text') {
          const val = (textFieldValues[field.id] ?? field.value ?? '').trim();
          if (val) {
            page.drawText(val, {
              x: fx + 4,
              y: fy + fh * 0.3,
              size: 10,
              font: helvetica,
              color: rgb(0.06, 0.11, 0.22),
            });
          }
        } else if (field.type === 'checkbox') {
          const checked = Boolean(checkboxValues[field.id]);
          const boxSize = Math.min(fw, fh, 14);
          page.drawRectangle({
            x: fx + (fw - boxSize) / 2,
            y: fy + (fh - boxSize) / 2,
            width: boxSize,
            height: boxSize,
            borderColor: rgb(0.06, 0.11, 0.22),
            borderWidth: 1,
            color: rgb(1, 1, 1),
          });
          if (checked) {
            page.drawText('X', {
              x: fx + (fw - boxSize) / 2 + boxSize * 0.22,
              y: fy + (fh - boxSize) / 2 + boxSize * 0.2,
              size: boxSize * 0.72,
              font: helvetica,
              color: rgb(0.06, 0.11, 0.22),
            });
          }
        } else if (field.type === 'stamp') {
          const stampLabel = (field.value || field.label || 'APPROVED').trim().toUpperCase();
          const stampColor =
            stampLabel === 'CONFIDENTIAL' || stampLabel === 'URGENT'
              ? rgb(0.75, 0.12, 0.18)
              : stampLabel === 'PAID' || stampLabel === 'APPROVED' || stampLabel === 'VERIFIED'
              ? rgb(0.05, 0.48, 0.32)
              : rgb(0.12, 0.28, 0.62);
          page.drawRectangle({
            x: fx,
            y: fy,
            width: fw,
            height: fh,
            borderColor: stampColor,
            borderWidth: 1.8,
            color: rgb(1, 1, 1),
            opacity: 0.92,
          });
          const fontSize = Math.max(8, Math.min(14, fh * 0.48));
          const textWidth = helvetica.widthOfTextAtSize(stampLabel, fontSize);
          page.drawText(stampLabel, {
            x: fx + Math.max(4, (fw - textWidth) / 2),
            y: fy + (fh - fontSize) / 2 + 1.5,
            size: fontSize,
            font: helvetica,
            color: stampColor,
          });
        }
      }

      const clientIp = await fetchClientIpAddress();
      const firstRecipientSigField =
        payload.manifest.fields.find((f) => f.type === 'signature') || payload.manifest.fields[0];
      const recipientSigId = generateFieldVerificationCode(
        payload.manifest.envelopeId,
        payload.manifest.recipientEmail || payload.manifest.recipientName,
        firstRecipientSigField?.id || 'recipient-sig'
      );
      const recipientConsentId = generateEnvelopeUuid();

      const signersList = [];
      if (payload.manifest.senderAudit) {
        const s = payload.manifest.senderAudit;
        signersList.push({
          name: s.name,
          email: s.email || 'Sender',
          role: s.role || 'Party 1 (Sender)',
          company: s.company || payload.manifest.senderCompany,
          signatureId:
            s.signatureId ||
            generateFieldVerificationCode(payload.manifest.envelopeId, s.email || s.name, 'sender-sig'),
          consentId: s.consentId || generateEnvelopeUuid(),
          signatureAdoption: 'Electronic Signature Adopted (Party 1)',
          authMethod: 'Zero-Knowledge Pre-Sign (Originator Session)',
          ipAddress: s.ipAddress || payload.manifest.senderIp || 'Originator Session',
          userAgent: s.userAgent || 'Local Browser',
          sentUtc: payload.manifest.createdUtc,
          viewedUtc: payload.manifest.createdUtc,
          consentUtc: s.signedUtc,
          signedUtc: s.signedUtc,
          signaturePngBytes: base64ToUint8(s.signaturePngBase64),
        });
      }
      signersList.push({
        name: payload.manifest.recipientName,
        email: payload.manifest.recipientEmail,
        role: payload.manifest.recipientRole,
        signatureId: recipientSigId,
        consentId: recipientConsentId,
        signatureAdoption:
          padMode === 'draw'
            ? 'Drawn Electronic Signature'
            : padMode === 'type'
            ? 'Pre-selected Typed Style'
            : 'Uploaded Signature Image',
        authMethod: 'Encrypted Email Link + Electronic Record Consent',
        ipAddress: clientIp,
        userAgent: navigator.userAgent,
        sentUtc: payload.manifest.createdUtc,
        viewedUtc,
        consentUtc: consentUtc || signedUtc,
        signedUtc,
        signaturePngBytes,
      });

      const signatureCount =
        payload.manifest.fields.filter((f) => f.type === 'signature').length +
        (payload.manifest.senderAudit ? 1 : 0);
      const initialsCount = payload.manifest.fields.filter((f) => f.type === 'initials').length;
      const tzLabel = (() => {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        } catch {
          return 'UTC';
        }
      })();

      const certPage = await appendAuditCertificate(pdfDoc, {
        envelopeId: payload.manifest.envelopeId,
        documentTitle: payload.manifest.documentTitle,
        preSignSha256: payload.manifest.preSignSha256,
        completedAtUtc: signedUtc,
        senderCompany: payload.manifest.senderCompany,
        originatorName: payload.manifest.senderName,
        originatorEmail: payload.manifest.senderEmail,
        originatorIp: payload.manifest.senderIp || payload.manifest.senderAudit?.ipAddress,
        signatureCount,
        initialsCount,
        timeZoneLabel: tzLabel,
        signers: signersList,
      });

      const placeholderBytes = await injectPkcs7Placeholder(pdfDoc, certPage, {
        reason: `Electronically signed by ${payload.manifest.recipientName} via ISA Sign`,
        contactInfo: payload.manifest.recipientEmail,
      });

      const sealed = await sealPdfWithPkcs7(placeholderBytes, {
        preSignSha256: payload.manifest.preSignSha256,
        signerCommonName: `${payload.manifest.recipientName} (${payload.manifest.recipientEmail})`,
      });

      const verification = await verifySealedPdf(sealed.sealedPdfBytes);

      await publishCompletedSealedPdf(envelopeId, keyBase64Url, sealed.sealedPdfBytes, {
        completedUtc: signedUtc,
        signerName: payload.manifest.recipientName,
        signerEmail: payload.manifest.recipientEmail,
        postSignSha256: sealed.postSignSha256,
      });

      // Automatically email the completed, Tamper-Proof Sealed PDF as an attachment to BOTH sender and signer
      let emailedParties: string[] = [];
      try {
        const emailResp = await fetch(`${getIsaSignApiBase()}/api/isa-sign/send-completed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderEmail: payload.manifest.senderEmail,
            senderName: payload.manifest.senderName,
            senderCompany: payload.manifest.senderCompany,
            recipientEmail: payload.manifest.recipientEmail,
            recipientName: payload.manifest.recipientName,
            docTitle: payload.manifest.documentTitle,
            envelopeId: payload.manifest.envelopeId,
            completedUtc: signedUtc,
            postSignSha256: sealed.postSignSha256,
            pdfBase64: uint8ToBase64(sealed.sealedPdfBytes),
          }),
        });
        const emailData = await emailResp.json().catch(() => ({}));
        if (emailResp.ok && emailData?.sent && Array.isArray(emailData?.recipients)) {
          emailedParties = emailData.recipients;
        }
      } catch {
        // Download button remains available as fallback
      }

      setSealedResult({
        bytes: sealed.sealedPdfBytes,
        postSignSha256: sealed.postSignSha256,
        isValid: verification.isValid,
        signedUtc,
        emailedTo: emailedParties,
      });
    } finally {
      setIsSealing(false);
    }
  };

  const handleDownloadSealed = () => {
    if (!sealedResult || !payload) return;
    const blob = new Blob([new Uint8Array(sealedResult.bytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const base = payload.manifest.documentTitle.replace(/\.pdf$/i, '');
    a.href = url;
    a.download = `${base}_ISA_Signed_Sealed.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen w-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top DocuSign-style Bar */}
      <header
        style={{ paddingTop: 'max(env(safe-area-inset-top, 12px), 12px)' }}
        className="bg-slate-900 border-b border-slate-800 px-4 sm:px-6 pb-3 flex items-center justify-between sticky top-0 z-30"
      >
        <div className="flex items-center space-x-3">
          <img src={appLogo} alt="ISA Secured PDF" className="w-9 h-9 rounded-xl border border-cyan-500/30" />
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-extrabold text-sm sm:text-base text-white">ISA Sign™</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                <ShieldCheck className="w-2.5 h-2.5" />
                <span>Tamper-Proof Sealed</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate max-w-[220px] sm:max-w-md">
              {payload
                ? `${payload.manifest.documentTitle} · ${numPages} Pages · From ${payload.manifest.senderName}${payload.manifest.senderCompany ? ` (${payload.manifest.senderCompany})` : ''}`
                : 'Decrypting envelope...'}
            </p>
          </div>
        </div>

        <button
          onClick={onExit}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center space-x-1"
        >
          <X className="w-4 h-4" />
          <span>Exit</span>
        </button>
      </header>

      {loadError ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-6 text-center space-y-3">
            <h2 className="text-base font-bold text-rose-300">Unable to Open Signing Envelope</h2>
            <p className="text-xs text-slate-300">{loadError}</p>
            <button onClick={onExit} className="px-4 py-2 rounded-lg bg-slate-800 text-xs font-bold text-white">
              Return to ISA Secured PDF
            </button>
          </div>
        </div>
      ) : sealedResult && payload ? (
        /* Completed & Cryptographically Sealed Screen */
        <div className="flex-1 flex items-center justify-center p-5">
          <div className="max-w-xl w-full bg-slate-900 border border-emerald-500/40 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 flex items-center justify-center">
                <ShieldCheck className="w-7 h-7 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-white">Document Signed &amp; Tamper-Proof Sealed</h2>
                <p className="text-xs text-emerald-300 font-semibold">
                  Tamper-Proof Seal Verified: {sealedResult.isValid ? 'VALID ✓' : 'CHECK'} · Certificate of Completion &amp; Legal Disclosure Attached
                </p>
              </div>
            </div>

            {sealedResult.emailedTo && sealedResult.emailedTo.length > 0 && (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-start space-x-2.5 text-xs text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-emerald-300">
                    Signed &amp; Sealed PDF Emailed Automatically ✓
                  </div>
                  <div className="text-slate-300 mt-0.5">
                    Attached copy sent to: <span className="font-mono text-white">{sealedResult.emailedTo.join(', ')}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5 text-xs">
              <div>
                <span className="text-slate-400">Envelope ID:</span>{' '}
                <span className="font-mono text-white">{payload.manifest.envelopeId}</span>
              </div>
              <div>
                <span className="text-slate-400">Signed By:</span>{' '}
                <span className="font-semibold text-white">
                  {payload.manifest.recipientName} ({payload.manifest.recipientEmail})
                </span>
              </div>
              <div>
                <span className="text-slate-400">Signed UTC:</span>{' '}
                <span className="font-mono text-white">{sealedResult.signedUtc}</span>
              </div>
              <div className="break-all">
                <span className="text-slate-400">Post-Sign SHA-256:</span>{' '}
                <span className="font-mono text-cyan-300">{sealedResult.postSignSha256}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={handleDownloadSealed}
                className="sm:col-span-2 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>Download Sealed PDF</span>
              </button>

              <button
                onClick={onExit}
                className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm flex items-center justify-center space-x-2 border border-slate-700"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Done</span>
              </button>
            </div>

            {/* Viral Recipient Loop — Zero-Cost Product-Led Acquisition */}
            <div className="mt-4 p-4 rounded-2xl bg-gradient-to-br from-emerald-950/50 via-slate-900 to-cyan-950/40 border border-emerald-500/30 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                    Sealed Privately with ISA Sign™
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    Need to send or sign your own confidential PDFs?
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    Send 3 free documents on Web (or 2 free on iPhone &amp; Android) with zero plaintext cloud storage — no credit card required.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="https://www.isasecuredpdf.com/isa-sign"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition"
                >
                  Send 3 Free Docs on Web →
                </a>
                <a
                  href="https://apps.apple.com/us/app/isa-secured-pdf-editor-scanner/id6808373104"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-xs transition"
                >
                  iPhone &amp; iPad App
                </a>
                <a
                  href="https://play.google.com/store/apps/details?id=com.isasecuredpdf.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-xs transition"
                >
                  Android App
                </a>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Active Continuous Multi-Page Signing Ceremony */
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* e-Sign Consent & Guided Progress Bar */}
          <div className="bg-slate-900/95 border-b border-slate-800 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-[61px] z-20">
            <label className="flex items-center space-x-2.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => {
                  setConsentChecked(e.target.checked);
                  if (e.target.checked && !consentUtc) {
                    setConsentUtc(new Date().toISOString());
                  }
                }}
                className="w-4 h-4 accent-cyan-500 rounded"
              />
              <span>
                I agree to use electronic records and signatures (<strong>ESIGN, UETA, PIPEDA &amp; eIDAS</strong>).{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDisclosureOpen(true);
                  }}
                  className="underline text-cyan-300 hover:text-cyan-200 font-bold"
                >
                  View Disclosure
                </button>
              </span>
            </label>

            <div className="flex items-center space-x-3">
              <span className="text-xs font-bold text-slate-300 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                {signedFieldIds.size} / {signatureFields.length} Signed
              </span>

              {!allSignatureFieldsDone ? (
                <button
                  onClick={handleJumpToNextField}
                  className="px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center space-x-1.5 shadow-md"
                >
                  <span>{signaturePngBytes ? `Next Sign (Page ${nextUnsignedField?.pageNumber})` : 'Start Signing'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  disabled={!consentChecked || isSealing}
                  onClick={handleFinishAndSeal}
                  className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs flex items-center space-x-1.5 shadow-lg disabled:opacity-40"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isSealing ? 'Applying Tamper-Proof Seal...' : 'Finish & Apply Tamper-Proof Seal'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Continuous Multi-Page Document Stream */}
          <div className="flex-1 overflow-auto p-4 sm:p-6 space-y-6">
            {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => {
              const pageFields: IsaSignField[] =
                payload?.manifest.fields.filter((f) => f.pageNumber === pageNum) ?? [];
              return (
                <div key={pageNum} className="flex flex-col items-center space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Page {pageNum} of {numPages}
                  </div>
                  <div className="relative w-fit mx-auto shadow-2xl border border-slate-700 bg-white">
                    <canvas
                      ref={(el) => {
                        canvasRefs.current[pageNum] = el;
                      }}
                      className="block max-w-full h-auto"
                    />
                    {pageFields.map((field) => {
                      const isSigned = signedFieldIds.has(field.id);
                      const isNextTarget = nextUnsignedField?.id === field.id;
                      return (
                        <button
                          key={field.id}
                          ref={(el) => {
                            fieldRefs.current[field.id] = el;
                          }}
                          type="button"
                          onClick={() => handleFieldClick(field)}
                          style={{
                            left: `${field.xPct * 100}%`,
                            top: `${field.yPct * 100}%`,
                            width: `${field.wPct * 100}%`,
                            height: `${field.hPct * 100}%`,
                          }}
                          className={`absolute rounded-md border-2 flex items-center justify-center transition ${
                            field.type === 'signature'
                              ? isSigned
                                ? 'bg-white/95 border-emerald-500'
                                : isNextTarget
                                ? 'bg-amber-400/40 border-amber-500 animate-pulse hover:bg-amber-400/55 ring-2 ring-amber-400/50'
                                : 'bg-amber-400/25 border-amber-400 hover:bg-amber-400/45'
                              : field.type === 'initials'
                              ? isSigned
                                ? 'bg-white/95 border-indigo-500 text-slate-900'
                                : isNextTarget
                                ? 'bg-violet-400/40 border-violet-500 animate-pulse hover:bg-violet-400/55 ring-2 ring-violet-400/50'
                                : 'bg-violet-400/25 border-violet-500 hover:bg-violet-400/45'
                              : 'bg-cyan-50/90 border-cyan-500 text-slate-900 text-[8px] sm:text-xs font-bold overflow-hidden px-1'
                          }`}
                        >
                          {field.type === 'signature' ? (
                            isSigned && signatureDataUrl ? (
                              <div className="flex flex-col items-center justify-center w-full h-full px-1 py-0.5 overflow-hidden">
                                <img
                                  src={signatureDataUrl}
                                  alt="Signature"
                                  className="max-h-[70%] max-w-full object-contain"
                                />
                                <span className="text-[6px] sm:text-[8px] font-mono font-bold text-slate-600 leading-none truncate max-w-full">
                                  {generateFieldVerificationCode(
                                    payload?.manifest.envelopeId || envelopeId,
                                    payload?.manifest.recipientEmail || payload?.manifest.recipientName || '',
                                    field.id
                                  )}
                                </span>
                              </div>
                            ) : (
                              <span className="bg-amber-400 text-slate-950 font-extrabold text-[9px] sm:text-[11px] px-1.5 sm:px-2 py-0.5 rounded shadow flex items-center space-x-1 whitespace-nowrap">
                                <PenTool className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                                <span>{signaturePngBytes ? 'Tap to Sign' : 'Sign Here'}</span>
                              </span>
                            )
                          ) : field.type === 'initials' ? (
                            isSigned ? (
                              <span className="font-serif italic font-extrabold text-xs sm:text-sm text-slate-900 whitespace-nowrap leading-none">
                                {recipientInitials || 'IN'}
                              </span>
                            ) : (
                              <span className="bg-violet-500 text-white font-extrabold text-[9px] sm:text-[10px] px-2 py-0.5 rounded shadow whitespace-nowrap min-w-[40px] text-center">
                                Initial
                              </span>
                            )
                          ) : field.type === 'date' ? (
                            <span className="whitespace-nowrap truncate leading-none">{signedDateStr}</span>
                          ) : field.type === 'name' ? (
                            <span className="whitespace-nowrap truncate leading-none">{typedFullName || payload?.manifest.recipientName}</span>
                          ) : field.type === 'text' ? (
                            <input
                              type="text"
                              value={textFieldValues[field.id] ?? ''}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                setTextFieldValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                              }
                              placeholder={field.label || 'Enter text...'}
                              className="w-full h-full bg-white/95 px-1.5 text-[11px] font-medium text-slate-900 rounded outline-none"
                            />
                          ) : field.type === 'stamp' ? (
                            <div className="w-full h-full flex items-center justify-center rounded border-2 border-emerald-600 bg-white/95 text-emerald-700 font-black tracking-widest uppercase text-[10px] sm:text-xs px-1 truncate">
                              {(field.value || field.label || 'APPROVED').toUpperCase()}
                            </div>
                          ) : (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                setCheckboxValues((prev) => ({
                                  ...prev,
                                  [field.id]: !prev[field.id],
                                }));
                              }}
                              className="w-full h-full flex items-center justify-center bg-white/90 rounded cursor-pointer text-slate-900 font-extrabold text-sm"
                            >
                              {checkboxValues[field.id] ? '☑' : '☐'}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Bottom Finish Signing Bar (DocuSign-style end-of-document action) */}
            <div className="max-w-3xl mx-auto bg-slate-900 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xl">
              <div className="space-y-1 text-center sm:text-left">
                <div className="text-sm font-extrabold text-white">
                  {allSignatureFieldsDone
                    ? 'All Signature Fields Completed!'
                    : `${signedFieldIds.size} of ${signatureFields.length} Signature Fields Completed`}
                </div>
                <p className="text-xs text-slate-400">
                  {!consentChecked
                    ? 'Check the e-Sign consent box at the top (or below) to finish and seal.'
                    : allSignatureFieldsDone
                    ? 'Click Finish & Apply Tamper-Proof Seal to generate your Certificate of Completion.'
                    : 'Click Next Sign to jump to the remaining signature box.'}
                </p>
                {!consentChecked && (
                  <label className="inline-flex items-center space-x-2 text-xs text-cyan-300 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => {
                        setConsentChecked(e.target.checked);
                        if (e.target.checked && !consentUtc) {
                          setConsentUtc(new Date().toISOString());
                        }
                      }}
                      className="w-4 h-4 accent-cyan-500 rounded"
                    />
                    <span>
                      I agree to electronic records &amp; signatures (ESIGN / UETA / PIPEDA / eIDAS){' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setIsDisclosureOpen(true);
                        }}
                        className="underline text-cyan-300 hover:text-cyan-200 font-bold"
                      >
                        View Disclosure
                      </button>
                    </span>
                  </label>
                )}
              </div>

              {!allSignatureFieldsDone ? (
                <button
                  onClick={handleJumpToNextField}
                  className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center space-x-2 shadow-lg shrink-0"
                >
                  <span>Next Sign (Page {nextUnsignedField?.pageNumber})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  disabled={!consentChecked || isSealing}
                  onClick={handleFinishAndSeal}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-sm flex items-center space-x-2 shadow-xl disabled:opacity-40 shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isSealing ? 'Applying Tamper-Proof Seal...' : 'Finish & Apply Tamper-Proof Seal'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pre-Consent Electronic Record & Signature Disclosure Modal (ESIGN 15 U.S.C. § 7001(c)) */}
      {isDisclosureOpen && (
        <div className="fixed inset-0 z-[210] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                Electronic Record &amp; Signature Disclosure
              </h3>
              <button
                type="button"
                onClick={() => setIsDisclosureOpen(false)}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <p>
                <strong className="text-white">1. Consent to Electronic Records &amp; Signatures:</strong>{' '}
                By checking &ldquo;I agree&rdquo; and signing through ISA Sign™, you affirmatively consent to conduct this transaction electronically with{' '}
                <strong className="text-cyan-300">
                  {payload?.manifest.senderCompany || payload?.manifest.senderName || 'the Sender'}
                </strong>{' '}
                pursuant to the U.S. ESIGN Act (15 U.S.C. § 7001), UETA, Canadian PIPEDA, and EU eIDAS Standard.
              </p>
              <p>
                <strong className="text-white">2. Getting Paper Copies:</strong>{' '}
                You may download and print the completed Tamper-Proof Sealed PDF immediately after signing or from your completion email. You may also request a paper copy at no charge by contacting{' '}
                <strong className="text-white">{payload?.manifest.senderEmail || 'the Sender'}</strong>.
              </p>
              <p>
                <strong className="text-white">3. Right to Withdraw Consent &amp; Consequences:</strong>{' '}
                You may withdraw consent at any time before signing by closing this page without signing, or for future records by emailing{' '}
                <strong className="text-white">{payload?.manifest.senderEmail || 'the Sender'}</strong>. Withdrawing consent does not invalidate already-executed records and may slow future paper processing.
              </p>
              <p>
                <strong className="text-white">4. Hardware &amp; Software Requirements:</strong>{' '}
                A modern web browser (Chrome, Edge, Safari, or Firefox), internet access to open this encrypted envelope, and any standard PDF viewer to save or print the final sealed document.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsDisclosureOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setConsentChecked(true);
                  if (!consentUtc) setConsentUtc(new Date().toISOString());
                  setIsDisclosureOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white"
              >
                I Agree &amp; Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Signature Capture Modal */}
      {isPadOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Adopt Your Electronic Signature</h3>
              <button onClick={() => setIsPadOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex space-x-2">
              <button
                onClick={() => setPadMode('draw')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  padMode === 'draw' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Draw
              </button>
              <button
                onClick={() => setPadMode('type')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  padMode === 'type' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Type
              </button>
              <button
                onClick={() => setPadMode('upload')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  padMode === 'upload' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Upload JPG/PNG
              </button>
            </div>

            {padMode === 'draw' ? (
              <div className="space-y-2">
                <div className="bg-white rounded-xl border border-slate-300 overflow-hidden">
                  <canvas ref={sigCanvasRef} className="w-full h-40 touch-none" />
                </div>
                <button
                  onClick={() => sigPadRef.current?.clear()}
                  className="text-xs text-slate-400 hover:text-white flex items-center space-x-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
            ) : padMode === 'upload' ? (
              <SignatureUploadAlphaBox
                processedDataUrl={uploadedAlphaUrl}
                onChangeProcessed={setUploadedAlphaUrl}
              />
            ) : (
              <div className="space-y-2">
                <input
                  type="text"
                  value={typedSigText}
                  onChange={(e) => setTypedSigText(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  placeholder="Type your full name"
                />
                <div className="bg-white rounded-xl p-4 text-center text-3xl italic font-serif text-slate-900">
                  {typedSigText || 'Your Signature'}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2">
              <label className="text-xs font-semibold text-slate-300 shrink-0">Your Initials:</label>
              <input
                type="text"
                maxLength={4}
                value={recipientInitials}
                onChange={(e) => setRecipientInitials(e.target.value.toUpperCase())}
                className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-center text-sm font-bold text-cyan-300 uppercase"
                placeholder="SM"
              />
            </div>

            <button
              onClick={handleApplySignature}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-sm"
            >
              Adopt &amp; Apply Signature + Initials
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
