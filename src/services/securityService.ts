import { PDFDocument } from 'pdf-lib';
import { applyStandardMetadata } from '../utils/pdfMetadata';
import { pdfRenderer } from './pdfRenderer';

let cachedMuPDF: typeof import('mupdf') | null = null;
let loadingMuPDFPromise: Promise<typeof import('mupdf')> | null = null;

async function getMuPDF(): Promise<typeof import('mupdf')> {
  if (cachedMuPDF) return cachedMuPDF;
  if (!loadingMuPDFPromise) {
    loadingMuPDFPromise = (async () => {
      try {
        cachedMuPDF = await import('mupdf');
        return cachedMuPDF;
      } catch (err) {
        // Fallback if a live deployment updated chunk hashes while this browser tab was open
        if (typeof window !== 'undefined' && window.location?.origin) {
          const fallbackUrl = `${window.location.origin}/assets/mupdf.js?v=${Date.now()}`;
          cachedMuPDF = await import(/* @vite-ignore */ fallbackUrl);
          return cachedMuPDF!;
        }
        throw err;
      } finally {
        loadingMuPDFPromise = null;
      }
    })();
  }
  return loadingMuPDFPromise;
}

export interface EncryptOptions {
  userPassword?: string;
  ownerPassword?: string;
  preventPrinting?: boolean;
  preventCopying?: boolean;
  algorithm?: 'aes-256' | 'aes-128';
}

export interface CompressionResult {
  compressedBytes: Uint8Array;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  savedPercentage: number;
}

