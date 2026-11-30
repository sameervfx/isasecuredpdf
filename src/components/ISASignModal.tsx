import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileCheck2,
  Lock,
  Mail,
  PenTool,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  Calendar,
  Upload,
  X,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
}
import SignaturePad from 'signature_pad';
import appLogo from '../assets/app_logo.png';
import { SignatureUploadAlphaBox } from './SignatureUploadAlphaBox';
import { computeSha256Hex, verifySealedPdf, type VerifySealedPdfResult } from '../lib/crypto/isaPdfSealer';
import {
  buildSigningUrl,
  encryptEnvelopePayload,
  fetchCompletedSealedPdf,
  generateEnvelopeUuid,
  generateFieldVerificationCode,
  publishEncryptedEnvelope,
  uint8ToBase64,
  type CompletedEnvelopeBlob,
  type IsaSignField,
  type SenderAuditInfo,
} from '../lib/crypto/isaEnvelopeCrypto';

interface ISASignModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'send' | 'verify';
  pdfBytes: Uint8Array | null;
  documentTitle: string;
  onOpenSigningUrl: (signingUrl: string) => void;
}

export const ISASignModal: React.FC<ISASignModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'send',
  pdfBytes,
  documentTitle,
  onOpenSigningUrl,
}) => {
  const [activeTab, setActiveTab] = useState<'send' | 'verify'>(initialTab);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Envelope metadata
  const [docTitle, setDocTitle] = useState(documentTitle || 'Agreement.pdf');
  const [preSignSha256, setPreSignSha256] = useState<string>('');
  const [senderName, setSenderName] = useState('Sameer');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderRole, setSenderRole] = useState('Realtor / Listing Agent');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientRole, setRecipientRole] = useState('Client / Buyer');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState(
    'Please review and electronically sign this agreement using ISA Sign™ (100% Zero-Knowledge end-to-end encrypted).'
  );

  // Party 1 (Sender / Realtor Pre-Sign) state
  const [senderPreSignEnabled, setSenderPreSignEnabled] = useState(false);
  const [senderSigDataUrl, setSenderSigDataUrl] = useState('');
  const [senderSigPngBytes, setSenderSigPngBytes] = useState<Uint8Array | null>(null);
  const [senderSignedUtc, setSenderSignedUtc] = useState('');
  const [isSenderPadOpen, setIsSenderPadOpen] = useState(false);
  const [senderPadMode, setSenderPadMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [senderTypedText, setSenderTypedText] = useState('Sameer');
  const [senderInitials, setSenderInitials] = useState('SM');
  const [senderUploadedAlphaUrl, setSenderUploadedAlphaUrl] = useState('');
  const senderCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const senderPadRef = useRef<SignaturePad | null>(null);
  const [senderFields, setSenderFields] = useState<IsaSignField[]>([
    { id: 'p1-sig', type: 'signature', pageNumber: 1, xPct: 0.088, yPct: 0.648, wPct: 0.37, hPct: 0.066, required: true },
    { id: 'p1-name', type: 'name', pageNumber: 1, xPct: 0.088, yPct: 0.742, wPct: 0.37, hPct: 0.03, required: true },
    { id: 'p1-date', type: 'date', pageNumber: 1, xPct: 0.088, yPct: 0.802, wPct: 0.37, hPct: 0.03, required: true },
  ]);

  // Party 2 (Recipient) field placement
  const [fields, setFields] = useState<IsaSignField[]>([
    {
      id: 'sig-1',
      type: 'signature',
      pageNumber: 1,
      xPct: 0.535,
      yPct: 0.648,
      wPct: 0.37,
      hPct: 0.066,
      required: true,
    },
    {
      id: 'name-1',
      type: 'name',
      pageNumber: 1,
      xPct: 0.535,
      yPct: 0.742,
      wPct: 0.37,
      hPct: 0.03,
      required: true,
    },
    {
      id: 'date-1',
      type: 'date',
      pageNumber: 1,
      xPct: 0.535,
      yPct: 0.802,
      wPct: 0.37,
      hPct: 0.03,
      required: true,
    },
  ]);
  const [activeParty, setActiveParty] = useState<'sender' | 'recipient'>('recipient');
  const [activeFieldTool, setActiveFieldTool] = useState<'signature' | 'initials' | 'date' | 'name'>('signature');
  const [previewPage, setPreviewPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Publishing state
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [generatedUrl, setGeneratedUrl] = useState('');
  const [generatedEnvelopeId, setGeneratedEnvelopeId] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [completedDoc, setCompletedDoc] = useState<{
    pdfBytes: Uint8Array;
    meta: CompletedEnvelopeBlob;
  } | null>(null);

  // Verify Seal tab state
  const [verifyResult, setVerifyResult] = useState<VerifySealedPdfResult | null>(null);
  const [verifyFileName, setVerifyFileName] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setDocTitle(documentTitle || 'Agreement.pdf');
    setEmailSubject(`Please Sign: ${documentTitle || 'Agreement.pdf'} — ISA Sign™`);
    setStep(1);
    setPublishError('');
    setGeneratedUrl('');
    setCopiedLink(false);
  }, [isOpen, initialTab, documentTitle]);

  useEffect(() => {
    if (!isOpen || !pdfBytes || pdfBytes.length === 0) {
      setPreSignSha256('');
      return;
    }
    let cancelled = false;
    computeSha256Hex(pdfBytes).then((hex) => {
      if (!cancelled) setPreSignSha256(hex);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, pdfBytes]);

  // Poll for completed signed PDF returned by Client while on Step 3
  useEffect(() => {
    if (!isOpen || step !== 3 || !generatedEnvelopeId || !generatedKey || completedDoc) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const found = await fetchCompletedSealedPdf(generatedEnvelopeId, generatedKey);
        if (!cancelled && found) setCompletedDoc(found);
      } catch {
        // ignore while pending
      }
    };
    poll();
    const timer = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isOpen, step, generatedEnvelopeId, generatedKey, completedDoc]);

  // Render PDF page preview for Step 2 (Field Placement)
  useEffect(() => {
    if (!isOpen || activeTab !== 'send' || step !== 2 || !pdfBytes || !previewCanvasRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
        const pdf = await loadingTask.promise;
        if (cancelled) return;
        setTotalPages(pdf.numPages);
        const pageNum = Math.min(Math.max(1, previewPage), pdf.numPages);
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.15 });
        const canvas = previewCanvasRef.current;
        if (!canvas || cancelled) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        await page.render({ canvasContext: ctx, viewport }).promise;
      } catch (err) {
        console.error('ISASignModal preview render error:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, step, pdfBytes, previewPage]);

  // Init Sender SignaturePad when modal opens
  useEffect(() => {
    if (!isSenderPadOpen || senderPadMode !== 'draw' || !senderCanvasRef.current) return;
    const canvas = senderCanvasRef.current;
    canvas.width = canvas.offsetWidth * 2;
    canvas.height = canvas.offsetHeight * 2;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.scale(2, 2);
    const pad = new SignaturePad(canvas, {
      penColor: '#0f172a',
      minWidth: 1.5,
      maxWidth: 3.2,
    });
    senderPadRef.current = pad;
    return () => {
      pad.off();
    };
  }, [isSenderPadOpen, senderPadMode]);

  if (!isOpen) return null;

  const handleAdoptSenderSignature = async () => {
    let dataUrl = '';
    if (senderPadMode === 'draw' && senderPadRef.current) {
      if (senderPadRef.current.isEmpty()) return;
      dataUrl = senderPadRef.current.toDataURL('image/png');
    } else if (senderPadMode === 'upload') {
      if (!senderUploadedAlphaUrl) return;
      dataUrl = senderUploadedAlphaUrl;
    } else {
      const name = senderTypedText.trim() || senderName || 'Realtor';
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
    setSenderSigDataUrl(dataUrl);
    setSenderSigPngBytes(pngBytes);
    setSenderSignedUtc(new Date().toISOString());
    setSenderPreSignEnabled(true);
    setIsSenderPadOpen(false);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / rect.width;
    const clickY = (e.clientY - rect.top) / rect.height;

    const wPct =
      activeFieldTool === 'signature' ? 0.28 : activeFieldTool === 'initials' ? 0.125 : 0.22;
    const hPct =
      activeFieldTool === 'signature' ? 0.08 : activeFieldTool === 'initials' ? 0.048 : 0.045;
    const xPct = Math.min(Math.max(0.02, clickX - wPct / 2), 1 - wPct - 0.02);
    const yPct = Math.min(Math.max(0.02, clickY - hPct / 2), 1 - hPct - 0.02);

    const newField: IsaSignField = {
      id: `${activeParty}-${activeFieldTool}-${Date.now()}`,
      type: activeFieldTool,
      pageNumber: previewPage,
      xPct,
      yPct,
      wPct,
      hPct,
      required: true,
    };

    if (activeParty === 'sender') {
      setSenderFields((prev) => [...prev, newField]);
    } else {
      setFields((prev) => [...prev, newField]);
    }
  };

  const handleCreateEnvelope = async () => {
    if (!pdfBytes || pdfBytes.length === 0) {
      setPublishError('Please open or load a PDF document first.');
      return;
    }
    if (!recipientName.trim() || !recipientEmail.trim()) {
      setPublishError('Please enter the recipient name and email.');
      return;
    }

    setIsPublishing(true);
    setPublishError('');
    try {
      const envelopeId = generateEnvelopeUuid();
      const createdUtc = new Date().toISOString();
      let workingPdfBytes: Uint8Array = pdfBytes;
      const sha = preSignSha256 || (await computeSha256Hex(pdfBytes));

      let senderAudit: SenderAuditInfo | undefined;
      if (senderPreSignEnabled && senderSigPngBytes) {
        const pdfDoc = await PDFDocument.load(pdfBytes);
        const pages = pdfDoc.getPages();
        const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const sigImg = await pdfDoc.embedPng(senderSigPngBytes);
        const todayStr = new Date().toISOString().slice(0, 10);

        for (const sf of senderFields) {
          const p = pages[Math.min(Math.max(0, sf.pageNumber - 1), pages.length - 1)];
          const { width, height } = p.getSize();
          const fx = sf.xPct * width;
          const fw = sf.wPct * width;
          const fh = sf.hPct * height;
          const fy = height - (sf.yPct + sf.hPct) * height;

          if (sf.type === 'signature') {
            const labelH = 10;
            const availH = Math.max(12, fh - labelH - 8);
            const scale = Math.min((fw - 8) / sigImg.width, availH / sigImg.height);
            const drawW = sigImg.width * scale;
            const drawH = sigImg.height * scale;
            const bracketColor = rgb(0.08, 0.24, 0.48);
            // Compact ISA left-bracket frame
            p.drawLine({ start: { x: fx, y: fy + 4 }, end: { x: fx, y: fy + fh - 4 }, thickness: 1.2, color: bracketColor });
            p.drawLine({ start: { x: fx, y: fy + fh - 4 }, end: { x: fx + 14, y: fy + fh - 4 }, thickness: 1.2, color: bracketColor });
            p.drawLine({ start: { x: fx, y: fy + 4 }, end: { x: fx + 14, y: fy + 4 }, thickness: 1.2, color: bracketColor });
            p.drawText('ISA Signed:', {
              x: fx + 16,
              y: fy + fh - 6.5,
              size: 5.5,
              font: helvetica,
              color: bracketColor,
            });
            p.drawImage(sigImg, {
              x: fx + (fw - drawW) / 2,
              y: fy + labelH + (availH - drawH) / 2,
              width: drawW,
              height: drawH,
            });
            const sigCode = generateFieldVerificationCode(
              envelopeId,
              senderEmail.trim() || senderName.trim() || 'Realtor',
              sf.id
            );
            p.drawText(sigCode, {
              x: fx + 16,
              y: fy + 2,
              size: 5.5,
              font: helvetica,
              color: bracketColor,
            });
          } else if (sf.type === 'initials') {
            const initials =
              senderInitials.trim().toUpperCase().slice(0, 4) ||
              (senderName.trim() || 'ISA')
                .split(/\s+/)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('')
                .slice(0, 3);
            const bracketColor = rgb(0.08, 0.24, 0.48);
            p.drawLine({ start: { x: fx, y: fy + 2 }, end: { x: fx, y: fy + fh - 2 }, thickness: 1.1, color: bracketColor });
            p.drawLine({ start: { x: fx, y: fy + fh - 2 }, end: { x: fx + 10, y: fy + fh - 2 }, thickness: 1.1, color: bracketColor });
            p.drawLine({ start: { x: fx, y: fy + 2 }, end: { x: fx + 10, y: fy + 2 }, thickness: 1.1, color: bracketColor });
            p.drawText('Initial', { x: fx + 12, y: fy + fh - 4.5, size: 5, font: helvetica, color: bracketColor });
            p.drawText(initials, { x: fx + 8, y: fy + fh * 0.28, size: 11, font: helvetica, color: rgb(0.06, 0.11, 0.22) });
          } else if (sf.type === 'name') {
            p.drawText(senderName.trim() || 'Realtor', {
              x: fx + 4,
              y: fy + fh * 0.3,
              size: 9.5,
              font: helvetica,
              color: rgb(0.06, 0.11, 0.22),
            });
          } else if (sf.type === 'date') {
            p.drawText(todayStr, {
              x: fx + 4,
              y: fy + fh * 0.3,
              size: 9.5,
              font: helvetica,
              color: rgb(0.06, 0.11, 0.22),
            });
          }
        }

        workingPdfBytes = await pdfDoc.save({ useObjectStreams: false });
        senderAudit = {
          name: senderName.trim() || 'Realtor / Sender',
          email: senderEmail.trim(),
          role: senderRole.trim() || 'Party 1 (Realtor)',
          signedUtc: senderSignedUtc || createdUtc,
          userAgent: navigator.userAgent,
          signaturePngBase64: uint8ToBase64(senderSigPngBytes),
        };
      }

      const { blob, keyBase64Url } = await encryptEnvelopePayload({
        manifest: {
          envelopeId,
          documentTitle: docTitle.trim() || 'Agreement.pdf',
          preSignSha256: sha,
          senderName: senderName.trim() || 'ISA Sign Sender',
          senderEmail: senderEmail.trim(),
          recipientName: recipientName.trim(),
          recipientEmail: recipientEmail.trim(),
          recipientRole: recipientRole.trim() || 'Client / Buyer',
          emailSubject: emailSubject.trim() || `Please Sign: ${docTitle}`,
          emailMessage: emailMessage.trim(),
          createdUtc,
          fields,
          senderAudit,
        },
        pdfBase64: uint8ToBase64(workingPdfBytes),
      });

      await publishEncryptedEnvelope(blob);
      const url = buildSigningUrl(envelopeId, keyBase64Url);
      setGeneratedEnvelopeId(envelopeId);
      setGeneratedKey(keyBase64Url);
      setCompletedDoc(null);
      setGeneratedUrl(url);
      setStep(3);
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Failed to create Zero-Knowledge envelope.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCopyLink = async () => {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(generatedUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleOpenMailClient = () => {
    if (!generatedUrl) return;
    const subject = encodeURIComponent(emailSubject || `Please Sign: ${docTitle}`);
    const body = encodeURIComponent(
      `Hi ${recipientName},\n\n` +
        `${senderName || 'Someone'} has sent you "${docTitle}" to review and electronically sign via ISA Sign™.\n\n` +
        `${emailMessage ? `${emailMessage}\n\n` : ''}` +
        `Review & Sign Document (Zero-Knowledge Encrypted Link):\n${generatedUrl}\n\n` +
        `Envelope ID: ${generatedEnvelopeId}\n` +
        `Pre-Sign SHA-256: ${preSignSha256}\n\n` +
        `Powered by ISA Secured PDF — 100% Client-Side PKCS#7 Cryptographic Sealing`
    );
    window.open(`mailto:${encodeURIComponent(recipientEmail)}?subject=${subject}&body=${body}`, '_blank');
  };

  const handleVerifyFileUpload = async (file: File) => {
    setIsVerifying(true);
    setVerifyFileName(file.name);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const res = await verifySealedPdf(buf);
      setVerifyResult(res);
    } catch (err) {
      setVerifyResult({
        isValid: false,
        signerCN: 'Unknown',
        signedAt: new Date(0),
        postSignSha256: '',
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleVerifyCurrentDoc = async () => {
    if (!pdfBytes) return;
    setIsVerifying(true);
    setVerifyFileName(documentTitle || 'Current Document.pdf');
    try {
      const res = await verifySealedPdf(pdfBytes);
      setVerifyResult(res);
    } finally {
      setIsVerifying(false);
    }
  };

  const pageFields = fields.filter((f) => f.pageNumber === previewPage);

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Branded Header */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-950/60 border-b border-slate-800 px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <img src={appLogo} alt="ISA Secured PDF" className="w-9 h-9 rounded-xl shadow-md border border-cyan-500/30" />
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">ISA Sign™</h2>
                <span className="inline-flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <Lock className="w-2.5 h-2.5" />
                  <span>Tamper-Proof Sealed</span>
                </span>
                <span
                  title="Tamper-Proof Sealed (PKCS#7): Mathematically locks the PDF's exact binary bytes in your browser. If even a single character or pixel is changed later, Adobe Acrobat and ISA Verify will flag it as altered."
                  className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-black text-cyan-300 cursor-help"
                >
                  ?
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Every signed PDF is locked with bank-grade PKCS#7 cryptography — any post-signing edit is instantly detected.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close ISA Sign"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Mode Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 px-5 pt-2.5 space-x-2 shrink-0">
          <button
            onClick={() => setActiveTab('send')}
            className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition flex items-center space-x-2 ${
              activeTab === 'send'
                ? 'border-cyan-400 text-cyan-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send for Signature</span>
          </button>
          <button
            onClick={() => setActiveTab('verify')}
            className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition flex items-center space-x-2 ${
              activeTab === 'verify'
                ? 'border-emerald-400 text-emerald-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verify PDF Seal</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'send' ? (
            <>
              {/* Stepper */}
              <div className="flex items-center justify-between bg-slate-950/70 border border-slate-800 rounded-xl px-4 py-2.5 text-xs">
                {[
                  { num: 1, label: '1. Recipients & Email' },
                  { num: 2, label: '2. Place Signature Fields' },
                  { num: 3, label: '3. Send Zero-Knowledge Link' },
                ].map((s) => (
                  <button
                    key={s.num}
                    onClick={() => {
                      if (s.num < step || (s.num === 2 && recipientName && recipientEmail)) {
                        setStep(s.num as 1 | 2 | 3);
                      }
                    }}
                    className={`font-bold flex items-center space-x-1.5 transition ${
                      step === s.num
                        ? 'text-cyan-300'
                        : step > s.num
                        ? 'text-emerald-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {step > s.num && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>

              {!pdfBytes && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                  No PDF is currently loaded in the workspace. Close this modal and open a PDF (or load the sample PDF) first.
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2 bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 space-y-2">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Document Title
                      </label>
                      <input
                        type="text"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                      {preSignSha256 && (
                        <p className="text-[10px] font-mono text-slate-400 truncate">
                          Pre-Sign SHA-256: <span className="text-cyan-300">{preSignSha256}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Your Name (Sender)</label>
                      <input
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="e.g. Sameer"
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Your Email (Optional)</label>
                      <input
                        type="email"
                        value={senderEmail}
                        onChange={(e) => setSenderEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Recipient Full Name *</label>
                      <input
                        type="text"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="e.g. Sarah"
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Recipient Email *</label>
                      <input
                        type="email"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        placeholder="wife@example.com"
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Signer Role</label>
                      <input
                        type="text"
                        value={recipientRole}
                        onChange={(e) => setRecipientRole(e.target.value)}
                        placeholder="Signer / Authorized Officer"
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Email Subject</label>
                      <input
                        type="text"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Message to Recipient</label>
                      <textarea
                        rows={2}
                        value={emailMessage}
                        onChange={(e) => setEmailMessage(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    {/* Party 1 (Realtor / Sender Pre-Sign) */}
                    <div className="sm:col-span-2 bg-indigo-950/30 border border-indigo-500/30 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-indigo-200 flex items-center space-x-2">
                          <PenTool className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Party 1 Pre-Sign (Realtor / Sender Signs First)</span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {senderSigDataUrl
                            ? `Signed as ${senderName} (${senderRole}) — will stamp onto Party 1 fields & Audit Trail.`
                            : 'Optional: Adopt your Realtor/Sender signature before sending to Client (Party 2).'}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className="flex items-center space-x-1.5 bg-slate-950/80 border border-indigo-500/30 rounded-lg px-2.5 py-1">
                          <span className="text-[11px] font-semibold text-indigo-200">Initials:</span>
                          <input
                            type="text"
                            maxLength={4}
                            value={senderInitials}
                            onChange={(e) => setSenderInitials(e.target.value.toUpperCase())}
                            className="w-14 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-center text-xs font-bold text-white uppercase"
                            placeholder="SM"
                          />
                        </div>
                        {senderSigDataUrl && (
                          <img
                            src={senderSigDataUrl}
                            alt="Sender Signature"
                            className="h-9 bg-white rounded px-2 py-0.5 border border-indigo-400/50"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSenderTypedText(senderName);
                            setIsSenderPadOpen(true);
                          }}
                          className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
                        >
                          {senderSigDataUrl ? 'Change My Signature' : 'Sign as Party 1'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {publishError && <p className="text-xs text-rose-400 font-semibold">{publishError}</p>}

                  <div className="flex justify-end pt-2">
                    <button
                      disabled={!pdfBytes}
                      onClick={() => {
                        if (!recipientName.trim() || !recipientEmail.trim()) {
                          setPublishError('Please enter Recipient Name and Recipient Email to continue.');
                          return;
                        }
                        setPublishError('');
                        setStep(2);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm shadow-lg disabled:opacity-40 transition"
                    >
                      Next: Place Signature Fields →
                    </button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {senderPreSignEnabled && (
                        <div className="flex rounded-lg bg-slate-900 border border-slate-700 p-0.5 mr-1">
                          <button
                            onClick={() => setActiveParty('sender')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                              activeParty === 'sender'
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Party 1 (You)
                          </button>
                          <button
                            onClick={() => setActiveParty('recipient')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                              activeParty === 'recipient'
                                ? 'bg-amber-500 text-slate-950'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Party 2 (Client)
                          </button>
                        </div>
                      )}
                      <span className="text-xs font-bold text-slate-400 mr-1">Place:</span>
                      <button
                        onClick={() => setActiveFieldTool('signature')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 border transition ${
                          activeFieldTool === 'signature'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Sign Here</span>
                      </button>
                      <button
                        onClick={() => setActiveFieldTool('initials')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 border transition ${
                          activeFieldTool === 'initials'
                            ? 'bg-violet-500/20 border-violet-400 text-violet-300'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Initials</span>
                      </button>
                      <button
                        onClick={() => setActiveFieldTool('date')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 border transition ${
                          activeFieldTool === 'date'
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Date Signed</span>
                      </button>
                      <button
                        onClick={() => setActiveFieldTool('name')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 border transition ${
                          activeFieldTool === 'name'
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        <Type className="w-3.5 h-3.5" />
                        <span>Full Name</span>
                      </button>

                      {totalPages > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const autoFields: IsaSignField[] = [];
                            for (let p = 1; p < totalPages; p++) {
                              autoFields.push(
                                {
                                  id: `sig-p${p}`,
                                  type: 'signature',
                                  pageNumber: p,
                                  xPct: 0.095,
                                  yPct: 0.77,
                                  wPct: 0.38,
                                  hPct: 0.056,
                                  required: true,
                                },
                                {
                                  id: `date-p${p}`,
                                  type: 'date',
                                  pageNumber: p,
                                  xPct: 0.535,
                                  yPct: 0.776,
                                  wPct: 0.35,
                                  hPct: 0.038,
                                  required: true,
                                }
                              );
                            }
                            autoFields.push(
                              {
                                id: `sig-p${totalPages}`,
                                type: 'signature',
                                pageNumber: totalPages,
                                xPct: 0.535,
                                yPct: 0.648,
                                wPct: 0.37,
                                hPct: 0.066,
                                required: true,
                              },
                              {
                                id: `name-p${totalPages}`,
                                type: 'name',
                                pageNumber: totalPages,
                                xPct: 0.535,
                                yPct: 0.742,
                                wPct: 0.37,
                                hPct: 0.03,
                                required: true,
                              },
                              {
                                id: `date-p${totalPages}`,
                                type: 'date',
                                pageNumber: totalPages,
                                xPct: 0.535,
                                yPct: 0.802,
                                wPct: 0.37,
                                hPct: 0.03,
                                required: true,
                              }
                            );
                            setFields(autoFields);
                            if (senderPreSignEnabled) {
                              setSenderFields([
                                { id: 'p1-sig', type: 'signature', pageNumber: totalPages, xPct: 0.088, yPct: 0.648, wPct: 0.37, hPct: 0.066, required: true },
                                { id: 'p1-name', type: 'name', pageNumber: totalPages, xPct: 0.088, yPct: 0.742, wPct: 0.37, hPct: 0.03, required: true },
                                { id: 'p1-date', type: 'date', pageNumber: totalPages, xPct: 0.088, yPct: 0.802, wPct: 0.37, hPct: 0.03, required: true },
                              ]);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 bg-indigo-500/20 border border-indigo-400/50 text-indigo-200 hover:bg-indigo-500/30 transition"
                          title="Automatically place Sign & Date fields on every page"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
                          <span>Auto-Place All {totalPages} Pages</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center space-x-2 text-xs">
                      <button
                        disabled={previewPage <= 1}
                        onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                        className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="font-semibold text-slate-300">
                        Page {previewPage} / {totalPages}
                      </span>
                      <button
                        disabled={previewPage >= totalPages}
                        onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
                        className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 disabled:opacity-40"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Interactive PDF Page Surface */}
                  <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 overflow-auto max-h-[56vh]">
                    <div
                      onClick={handleCanvasClick}
                      className="relative w-fit mx-auto cursor-crosshair shadow-2xl border border-slate-700"
                    >
                      <canvas ref={previewCanvasRef} className="block max-w-full h-auto" />
                      {senderPreSignEnabled &&
                        senderFields
                          .filter((sf) => sf.pageNumber === previewPage)
                          .map((sf) => (
                            <div
                              key={sf.id}
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                left: `${sf.xPct * 100}%`,
                                top: `${sf.yPct * 100}%`,
                                width: `${sf.wPct * 100}%`,
                                height: `${sf.hPct * 100}%`,
                              }}
                              className="absolute rounded-md border-2 border-indigo-500 bg-indigo-500/20 flex items-center justify-between px-1.5 text-[10px] font-bold text-indigo-950 shadow-md"
                            >
                              {sf.type === 'signature' && senderSigDataUrl ? (
                                <img
                                  src={senderSigDataUrl}
                                  alt="Party 1"
                                  className="max-h-full max-w-[82%] object-contain bg-white/80 rounded px-1"
                                />
                              ) : (
                                <span className="truncate bg-white/90 px-1.5 py-0.5 rounded text-indigo-900">
                                  {sf.type === 'initials'
                                    ? senderInitials || 'SM'
                                    : sf.type === 'name'
                                    ? senderName || 'Realtor'
                                    : new Date().toISOString().slice(0, 10)}
                                </span>
                              )}
                              <button
                                onClick={() =>
                                  setSenderFields((prev) => prev.filter((f) => f.id !== sf.id))
                                }
                                className="p-0.5 rounded bg-rose-600 text-white hover:bg-rose-500"
                                title="Remove Party 1 field"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                      {pageFields.map((field) => (
                        <div
                          key={field.id}
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            left: `${field.xPct * 100}%`,
                            top: `${field.yPct * 100}%`,
                            width: `${field.wPct * 100}%`,
                            height: `${field.hPct * 100}%`,
                          }}
                          className={`absolute rounded-md border-2 flex items-center justify-between px-2 text-[11px] font-bold shadow-md ${
                            field.type === 'signature'
                              ? 'bg-amber-400/25 border-amber-400 text-amber-950'
                              : field.type === 'initials'
                              ? 'bg-violet-400/25 border-violet-500 text-violet-950'
                              : field.type === 'date'
                              ? 'bg-cyan-400/25 border-cyan-500 text-cyan-950'
                              : 'bg-emerald-400/25 border-emerald-500 text-emerald-950'
                          }`}
                        >
                          <span className="bg-white/85 px-2 py-0.5 rounded whitespace-nowrap">
                            {field.type === 'signature'
                              ? 'Sign Here'
                              : field.type === 'initials'
                              ? 'Initial'
                              : field.type === 'date'
                              ? 'Date Signed'
                              : 'Full Name'}
                          </span>
                          <button
                            onClick={() => setFields((prev) => prev.filter((f) => f.id !== field.id))}
                            className="p-0.5 rounded bg-rose-600 text-white hover:bg-rose-500"
                            title="Remove field"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {publishError && <p className="text-xs text-rose-400 font-semibold">{publishError}</p>}

                  <div className="flex items-center justify-between pt-2">
                    <button
                      onClick={() => setStep(1)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
                    >
                      ← Back
                    </button>
                    <button
                      disabled={isPublishing || fields.length === 0}
                      onClick={handleCreateEnvelope}
                      className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold shadow-lg disabled:opacity-40 flex items-center space-x-2.5 transition text-left"
                    >
                      <Lock className="w-4 h-4 shrink-0" />
                      <div className="leading-tight">
                        <div className="text-sm font-extrabold">
                          {isPublishing ? 'Applying Seal in RAM...' : 'Apply Tamper-Proof Seal'}
                        </div>
                        <div className="text-[10px] font-mono text-emerald-100/85">
                          Detached PKCS#7 • SHA-256
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start space-x-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-extrabold text-emerald-300">
                        Zero-Knowledge Envelope Ready for {recipientName}
                      </h3>
                      <p className="text-xs text-slate-300 mt-1">
                        Your PDF was encrypted client-side with <strong>AES-256-GCM</strong>. The decryption key lives only in the{' '}
                        <code className="text-cyan-300">#hash</code> fragment of the signing link below.
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-1">
                        Envelope ID: {generatedEnvelopeId}
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Zero-Knowledge Signing Link
                    </label>
                    <div className="flex items-center space-x-2">
                      <input
                        type="text"
                        readOnly
                        value={generatedUrl}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-cyan-300"
                      />
                      <button
                        onClick={handleCopyLink}
                        className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center space-x-1.5 shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedLink ? 'Copied!' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      onClick={handleOpenMailClient}
                      className="p-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg transition"
                    >
                      <Mail className="w-4 h-4" />
                      <span>Email Link to {recipientEmail}</span>
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        onOpenSigningUrl(generatedUrl);
                      }}
                      className="p-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-sm flex items-center justify-center space-x-2 transition"
                    >
                      <ExternalLink className="w-4 h-4 text-emerald-400" />
                      <span>Open Signer View Now (Test Live)</span>
                    </button>
                  </div>

                  {/* Live Realtor Return Tracker */}
                  <div
                    className={`p-4 rounded-2xl border ${
                      completedDoc
                        ? 'bg-emerald-500/15 border-emerald-500/50'
                        : 'bg-slate-950/70 border-slate-800'
                    }`}
                  >
                    {completedDoc ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-extrabold text-emerald-300 flex items-center space-x-2">
                            <ShieldCheck className="w-4 h-4" />
                            <span>Signed &amp; Sealed Copy Returned!</span>
                          </h4>
                          <p className="text-xs text-slate-300 mt-0.5">
                            Completed by <strong>{completedDoc.meta.signerName}</strong> at{' '}
                            <span className="font-mono">{completedDoc.meta.completedUtc}</span>
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            const blob = new Blob([new Uint8Array(completedDoc.pdfBytes)], {
                              type: 'application/pdf',
                            });
                            const u = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = u;
                            a.download = `${(docTitle || 'Agreement').replace(/\.pdf$/i, '')}_COMPLETED_SEALED.pdf`;
                            a.click();
                            URL.revokeObjectURL(u);
                          }}
                          className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center space-x-2 shadow-lg shrink-0"
                        >
                          <Download className="w-4 h-4" />
                          <span>Download Final Signed PDF</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center space-x-2.5 text-xs text-slate-300">
                          <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
                          <span>
                            Waiting for <strong>{recipientName}</strong> to finish signing… Your Realtor copy will appear here automatically.
                          </span>
                        </div>
                        <button
                          onClick={async () => {
                            if (!generatedEnvelopeId || !generatedKey) return;
                            const found = await fetchCompletedSealedPdf(generatedEnvelopeId, generatedKey);
                            if (found) setCompletedDoc(found);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-cyan-300 shrink-0"
                        >
                          Check Now
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    <strong>Testing Tip:</strong> To test on your wife&apos;s phone/laptop on the same Wi-Fi right now, open{' '}
                    <code className="text-cyan-300">http://&lt;your-PC-LAN-IP&gt;:3005/...</code> or click{' '}
                    <strong>Open Signer View Now</strong> to preview &amp; complete the DocuSign ceremony immediately.
                  </p>
                </div>
              )}
            </>
          ) : (
            /* Verify PDF Seal Tab */
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <FileCheck2 className="w-4 h-4 text-emerald-400" />
                    <span>Verify PKCS#7 Cryptographic Seal</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Checks `/ByteRange` integrity, SHA-256 `messageDigest`, and RSA signature 100% locally.
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  {pdfBytes && (
                    <button
                      onClick={handleVerifyCurrentDoc}
                      disabled={isVerifying}
                      className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 border border-slate-700"
                    >
                      Verify Current PDF
                    </button>
                  )}
                  <label className="cursor-pointer px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center space-x-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Sealed PDF</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleVerifyFileUpload(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              {verifyResult && (
                <div
                  className={`p-4 rounded-2xl border ${
                    verifyResult.isValid
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-rose-500/10 border-rose-500/40'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    {verifyResult.isValid ? (
                      <ShieldCheck className="w-7 h-7 text-emerald-400 shrink-0" />
                    ) : (
                      <ShieldAlert className="w-7 h-7 text-rose-400 shrink-0" />
                    )}
                    <div>
                      <h4
                        className={`text-sm font-extrabold ${
                          verifyResult.isValid ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {verifyResult.isValid
                          ? 'CRYPTOGRAPHICALLY VERIFIED — DOCUMENT UNTAMPERED'
                          : 'VERIFICATION FAILED — INVALID OR TAMPERED SEAL'}
                      </h4>
                      <p className="text-xs text-slate-300">File: {verifyFileName}</p>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400">Signer CN:</span>{' '}
                      <span className="font-semibold text-white">{verifyResult.signerCN}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Signed UTC:</span>{' '}
                      <span className="font-mono text-white">
                        {verifyResult.signedAt.getTime() > 0
                          ? verifyResult.signedAt.toISOString()
                          : 'N/A'}
                      </span>
                    </div>
                    {verifyResult.postSignSha256 && (
                      <div className="sm:col-span-2">
                        <span className="text-slate-400">Post-Sign SHA-256:</span>{' '}
                        <span className="font-mono text-cyan-300 break-all">
                          {verifyResult.postSignSha256}
                        </span>
                      </div>
                    )}
                    {verifyResult.error && (
                      <div className="sm:col-span-2 text-rose-300">Detail: {verifyResult.error}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Party 1 (Realtor / Sender) Signature Pad Modal */}
      {isSenderPadOpen && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-indigo-500/40 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Adopt Party 1 (Realtor / Sender) Signature</h3>
              <button onClick={() => setIsSenderPadOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex space-x-2">
              <button
                onClick={() => setSenderPadMode('draw')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  senderPadMode === 'draw' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Draw
              </button>
              <button
                onClick={() => setSenderPadMode('type')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  senderPadMode === 'type' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Type
              </button>
              <button
                onClick={() => setSenderPadMode('upload')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  senderPadMode === 'upload' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Upload JPG/PNG
              </button>
            </div>

            {senderPadMode === 'draw' ? (
              <div className="space-y-2">
                <div className="bg-white rounded-xl border border-slate-300 overflow-hidden">
                  <canvas ref={senderCanvasRef} className="w-full h-40 touch-none" />
                </div>
                <button
                  onClick={() => senderPadRef.current?.clear()}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Clear Canvas
                </button>
              </div>
            ) : senderPadMode === 'upload' ? (
              <SignatureUploadAlphaBox
                processedDataUrl={senderUploadedAlphaUrl}
                onChangeProcessed={setSenderUploadedAlphaUrl}
              />
            ) : (
              <div className="space-y-2">
                <input
                  type="text"
                  value={senderTypedText}
                  onChange={(e) => setSenderTypedText(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  placeholder="Type Realtor / Sender full name"
                />
                <div className="bg-white rounded-xl p-4 text-center text-3xl italic font-serif text-slate-900">
                  {senderTypedText || 'Your Signature'}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2">
              <label className="text-xs font-semibold text-slate-300 shrink-0">Party 1 Initials:</label>
              <input
                type="text"
                maxLength={4}
                value={senderInitials}
                onChange={(e) => setSenderInitials(e.target.value.toUpperCase())}
                className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-center text-sm font-bold text-indigo-300 uppercase"
                placeholder="SM"
              />
            </div>

            <button
              onClick={handleAdoptSenderSignature}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-600 text-white font-bold text-sm"
            >
              Adopt Party 1 Signature + Initials
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
