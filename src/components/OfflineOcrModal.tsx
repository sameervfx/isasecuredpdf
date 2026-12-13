import React, { useState, useRef } from 'react';
import {
  X,
  ScanText,
  ShieldCheck,
  Download,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  FileCheck2,
  AlertCircle,
  Globe,
} from 'lucide-react';
import {
  OCR_LANGUAGES,
  OcrProgressInfo,
  OfflineOcrResult,
  runOfflinePdfOcr,
} from '../services/offlineOcrService';

interface OfflineOcrModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfBytes: Uint8Array | null;
  fileName: string;
  totalPages: number;
  currentPage: number; // 1-based
  onApplySearchablePdf: (newPdfBytes: Uint8Array, newFileName: string) => void;
  onDownloadSearchablePdf: (newPdfBytes: Uint8Array, newFileName: string) => void;
}

export const OfflineOcrModal: React.FC<OfflineOcrModalProps> = ({
  isOpen,
  onClose,
  pdfBytes,
  fileName,
  totalPages,
  currentPage,
  onApplySearchablePdf,
  onDownloadSearchablePdf,
}) => {
  const [language, setLanguage] = useState<string>('eng');
  const [scope, setScope] = useState<'all' | 'current'>('all');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progress, setProgress] = useState<OcrProgressInfo | null>(null);
  const [result, setResult] = useState<OfflineOcrResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [applied, setApplied] = useState<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);

  if (!isOpen) return null;

  const baseName = (fileName || 'Document.pdf').replace(/\.pdf$/i, '');
  const outputFileName = `${baseName}_OCR_Searchable.pdf`;

  const handleStartOcr = async () => {
    if (!pdfBytes || pdfBytes.length === 0) {
      setError('Please open or scan a PDF document first.');
      return;
    }

    setError(null);
    setResult(null);
    setApplied(false);
    setIsRunning(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const pageIndices =
        scope === 'current'
          ? [Math.max(0, Math.min(totalPages - 1, currentPage - 1))]
          : undefined;

      const ocrResult = await runOfflinePdfOcr(pdfBytes, {
        language,
        pageIndices,
        renderScale: 3.0,
        signal: controller.signal,
        onProgress: (info) => setProgress(info),
      });

      setResult(ocrResult);
    } catch (err: any) {
      if (err?.message && !err.message.includes('cancelled')) {
        setError(err.message || 'Offline OCR failed. Please try again.');
      }
    } finally {
      setIsRunning(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    if (isRunning && abortRef.current) {
      abortRef.current.abort();
      setIsRunning(false);
      setProgress(null);
      return;
    }
    onClose();
  };

  const handleCopyText = async () => {
    if (!result?.extractedText) return;
    try {
      await navigator.clipboard.writeText(result.extractedText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleApplyToEditor = () => {
    if (!result) return;
    onApplySearchablePdf(result.pdfBytes, outputFileName);
    setApplied(true);
  };

  const handleDownload = () => {
    if (!result) return;
    onDownloadSearchablePdf(result.pdfBytes, outputFileName);
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={() => !isRunning && onClose()}
    >
      <div
        className="w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
              <ScanText className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                Offline OCR Mode (Searchable PDF)
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Embeds an invisible, selectable text layer locally on your device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            disabled={isRunning}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition disabled:opacity-40"
            aria-label="Close Offline OCR"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Privacy Assurance Banner */}
          <div className="flex items-start space-x-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
            <ShieldCheck className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
            <div className="text-xs text-emerald-200/90 leading-relaxed">
              <strong className="text-emerald-300">100% On-Device Processing · 0 KB Uploaded:</strong>{' '}
              Your PDF pages stay strictly in local device memory. Language data is cached locally after first use for full offline operation.
            </div>
          </div>

          {!result && (
            <>
              {/* Language Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
                  <Globe className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Document Language</span>
                </label>
                <select
                  value={language}
                  disabled={isRunning}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-medium text-white focus:outline-none focus:border-cyan-500 disabled:opacity-50"
                >
                  {OCR_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Page Scope Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Pages to Process
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => setScope('all')}
                    className={`px-3.5 py-2.5 rounded-xl border text-left transition ${
                      scope === 'all'
                        ? 'bg-cyan-500/15 border-cyan-400 text-white'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">All Pages ({totalPages})</div>
                    <div className="text-[11px] opacity-75">Full searchable PDF</div>
                  </button>
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => setScope('current')}
                    className={`px-3.5 py-2.5 rounded-xl border text-left transition ${
                      scope === 'current'
                        ? 'bg-cyan-500/15 border-cyan-400 text-white'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">Current Page (P.{currentPage})</div>
                    <div className="text-[11px] opacity-75">Fast single-page OCR</div>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Live Progress Bar */}
          {isRunning && progress && (
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-cyan-300 flex items-center space-x-2">
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                  <span>{progress.status}</span>
                </span>
                <span className="font-mono font-bold text-white">{progress.progress}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                  style={{ width: `${Math.max(4, progress.progress)}%` }}
                />
              </div>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start space-x-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Completed Result */}
          {result && !isRunning && (
            <div className="space-y-3.5">
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-sm font-extrabold text-white">
                      Searchable PDF Ready!
                    </div>
                    <div className="text-xs text-emerald-200/85">
                      Embedded <strong>{result.totalWords.toLocaleString()}</strong> searchable words across{' '}
                      <strong>{result.pagesProcessed}</strong> {result.pagesProcessed === 1 ? 'page' : 'pages'}.
                    </div>
                  </div>
                </div>
              </div>

              {/* Extracted Text Preview */}
              {result.extractedText && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Recognized Text Preview
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyText}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-300 transition"
                    >
                      {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedText ? 'Copied!' : 'Copy Text'}</span>
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={result.extractedText}
                    rows={5}
                    className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300 resize-none focus:outline-none"
                  />
                </div>
              )}

              {/* Primary Output Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleApplyToEditor}
                  className="flex items-center justify-center space-x-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sm font-bold text-white transition"
                >
                  <FileCheck2 className="w-4 h-4 text-emerald-400" />
                  <span>{applied ? 'Applied to Workspace ✓' : 'Apply to Open PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center justify-center space-x-2 px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-sm font-extrabold shadow-lg shadow-emerald-500/20 transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Searchable PDF</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleCancel}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 transition"
          >
            {isRunning ? 'Cancel OCR' : 'Close'}
          </button>

          {!result && (
            <button
              type="button"
              disabled={isRunning || !pdfBytes}
              onClick={handleStartOcr}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-xs sm:text-sm font-extrabold shadow-lg shadow-emerald-500/25 transition disabled:opacity-50"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Running Offline OCR...</span>
                </>
              ) : (
                <>
                  <ScanText className="w-4 h-4" />
                  <span>Run Offline OCR →</span>
                </>
              )}
            </button>
          )}

          {result && !isRunning && (
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setProgress(null);
                setApplied(false);
              }}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 transition"
            >
              Run Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
