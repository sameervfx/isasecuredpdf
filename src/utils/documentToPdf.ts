import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

function toWinAnsi(text: string): string {
  return (text || '')
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\t/g, '  ')
    .replace(/[^\x20-\xFF]/g, '?');
}

function wrapLines(
  text: string,
  maxWidth: number,
  font: { widthOfTextAtSize: (t: string, s: number) => number },
  fontSize: number
): string[] {
  const safe = toWinAnsi(text);
  if (!safe.trim()) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of safe.split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

async function imageBytesToPng(file: File): Promise<Uint8Array> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('Failed to encode image as PNG');
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Converts PDF, Word (.docx), Excel (.xlsx/.csv), PowerPoint (.pptx), or Images (.png/.jpg/.webp)
 * into a standard PDF Uint8Array 100% client-side in browser memory.
 */
export async function convertFileToPdfBytes(
  file: File
): Promise<{ pdfBytes: Uint8Array; normalizedTitle: string }> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const baseName = file.name.replace(/\.[^.]+$/, '');
  const arrayBuffer = await file.arrayBuffer();

  if (ext === 'pdf' || file.type === 'application/pdf') {
    return {
      pdfBytes: new Uint8Array(arrayBuffer),
      normalizedTitle: file.name,
    };
  }

  const pdfDoc = await PDFDocument.create();
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    const raw = new Uint8Array(arrayBuffer);
    const embedded =
      ext === 'png'
        ? await pdfDoc.embedPng(raw)
        : ext === 'jpg' || ext === 'jpeg'
        ? await pdfDoc.embedJpg(raw)
        : await pdfDoc.embedPng(await imageBytesToPng(file));

    const page = pdfDoc.addPage([612, 792]);
    const margin = 36;
    const maxW = 612 - margin * 2;
    const maxH = 792 - margin * 2;
    const scale = Math.min(maxW / embedded.width, maxH / embedded.height, 1);
    const w = embedded.width * scale;
    const h = embedded.height * scale;
    page.drawImage(embedded, {
      x: (612 - w) / 2,
      y: (792 - h) / 2,
      width: w,
      height: h,
    });
    return {
      pdfBytes: await pdfDoc.save({ useObjectStreams: false }),
      normalizedTitle: `${baseName}.pdf`,
    };
  }

  if (ext === 'docx') {
    const result = await mammoth.extractRawText({ arrayBuffer });
    const paragraphs = (result.value || '').split(/\r?\n/);
    let page = pdfDoc.addPage([612, 792]);
    let y = 748;
    const margin = 48;
    const maxW = 612 - margin * 2;

    page.drawText(toWinAnsi(baseName), {
      x: margin,
      y,
      size: 14,
      font: helveticaBold,
      color: rgb(0.06, 0.14, 0.28),
    });
    y -= 24;

    for (const para of paragraphs) {
      const lines = wrapLines(para, maxW, helvetica, 10.5);
      for (const line of lines) {
        if (y < 60) {
          page = pdfDoc.addPage([612, 792]);
          y = 748;
        }
        if (line) {
          page.drawText(line, {
            x: margin,
            y,
            size: 10.5,
            font: helvetica,
            color: rgb(0.14, 0.18, 0.24),
          });
        }
        y -= 15;
      }
      y -= 4;
    }

    return {
      pdfBytes: await pdfDoc.save({ useObjectStreams: false }),
      normalizedTitle: `${baseName}.pdf`,
    };
  }

  if (['xlsx', 'xls', 'csv'].includes(ext)) {
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    let page = pdfDoc.addPage([792, 612]); // Landscape for spreadsheets
    let y = 568;
    const margin = 36;

    for (const sheetName of workbook.SheetNames) {
      if (y < 90) {
        page = pdfDoc.addPage([792, 612]);
        y = 568;
      }
      page.drawText(toWinAnsi(`Sheet: ${sheetName}`), {
        x: margin,
        y,
        size: 12,
        font: helveticaBold,
        color: rgb(0.06, 0.14, 0.28),
      });
      y -= 20;

      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
      for (const row of rows) {
        if (y < 48) {
          page = pdfDoc.addPage([792, 612]);
          y = 568;
        }
        const rowText = (row || []).map((c) => String(c ?? '')).join('   |   ');
        const lines = wrapLines(rowText, 792 - margin * 2, helvetica, 9);
        for (const l of lines) {
          if (y < 48) {
            page = pdfDoc.addPage([792, 612]);
            y = 568;
          }
          page.drawText(l, {
            x: margin,
            y,
            size: 9,
            font: helvetica,
            color: rgb(0.15, 0.2, 0.28),
          });
          y -= 13;
        }
      }
      y -= 14;
    }

    return {
      pdfBytes: await pdfDoc.save({ useObjectStreams: false }),
      normalizedTitle: `${baseName}.pdf`,
    };
  }

  if (ext === 'pptx') {
    const zip = await JSZip.loadAsync(arrayBuffer);
    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
        const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
        return na - nb;
      });

    if (slideFiles.length === 0) {
      throw new Error('No slides found inside PPTX file.');
    }

    const parser = new DOMParser();
    for (let idx = 0; idx < slideFiles.length; idx++) {
      const xmlText = await zip.files[slideFiles[idx]].async('text');
      const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
      const textNodes = Array.from(xmlDoc.getElementsByTagName('a:t'));
      const slideParagraphs = textNodes.map((n) => n.textContent || '').filter(Boolean);

      const page = pdfDoc.addPage([792, 612]);
      page.drawRectangle({ x: 36, y: 552, width: 720, height: 34, color: rgb(0.06, 0.14, 0.28) });
      page.drawText(toWinAnsi(`${baseName} — Slide ${idx + 1} of ${slideFiles.length}`), {
        x: 48,
        y: 564,
        size: 11,
        font: helveticaBold,
        color: rgb(1, 1, 1),
      });

      let y = 524;
      for (const item of slideParagraphs) {
        const lines = wrapLines(item, 720, helvetica, 11);
        for (const l of lines) {
          if (y < 48) break;
          page.drawText(l, {
            x: 36,
            y,
            size: 11,
            font: helvetica,
            color: rgb(0.14, 0.18, 0.24),
          });
          y -= 16;
        }
        y -= 4;
      }
    }

    return {
      pdfBytes: await pdfDoc.save({ useObjectStreams: false }),
      normalizedTitle: `${baseName}.pdf`,
    };
  }

  throw new Error(
    `Unsupported file type ".${ext}". Supported formats: PDF, DOCX, XLSX, CSV, PPTX, PNG, JPG.`
  );
}