export interface RedactionBox {
  pageIndex: number;
  /** Top-left display-space coordinates in PDF points (scale 1.0) */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Overwrites an in-memory Uint8Array buffer with zeroes prior to deallocation.
 */
export function zeroizeBuffer(buf: Uint8Array | null | undefined): void {
  if (!buf || buf.byteLength === 0) return;
  try {
    buf.fill(0);
  } catch {
    // Ignore detached buffers
  }
}

export const securityService = {
  /**
   * Pre-warms the MuPDF WebAssembly engine in the background so Protect/Unlock/Compress are instant
   * and never fail across live web deployments.
   */
  preload(): void {
    getMuPDF().catch(() => {});
  },

  /**
   * Performs true destructive byte-level redaction via MuPDF WASM.
   * Permanently excises underlying PDF text bytes, glyph operators, and raster pixels
   * beneath each redaction rectangle and compacts orphaned PDF objects.
   */
  async applyPermanentRedactions(
    pdfBytes: Uint8Array,
    boxes: RedactionBox[]
  ): Promise<Uint8Array> {
    if (!boxes || boxes.length === 0) return pdfBytes;

    const mupdf = await getMuPDF();
    const doc = mupdf.PDFDocument.openDocument(pdfBytes, 'pdf').asPDF();
    if (!doc) {
      throw new Error('Failed to open PDF document for permanent redaction.');
    }

    const pageCount = doc.countPages();
    const boxesByPage = new Map<number, RedactionBox[]>();
    for (const box of boxes) {
      if (box.pageIndex < 0 || box.pageIndex >= pageCount) continue;
      if (box.width <= 0 || box.height <= 0) continue;
      const list = boxesByPage.get(box.pageIndex) || [];
      list.push(box);
      boxesByPage.set(box.pageIndex, list);
    }

    if (boxesByPage.size === 0) return pdfBytes;

    for (const [pageIdx, pageBoxes] of boxesByPage.entries()) {
      const page = doc.loadPage(pageIdx) as import('mupdf').PDFPage;
      const bounds = page.getBounds(); // [x0, y0, x1, y1]
      const ox = bounds[0] || 0;
      const oy = bounds[1] || 0;

      for (const b of pageBoxes) {
        const annot = page.createAnnotation('Redact');
        annot.setRect([
          ox + b.x,
          oy + b.y,
          ox + b.x + b.width,
          oy + b.y + b.height,
        ]);
        annot.update();
      }

      // black_boxes = false: permanently purge text bytes & raster pixels underneath,
      // allowing pdf-lib to render the user's chosen whiteout/redaction fill & replacement text cleanly.
      page.applyRedactions(
        false,
        mupdf.PDFPage.REDACT_IMAGE_PIXELS,
        mupdf.PDFPage.REDACT_LINE_ART_REMOVE_IF_COVERED,
        mupdf.PDFPage.REDACT_TEXT_REMOVE
      );
    }

    const redactedBuf = doc.saveToBuffer('garbage=compact,compress=yes,clean=yes');
    const rawBytes = redactedBuf.asUint8Array();
    const cleanBytes = new Uint8Array(rawBytes.length);
    cleanBytes.set(rawBytes);
    return cleanBytes;
  },

  /**
   * Encrypts a PDF Uint8Array with AES-256 and custom permissions (100% client-side)
   */
  async encryptPDF(pdfBytes: Uint8Array, options: EncryptOptions): Promise<Uint8Array> {
    const mupdf = await getMuPDF();
    const userPass = options.userPassword || '';
    const ownerPass = options.ownerPassword || userPass || 'owner123';

    // Calculate permissions bitmask
    // Bit 3 (4): Print, Bit 5 (16): Copy
    let permMask = 0;
    if (!options.preventPrinting) permMask |= 4;
    if (!options.preventCopying) permMask |= 16;

    const doc = mupdf.PDFDocument.openDocument(pdfBytes, 'pdf').asPDF();
    if (!doc) {
      throw new Error('Failed to parse PDF document for encryption.');
    }

    const algorithm = options.algorithm || 'aes-256';
    let optString = `encrypt=${algorithm},user-password=${userPass},owner-password=${ownerPass}`;
    if (permMask > 0) {
      optString += `,permissions=${permMask}`;
    }

    const encryptedBuf = doc.saveToBuffer(optString);
    const rawBytes = encryptedBuf.asUint8Array();
    const cleanBytes = new Uint8Array(rawBytes.length);
    cleanBytes.set(rawBytes);
    return cleanBytes;
  },

  /**
   * Unlocks an encrypted PDF with user password and returns unencrypted bytes
   */
  async decryptPDF(pdfBytes: Uint8Array, password: string): Promise<Uint8Array> {
    const mupdf = await getMuPDF();
    const doc = mupdf.PDFDocument.openDocument(pdfBytes, 'pdf').asPDF();
    if (!doc) {
      throw new Error('Invalid or corrupted PDF file.');
    }

    if (doc.needsPassword()) {
      const auth = doc.authenticatePassword(password);
      if (auth === 0) {
        throw new Error('Incorrect password. Please verify and try again.');
      }
    }

    const unlockedBuf = doc.saveToBuffer('encrypt=none,garbage=compact');
    const rawBytes = unlockedBuf.asUint8Array();
    const cleanBytes = new Uint8Array(rawBytes.length);
    cleanBytes.set(rawBytes);
    return cleanBytes;
  },

  /**
   * Verifies if a PDF Uint8Array is password protected
   */
  async isPasswordProtected(pdfBytes: Uint8Array): Promise<boolean> {
    try {
      const mupdf = await getMuPDF();
      const doc = mupdf.PDFDocument.openDocument(pdfBytes, 'pdf').asPDF();
      return doc ? doc.needsPassword() : false;
    } catch (e) {
      return false;
    }
  },

  /**
   * Compresses PDF file size using multi-tier image downscaling & stream compaction.
   * Guaranteed never to return a file larger than the original input document.
   */
  async compressPDF(
    pdfBytes: Uint8Array,
    preset: 'low' | 'medium' | 'high' = 'medium'
  ): Promise<CompressionResult> {
    const originalSize = pdfBytes.length;

    // 1. Always perform structural compaction first (mupdf + pdf-lib object stream cleanup)
    let structuralBytes: Uint8Array = pdfBytes;
    try {
      const mupdf = await getMuPDF();
      const doc = mupdf.PDFDocument.openDocument(pdfBytes, 'pdf').asPDF();
      if (doc) {
        const raw = doc.saveToBuffer('garbage=compact,compress=yes,clean=yes').asUint8Array();
        const clean = new Uint8Array(raw.length);
        clean.set(raw);
        structuralBytes = clean;
      }
    } catch (e) {
      try {
        const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
        applyStandardMetadata(pdfDoc);
        structuralBytes = await pdfDoc.save({ useObjectStreams: true });
      } catch (err) {}
    }

    if (preset === 'low') {
      const finalBytes = structuralBytes.length < originalSize ? structuralBytes : pdfBytes;
      const compressedSize = finalBytes.length;
      const savedBytes = Math.max(0, originalSize - compressedSize);
      const savedPercentage = originalSize > 0 ? Math.round((savedBytes / originalSize) * 100) : 0;

      return {
        compressedBytes: finalBytes,
        originalSize,
        compressedSize,
        savedBytes,
        savedPercentage,
      };
    }

    // Medium & High Preset: Downscale images with balanced resolution & JPEG compression
    // Medium: scale 0.75, quality 0.65 (balanced size & clarity)
    // High: scale 0.50, quality 0.45 (smallest size)
    const scale = preset === 'high' ? 0.50 : 0.75;
    const jpegQuality = preset === 'high' ? 0.45 : 0.65;

    let resampledBytes: Uint8Array | null = null;
    try {
      const pdfDocProxy = await pdfRenderer.loadDocument(pdfBytes);
      const numPages = pdfDocProxy.numPages;
      const newPdfDoc = await PDFDocument.create();

      for (let i = 0; i < numPages; i++) {
        const canvas = document.createElement('canvas');
        canvas.getContext('2d', { willReadFrequently: true });
        const dimensions = await pdfRenderer.renderPageToCanvas(i, canvas, scale, 0, pdfBytes);
        const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);

        const imageEmbed = await newPdfDoc.embedJpg(dataUrl);
        const page = newPdfDoc.addPage([dimensions.originalWidth, dimensions.originalHeight]);

        page.drawImage(imageEmbed, {
          x: 0,
          y: 0,
          width: dimensions.originalWidth,
          height: dimensions.originalHeight,
        });
      }

      applyStandardMetadata(newPdfDoc);
      const rawResampled = await newPdfDoc.save({ useObjectStreams: true });
      try {
        const mupdf = await getMuPDF();
        const doc = mupdf.PDFDocument.openDocument(rawResampled, 'pdf').asPDF();
        if (doc) {
          const raw = doc.saveToBuffer('garbage=compact,compress=yes,clean=yes').asUint8Array();
          const clean = new Uint8Array(raw.length);
          clean.set(raw);
          resampledBytes = clean;
        } else {
          resampledBytes = rawResampled;
        }
      } catch (e) {
        resampledBytes = rawResampled;
      }
    } catch (e) {
      console.error('Image resampling error during compression:', e);
    }

    // Pick the best (smallest) result among resampled, structural, and original
    let finalBytes = pdfBytes;

    if (resampledBytes && resampledBytes.length < originalSize && resampledBytes.length < structuralBytes.length) {
      finalBytes = resampledBytes;
    } else if (structuralBytes.length < originalSize) {
      finalBytes = structuralBytes;
    } else {
      finalBytes = structuralBytes.length < originalSize ? structuralBytes : pdfBytes;
    }

    const compressedSize = finalBytes.length;
    const savedBytes = Math.max(0, originalSize - compressedSize);
    const savedPercentage = originalSize > 0 ? Math.round((savedBytes / originalSize) * 100) : 0;

    return {
      compressedBytes: finalBytes,
      originalSize,
      compressedSize,
      savedBytes,
      savedPercentage,
    };
  },
};

if (typeof window !== 'undefined') {
  setTimeout(() => {
    securityService.preload();
  }, 1200);
}
