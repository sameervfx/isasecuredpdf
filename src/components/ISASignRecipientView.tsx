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
  fetchEncryptedEnvelope,
  generateFieldVerificationCode,
  publishCompletedSealedPdf,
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
  const [signedDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [typedFullName, setTypedFullName] = useState('');
  const [recipientInitials, setRecipientInitials] = useState('');
  const [textFieldValues, setTextFieldValues] = useState<Record<string, string>>({});
  const [checkboxValues, setCheckboxValues] = useState<Record<string, boolean>>({});

  // Signature pad modal
  const [isPadOpen, setIsPadOpen] = useState(false);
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

  const handleApplySignature = async () => {
    let dataUrl = '';
    if (padMode === 'draw' && sigPadRef.current) {
      if (sigPadRef.current.isEmpty()) return;
      dataUrl = sigPadRef.current.toDataURL('image/png');
    } else if (padMode === 'upload') {
      if (!uploadedAlphaUrl) return;
      dataUrl = uploadedAlphaUrl;
    } else {
      const name = typedSigText.trim() || payload?.manifest.recipientName || 'Signed';
      const c = document.createElement('canvas');
      c.width = 520;
      c.height = 150;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'italic 48px Georgia, "Times New Roman", serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, 20, 78);
      }
      dataUrl = c.toDataURL('image/png');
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
          const labelH = 10;
          const availH = Math.max(12, fh - labelH - 8);
          const scale = Math.min((fw - 8) / sigImg.width, availH / sigImg.height);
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
            x: fx + (fw - drawW) / 2,
            y: fy + labelH + (availH - drawH) / 2,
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
        }
      }

      const signersList = [];
      if (payload.manifest.senderAudit) {
        const s = payload.manifest.senderAudit;
        signersList.push({
          name: s.name,
          email: s.email || 'Sender',
          role: s.role || 'Party 1 (Sender / Realtor)',
          authMethod: 'Zero-Knowledge Pre-Sign (Host Session)',
          ipAddress: 'Sender-Local Session',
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
        authMethod: 'Zero-Knowledge AES-256-GCM Link + e-Consent',
        ipAddress: 'Client-Local Session',
        userAgent: navigator.userAgent,
        sentUtc: payload.manifest.createdUtc,
        viewedUtc,
        consentUtc: consentUtc || signedUtc,
        signedUtc,
        signaturePngBytes,
      });

      const certPage = await appendAuditCertificate(pdfDoc, {
        envelopeId: payload.manifest.envelopeId,
        documentTitle: payload.manifest.documentTitle,
        preSignSha256: payload.manifest.preSignSha256,
        completedAtUtc: signedUtc,
        signers: signersList,
      });

      const placeholderBytes = await injectPkcs7Placeholder(pdfDoc, certPage, {
        reason: `Electronically signed by ${payload.manifest.recipientName} via ISA Sign Zero-Knowledge Engine`,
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

      setSealedResult({
        bytes: sealed.sealedPdfBytes,
        postSignSha256: sealed.postSignSha256,
        isValid: verification.isValid,
        signedUtc,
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
      <header className="bg-slate-900 border-b border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center space-x-3">
          <img src={appLogo} alt="ISA Secured PDF" className="w-9 h-9 rounded-xl border border-cyan-500/30" />
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-extrabold text-sm sm:text-base text-white">ISA Sign™</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                <Lock className="w-2.5 h-2.5" />
                <span>Zero-Knowledge</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate max-w-[220px] sm:max-w-md">
              {payload ? `${payload.manifest.documentTitle} · ${numPages} Pages · From ${payload.manifest.senderName}` : 'Decrypting envelope...'}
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
                <h2 className="text-lg font-extrabold text-white">Document Signed &amp; Cryptographically Sealed</h2>
                <p className="text-xs text-emerald-300 font-semibold">
                  PKCS#7 Detached Seal Verified: {sealedResult.isValid ? 'VALID ✓' : 'CHECK'} · Certificate of Completion Attached
                </p>
              </div>
            </div>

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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={handleDownloadSealed}
                className="py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>Download Sealed PDF</span>
              </button>

              <button
                onClick={() => {
                  const sub = encodeURIComponent(`Signed & Sealed: ${payload.manifest.documentTitle}`);
                  const body = encodeURIComponent(
                    `Hi ${payload.manifest.senderName},\n\nI have electronically signed and sealed "${payload.manifest.documentTitle}" via ISA Sign™.\n\nEnvelope ID: ${payload.manifest.envelopeId}\nPost-Sign SHA-256: ${sealedResult.postSignSha256}\n\n(Please see the attached signed PDF.)`
                  );
                  window.open(
                    `mailto:${encodeURIComponent(payload.manifest.senderEmail || '')}?subject=${sub}&body=${body}`,
                    '_blank'
                  );
                }}
                className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm flex items-center justify-center space-x-2 border border-slate-700"
              >
                <Mail className="w-4 h-4 text-cyan-400" />
                <span>Reply to Sender</span>
              </button>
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
                I agree to use electronic records and signatures (<strong>ESIGN, UETA, PIPEDA &amp; eIDAS</strong>).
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
                  <span>{isSealing ? 'Sealing PKCS#7...' : 'Finish & Cryptographically Seal'}</span>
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
                              : 'bg-cyan-50/90 border-cyan-500 text-slate-900 text-xs font-bold'
                          }`}
                        >
                          {field.type === 'signature' ? (
                            isSigned && signatureDataUrl ? (
                              <div className="flex flex-col items-center justify-center w-full h-full px-1 py-0.5">
                                <img
                                  src={signatureDataUrl}
                                  alt="Signature"
                                  className="max-h-[74%] max-w-full object-contain"
                                />
                                <span className="text-[8px] font-mono font-bold text-slate-600 leading-none truncate max-w-full">
                                  {generateFieldVerificationCode(
                                    payload?.manifest.envelopeId || envelopeId,
                                    payload?.manifest.recipientEmail || payload?.manifest.recipientName || '',
                                    field.id
                                  )}
                                </span>
                              </div>
                            ) : (
                              <span className="bg-amber-400 text-slate-950 font-extrabold text-[11px] px-2 py-0.5 rounded shadow flex items-center space-x-1">
                                <PenTool className="w-3 h-3" />
                                <span>{signaturePngBytes ? 'Click to Sign' : 'Sign Here'}</span>
                              </span>
                            )
                          ) : field.type === 'initials' ? (
                            isSigned ? (
                              <span className="font-serif italic font-extrabold text-sm text-slate-900">
                                {recipientInitials || 'IN'}
                              </span>
                            ) : (
                              <span className="bg-violet-500 text-white font-extrabold text-[10px] px-2.5 py-0.5 rounded shadow whitespace-nowrap min-w-[46px] text-center">
                                Initial
                              </span>
                            )
                          ) : field.type === 'date' ? (
                            <span>{signedDateStr}</span>
                          ) : field.type === 'name' ? (
                            <span>{typedFullName || payload?.manifest.recipientName}</span>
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
                    ? 'Click Finish & Cryptographically Seal to generate your Certificate of Completion & PKCS#7 seal.'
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
                    <span>I agree to electronic records &amp; signatures (ESIGN / UETA / PIPEDA / eIDAS)</span>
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
                  <span>{isSealing ? 'Sealing PKCS#7...' : 'Finish & Cryptographically Seal'}</span>
                </button>
              )}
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
