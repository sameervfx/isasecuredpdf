import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FilePlus2,
  FolderKanban,
  Home,
  LayoutTemplate,
  Lock,
  Mail,
  PenTool,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stamp,
  Trash2,
  Type,
  Upload,
  UserCheck,
  X,
  Ban,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import SignaturePad from 'signature_pad';
import appLogo from '../assets/app_logo.png';
import { SignatureUploadAlphaBox } from './SignatureUploadAlphaBox';
import { convertFileToPdfBytes } from '../utils/documentToPdf';
import {
  isNativeOrMobilePreview,
  getMobileFreeSignRemaining,
  getMobileFreeSignUsed,
  incrementMobileFreeSignUsed,
  MOBILE_FREE_SIGN_LIMIT,
} from '../utils/mobileFreeSign';
import { computeSha256Hex, verifySealedPdf, type VerifySealedPdfResult } from '../lib/crypto/isaPdfSealer';
import {
  base64ToUint8,
  buildSigningUrl,
  decryptEnvelopePayload,
  deleteSavedRecipient,
  deleteTemplateRecord,
  encryptEnvelopePayload,
  fetchClientIpAddress,
  fetchCompletedSealedPdf,
  fetchEncryptedEnvelope,
  generateEnvelopeUuid,
  generateFieldVerificationCode,
  getIsaSignApiBase,
  listSavedEnvelopes,
  listSavedRecipients,
  listSavedTemplates,
  loadSenderProfile,
  markEnvelopeStatus,
  publishEncryptedEnvelope,
  saveSenderProfile,
  saveTemplateRecord,
  uint8ToBase64,
  upsertSavedEnvelope,
  upsertSavedRecipients,
  type CompletedEnvelopeBlob,
  type IsaSignEnvelopeSummary,
  type IsaSignField,
  type IsaSignSavedRecipient,
  type IsaSignTemplate,
  type SenderAuditInfo,
} from '../lib/crypto/isaEnvelopeCrypto';

import {
  idbDeleteTemplate,
  idbLoadEnvelopes,
  idbLoadTemplates,
  idbMarkEnvelopeStatus,
  idbSaveTemplate,
  idbUpsertEnvelope,
} from '../lib/crypto/isaSignIndexedDb';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
}

export type ISASignStudioTab = 'home' | 'manage' | 'templates' | 'verify' | 'profile';

interface ISASignStudioProps {
  initialTab?: ISASignStudioTab;
  workspacePdfBytes?: Uint8Array | null;
  workspaceTitle?: string;
  onBack: () => void;
  onOpenSigningUrl: (signingUrl: string) => void;
  onOpenUpgrade?: () => void;
}

