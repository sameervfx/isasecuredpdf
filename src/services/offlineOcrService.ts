import {
  PDFDocument,
  StandardFonts,
  rgb,
  TextRenderingMode,
  setTextRenderingMode,
  pushGraphicsState,
  popGraphicsState,
  PDFOperator,
  PDFOperatorNames,
  PDFNumber,
} from 'pdf-lib';
import { getDocument, GlobalWorkerOptions, VerbosityLevel } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';
import { IS_ENTERPRISE_OFFLINE } from '../config/runtimeConfig';

const BUNDLED_OFFLINE_LANGS = new Set(['eng', 'fra']);

export interface OcrLanguageOption {
  code: string;
  label: string;
}

const ALL_OCR_LANGUAGES: OcrLanguageOption[] = [
  { code: 'eng', label: 'English' },
  { code: 'fra', label: 'French (Français)' },
  { code: 'spa', label: 'Spanish (Español)' },
  { code: 'deu', label: 'German (Deutsch)' },
  { code: 'ita', label: 'Italian (Italiano)' },
  { code: 'por', label: 'Portuguese (Português)' },
  { code: 'nld', label: 'Dutch (Nederlands)' },
];

export const OCR_LANGUAGES: OcrLanguageOption[] = IS_ENTERPRISE_OFFLINE
  ? [
      { code: 'eng', label: 'English (100% Air-Gapped Local)' },
      { code: 'fra', label: 'French / Français (100% Air-Gapped Local)' },
    ]
  : ALL_OCR_LANGUAGES;

export interface OcrProgressInfo {
  currentPage: number;
  totalPages: number;
  status: string;
  progress: number; // 0 to 100
}

export interface OfflineOcrResult {
  pdfBytes: Uint8Array;
  totalWords: number;
  pagesProcessed: number;
  extractedText: string;
}

interface ExtractedWordBox {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Sanitize recognized text to WinAnsi-compatible characters so pdf-lib StandardFonts.Helvetica
 * never throws on exotic Unicode glyphs while preserving accented Latin letters (é, à, ü, ñ, ç).
 */
function sanitizeForWinAnsi(raw: string): string {
  const normalized = raw
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ');

  let out = '';
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
      out += normalized[i];
    }
  }
  return out.trim();
}

function collectWordsFromResult(data: any): ExtractedWordBox[] {
  const words: ExtractedWordBox[] = [];
  if (!data) return words;

  // Tesseract.js v6/v7 nested blocks -> paragraphs -> lines -> words
  if (Array.isArray(data.blocks)) {
    for (const block of data.blocks) {
      for (const para of block?.paragraphs || []) {
        for (const line of para?.lines || []) {
          for (const w of line?.words || []) {
            if (w && typeof w.text === 'string' && w.bbox) {
              const clean = w.text.trim();
              if (clean.length > 0) {
                words.push({
                  text: clean,
                  x0: w.bbox.x0,
                  y0: w.bbox.y0,
                  x1: w.bbox.x1,
                  y1: w.bbox.y1,
                });
              }
            }
          }
        }
      }
    }
  } else if (Array.isArray(data.words)) {
    for (const w of data.words) {
      if (w && typeof w.text === 'string' && w.bbox) {
        const clean = w.text.trim();
        if (clean.length > 0) {
          words.push({
            text: clean,
            x0: w.bbox.x0,
            y0: w.bbox.y0,
            x1: w.bbox.x1,
            y1: w.bbox.y1,
          });
        }
      }
    }
  }

  return words;
}

/**
 * Runs 100% client-side WebAssembly OCR (tesseract.js) on selected pages of a PDF
 * and embeds an invisible, selectable, searchable text layer directly into the PDF via pdf-lib.
 * Zero document bytes are ever uploaded to any remote server.
 */
export async function runOfflinePdfOcr(
  pdfBytes: Uint8Array,
  options: {
    language?: string;
    pageIndices?: number[]; // 0-based page indices; if omitted, processes all pages
    renderScale?: number;
    onProgress?: (info: OcrProgressInfo) => void;
    signal?: AbortSignal;
  } = {}
): Promise<OfflineOcrResult> {
  const language = options.language || 'eng';
  const renderScale = options.renderScale || 3.0; // ~216-300 DPI for crisp small-font OCR accuracy

  // Ensure pdf.js worker is configured locally
  try {
    if (typeof window !== 'undefined' && !GlobalWorkerOptions.workerSrc) {
      const localWorkerUrl = new URL('pdf.worker.min.js', window.location.href).href;
      GlobalWorkerOptions.workerSrc = localWorkerUrl || pdfWorkerUrl;
    }
  } catch {
    GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }

  options.onProgress?.({
    currentPage: 0,
    totalPages: 1,
    status: 'Loading PDF locally in device memory...',
    progress: 4,
  });

  // Load both pdf.js (for high-res page rendering) and pdf-lib (for embedding invisible text layer)
  const pdfJsDoc = await getDocument({
    data: pdfBytes.slice(0),
    verbosity: VerbosityLevel.ERRORS,
    isEvalSupported: false,
  }).promise;

  const pdfLibDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const helveticaFont = await pdfLibDoc.embedFont(StandardFonts.Helvetica);

  const totalDocPages = pdfJsDoc.numPages;
  const targetIndices =
    options.pageIndices && options.pageIndices.length > 0
      ? options.pageIndices.filter((i) => i >= 0 && i < totalDocPages)
      : Array.from({ length: totalDocPages }, (_, i) => i);

  const totalTarget = targetIndices.length;

  options.onProgress?.({
    currentPage: 0,
    totalPages: totalTarget,
    status: `Initializing local OCR engine (${language.toUpperCase()})...`,
    progress: 10,
  });

  // Dynamically import tesseract.js so it never slows down initial app startup
  const { createWorker, PSM } = await import('tesseract.js');

  let activePageIdx = 0;
  const useLocalLangPack = IS_ENTERPRISE_OFFLINE || BUNDLED_OFFLINE_LANGS.has(language);
  const workerOptions: Record<string, any> = {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr/core',
    workerBlobURL: false,
    ...(useLocalLangPack
      ? {
          langPath: '/ocr/lang',
          gzip: true,
          cacheMethod: IS_ENTERPRISE_OFFLINE ? 'none' : 'write',
        }
      : {}),
    logger: (m: any) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        const basePct = 15 + (activePageIdx / Math.max(1, totalTarget)) * 80;
        const pageSlice = (1 / Math.max(1, totalTarget)) * 80;
        const pct = Math.min(96, Math.round(basePct + m.progress * pageSlice));
        options.onProgress?.({
          currentPage: activePageIdx + 1,
          totalPages: totalTarget,
          status: `Recognizing text on Page ${targetIndices[activePageIdx] + 1} (${Math.round(m.progress * 100)}%)...`,
          progress: pct,
        });
      }
    },
  };
  const worker = await createWorker(language, 1, workerOptions);

  await worker.setParameters({
    tessedit_pageseg_mode: PSM.SPARSE_TEXT,
    user_defined_dpi: '300',
    preserve_interword_spaces: '1',
  });

  let totalWords = 0;
  const extractedPageTexts: string[] = [];

  try {
    for (let i = 0; i < totalTarget; i++) {
      if (options.signal?.aborted) {
        throw new Error('OCR cancelled by user.');
      }
      activePageIdx = i;
      const pageIndex = targetIndices[i];
      const pageNumber = pageIndex + 1;

      options.onProgress?.({
        currentPage: i + 1,
        totalPages: totalTarget,
        status: `Rendering Page ${pageNumber} for local OCR...`,
        progress: Math.min(95, Math.round(15 + (i / Math.max(1, totalTarget)) * 80)),
      });

      const jsPage = await pdfJsDoc.getPage(pageNumber);
      const viewport = jsPage.getViewport({ scale: renderScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        throw new Error('Could not initialize 2D canvas context for OCR.');
      }

      // Solid white background improves OCR accuracy on transparent PDFs
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await jsPage.render({ canvasContext: ctx, viewport }).promise;

      const recResult = await worker.recognize(canvas, {}, { text: true, blocks: true });
      const rawText = (recResult?.data?.text || '').trim();
      if (rawText) {
        extractedPageTexts.push(`--- Page ${pageNumber} ---\n${rawText}`);
      }

      const words = collectWordsFromResult(recResult?.data);
      const libPage = pdfLibDoc.getPage(pageIndex);
      const { width: pdfW, height: pdfH } = libPage.getSize();
      const scaleX = pdfW / canvas.width;
      const scaleY = pdfH / canvas.height;

      // Use official ISO 32000 PDF Text Rendering Mode 3 (Invisible) so Chrome, Edge,
      // Adobe Acrobat, and Apple Preview all index, highlight (Ctrl+F), and copy-paste every word
      // without altering the visible scanned image (unlike opacity: 0 which Chrome PDFium culls).
      libPage.pushOperators(
        pushGraphicsState(),
        setTextRenderingMode(TextRenderingMode.Invisible)
      );

      for (const w of words) {
        const safeWord = sanitizeForWinAnsi(w.text);
        if (!safeWord) continue;

        const boxWidthPt = Math.max(2, (w.x1 - w.x0) * scaleX);
        const boxHeightPt = Math.max(4, (w.y1 - w.y0) * scaleY);
        const xPt = Math.max(0, w.x0 * scaleX);
        const yPt = Math.max(0, pdfH - w.y1 * scaleY);

        const fontSize = Math.max(4, Math.min(72, boxHeightPt * 0.88));
        try {
          const measuredWidth = helveticaFont.widthOfTextAtSize(safeWord, fontSize);
          // Match exact visible word width using PDF Tz horizontal scaling (same method as Adobe Acrobat Pro)
          const hScale =
            measuredWidth > 0
              ? Math.max(40, Math.min(220, Math.round((boxWidthPt / measuredWidth) * 100)))
              : 100;
          libPage.pushOperators(
            PDFOperator.of(PDFOperatorNames.SetTextHorizontalScaling, [PDFNumber.of(hScale)])
          );
          // Append trailing space so multi-word Ctrl+F searches (e.g. "Horizon Realty") match cleanly
          libPage.drawText(`${safeWord} `, {
            x: xPt,
            y: yPt,
            size: fontSize,
            font: helveticaFont,
            color: rgb(0, 0, 0),
          });
          totalWords += 1;
        } catch {
          // Skip any individual unencodable token safely
        }
      }

      libPage.pushOperators(
        PDFOperator.of(PDFOperatorNames.SetTextHorizontalScaling, [PDFNumber.of(100)]),
        setTextRenderingMode(TextRenderingMode.Fill),
        popGraphicsState()
      );

      // Free canvas memory immediately between pages (critical on mobile devices)
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    await worker.terminate();
    try {
      await pdfJsDoc.destroy();
    } catch {
      // ignore cleanup errors
    }
  }

  options.onProgress?.({
    currentPage: totalTarget,
    totalPages: totalTarget,
    status: 'Embedding invisible searchable text layer...',
    progress: 98,
  });

  const searchablePdfBytes = await pdfLibDoc.save({ useObjectStreams: true });

  options.onProgress?.({
    currentPage: totalTarget,
    totalPages: totalTarget,
    status: 'Complete!',
    progress: 100,
  });

  return {
    pdfBytes: searchablePdfBytes,
    totalWords,
    pagesProcessed: totalTarget,
    extractedText: extractedPageTexts.join('\n\n'),
  };
}