export const ISASignStudio: React.FC<ISASignStudioProps> = ({
  initialTab = 'home',
  workspacePdfBytes,
  workspaceTitle,
  onBack,
  onOpenSigningUrl,
  onOpenUpgrade,
}) => {
  const [navTab, setNavTab] = useState<ISASignStudioTab>(initialTab);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [dismissedPostSendUpgrade, setDismissedPostSendUpgrade] = useState(false);
  const isProStudio = typeof window !== 'undefined' && localStorage.getItem('isa_pro_active') === 'true';
  const isMobileApp = isNativeOrMobilePreview();
  const [mobileFreeRemaining, setMobileFreeRemaining] = useState<number>(() => getMobileFreeSignRemaining());

  // Active document bytes (either from workspace or multi-format upload / template)
  const [activePdfBytes, setActivePdfBytes] = useState<Uint8Array | null>(workspacePdfBytes ?? null);
  const [docTitle, setDocTitle] = useState<string>(workspaceTitle || '');
  const [preSignSha256, setPreSignSha256] = useState<string>('');
  const [isConvertingFile, setIsConvertingFile] = useState(false);
  const [convertError, setConvertError] = useState('');

  // Sender Profile (persisted)
  const savedProfile = loadSenderProfile();
  const [senderName, setSenderName] = useState(savedProfile?.name || '');
  const [senderEmail, setSenderEmail] = useState(savedProfile?.email || '');
  const [senderCompany, setSenderCompany] = useState(savedProfile?.company || '');
  const [senderRole, setSenderRole] = useState(savedProfile?.role || 'Authorized Signer');
  const [senderInitials, setSenderInitials] = useState(savedProfile?.initials || '');
  const [senderSigDataUrl, setSenderSigDataUrl] = useState(savedProfile?.signatureDataUrl || '');
  const [senderSigPngBytes, setSenderSigPngBytes] = useState<Uint8Array | null>(null);
  const [senderPreSignEnabled, setSenderPreSignEnabled] = useState(Boolean(savedProfile?.signatureDataUrl));
  const [senderSignedUtc, setSenderSignedUtc] = useState('');

  // Recipient(s)
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientRole, setRecipientRole] = useState('Client / Buyer');
  const [additionalRecipients, setAdditionalRecipients] = useState<
    Array<{ id: string; name: string; email: string; role: string }>
  >([]);
  const [savedRecipients, setSavedRecipients] = useState<IsaSignSavedRecipient[]>(() => listSavedRecipients());
  const [savedContactFeedback, setSavedContactFeedback] = useState<string | null>(null);
  const [amendingEnvelope, setAmendingEnvelope] = useState<IsaSignEnvelopeSummary | null>(null);
  const [amendingBusyId, setAmendingBusyId] = useState<string | null>(null);
  const [sentRecipientLinks, setSentRecipientLinks] = useState<
    Array<{ name: string; email: string; role: string; envelopeId: string; signingUrl: string }>
  >([]);
  const [copiedRecipientId, setCopiedRecipientId] = useState<string | null>(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState(
    'Please review and electronically sign this document using ISA Sign™ (100% Zero-Knowledge end-to-end encrypted).'
  );

  // Sender signature pad modal
  const [isSenderPadOpen, setIsSenderPadOpen] = useState(false);
  const [senderPadMode, setSenderPadMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [senderTypedText, setSenderTypedText] = useState(senderName);
  const [senderUploadedAlphaUrl, setSenderUploadedAlphaUrl] = useState('');
  const senderCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const senderPadRef = useRef<SignaturePad | null>(null);

  // Fields & Drag/Resize state (starts clean for manual placement on any uploaded form)
  const [senderFields, setSenderFields] = useState<IsaSignField[]>([]);
  const [fields, setFields] = useState<IsaSignField[]>([]);
  const [activeParty, setActiveParty] = useState<'sender' | 'recipient'>('sender');
  const [activeFieldTool, setActiveFieldTool] = useState<IsaSignField['type']>('signature');
  const [selectedStampText, setSelectedStampText] = useState<string>('APPROVED');
  const [docZoom, setDocZoom] = useState<number>(1);
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);
  const [previewPage, setPreviewPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const dragInfoRef = useRef<{
    mode: 'move' | 'resize';
    party: 'sender' | 'recipient';
    id: string;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
    wPct: number;
    hPct: number;
  } | null>(null);

  // Publish & Tracking
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [generatedUrl, setGeneratedUrl] = useState('');
  const [generatedEnvelopeId, setGeneratedEnvelopeId] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [completedDoc, setCompletedDoc] = useState<{ pdfBytes: Uint8Array; meta: CompletedEnvelopeBlob } | null>(null);
  const [emailDispatchStatus, setEmailDispatchStatus] = useState<'idle' | 'sending' | 'sent' | 'fallback'>('idle');
  const [emailDispatchNote, setEmailDispatchNote] = useState('');
  const [showSealInfo, setShowSealInfo] = useState(false);

  // Manage & Templates lists (hydrated from IndexedDB for 500+ envelopes & 200+ templates)
  const [envelopes, setEnvelopes] = useState<IsaSignEnvelopeSummary[]>(() => listSavedEnvelopes());
  const [templates, setTemplates] = useState<IsaSignTemplate[]>(() => listSavedTemplates());
  const [templateSavedNotice, setTemplateSavedNotice] = useState('');
  const [autoDetectNotice, setAutoDetectNotice] = useState('');
  const [isAutoDetecting, setIsAutoDetecting] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState('');

  useEffect(() => {
    void idbLoadEnvelopes().then(setEnvelopes);
    void idbLoadTemplates().then(setTemplates);
  }, []);

  // Verify Seal tab
  const [verifyResult, setVerifyResult] = useState<VerifySealedPdfResult | null>(null);
  const [verifyFileName, setVerifyFileName] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  // Hydrate saved sender signature PNG bytes if loaded from profile
  useEffect(() => {
    if (!senderSigDataUrl) {
      setSenderSigPngBytes(null);
      return;
    }
    fetch(senderSigDataUrl)
      .then((r) => r.arrayBuffer())
      .then((buf) => setSenderSigPngBytes(new Uint8Array(buf)))
      .catch(() => {});
  }, [senderSigDataUrl]);

  useEffect(() => {
    if (!activePdfBytes || activePdfBytes.length === 0) {
      setPreSignSha256('');
      return;
    }
    let cancelled = false;
    computeSha256Hex(activePdfBytes).then((hex) => {
      if (!cancelled) setPreSignSha256(hex);
    });
    if (!emailSubject && docTitle) {
      setEmailSubject(`Please Sign: ${docTitle} — ISA Sign™`);
    }
    return () => {
      cancelled = true;
    };
  }, [activePdfBytes, docTitle]);

  // Poll for completed PDF on Step 3
  useEffect(() => {
    if (navTab !== 'home' || step !== 3 || !generatedEnvelopeId || !generatedKey || completedDoc) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const found = await fetchCompletedSealedPdf(generatedEnvelopeId, generatedKey);
        if (!cancelled && found) {
          setCompletedDoc(found);
          markEnvelopeStatus(generatedEnvelopeId, 'completed', {
            completedUtc: found.meta.completedUtc,
            postSignSha256: found.meta.postSignSha256,
          });
          const nextEnvs = await idbMarkEnvelopeStatus(generatedEnvelopeId, 'completed', {
            completedUtc: found.meta.completedUtc,
            postSignSha256: found.meta.postSignSha256,
          });
          setEnvelopes(nextEnvs);
        }
      } catch {
        // pending
      }
    };
    poll();
    const t = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [navTab, step, generatedEnvelopeId, generatedKey, completedDoc]);

  // Render PDF preview for Step 2
  useEffect(() => {
    if (navTab !== 'home' || step !== 2 || !activePdfBytes || !previewCanvasRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const pdf = await pdfjsLib.getDocument({ data: activePdfBytes.slice() }).promise;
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
        console.error('ISASignStudio preview error:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navTab, step, activePdfBytes, previewPage]);

  // Init Sender SignaturePad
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

  // Drag-to-move & corner-resize mouse handlers for placed fields
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragInfoRef.current;
      const wrap = previewWrapRef.current;
      if (!drag || !wrap) return;
      const rect = wrap.getBoundingClientRect();
      const dxPct = (e.clientX - drag.startX) / rect.width;
      const dyPct = (e.clientY - drag.startY) / rect.height;

      if (drag.mode === 'resize') {
        const nw = Math.min(Math.max(0.04, drag.wPct + dxPct), 1 - drag.origXPct - 0.01);
        const nh = Math.min(Math.max(0.024, drag.hPct + dyPct), 1 - drag.origYPct - 0.01);
        const updater = (prev: IsaSignField[]) =>
          prev.map((f) => (f.id === drag.id ? { ...f, wPct: nw, hPct: nh } : f));
        if (drag.party === 'sender') setSenderFields(updater);
        else setFields(updater);
      } else {
        const nx = Math.min(Math.max(0.01, drag.origXPct + dxPct), 1 - drag.wPct - 0.01);
        const ny = Math.min(Math.max(0.01, drag.origYPct + dyPct), 1 - drag.hPct - 0.01);
        const updater = (prev: IsaSignField[]) =>
          prev.map((f) => (f.id === drag.id ? { ...f, xPct: nx, yPct: ny } : f));
        if (drag.party === 'sender') setSenderFields(updater);
        else setFields(updater);
      }
    };
    const onUp = () => {
      dragInfoRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const handleMultiFormatUpload = async (file: File) => {
    setIsConvertingFile(true);
    setConvertError('');
    try {
      const { pdfBytes, normalizedTitle } = await convertFileToPdfBytes(file);
      setActivePdfBytes(pdfBytes);
      setDocTitle(normalizedTitle);
      setEmailSubject(`Please Sign: ${normalizedTitle} — ISA Sign™`);
      setSenderFields([]);
      setFields([]);
      setPreviewPage(1);
    } catch (err) {
      setConvertError(err instanceof Error ? err.message : 'Failed to load document.');
    } finally {
      setIsConvertingFile(false);
    }
  };

  const handleAdoptSenderSignature = async () => {
    let dataUrl = '';
    if (senderPadMode === 'draw' && senderPadRef.current) {
      if (senderPadRef.current.isEmpty()) return;
      dataUrl = senderPadRef.current.toDataURL('image/png');
    } else if (senderPadMode === 'upload') {
      if (!senderUploadedAlphaUrl) return;
      dataUrl = senderUploadedAlphaUrl;
    } else {
      const name = senderTypedText.trim() || senderName || 'Authorized Signer';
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
    saveSenderProfile({
      name: senderName,
      email: senderEmail,
      role: senderRole,
      initials: senderInitials,
      signatureDataUrl: dataUrl,
    });
    setIsSenderPadOpen(false);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragInfoRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / rect.width;
    const clickY = (e.clientY - rect.top) / rect.height;

    const dims: Record<IsaSignField['type'], { w: number; h: number }> = {
      signature: { w: 0.28, h: 0.08 },
      initials: { w: 0.125, h: 0.048 },
      date: { w: 0.2, h: 0.042 },
      name: { w: 0.24, h: 0.042 },
      text: { w: 0.25, h: 0.045 },
      checkbox: { w: 0.045, h: 0.036 },
      stamp: { w: 0.24, h: 0.055 },
    };
    const { w: wPct, h: hPct } = dims[activeFieldTool];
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
      ...(activeFieldTool === 'stamp' ? { label: selectedStampText, value: selectedStampText } : {}),
    };

    if (activeParty === 'sender') setSenderFields((prev) => [...prev, newField]);
    else setFields((prev) => [...prev, newField]);
  };

  /**
   * 100% On-Device Smart Field Detection: scans PDF text coordinates locally using pdfjs-dist
   * to detect Signature, Initials, Date, and Print Name lines and drops resizable fields automatically.
   */
  const handleAutoDetectFields = async () => {
    if (!activePdfBytes || isAutoDetecting) return;
    setIsAutoDetecting(true);
    setAutoDetectNotice('');
    try {
      const loadingTask = pdfjsLib.getDocument({ data: activePdfBytes.slice() });
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(previewPage);
      const viewport = page.getViewport({ scale: 1.0 });
      const textContent = await page.getTextContent();

      const detected: IsaSignField[] = [];
      const isNearExisting = (xPct: number, yPct: number) =>
        detected.some((f) => Math.abs(f.xPct - xPct) < 0.14 && Math.abs(f.yPct - yPct) < 0.045);

      const items = (textContent.items || []) as Array<{
        str?: string;
        transform?: number[];
        width?: number;
        height?: number;
      }>;

      for (const item of items) {
        const raw = (item.str || '').trim();
        if (!raw || !item.transform) continue;
        const lower = raw.toLowerCase();

        let matchedType: IsaSignField['type'] | null = null;
        if (/\b(signature|sign here|signed by|authorized sign|buyer sign|seller sign|client sign)\b/.test(lower) || /^x_{3,}/.test(lower)) {
          matchedType = 'signature';
        } else if (/\b(initials?|initial here)\b/.test(lower)) {
          matchedType = 'initials';
        } else if (/\b(date signed|dated|date\s*:)\b/.test(lower) || lower === 'date') {
          matchedType = 'date';
        } else if (/\b(print name|full name|printed name|name\s*:)\b/.test(lower)) {
          matchedType = 'name';
        }

        if (!matchedType) continue;

        const tx = item.transform[4];
        const ty = item.transform[5];
        const itemW = item.width || 60;
        const dims: Record<'signature' | 'initials' | 'date' | 'name', { w: number; h: number }> = {
          signature: { w: 0.28, h: 0.075 },
          initials: { w: 0.125, h: 0.046 },
          date: { w: 0.19, h: 0.04 },
          name: { w: 0.24, h: 0.04 },
        };
        const { w: wPct, h: hPct } = dims[matchedType];

        const rawXPct = (tx + itemW + 8) / viewport.width;
        const rawYPct = 1 - ty / viewport.height - hPct * 0.72;
        const xPct = rawXPct + wPct < 0.96 ? Math.max(0.02, rawXPct) : Math.max(0.02, tx / viewport.width);
        const yPct = Math.min(Math.max(0.02, rawYPct), 1 - hPct - 0.02);

        if (isNearExisting(xPct, yPct)) continue;

        detected.push({
          id: `auto-${activeParty}-${matchedType}-${Date.now()}-${detected.length}`,
          type: matchedType,
          pageNumber: previewPage,
          xPct,
          yPct,
          wPct,
          hPct,
          required: true,
        });
      }

      if (detected.length > 0) {
        if (activeParty === 'sender') setSenderFields((prev) => [...prev, ...detected]);
        else setFields((prev) => [...prev, ...detected]);
        setAutoDetectNotice(`Auto-detected ${detected.length} field${detected.length === 1 ? '' : 's'} — drag or resize anytime.`);
      } else {
        setAutoDetectNotice('No text labels found on this page — tap anywhere to place fields manually.');
      }
      setTimeout(() => setAutoDetectNotice(''), 4500);
    } catch {
      setAutoDetectNotice('Could not scan this page — tap anywhere to place fields manually.');
      setTimeout(() => setAutoDetectNotice(''), 3500);
    } finally {
      setIsAutoDetecting(false);
    }
  };

  const handleSaveAsTemplate = async () => {
    if (!activePdfBytes) return;
    const tplName = prompt('Template name (e.g. Buyer Representation Agreement):', docTitle.replace(/\.pdf$/i, ''));
    if (!tplName) return;
    const tplRecord: IsaSignTemplate = {
      id: `tpl-${Date.now()}`,
      name: tplName.trim(),
      documentTitle: docTitle || 'Template.pdf',
      pdfBase64: uint8ToBase64(activePdfBytes),
      fields,
      createdUtc: new Date().toISOString(),
    };
    saveTemplateRecord(tplRecord);
    const updated = await idbSaveTemplate(tplRecord);
    setTemplates(updated);
    setTemplateSavedNotice(`Saved template "${tplName.trim()}"!`);
    setTimeout(() => setTemplateSavedNotice(''), 3000);
  };

  const handleCreateEnvelope = async () => {
    if (!activePdfBytes || activePdfBytes.length === 0) {
      setPublishError('Please upload or select a document first.');
      return;
    }
    if (!recipientName.trim() || !recipientEmail.trim()) {
      setPublishError('Please enter Recipient Name and Recipient Email.');
      return;
    }
    for (let i = 0; i < additionalRecipients.length; i++) {
      const extra = additionalRecipients[i];
      if (!extra.name.trim() || !extra.email.trim()) {
        setPublishError(`Please enter Name and Email for Recipient #${i + 2} (or remove the row).`);
        return;
      }
    }
    if (isMobileApp && !isProStudio && getMobileFreeSignUsed() >= MOBILE_FREE_SIGN_LIMIT) {
      setPublishError(
        `You have used all ${MOBILE_FREE_SIGN_LIMIT} free ISA Sign™ sends. Upgrade to Pro to send more documents.`
      );
      onOpenUpgrade?.();
      return;
    }

    setIsPublishing(true);
    setPublishError('');
    try {
      const envelopeId = generateEnvelopeUuid();
      const createdUtc = new Date().toISOString();
      let workingPdfBytes: Uint8Array = activePdfBytes;
      const sha = preSignSha256 || (await computeSha256Hex(activePdfBytes));

      let senderAudit: SenderAuditInfo | undefined;
      if (senderPreSignEnabled && senderSigPngBytes) {
        const pdfDoc = await PDFDocument.load(activePdfBytes);
        const pages = pdfDoc.getPages();
        const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const sigImg = await pdfDoc.embedPng(senderSigPngBytes);
        const nowLocal = new Date();
        const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
        const senderIdentityKey = senderEmail.trim() || senderName.trim() || 'Authorized Signer';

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
            p.drawLine({ start: { x: fx, y: fy + 4 }, end: { x: fx, y: fy + fh - 4 }, thickness: 1.2, color: bracketColor });
            p.drawLine({ start: { x: fx, y: fy + fh - 4 }, end: { x: fx + 14, y: fy + fh - 4 }, thickness: 1.2, color: bracketColor });
            p.drawLine({ start: { x: fx, y: fy + 4 }, end: { x: fx + 14, y: fy + 4 }, thickness: 1.2, color: bracketColor });
            p.drawText('ISA Signed:', { x: fx + 16, y: fy + fh - 6.5, size: 5.5, font: helvetica, color: bracketColor });
            p.drawImage(sigImg, {
              x: fx + (fw - drawW) / 2,
              y: fy + labelH + (availH - drawH) / 2,
              width: drawW,
              height: drawH,
            });
            const sigCode = generateFieldVerificationCode(
              envelopeId,
              senderIdentityKey,
              sf.id
            );
            p.drawText(sigCode, { x: fx + 16, y: fy + 2, size: 5.5, font: helvetica, color: bracketColor });
          } else if (sf.type === 'initials') {
            const initText = senderInitials.trim().toUpperCase().slice(0, 4) || 'IN';
            const bracketColor = rgb(0.08, 0.24, 0.48);
            p.drawLine({ start: { x: fx, y: fy + 2 }, end: { x: fx, y: fy + fh - 2 }, thickness: 1.1, color: bracketColor });
            p.drawLine({ start: { x: fx, y: fy + fh - 2 }, end: { x: fx + 10, y: fy + fh - 2 }, thickness: 1.1, color: bracketColor });
            p.drawLine({ start: { x: fx, y: fy + 2 }, end: { x: fx + 10, y: fy + 2 }, thickness: 1.1, color: bracketColor });
            p.drawText('Initial', { x: fx + 12, y: fy + fh - 4.5, size: 5, font: helvetica, color: bracketColor });
            p.drawText(initText, { x: fx + 8, y: fy + fh * 0.28, size: 11, font: helvetica, color: rgb(0.06, 0.11, 0.22) });
          } else if (sf.type === 'name') {
            p.drawText(senderName.trim() || 'Authorized Signer', { x: fx + 4, y: fy + fh * 0.3, size: 9.5, font: helvetica, color: rgb(0.06, 0.11, 0.22) });
          } else if (sf.type === 'date') {
            p.drawText(todayStr, { x: fx + 4, y: fy + fh * 0.3, size: 9.5, font: helvetica, color: rgb(0.06, 0.11, 0.22) });
          } else if (sf.type === 'stamp') {
            const stampLabel = (sf.value || sf.label || 'APPROVED').trim().toUpperCase();
            const stampColor =
              stampLabel === 'CONFIDENTIAL' || stampLabel === 'URGENT'
                ? rgb(0.75, 0.12, 0.18)
                : stampLabel === 'PAID' || stampLabel === 'APPROVED' || stampLabel === 'VERIFIED'
                ? rgb(0.05, 0.48, 0.32)
                : rgb(0.12, 0.28, 0.62);
            p.drawRectangle({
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
            p.drawText(stampLabel, {
              x: fx + Math.max(4, (fw - textWidth) / 2),
              y: fy + (fh - fontSize) / 2 + 1.5,
              size: fontSize,
              font: helvetica,
              color: stampColor,
            });
          }
        }

        workingPdfBytes = await pdfDoc.save({ useObjectStreams: false });
        const firstSenderSigField = senderFields.find((f) => f.type === 'signature') || senderFields[0];
        const senderSigId = generateFieldVerificationCode(
          envelopeId,
          senderIdentityKey,
          firstSenderSigField?.id || 'sender-sig'
        );
        const senderIp = await fetchClientIpAddress();
        senderAudit = {
          name: senderName.trim() || 'Authorized Signer',
          email: senderEmail.trim(),
          company: senderCompany.trim() || undefined,
          role: senderRole.trim() || 'Party 1 (Sender)',
          signedUtc: senderSignedUtc || createdUtc,
          ipAddress: senderIp,
          signatureId: senderSigId,
          consentId: generateEnvelopeUuid(),
          userAgent: navigator.userAgent,
          signaturePngBase64: uint8ToBase64(senderSigPngBytes),
        };
      }

      const resolvedSenderIp = senderAudit?.ipAddress || (await fetchClientIpAddress());

      // Persist sender profile including company name
      saveSenderProfile({
        name: senderName.trim(),
        email: senderEmail.trim(),
        company: senderCompany.trim(),
        role: senderRole.trim(),
        initials: senderInitials.trim(),
        signatureDataUrl: senderSigDataUrl,
      });

      const allRecipients = [
        {
          name: recipientName.trim(),
          email: recipientEmail.trim(),
          role: recipientRole.trim() || 'Client / Buyer',
        },
        ...additionalRecipients
          .filter((r) => r.name.trim() && r.email.trim())
          .map((r) => ({
            name: r.name.trim(),
            email: r.email.trim(),
            role: r.role.trim() || 'Co-Signer',
          })),
      ];

      const pdfBase64Str = uint8ToBase64(workingPdfBytes);
      const createdLinks: Array<{ name: string; email: string; role: string; envelopeId: string; signingUrl: string }> = [];
      let primaryEnvelopeId = envelopeId;
      let primaryKey = '';
      let primaryUrl = '';
      let latestEnvs = envelopes;

      for (let idx = 0; idx < allRecipients.length; idx++) {
        const rec = allRecipients[idx];
        const recEnvelopeId = idx === 0 ? envelopeId : generateEnvelopeUuid();

        const { blob, keyBase64Url } = await encryptEnvelopePayload({
          manifest: {
            envelopeId: recEnvelopeId,
            documentTitle: docTitle.trim() || 'Agreement.pdf',
            preSignSha256: sha,
            senderName: senderName.trim() || 'ISA Sign Sender',
            senderEmail: senderEmail.trim(),
            senderCompany: senderCompany.trim() || undefined,
            senderIp: resolvedSenderIp,
            recipientName: rec.name,
            recipientEmail: rec.email,
            recipientRole: rec.role,
            emailSubject: emailSubject.trim() || `Please Sign: ${docTitle}`,
            emailMessage: emailMessage.trim(),
            createdUtc,
            fields,
            senderAudit,
          },
          pdfBase64: pdfBase64Str,
        });

        await publishEncryptedEnvelope(blob);
        const url = buildSigningUrl(recEnvelopeId, keyBase64Url);

        if (idx === 0) {
          primaryEnvelopeId = recEnvelopeId;
          primaryKey = keyBase64Url;
          primaryUrl = url;
        }

        createdLinks.push({
          name: rec.name,
          email: rec.email,
          role: rec.role,
          envelopeId: recEnvelopeId,
          signingUrl: url,
        });

        const newSummary: IsaSignEnvelopeSummary = {
          envelopeId: recEnvelopeId,
          documentTitle: docTitle.trim() || 'Agreement.pdf',
          recipientName: rec.name,
          recipientEmail: rec.email,
          recipientRole: rec.role,
          senderName: senderName.trim() || 'ISA Sign Sender',
          createdUtc,
          signingUrl: url,
          keyBase64Url,
          status: 'waiting',
        };
        upsertSavedEnvelope(newSummary);
        latestEnvs = await idbUpsertEnvelope(newSummary);
      }

      // Auto-save all recipients into the local Saved Recipients address book
      setSavedRecipients(upsertSavedRecipients(allRecipients));

      // If amending an unsigned envelope, automatically void the outdated link
      if (amendingEnvelope) {
        markEnvelopeStatus(amendingEnvelope.envelopeId, 'voided');
        latestEnvs = await idbMarkEnvelopeStatus(amendingEnvelope.envelopeId, 'voided');
        setAmendingEnvelope(null);
      }

      setEnvelopes(latestEnvs);
      setSentRecipientLinks(createdLinks);
      setGeneratedEnvelopeId(primaryEnvelopeId);
      setGeneratedKey(primaryKey);
      setCompletedDoc(null);
      setGeneratedUrl(primaryUrl);
      if (isMobileApp && !isProStudio) {
        incrementMobileFreeSignUsed();
        setMobileFreeRemaining(getMobileFreeSignRemaining());
      }
      setStep(3);

      // Automatically dispatch signing invitation emails to every recipient in the background
      void (async () => {
        for (const recLink of createdLinks) {
          await dispatchSigningEmail({
            to: recLink.email,
            recipientName: recLink.name,
            senderName: senderName.trim() || 'ISA Sign Sender',
            senderEmail: senderEmail.trim(),
            senderCompany: senderCompany.trim() || undefined,
            docTitle: docTitle.trim() || 'Agreement.pdf',
            signingUrl: recLink.signingUrl,
            envelopeId: recLink.envelopeId,
            subject: emailSubject.trim() || `Signature Requested: ${docTitle.trim() || 'Agreement'}`,
            message: emailMessage.trim(),
          });
        }
      })();
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Failed to create Zero-Knowledge envelope.');
    } finally {
      setIsPublishing(false);
    }
  };

  const dispatchSigningEmail = async (payload: {
    to: string;
    recipientName: string;
    senderName: string;
    senderEmail: string;
    senderCompany?: string;
    docTitle: string;
    signingUrl: string;
    envelopeId: string;
    subject: string;
    message: string;
  }) => {
    setEmailDispatchStatus('sending');
    setEmailDispatchNote('');
    try {
      const resp = await fetch(`${getIsaSignApiBase()}/api/isa-sign/send-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.sent) {
        setEmailDispatchStatus('sent');
        setEmailDispatchNote(`Signing invitation emailed directly to ${payload.to}.`);
      } else {
        setEmailDispatchStatus('fallback');
        setEmailDispatchNote(
          data?.reason || 'Automated email relay is not configured yet. Use your email client or copy link below.'
        );
      }
    } catch {
      setEmailDispatchStatus('fallback');
      setEmailDispatchNote('Could not reach automated email relay. Use your email client or copy link below.');
    }
  };

  const waitingCount = envelopes.filter((e) => e.status === 'waiting').length;
  const completedCount = envelopes.filter((e) => e.status === 'completed').length;
  const pageFields = fields.filter((f) => f.pageNumber === previewPage);

  return (
    <div className="min-h-screen w-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar (Ultra-compact on mobile so workspace starts immediately) */}
      <header
        style={{ paddingTop: 'max(env(safe-area-inset-top, 10px), 10px)' }}
        className="bg-slate-900/95 border-b border-slate-800 px-3 sm:px-6 pb-2 sm:pb-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 sticky top-0 z-30 backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBack}
              aria-label="Back to ISA Secured PDF"
              className="lg:hidden p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <img src={appLogo} alt="ISA Secured PDF" className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl border border-cyan-500/30 shadow shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5 sm:space-x-2">
                <span className="text-sm sm:text-lg font-extrabold text-white tracking-tight">ISA Sign™</span>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowSealInfo((v) => !v)}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 flex items-center space-x-1 transition"
                    title="Learn how Tamper-Proof Sealed protection works"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span className="hidden sm:inline">Tamper-Proof Sealed</span>
                    <span className="sm:hidden">Sealed</span>
                  </button>
                  {showSealInfo && (
                    <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 p-3.5 rounded-xl bg-slate-900 border border-emerald-500/40 shadow-2xl z-50 text-left">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-extrabold text-emerald-300">What is Tamper-Proof Sealed?</span>
                        <button
                          type="button"
                          onClick={() => setShowSealInfo(false)}
                          className="text-slate-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-300">
                        Every completed PDF is cryptographically locked on your device before download. If a single letter, date, or pixel is altered after signing, Adobe Acrobat and ISA Verify immediately flag the document as tampered.
                      </p>
                    </div>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Client-Side eSignature Studio · Multi-Format Upload · Tamper-Proof Sealed
              </p>
            </div>
          </div>

          {/* Mobile Right Quick Pill */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            {isMobileApp && !isProStudio && (
              <button
                type="button"
                onClick={() => onOpenUpgrade?.()}
                className={`px-2 py-1 rounded-lg border text-[10px] font-extrabold whitespace-nowrap transition ${
                  mobileFreeRemaining > 0
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                }`}
              >
                {mobileFreeRemaining > 0 ? `${mobileFreeRemaining} Free` : 'Upgrade'}
              </button>
            )}
          </div>
        </div>

        {/* Navigation Strip (hidden on mobile during Step 2 so the PDF canvas owns the screen) */}
        <nav
          className={`${
            navTab === 'home' && step === 2 ? 'hidden lg:flex' : 'flex'
          } items-center space-x-1 bg-slate-950/80 border border-slate-800 rounded-xl p-1 overflow-x-auto`}
        >
          {[
            { id: 'home', label: 'Send', icon: Home },
            { id: 'manage', label: `Manage (${envelopes.length})`, icon: FolderKanban },
            { id: 'templates', label: `Templates (${templates.length})`, icon: LayoutTemplate },
            { id: 'verify', label: 'Verify', icon: ShieldCheck },
            { id: 'profile', label: 'Profile', icon: UserCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = navTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setNavTab(item.id as ISASignStudioTab)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center space-x-1 whitespace-nowrap transition ${
                  active ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Desktop Right Actions */}
        <div className="hidden lg:flex items-center gap-2">
          {isMobileApp && !isProStudio && (
            <button
              type="button"
              onClick={() => onOpenUpgrade?.()}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold whitespace-nowrap transition ${
                mobileFreeRemaining > 0
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              {mobileFreeRemaining > 0
                ? `${mobileFreeRemaining} Free ${mobileFreeRemaining === 1 ? 'Send' : 'Sends'} Left`
                : 'Upgrade for More Sends'}
            </button>
          )}
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center space-x-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to ISA Secured PDF</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 w-full mx-auto ${
          navTab === 'home' && step === 2
            ? 'p-2 sm:p-4 lg:p-5 max-w-[1560px] pb-28 lg:pb-6 space-y-2.5 lg:space-y-4'
            : 'p-3 sm:p-5 max-w-6xl space-y-4'
        }`}
      >
        {navTab === 'home' && (
          <>
            {/* Compact Stepper (hidden on mobile in Step 2 for max canvas space) */}
            <div
              className={`${
                step === 2 ? 'hidden lg:flex' : 'flex'
              } items-center justify-between bg-slate-900 border border-slate-800 rounded-xl sm:rounded-2xl px-3 sm:px-5 py-2.5 text-[11px] sm:text-sm gap-2`}
            >
              {[
                { num: 1, label: '1. Upload Document & Recipients' },
                { num: 2, label: '2. Place & Drag Fields' },
                { num: 3, label: '3. Send & Track' },
              ].map((s) => (
                <button
                  key={s.num}
                  onClick={() => {
                    if (s.num < step || (s.num === 2 && activePdfBytes && recipientName && recipientEmail)) {
                      setStep(s.num as 1 | 2 | 3);
                    }
                  }}
                  className={`font-bold flex items-center space-x-1.5 ${
                    step === s.num ? 'text-cyan-300' : step > s.num ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {step > s.num && <CheckCircle2 className="w-4 h-4" />}
                  <span>{s.label}</span>
                </button>
              ))}
            </div>

            {step === 1 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
                {/* Multi-Format Upload Zone */}
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-700 hover:border-cyan-400 rounded-2xl p-6 cursor-pointer bg-slate-950/60 transition text-center">
                  <FilePlus2 className="w-8 h-8 text-cyan-400 mb-2" />
                  <span className="text-sm font-extrabold text-white">
                    {isConvertingFile
                      ? 'Converting document to PDF in browser RAM...'
                      : activePdfBytes
                      ? `Loaded: ${docTitle} (Click to replace file)`
                      : 'Drop or Upload Any Document (PDF, Word .docx, Excel .xlsx, PowerPoint .pptx, JPG, PNG)'}
                  </span>
                  <span className="text-xs text-slate-400 mt-1">
                    100% client-side conversion — zero files uploaded to any server
                  </span>
                  {preSignSha256 && (
                    <span className="text-[10px] font-mono text-cyan-300 mt-2 break-all">
                      Pre-Sign SHA-256: {preSignSha256}
                    </span>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.docx,.xlsx,.xls,.csv,.pptx,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleMultiFormatUpload(f);
                    }}
                  />
                </label>

                {convertError && <p className="text-xs text-rose-400 font-semibold">{convertError}</p>}

                {amendingEnvelope && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-amber-200 leading-relaxed">
                      <strong className="text-amber-300">Amending Unsigned Envelope:</strong>{' '}
                      <span>
                        Replace the PDF above with your amended file or adjust fields in Step 2 for{' '}
                        <strong>{amendingEnvelope.recipientName}</strong>. Sending will automatically void the old link.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAmendingEnvelope(null)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-300 shrink-0"
                    >
                      Cancel Amendment
                    </button>
                  </div>
                )}

                {/* Recipients & Message */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Your Name (Sender / Party 1)</label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="e.g. A. Rivera"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Your Email</label>
                    <input
                      type="email"
                      value={senderEmail}
                      onChange={(e) => setSenderEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Your Company / Organization <span className="text-slate-500 font-normal">(Optional — appears in email &amp; Certificate of Completion)</span>
                    </label>
                    <input
                      type="text"
                      value={senderCompany}
                      onChange={(e) => setSenderCompany(e.target.value)}
                      placeholder="e.g. Horizon Realty Group Inc."
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>

                  {/* Saved Recipients Quick-Pick Bar (100% Local on Device) */}
                  <div className="sm:col-span-2 rounded-xl bg-slate-950/70 border border-slate-800 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                        Saved Recipients ({savedRecipients.length}) <span className="text-slate-500 font-normal normal-case">— Stored locally in your browser · click to auto-fill</span>
                      </div>
                      <button
                        type="button"
                        disabled={!recipientName.trim() || !recipientEmail.trim()}
                        onClick={() => {
                          const updated = upsertSavedRecipients([
                            { name: recipientName, email: recipientEmail, role: recipientRole },
                          ]);
                          setSavedRecipients(updated);
                          setSavedContactFeedback(`Saved ${recipientName.trim()}`);
                          setTimeout(() => setSavedContactFeedback(null), 2200);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[11px] font-bold text-emerald-200 transition disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {savedContactFeedback ? `✓ ${savedContactFeedback}` : '+ Save Current Recipient'}
                      </button>
                    </div>
                    {savedRecipients.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {savedRecipients.map((contact) => (
                          <div
                            key={contact.email}
                            className="inline-flex items-center rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-400/60 text-xs overflow-hidden transition"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (!recipientEmail.trim() || recipientEmail.trim().toLowerCase() === contact.email.toLowerCase()) {
                                  setRecipientName(contact.name);
                                  setRecipientEmail(contact.email);
                                  setRecipientRole(contact.role || 'Client / Buyer');
                                } else if (additionalRecipients.length < 9) {
                                  const alreadyAdded = additionalRecipients.some(
                                    (r) => r.email.trim().toLowerCase() === contact.email.toLowerCase()
                                  );
                                  if (!alreadyAdded) {
                                    setAdditionalRecipients((prev) => [
                                      ...prev,
                                      {
                                        id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                        name: contact.name,
                                        email: contact.email,
                                        role: contact.role || 'Co-Signer',
                                      },
                                    ]);
                                  }
                                }
                              }}
                              className="px-2.5 py-1 text-left hover:bg-slate-800/80 transition"
                              title={`Click to add ${contact.name} (${contact.email})`}
                            >
                              <span className="font-bold text-white">{contact.name}</span>
                              <span className="text-slate-400 ml-1.5 text-[11px]">{contact.email}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${contact.name}`}
                              onClick={() => setSavedRecipients(deleteSavedRecipient(contact.email))}
                              className="px-1.5 py-1 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Enter a recipient below and click <strong>+ Save Current Recipient</strong> (or send any envelope) to save contacts for 1-click reuse.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Recipient Full Name *</label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="e.g. Jordan Lee"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Recipient Email *</label>
                    <input
                      type="email"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      placeholder="client@example.com"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Recipient Role</label>
                    <input
                      type="text"
                      value={recipientRole}
                      onChange={(e) => setRecipientRole(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Email Subject</label>
                    <input
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>

                  {/* Additional Recipients (+ Add Recipient) */}
                  <div className="sm:col-span-2 space-y-2.5">
                    {additionalRecipients.map((extra, idx) => (
                      <div
                        key={extra.id}
                        className="rounded-xl bg-slate-950/70 border border-slate-700/80 p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
                            Recipient #{idx + 2}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setAdditionalRecipients((prev) => prev.filter((r) => r.id !== extra.id))
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 hover:text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            value={extra.name}
                            onChange={(e) =>
                              setAdditionalRecipients((prev) =>
                                prev.map((r) => (r.id === extra.id ? { ...r, name: e.target.value } : r))
                              )
                            }
                            placeholder="Full Name *"
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                          />
                          <input
                            type="email"
                            value={extra.email}
                            onChange={(e) =>
                              setAdditionalRecipients((prev) =>
                                prev.map((r) => (r.id === extra.id ? { ...r, email: e.target.value } : r))
                              )
                            }
                            placeholder="Email Address *"
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={extra.role}
                            onChange={(e) =>
                              setAdditionalRecipients((prev) =>
                                prev.map((r) => (r.id === extra.id ? { ...r, role: e.target.value } : r))
                              )
                            }
                            placeholder="Role (e.g. Co-Signer)"
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                          />
                        </div>
                      </div>
                    ))}

                    {additionalRecipients.length < 9 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAdditionalRecipients((prev) => [
                            ...prev,
                            {
                              id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                              name: '',
                              email: '',
                              role: `Co-Signer #${prev.length + 2}`,
                            },
                          ])
                        }
                        className="w-full py-2.5 px-3 rounded-xl border border-dashed border-cyan-500/45 bg-cyan-950/20 hover:bg-cyan-950/40 text-cyan-300 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>
                          + Add Another Recipient ({additionalRecipients.length + 1} / 10)
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Party 1 Pre-Sign */}
                  <div className="sm:col-span-2 bg-indigo-950/30 border border-indigo-500/30 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-indigo-200 flex items-center space-x-2">
                        <PenTool className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Party 1 Pre-Sign (Realtor / Sender Signs First)</span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {senderSigDataUrl
                          ? `Signed as ${senderName} (${senderRole}) — saved to your Profile.`
                          : 'Optional: Sign & set your Initials before sending to Party 2.'}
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
                        />
                      </div>
                      {senderSigDataUrl && (
                        <img src={senderSigDataUrl} alt="Party 1" className="h-9 bg-white rounded px-2 py-0.5" />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSenderTypedText(senderName);
                          setIsSenderPadOpen(true);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                      >
                        {senderSigDataUrl ? 'Change Signature' : 'Sign as Party 1'}
                      </button>
                    </div>
                  </div>
                </div>

                {publishError && <p className="text-xs text-rose-400 font-semibold">{publishError}</p>}

                <div className="flex justify-end">
                  <button
                    disabled={!activePdfBytes || isConvertingFile}
                    onClick={() => {
                      if (isMobileApp && !isProStudio && getMobileFreeSignUsed() >= MOBILE_FREE_SIGN_LIMIT) {
                        setPublishError(
                          `You have completed both free ISA Sign™ sends. Upgrade to Pro to send more documents.`
                        );
                        onOpenUpgrade?.();
                        return;
                      }
                      if (!recipientName.trim() || !recipientEmail.trim()) {
                        setPublishError('Please enter Recipient Name and Recipient Email.');
                        return;
                      }
                      for (let i = 0; i < additionalRecipients.length; i++) {
                        const extra = additionalRecipients[i];
                        if (!extra.name.trim() || !extra.email.trim()) {
                          setPublishError(
                            `Please enter Name and Email for Recipient #${i + 2} (or remove the row).`
                          );
                          return;
                        }
                      }
                      setPublishError('');
                      setStep(2);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm shadow-lg disabled:opacity-40"
                  >
                    Next: Place &amp; Drag Fields →
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-3 lg:gap-5 items-start">
                {/* Desktop Left Sidebar (Hidden on mobile — replaced by instant top mini-bar + sticky bottom dock!) */}
                <aside className="hidden lg:block bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4 lg:sticky lg:top-20">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      1. Active Signer
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950 border border-slate-800 p-1">
                      <button
                        onClick={() => setActiveParty('sender')}
                        className={`px-2.5 py-2 rounded-lg text-xs font-bold transition ${
                          activeParty === 'sender'
                            ? 'bg-indigo-600 text-white shadow'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Party 1 (You)
                      </button>
                      <button
                        onClick={() => setActiveParty('recipient')}
                        className={`px-2.5 py-2 rounded-lg text-xs font-bold transition ${
                          activeParty === 'recipient'
                            ? 'bg-amber-500 text-slate-950 shadow'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Party 2 (Client)
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      2. Standard Fields
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'signature', label: 'Sign Here', icon: PenTool, cls: 'bg-amber-500/20 border-amber-400 text-amber-300' },
                        { id: 'initials', label: 'Initials', icon: Sparkles, cls: 'bg-violet-500/20 border-violet-400 text-violet-300' },
                        { id: 'date', label: 'Date', icon: Calendar, cls: 'bg-cyan-500/20 border-cyan-400 text-cyan-300' },
                        { id: 'name', label: 'Name', icon: Type, cls: 'bg-emerald-500/20 border-emerald-400 text-emerald-300' },
                        { id: 'text', label: 'Text Box', icon: Type, cls: 'bg-sky-500/20 border-sky-400 text-sky-300' },
                        { id: 'checkbox', label: 'Checkbox', icon: CheckSquare, cls: 'bg-pink-500/20 border-pink-400 text-pink-300' },
                        { id: 'stamp', label: 'Stamp', icon: Stamp, cls: 'bg-rose-500/20 border-rose-400 text-rose-300' },
                      ].map((tool) => {
                        const Icon = tool.icon;
                        return (
                          <button
                            key={tool.id}
                            onClick={() => setActiveFieldTool(tool.id as IsaSignField['type'])}
                            className={`px-2.5 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition ${
                              activeFieldTool === tool.id
                                ? tool.cls
                                : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{tool.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {activeFieldTool === 'stamp' && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-slate-950/80 border border-rose-500/30 space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                          Choose Stamp Label
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {['APPROVED', 'CONFIDENTIAL', 'VERIFIED', 'PAID', 'RECEIVED', 'FINAL'].map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setSelectedStampText(st)}
                              className={`px-2 py-1 rounded-md text-[10px] font-extrabold border transition ${
                                selectedStampText === st
                                  ? 'bg-rose-500 text-white border-rose-400'
                                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-semibold">Page Navigation</span>
                      <div className="flex items-center space-x-1.5">
                        <button
                          disabled={previewPage <= 1}
                          onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                          className="p-1.5 rounded-lg bg-slate-950 border border-slate-700 disabled:opacity-40 hover:border-slate-500"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-bold text-slate-200 min-w-[54px] text-center">
                          {previewPage} / {totalPages}
                        </span>
                        <button
                          disabled={previewPage >= totalPages}
                          onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
                          className="p-1.5 rounded-lg bg-slate-950 border border-slate-700 disabled:opacity-40 hover:border-slate-500"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-950/70 border border-slate-800 px-3 py-2 text-[11px] flex items-center justify-between">
                      <span className="text-slate-400">Placed Fields</span>
                      <span className="font-bold">
                        <span className="text-indigo-300">P1: {senderFields.length}</span>
                        <span className="text-slate-600 mx-1.5">·</span>
                        <span className="text-amber-300">P2: {fields.length}</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isAutoDetecting}
                        onClick={handleAutoDetectFields}
                        className="col-span-2 px-2.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-xs font-extrabold text-cyan-300 flex items-center justify-center space-x-1.5 transition disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isAutoDetecting ? 'Scanning Page...' : 'Auto-Detect Fields'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setSenderFields([]);
                          setFields([]);
                        }}
                        className="px-2.5 py-2 rounded-xl bg-slate-950 hover:bg-rose-950/70 border border-slate-700 text-xs font-bold text-slate-300 hover:text-rose-300 transition"
                      >
                        Clear All
                      </button>
                      <button
                        onClick={handleSaveAsTemplate}
                        className="px-2.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-indigo-300 flex items-center justify-center space-x-1 transition"
                      >
                        <LayoutTemplate className="w-3.5 h-3.5" />
                        <span>Template</span>
                      </button>
                    </div>

                    {autoDetectNotice && (
                      <p className="text-[11px] text-cyan-300 font-semibold">{autoDetectNotice}</p>
                    )}

                    {templateSavedNotice && (
                      <p className="text-[11px] text-emerald-400 font-bold">{templateSavedNotice}</p>
                    )}
                  </div>

                  {publishError && <p className="text-xs text-rose-400 font-semibold">{publishError}</p>}

                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <button
                      disabled={isPublishing || fields.length === 0}
                      onClick={() => {
                        if (isMobileApp && !isProStudio && mobileFreeRemaining === 0) {
                          onOpenUpgrade?.();
                          return;
                        }
                        void handleCreateEnvelope();
                      }}
                      className={`w-full px-4 py-3 rounded-xl font-extrabold text-xs sm:text-sm shadow-lg disabled:opacity-40 flex items-center justify-center space-x-2 transition ${
                        isMobileApp && !isProStudio && mobileFreeRemaining === 0
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950'
                          : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white'
                      }`}
                    >
                      {isMobileApp && !isProStudio && mobileFreeRemaining === 0 ? (
                        <>
                          <Lock className="w-4 h-4 shrink-0" />
                          <span>Unlock Pro to Send</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 shrink-0" />
                          <span>
                            {isPublishing
                              ? 'Sealing & Sending...'
                              : additionalRecipients.length > 0
                              ? `Seal & Send to ${additionalRecipients.length + 1} Recipients`
                              : 'Seal & Send Email'}
                          </span>
                        </>
                      )}
                    </button>
                    <p className="text-[10px] text-slate-400 text-center leading-snug">
                      Tamper-Proof Sealed locally &amp; emailed to{' '}
                      <span className="text-cyan-300 font-semibold">
                        {additionalRecipients.length > 0
                          ? `${additionalRecipients.length + 1} recipients`
                          : recipientEmail}
                      </span>
                    </p>
                    <button
                      onClick={() => setStep(1)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-xs font-bold text-slate-300 transition"
                    >
                      ← Back to Document &amp; Recipients
                    </button>
                  </div>
                </aside>

                {/* Right Panel: Full Proper Unobstructed Document Page View + Mobile Controls */}
                <section className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 sm:p-4 space-y-2.5 min-w-0">
                  {/* Mobile Compact Control Bar (Party + Zoom + Page + Back — Zero scrolling!) */}
                  <div className="flex lg:hidden flex-wrap items-center justify-between gap-1.5 bg-slate-950/90 border border-slate-800 rounded-xl p-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-bold"
                      >
                        ← Info
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveParty('sender')}
                        className={`px-2 py-1 rounded-lg text-[11px] font-extrabold transition ${
                          activeParty === 'sender'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        You ({senderFields.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveParty('recipient')}
                        className={`px-2 py-1 rounded-lg text-[11px] font-extrabold transition ${
                          activeParty === 'recipient'
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        Client ({fields.length})
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isAutoDetecting}
                        onClick={handleAutoDetectFields}
                        className="px-2 py-1 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-[10px] font-extrabold flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{isAutoDetecting ? '...' : 'Auto'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocZoom((z) => Math.max(0.7, Number((z - 0.2).toFixed(2))))}
                        aria-label="Zoom out"
                        className="p-1 rounded-md bg-slate-800 text-slate-200"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocZoom(1)}
                        className="text-[10px] font-bold text-cyan-300 min-w-[34px] text-center"
                      >
                        {Math.round(docZoom * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocZoom((z) => Math.min(2.5, Number((z + 0.2).toFixed(2))))}
                        aria-label="Zoom in"
                        className="p-1 rounded-md bg-slate-800 text-slate-200"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                      {totalPages > 1 && (
                        <div className="flex items-center gap-0.5 ml-1">
                          <button
                            disabled={previewPage <= 1}
                            onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                            className="p-1 rounded bg-slate-800 disabled:opacity-40"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>
                          <span className="text-[10px] font-bold text-slate-300 px-1">
                            {previewPage}/{totalPages}
                          </span>
                          <button
                            disabled={previewPage >= totalPages}
                            onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
                            className="p-1 rounded bg-slate-800 disabled:opacity-40"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Desktop Header Row with Zoom Controls */}
                  <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-200 truncate">
                      {docTitle || 'Untitled Document.pdf'} · Page {previewPage} of {totalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <span>
                        Click page to drop field · <strong>Drag</strong> to move · <strong>Corner</strong> to resize
                      </span>
                      <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-0.5">
                        <button
                          type="button"
                          onClick={() => setDocZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                          className="p-0.5 hover:text-white"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocZoom(1)}
                          className="text-[11px] font-bold text-cyan-300 min-w-[38px] text-center"
                        >
                          {Math.round(docZoom * 100)}%
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
                          className="p-0.5 hover:text-white"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {publishError && <p className="lg:hidden text-xs text-rose-400 font-semibold px-1">{publishError}</p>}
                  {autoDetectNotice && <p className="lg:hidden text-[11px] text-cyan-300 font-semibold px-1">{autoDetectNotice}</p>}

                  {/* Pinch-to-Zoom Document Canvas Viewport */}
                  <div
                    onTouchStart={(e) => {
                      if (e.touches.length === 2) {
                        const dx = e.touches[0].clientX - e.touches[1].clientX;
                        const dy = e.touches[0].clientY - e.touches[1].clientY;
                        pinchRef.current = { startDist: Math.hypot(dx, dy), startZoom: docZoom };
                      }
                    }}
                    onTouchMove={(e) => {
                      if (e.touches.length === 2 && pinchRef.current) {
                        const dx = e.touches[0].clientX - e.touches[1].clientX;
                        const dy = e.touches[0].clientY - e.touches[1].clientY;
                        const dist = Math.hypot(dx, dy);
                        const ratio = dist / Math.max(1, pinchRef.current.startDist);
                        const nextZoom = Math.min(2.5, Math.max(0.7, Number((pinchRef.current.startZoom * ratio).toFixed(2))));
                        setDocZoom(nextZoom);
                      }
                    }}
                    onTouchEnd={() => {
                      pinchRef.current = null;
                    }}
                    className="bg-slate-950/90 border border-slate-800 rounded-xl p-2 sm:p-5 overflow-auto min-h-[64vh] lg:min-h-[76vh] flex justify-center items-start"
                  >
                    <div
                      ref={previewWrapRef}
                      onClick={handleCanvasClick}
                      style={{
                        width: docZoom === 1 ? undefined : `${Math.round(docZoom * 100)}%`,
                        maxWidth: docZoom === 1 ? '100%' : 'none',
                      }}
                      className="relative cursor-crosshair shadow-2xl border border-slate-700 select-none bg-white shrink-0"
                    >
                      <canvas ref={previewCanvasRef} className="block w-full h-auto" />

                      {senderFields
                          .filter((sf) => sf.pageNumber === previewPage)
                          .map((sf) => (
                            <div
                              key={sf.id}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                dragInfoRef.current = {
                                  mode: 'move',
                                  party: 'sender',
                                  id: sf.id,
                                  startX: e.clientX,
                                  startY: e.clientY,
                                  origXPct: sf.xPct,
                                  origYPct: sf.yPct,
                                  wPct: sf.wPct,
                                  hPct: sf.hPct,
                                };
                              }}
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                left: `${sf.xPct * 100}%`,
                                top: `${sf.yPct * 100}%`,
                                width: `${sf.wPct * 100}%`,
                                height: `${sf.hPct * 100}%`,
                                touchAction: 'none',
                              }}
                              className="absolute rounded-md border-2 border-indigo-500 bg-indigo-500/20 flex items-center justify-between px-1.5 text-[10px] font-bold cursor-move shadow-md"
                            >
                              {sf.type === 'signature' ? (
                                <div className="flex flex-col justify-between h-full w-full pr-5 pl-1.5 py-0.5 border-l-2 border-indigo-700 bg-white/90 rounded-sm overflow-hidden">
                                  <span className="text-[7px] leading-none font-extrabold text-indigo-800 tracking-tight">
                                    ISA Signed:
                                  </span>
                                  {senderSigDataUrl ? (
                                    <img
                                      src={senderSigDataUrl}
                                      alt="Party 1"
                                      className="max-h-[58%] max-w-full object-contain self-center"
                                    />
                                  ) : (
                                    <span className="text-[9px] italic text-indigo-700 truncate self-center">
                                      {senderName || 'Party 1 Signature'}
                                    </span>
                                  )}
                                  <span className="text-[7px] leading-none font-mono font-bold text-indigo-900 truncate">
                                    {generateFieldVerificationCode(
                                      generatedEnvelopeId || 'ISA-PREVIEW',
                                      senderEmail.trim() || senderName.trim() || 'Signer',
                                      sf.id
                                    )}
                                  </span>
                                </div>
                              ) : sf.type === 'initials' ? (
                                <div className="flex flex-col justify-between h-full w-full pr-5 pl-1.5 py-0.5 border-l-2 border-indigo-700 bg-white/90 rounded-sm overflow-hidden">
                                  <span className="text-[7px] leading-none font-extrabold text-indigo-800">
                                    Initial
                                  </span>
                                  <span className="text-[11px] font-black text-slate-900 truncate">
                                    {senderInitials || 'IN'}
                                  </span>
                                </div>
                              ) : sf.type === 'stamp' ? (
                                <div className="w-full h-full flex items-center justify-center rounded border-2 border-emerald-600 bg-white/95 text-emerald-700 font-black tracking-widest uppercase text-[9px] sm:text-[11px] px-1 truncate">
                                  {(sf.value || sf.label || 'APPROVED').toUpperCase()}
                                </div>
                              ) : (
                                <span className="truncate bg-white/90 px-1.5 py-0.5 rounded text-indigo-900">
                                  {sf.type === 'name'
                                    ? senderName
                                    : (() => {
                                        const d = new Date();
                                        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                                      })()}
                                </span>
                              )}
                              <div className="absolute -top-6 right-0 flex items-center gap-1 bg-slate-900/95 border border-indigo-400/50 rounded-md px-1 py-0.5 shadow-lg">
                                <button
                                  type="button"
                                  title="Duplicate field"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSenderFields((prev) => [
                                      ...prev,
                                      { ...sf, id: `sf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, xPct: Math.min(0.8, sf.xPct + 0.03), yPct: Math.min(0.85, sf.yPct + 0.03) },
                                    ]);
                                  }}
                                  className="p-0.5 rounded bg-slate-700 hover:bg-indigo-600 text-white"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete field"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSenderFields((prev) => prev.filter((f) => f.id !== sf.id));
                                  }}
                                  className="p-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                              <div
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  dragInfoRef.current = {
                                    mode: 'resize',
                                    party: 'sender',
                                    id: sf.id,
                                    startX: e.clientX,
                                    startY: e.clientY,
                                    origXPct: sf.xPct,
                                    origYPct: sf.yPct,
                                    wPct: sf.wPct,
                                    hPct: sf.hPct,
                                  };
                                }}
                                style={{ touchAction: 'none' }}
                                className="absolute -bottom-2.5 -right-2.5 w-5 h-5 sm:w-4 sm:h-4 bg-indigo-500 hover:bg-indigo-400 border-2 border-white rounded-sm cursor-nwse-resize shadow-md flex items-center justify-center text-[10px] text-white font-black leading-none"
                                title="Drag corner to resize"
                              >
                                ↘
                              </div>
                            </div>
                          ))}

                      {pageFields.map((field) => (
                        <div
                          key={field.id}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            dragInfoRef.current = {
                              mode: 'move',
                              party: 'recipient',
                              id: field.id,
                              startX: e.clientX,
                              startY: e.clientY,
                              origXPct: field.xPct,
                              origYPct: field.yPct,
                              wPct: field.wPct,
                              hPct: field.hPct,
                            };
                          }}
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            left: `${field.xPct * 100}%`,
                            top: `${field.yPct * 100}%`,
                            width: `${field.wPct * 100}%`,
                            height: `${field.hPct * 100}%`,
                            touchAction: 'none',
                          }}
                          className={`absolute rounded-md border-2 flex items-center justify-between px-1.5 text-[11px] font-bold cursor-move shadow-md ${
                            field.type === 'signature'
                              ? 'bg-amber-400/25 border-amber-400 text-amber-950'
                              : field.type === 'initials'
                              ? 'bg-violet-400/25 border-violet-500 text-violet-950'
                              : field.type === 'date'
                              ? 'bg-cyan-400/25 border-cyan-500 text-cyan-950'
                              : field.type === 'checkbox'
                              ? 'bg-pink-400/25 border-pink-500 text-pink-950'
                              : field.type === 'stamp'
                              ? 'bg-rose-400/20 border-rose-500 text-rose-950'
                              : 'bg-emerald-400/25 border-emerald-500 text-emerald-950'
                          }`}
                        >
                          {field.type === 'stamp' ? (
                            <span className="w-full text-center bg-white/95 border border-rose-500 text-rose-700 font-black tracking-widest uppercase text-[9px] sm:text-[10px] px-1 py-0.5 rounded truncate">
                              {(field.value || field.label || 'APPROVED').toUpperCase()}
                            </span>
                          ) : (
                            <span className="bg-white/90 px-2 py-0.5 rounded whitespace-nowrap">
                              {field.type === 'signature'
                                ? 'Sign Here'
                                : field.type === 'initials'
                                ? 'Initial'
                                : field.type === 'date'
                                ? 'Date'
                                : field.type === 'name'
                                ? 'Name'
                                : field.type === 'text'
                                ? 'Text'
                                : '☑'}
                            </span>
                          )}
                          <div className="absolute -top-6 right-0 flex items-center gap-1 bg-slate-900/95 border border-cyan-400/50 rounded-md px-1 py-0.5 shadow-lg">
                            <button
                              type="button"
                              title="Duplicate field"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFields((prev) => [
                                  ...prev,
                                  { ...field, id: `rf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, xPct: Math.min(0.8, field.xPct + 0.03), yPct: Math.min(0.85, field.yPct + 0.03) },
                                ]);
                              }}
                              className="p-0.5 rounded bg-slate-700 hover:bg-cyan-600 text-white"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Delete field"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFields((prev) => prev.filter((f) => f.id !== field.id));
                              }}
                              className="p-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <div
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              dragInfoRef.current = {
                                mode: 'resize',
                                party: 'recipient',
                                id: field.id,
                                startX: e.clientX,
                                startY: e.clientY,
                                origXPct: field.xPct,
                                origYPct: field.yPct,
                                wPct: field.wPct,
                                hPct: field.hPct,
                              };
                            }}
                            style={{ touchAction: 'none' }}
                            className="absolute -bottom-2.5 -right-2.5 w-5 h-5 sm:w-4 sm:h-4 bg-cyan-400 hover:bg-cyan-300 border-2 border-slate-950 rounded-sm cursor-nwse-resize shadow-md flex items-center justify-center text-[10px] text-slate-950 font-black leading-none"
                            title="Drag corner to resize"
                          >
                            ↘
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Mobile Sticky Bottom Tool Dock — Field buttons & Send always visible alongside PDF! */}
                <div
                  style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 10px), 10px)' }}
                  className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 border-t border-slate-700/80 backdrop-blur-md px-2.5 pt-2 space-y-1.5 shadow-2xl"
                >
                  {activeFieldTool === 'stamp' && (
                    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                      {['APPROVED', 'CONFIDENTIAL', 'VERIFIED', 'PAID', 'RECEIVED', 'FINAL'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setSelectedStampText(st)}
                          className={`px-2 py-1 rounded-md text-[10px] font-extrabold border whitespace-nowrap ${
                            selectedStampText === st
                              ? 'bg-rose-500 text-white border-rose-400'
                              : 'bg-slate-950 text-slate-300 border-slate-700'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 flex items-center gap-1 overflow-x-auto py-0.5">
                      {[
                        { id: 'signature', label: 'Sign', icon: PenTool, cls: 'bg-amber-500/25 border-amber-400 text-amber-200' },
                        { id: 'initials', label: 'Initials', icon: Sparkles, cls: 'bg-violet-500/25 border-violet-400 text-violet-200' },
                        { id: 'date', label: 'Date', icon: Calendar, cls: 'bg-cyan-500/25 border-cyan-400 text-cyan-200' },
                        { id: 'name', label: 'Name', icon: Type, cls: 'bg-emerald-500/25 border-emerald-400 text-emerald-200' },
                        { id: 'text', label: 'Text', icon: Type, cls: 'bg-sky-500/25 border-sky-400 text-sky-200' },
                        { id: 'checkbox', label: 'Check', icon: CheckSquare, cls: 'bg-pink-500/25 border-pink-400 text-pink-200' },
                        { id: 'stamp', label: 'Stamp', icon: Stamp, cls: 'bg-rose-500/25 border-rose-400 text-rose-200' },
                      ].map((tool) => {
                        const Icon = tool.icon;
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => setActiveFieldTool(tool.id as IsaSignField['type'])}
                            className={`px-2.5 py-2 rounded-xl text-[11px] font-extrabold flex items-center gap-1 border whitespace-nowrap shrink-0 transition ${
                              activeFieldTool === tool.id
                                ? tool.cls
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{tool.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={isPublishing || fields.length === 0}
                      onClick={() => {
                        if (isMobileApp && !isProStudio && mobileFreeRemaining === 0) {
                          onOpenUpgrade?.();
                          return;
                        }
                        void handleCreateEnvelope();
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap shrink-0 shadow-lg disabled:opacity-40 flex items-center gap-1 ${
                        isMobileApp && !isProStudio && mobileFreeRemaining === 0
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                          : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white'
                      }`}
                    >
                      {isMobileApp && !isProStudio && mobileFreeRemaining === 0 ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Pro</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>{isPublishing ? '...' : 'Send'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <div className={`p-4 rounded-2xl border flex items-start space-x-3 ${
                  emailDispatchStatus === 'sent'
                    ? 'bg-emerald-500/10 border-emerald-500/35'
                    : emailDispatchStatus === 'sending'
                    ? 'bg-cyan-500/10 border-cyan-500/35'
                    : 'bg-amber-500/10 border-amber-500/35'
                }`}>
                  {emailDispatchStatus === 'sent' ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                  ) : emailDispatchStatus === 'sending' ? (
                    <RefreshCw className="w-6 h-6 text-cyan-400 shrink-0 mt-0.5 animate-spin" />
                  ) : (
                    <Mail className="w-6 h-6 text-amber-300 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <h3 className={`text-sm font-extrabold ${
                      emailDispatchStatus === 'sent'
                        ? 'text-emerald-300'
                        : emailDispatchStatus === 'sending'
                        ? 'text-cyan-300'
                        : 'text-amber-200'
                    }`}>
                      {emailDispatchStatus === 'sent'
                        ? sentRecipientLinks.length > 1
                          ? `Signing Invitations Emailed Automatically to ${sentRecipientLinks.length} Recipients ✓`
                          : `Signing Invitation Emailed Automatically to ${recipientEmail} ✓`
                        : emailDispatchStatus === 'sending'
                        ? sentRecipientLinks.length > 1
                          ? `Sending Signing Invitations to ${sentRecipientLinks.length} Recipients...`
                          : `Sending Signing Invitation Email to ${recipientEmail}...`
                        : sentRecipientLinks.length > 1
                        ? `Tamper-Proof Sealed Envelopes Ready for ${sentRecipientLinks.length} Recipients`
                        : `Tamper-Proof Sealed Envelope Ready for ${recipientName}`}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">
                      Envelope ID: <span className="font-mono text-cyan-300">{generatedEnvelopeId}</span>
                    </p>
                    {emailDispatchNote && (
                      <p className="text-xs text-slate-400 mt-1">{emailDispatchNote}</p>
                    )}
                  </div>
                </div>

                {sentRecipientLinks.length > 1 ? (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Individual Encrypted Signing Links ({sentRecipientLinks.length} Recipients)
                    </div>
                    {sentRecipientLinks.map((rec) => (
                      <div
                        key={rec.envelopeId}
                        className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {rec.name}{' '}
                            <span className="text-[10px] font-semibold text-cyan-300">({rec.role})</span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{rec.email}</div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(rec.signingUrl);
                            setCopiedRecipientId(rec.envelopeId);
                            setTimeout(() => setCopiedRecipientId(null), 2000);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center space-x-1.5 shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{copiedRecipientId === rec.envelopeId ? 'Copied!' : 'Copy Link'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      readOnly
                      value={generatedUrl}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-cyan-300"
                    />
                    <button
                      onClick={async () => {
                        await navigator.clipboard.writeText(generatedUrl);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      }}
                      className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center space-x-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedLink ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    disabled={emailDispatchStatus === 'sending'}
                    onClick={async () => {
                      const targets =
                        sentRecipientLinks.length > 0
                          ? sentRecipientLinks
                          : [
                              {
                                name: recipientName.trim(),
                                email: recipientEmail.trim(),
                                role: recipientRole.trim(),
                                envelopeId: generatedEnvelopeId,
                                signingUrl: generatedUrl,
                              },
                            ];
                      for (const t of targets) {
                        await dispatchSigningEmail({
                          to: t.email,
                          recipientName: t.name,
                          senderName: senderName.trim() || 'ISA Sign Sender',
                          senderEmail: senderEmail.trim(),
                          senderCompany: senderCompany.trim() || undefined,
                          docTitle: docTitle.trim() || 'Agreement.pdf',
                          signingUrl: t.signingUrl,
                          envelopeId: t.envelopeId,
                          subject: emailSubject.trim() || `Signature Requested: ${docTitle.trim() || 'Agreement'}`,
                          message: emailMessage.trim(),
                        });
                      }
                    }}
                    className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-sm flex items-center justify-center space-x-2 disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>{emailDispatchStatus === 'sent' ? 'Resend Invitation Email' : 'Send Invitation Email'}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (isMobileApp && !isProStudio && mobileFreeRemaining === 0) {
                        onOpenUpgrade?.();
                        return;
                      }
                      setStep(1);
                      setFields([]);
                      setSenderFields([]);
                      setGeneratedUrl('');
                      setSentRecipientLinks([]);
                      setAdditionalRecipients([]);
                      setCompletedDoc(null);
                    }}
                    className="p-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-sm flex items-center justify-center space-x-2"
                  >
                    <FilePlus2 className="w-4 h-4 text-cyan-400" />
                    <span>
                      {isMobileApp && !isProStudio && mobileFreeRemaining === 0
                        ? 'Upgrade to Send More'
                        : 'Send Another Document'}
                    </span>
                  </button>
                </div>

                {/* Smart Post-First-Sign Upgrade Prompt */}
                {!isProStudio && !dismissedPostSendUpgrade && onOpenUpgrade && (
                  <div className="rounded-2xl bg-gradient-to-r from-emerald-950/80 via-slate-900 to-cyan-950/80 border border-emerald-500/40 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-300">
                        Unlock Full ISA Sign™ + Offline PDF Pro
                      </div>
                      <h4 className="text-sm font-extrabold text-white">
                        {isMobileApp
                          ? mobileFreeRemaining > 0
                            ? `You have ${mobileFreeRemaining} free ISA Sign™ send remaining. Upgrade anytime for Pro quotas.`
                            : 'You used your 2 free ISA Sign™ sends! Upgrade to Pro for monthly, annual, or lifetime access.'
                          : 'Need more than 3 free documents? Upgrade for $6/mo ($72/yr) or Unlimited at $9/mo ($108/yr).'}
                      </h4>
                      <p className="text-xs text-slate-300">
                        Includes 1 Offline App (Desktop or Mobile), full PDF Editor, permanent redaction, and zero plaintext cloud storage.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={onOpenUpgrade}
                        className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-black text-xs shadow-lg whitespace-nowrap"
                      >
                        Upgrade Plan →
                      </button>
                      <button
                        type="button"
                        onClick={() => setDismissedPostSendUpgrade(true)}
                        className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold whitespace-nowrap"
                      >
                        Later
                      </button>
                    </div>
                  </div>
                )}

                {/* Live Return Tracker */}
                <div className={`p-4 rounded-2xl border ${completedDoc ? 'bg-emerald-500/15 border-emerald-500/50' : 'bg-slate-950/70 border-slate-800'}`}>
                  {completedDoc ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-extrabold text-emerald-300">Signed &amp; Sealed Copy Returned!</h4>
                        <p className="text-xs text-slate-300">Completed at {completedDoc.meta.completedUtc}</p>
                      </div>
                      <button
                        onClick={() => {
                          const blob = new Blob([new Uint8Array(completedDoc.pdfBytes)], { type: 'application/pdf' });
                          const u = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = u;
                          a.download = `${(docTitle || 'Agreement').replace(/\.pdf$/i, '')}_COMPLETED_SEALED.pdf`;
                          a.click();
                          URL.revokeObjectURL(u);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center space-x-2"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download Final Signed PDF</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-2.5 text-xs text-slate-300">
                      <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin" />
                      <span>Waiting for {recipientName} to finish signing… (or track anytime in Manage tab)</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Compact Activity Summary & Legal Compliance Footer (Moved to Bottom so Upload/Editor is always first!) */}
            {step !== 2 && (
              <div className="space-y-3 pt-2">
                <div className="grid grid-cols-3 gap-2 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => setNavTab('manage')}
                    className="bg-slate-900/90 hover:border-amber-500/40 border border-slate-800 rounded-xl p-3 text-left transition"
                  >
                    <div className="text-[10px] sm:text-xs font-semibold text-slate-400 truncate">Waiting</div>
                    <div className="text-lg sm:text-2xl font-extrabold text-amber-300 mt-0.5">{waitingCount}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNavTab('manage')}
                    className="bg-slate-900/90 hover:border-emerald-500/40 border border-slate-800 rounded-xl p-3 text-left transition"
                  >
                    <div className="text-[10px] sm:text-xs font-semibold text-slate-400 truncate">Sealed</div>
                    <div className="text-lg sm:text-2xl font-extrabold text-emerald-400 mt-0.5">{completedCount}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNavTab('templates')}
                    className="bg-slate-900/90 hover:border-indigo-500/40 border border-slate-800 rounded-xl p-3 text-left transition"
                  >
                    <div className="text-[10px] sm:text-xs font-semibold text-slate-400 truncate">Templates</div>
                    <div className="text-lg sm:text-2xl font-extrabold text-indigo-300 mt-0.5">{templates.length}</div>
                  </button>
                </div>

                <div className="rounded-xl bg-slate-900/50 border border-slate-800/70 px-3 py-2 text-[10px] text-slate-400 flex flex-wrap items-center justify-between gap-1.5">
                  <span>ESIGN Act (US) · UETA · PIPEDA (Canada) · eIDAS (EU)</span>
                  <span className="text-cyan-300/90 font-semibold">GDPR · Zero Plaintext Server Storage</span>
                </div>
              </div>
            )}
          </>
        )}

        {navTab === 'manage' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-white">Manage Envelopes</h2>
              <button
                onClick={async () => {
                  const list = await idbLoadEnvelopes();
                  for (const env of list) {
                    if (env.status === 'waiting') {
                      const found = await fetchCompletedSealedPdf(env.envelopeId, env.keyBase64Url);
                      if (found) {
                        markEnvelopeStatus(env.envelopeId, 'completed', {
                          completedUtc: found.meta.completedUtc,
                          postSignSha256: found.meta.postSignSha256,
                        });
                        await idbMarkEnvelopeStatus(env.envelopeId, 'completed', {
                          completedUtc: found.meta.completedUtc,
                          postSignSha256: found.meta.postSignSha256,
                        });
                      }
                    }
                  }
                  setEnvelopes(await idbLoadEnvelopes());
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 flex items-center space-x-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Status</span>
              </button>
            </div>

            {envelopes.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No envelopes sent yet. Start in Home &amp; Send!</p>
            ) : (
              <div className="space-y-2.5">
                {envelopes.map((env) => (
                  <div
                    key={env.envelopeId}
                    className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-bold text-white truncate">{env.documentTitle}</span>
                        <span
                          className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                            env.status === 'completed'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : env.status === 'voided'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {env.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">
                        To: {env.recipientName} ({env.recipientEmail}) · {env.createdUtc.slice(0, 10)}
                      </p>
                    </div>

                    <div className="flex items-center space-x-2">
                      {env.status === 'completed' && (
                        <button
                          onClick={async () => {
                            const found = await fetchCompletedSealedPdf(env.envelopeId, env.keyBase64Url);
                            if (!found) return;
                            const blob = new Blob([new Uint8Array(found.pdfBytes)], { type: 'application/pdf' });
                            const u = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = u;
                            a.download = `${env.documentTitle.replace(/\.pdf$/i, '')}_COMPLETED.pdf`;
                            a.click();
                            URL.revokeObjectURL(u);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center space-x-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      )}
                      {env.status === 'waiting' && (
                        <>
                          <button
                            disabled={amendingBusyId === env.envelopeId}
                            onClick={async () => {
                              setAmendingBusyId(env.envelopeId);
                              setConvertError('');
                              try {
                                const blob = await fetchEncryptedEnvelope(env.envelopeId);
                                if (blob && env.keyBase64Url) {
                                  const payload = await decryptEnvelopePayload(blob, env.keyBase64Url);
                                  const bytes = base64ToUint8(payload.pdfBase64);
                                  setActivePdfBytes(bytes);
                                  setDocTitle(payload.manifest.documentTitle || env.documentTitle);
                                  setPreSignSha256(payload.manifest.preSignSha256 || (await computeSha256Hex(bytes)));
                                  if (Array.isArray(payload.manifest.fields) && payload.manifest.fields.length > 0) {
                                    setFields(payload.manifest.fields);
                                  }
                                  if (payload.manifest.emailSubject) setEmailSubject(payload.manifest.emailSubject);
                                  if (payload.manifest.emailMessage) setEmailMessage(payload.manifest.emailMessage);
                                } else {
                                  setDocTitle(env.documentTitle);
                                  setEmailSubject(`Amended Agreement: ${env.documentTitle}`);
                                }
                              } catch {
                                setDocTitle(env.documentTitle);
                                setEmailSubject(`Amended Agreement: ${env.documentTitle}`);
                              } finally {
                                setRecipientName(env.recipientName);
                                setRecipientEmail(env.recipientEmail);
                                setRecipientRole(env.recipientRole || 'Client / Buyer');
                                setAdditionalRecipients([]);
                                setAmendingEnvelope(env);
                                setAmendingBusyId(null);
                                setNavTab('home');
                                setStep(1);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-400/40 text-xs font-bold text-cyan-200 transition disabled:opacity-50"
                          >
                            {amendingBusyId === env.envelopeId ? 'Loading...' : 'Amend & Resend'}
                          </button>
                          <button
                            onClick={() => navigator.clipboard.writeText(env.signingUrl)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
                          >
                            Copy Link
                          </button>
                          <button
                            onClick={async () => {
                              markEnvelopeStatus(env.envelopeId, 'voided');
                              setEnvelopes(await idbMarkEnvelopeStatus(env.envelopeId, 'voided'));
                            }}
                            className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-xs font-bold text-rose-300 flex items-center space-x-1"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Void</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {navTab === 'templates' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-extrabold text-white">Saved Agreement Templates</h2>
            {templates.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No templates saved yet. In Step 2 (Place &amp; Drag Fields), click <strong>Save Template</strong> to reuse any form with all its fields in 1 click!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {templates.map((tpl) => (
                  <div key={tpl.id} className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-white">{tpl.name}</div>
                      <div className="text-xs text-slate-400">
                        {tpl.documentTitle} · {tpl.fields.length} pre-placed fields
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => {
                          setActivePdfBytes(base64ToUint8(tpl.pdfBase64));
                          setDocTitle(tpl.documentTitle);
                          setFields(tpl.fields);
                          setNavTab('home');
                          setStep(1);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white"
                      >
                        Use Template
                      </button>
                      <button
                        onClick={async () => {
                          deleteTemplateRecord(tpl.id);
                          setTemplates(await idbDeleteTemplate(tpl.id));
                        }}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900 text-slate-400 hover:text-rose-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {navTab === 'verify' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-white flex items-center space-x-2">
                  <FileCheck2 className="w-5 h-5 text-emerald-400" />
                  <span>Verify Tamper-Proof Seal</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Checks the PDF&apos;s cryptographic seal locally to confirm zero post-signing edits (RFC 5652 / SHA-256).
                </p>
              </div>
              <label className="cursor-pointer px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center space-x-2">
                <Upload className="w-4 h-4" />
                <span>{isVerifying ? 'Verifying...' : 'Upload Sealed PDF'}</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setIsVerifying(true);
                    setVerifyFileName(f.name);
                    try {
                      setVerifyResult(await verifySealedPdf(new Uint8Array(await f.arrayBuffer())));
                    } finally {
                      setIsVerifying(false);
                    }
                  }}
                />
              </label>
            </div>

            {verifyResult && (
              <div
                className={`p-4 rounded-2xl border ${
                  verifyResult.isValid ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-rose-500/10 border-rose-500/40'
                }`}
              >
                <div className="flex items-center space-x-3">
                  {verifyResult.isValid ? (
                    <ShieldCheck className="w-7 h-7 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="w-7 h-7 text-rose-400" />
                  )}
                  <div>
                    <h4 className={`text-sm font-extrabold ${verifyResult.isValid ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {verifyResult.isValid ? 'CRYPTOGRAPHICALLY VERIFIED — DOCUMENT UNTAMPERED' : 'VERIFICATION FAILED — INVALID OR TAMPERED SEAL'}
                    </h4>
                    <p className="text-xs text-slate-300">File: {verifyFileName}</p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-800 text-xs space-y-1">
                  <div>Signer CN: <strong className="text-white">{verifyResult.signerCN}</strong></div>
                  <div>Signed UTC: <span className="font-mono">{verifyResult.signedAt.getTime() > 0 ? verifyResult.signedAt.toISOString() : 'N/A'}</span></div>
                  {verifyResult.postSignSha256 && <div className="break-all">Post-Sign SHA-256: <span className="font-mono text-cyan-300">{verifyResult.postSignSha256}</span></div>}
                </div>
              </div>
            )}
          </div>
        )}

        {navTab === 'profile' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 max-w-2xl">
            <h2 className="text-base font-extrabold text-white">Sender Profile &amp; Adopted Signature</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
                <input type="text" value={senderName} onChange={(e) => setSenderName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Email</label>
                <input type="email" value={senderEmail} onChange={(e) => setSenderEmail(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Default Role</label>
                <input type="text" value={senderRole} onChange={(e) => setSenderRole(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Initials</label>
                <input type="text" maxLength={4} value={senderInitials} onChange={(e) => setSenderInitials(e.target.value.toUpperCase())} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white uppercase" />
              </div>
            </div>
            <div className="flex items-center space-x-3">
              {senderSigDataUrl && <img src={senderSigDataUrl} alt="Saved Signature" className="h-12 bg-white rounded px-3 py-1" />}
              <button
                onClick={() => setIsSenderPadOpen(true)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
              >
                {senderSigDataUrl ? 'Update Signature' : 'Adopt Signature'}
              </button>
              <button
                onClick={() => {
                  saveSenderProfile({
                    name: senderName,
                    email: senderEmail,
                    role: senderRole,
                    initials: senderInitials,
                    signatureDataUrl: senderSigDataUrl,
                  });
                  setProfileSavedNotice('Profile saved locally!');
                  setTimeout(() => setProfileSavedNotice(''), 2500);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
              >
                Save Profile
              </button>
              {profileSavedNotice && <span className="text-xs text-emerald-400 font-bold">{profileSavedNotice}</span>}
            </div>
          </div>
        )}
      </main>

      {/* Party 1 Signature Pad Modal */}
      {isSenderPadOpen && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-indigo-500/40 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Adopt Party 1 Signature &amp; Initials</h3>
              <button onClick={() => setIsSenderPadOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex space-x-2">
              {(['draw', 'type', 'upload'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setSenderPadMode(m)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                    senderPadMode === m ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {m === 'draw' ? 'Draw' : m === 'type' ? 'Type' : 'Upload JPG/PNG'}
                </button>
              ))}
            </div>
            {senderPadMode === 'draw' ? (
              <div className="space-y-2">
                <div className="bg-white rounded-xl border border-slate-300 overflow-hidden">
                  <canvas ref={senderCanvasRef} className="w-full h-40 touch-none" />
                </div>
                <button onClick={() => senderPadRef.current?.clear()} className="text-xs text-slate-400 hover:text-white">
                  Clear Canvas
                </button>
              </div>
            ) : senderPadMode === 'upload' ? (
              <SignatureUploadAlphaBox processedDataUrl={senderUploadedAlphaUrl} onChangeProcessed={setSenderUploadedAlphaUrl} />
            ) : (
              <div className="space-y-2">
                <input
                  type="text"
                  value={senderTypedText}
                  onChange={(e) => setSenderTypedText(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                />
                <div className="bg-white rounded-xl p-4 text-center text-3xl italic font-serif text-slate-900">
                  {senderTypedText || 'Your Signature'}
                </div>
              </div>
            )}
            <button
              onClick={handleAdoptSenderSignature}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-600 text-white font-bold text-sm"
            >
              Adopt &amp; Save to Profile
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
