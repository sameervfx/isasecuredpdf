import * as pdfjsLib from 'pdfjs-dist';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ShadingType
} from 'docx';

interface TextItem {
  str: string;
  x: number;
  top: number;
  width: number;
  height: number;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  color: string;
}

interface LineSegment {
  x: number;
  right: number;
  items: TextItem[];
  text: string;
}

interface LineGroup {
  top: number;
  height: number;
  left: number;
  right: number;
  items: TextItem[];
  segments: LineSegment[];
}

interface ColumnCluster {
  avg: number;
  points: number[];
}

const PURE_UNDERSCORE_RE = /^_{3,}$/;
const LIST_OR_CLAUSE_START_RE = /^(\d+\.\s|\([a-z0-9]{1,4}\)\s|[a-z]\)\s|[•\-–—*]\s)/i;
const SECTION_BREAK_START_RE = /^(IN WITNESS|WHEREAS|NOW,?\s+THEREFORE|Non-Disclosure Agreement,\s*page|Page\s+\d+\s+of\s+\d+)/i;
const LABEL_VALUE_RE = /^[A-Za-z][A-Za-z0-9\s#./&-]{1,28}:\s/;
const TABLE_HEADER_KEYWORDS = ['description', 'total price', 'unit price', 'qty', 'quantity', 'amount', 'subtotal', 'rate', 'shots'];

async function extractItemsWithColors(page: any, viewport: any): Promise<TextItem[]> {
  const textContent = await page.getTextContent();
  const opList = await page.getOperatorList();

  const OPS = (pdfjsLib as any).OPS || (page as any).OPS || {};
  const stateStack: { fillRGB: number[]; isRGB: boolean; fillGray: number }[] = [];
  let curState = { fillRGB: [0, 0, 0], isRGB: true, fillGray: 0 };
  const opChars: { char: string; color: string }[] = [];

  const fnArray = opList.fnArray || [];
  const argsArray = opList.argsArray || [];

  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i];
    const args = argsArray[i];

    if (fn === OPS.save) {
      stateStack.push({ fillRGB: [...curState.fillRGB], isRGB: curState.isRGB, fillGray: curState.fillGray });
    } else if (fn === OPS.restore) {
      if (stateStack.length > 0) curState = stateStack.pop()!;
    } else if (fn === OPS.setFillRGBColor && args && args.length >= 3) {
      curState.fillRGB = [Math.round(args[0]), Math.round(args[1]), Math.round(args[2])];
      curState.isRGB = true;
    } else if (fn === OPS.setFillGray && args && args.length >= 1) {
      curState.fillGray = args[0];
      curState.isRGB = false;
    } else if (fn === OPS.showText || fn === OPS.showSpacedText) {
      let col = '000000';
      if (curState.isRGB) {
        col = curState.fillRGB
          .map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase();
      } else {
        const g = Math.max(0, Math.min(255, Math.round(curState.fillGray * 255)));
        col = [g, g, g].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
      }

      const glyphs = Array.isArray(args[0]) ? args[0] : [args[0]];
      for (const g of glyphs) {
        const char = typeof g === 'string' ? g : (g && g.unicode ? g.unicode : '');
        for (const c of char) {
          if (c && c.trim()) {
            opChars.push({ char: c, color: col });
          }
        }
      }
    }
  }

  // Resolve real PostScript font names / bold / italic flags from PDF.js commonObjs
  const fontMetaCache = new Map<string, { isBold: boolean; isItalic: boolean }>();
  const resolveFontMeta = (fontId: string) => {
    if (fontMetaCache.has(fontId)) return fontMetaCache.get(fontId)!;
    let resolvedName = (fontId || '').toLowerCase();
    let objBold = false;
    let objItalic = false;
    try {
      if (page.commonObjs && typeof page.commonObjs.get === 'function') {
        const fontObj = page.commonObjs.get(fontId);
        if (fontObj) {
          if (fontObj.name) resolvedName += ' ' + String(fontObj.name).toLowerCase();
          if (fontObj.bold) objBold = true;
          if (fontObj.italic) objItalic = true;
        }
      }
    } catch {
      // Ignore missing fontObj in commonObjs
    }
    const meta = {
      isBold:
        objBold ||
        resolvedName.includes('bold') ||
        resolvedName.includes('black') ||
        resolvedName.includes('heavy') ||
        resolvedName.includes('semibold') ||
        resolvedName.includes('demi'),
      isItalic:
        objItalic ||
        resolvedName.includes('italic') ||
        resolvedName.includes('oblique')
    };
    fontMetaCache.set(fontId, meta);
    return meta;
  };

  const rawItems = (textContent.items || []).filter((it: any) => it.str && it.str.trim().length > 0);
  let opIdx = 0;

  const items: TextItem[] = rawItems.map((it: any) => {
    const x = it.transform[4];
    const yFromBottom = it.transform[5];
    const top = viewport.height - yFromBottom;
    const fontSize = Math.hypot(it.transform[0], it.transform[1]) || it.height || 10;
    const { isBold, isItalic } = resolveFontMeta(it.fontName || '');

    const cleanStr = it.str.replace(/\s+/g, '');
    let color = '000000';
    if (opIdx < opChars.length) {
      color = opChars[opIdx].color;
      opIdx += cleanStr.length;
    }

    return {
      str: it.str.trim(),
      x,
      top,
      width: it.width || 0,
      height: it.height || fontSize,
      fontSize,
      isBold,
      isItalic,
      color
    };
  });

  return items;
}

function joinItemsText(items: TextItem[]): string {
  let out = '';
  for (let idx = 0; idx < items.length; idx++) {
    const s = items[idx].str;
    if (idx === 0) {
      out = s;
    } else if (/^[,.;:)!?\]}]/.test(s) || out.endsWith('(') || out.endsWith('[')) {
      out += s;
    } else {
      out += ' ' + s;
    }
  }
  return out;
}

/**
 * Splits a visual line into logical horizontal column segments ONLY where there
 * is a genuine whitespace column gap (not fill-in-the-blank underscores, not
 * overlapping text, and not a numbered heading like "1.   Definition...").
 */
function buildLineSegments(items: TextItem[]): LineSegment[] {
  if (items.length === 0) return [];
  const segments: LineSegment[] = [];
  let curItems: TextItem[] = [items[0]];
  let curRight = items[0].x + items[0].width;

  for (let k = 1; k < items.length; k++) {
    const prev = items[k - 1];
    const curr = items[k];
    const gap = curr.x - curRight;
    const minColGap = Math.max(14, Math.max(prev.fontSize, curr.fontSize) * 1.9);

    // Keep inline fill-in-the-blank underscores (e.g. "on this _____ day of _____")
    // and numbered clause prefixes (e.g. "1.  Definition...") in the same inline segment.
    const isFillBlank = PURE_UNDERSCORE_RE.test(prev.str) || PURE_UNDERSCORE_RE.test(curr.str);
    const isClauseNumberPrefix =
      curItems.length === 1 &&
      /^(\d+\.|\([a-z0-9]{1,3}\)|[a-z]\))$/i.test(prev.str) &&
      gap < 48;

    if (gap >= minColGap && !isFillBlank && !isClauseNumberPrefix) {
      segments.push({
        x: curItems[0].x,
        right: curRight,
        items: curItems,
        text: joinItemsText(curItems)
      });
      curItems = [curr];
      curRight = curr.x + curr.width;
    } else {
      curItems.push(curr);
      curRight = Math.max(curRight, curr.x + curr.width);
    }
  }

  segments.push({
    x: curItems[0].x,
    right: curRight,
    items: curItems,
    text: joinItemsText(curItems)
  });

  return segments;
}

function isExplicitTableHeader(line: LineGroup): boolean {
  if (line.segments.length < 2) return false;
  const lower = line.segments.map((s) => s.text.toLowerCase());
  return lower.some((t) => TABLE_HEADER_KEYWORDS.some((kw) => t === kw || t.startsWith(kw + ' ')));
}

function isFullWidthProseLine(line: LineGroup, viewportWidth: number): boolean {
  if (line.segments.length !== 1) return false;
  const span = line.right - line.left;
  return span > viewportWidth * 0.52;
}

function lineText(line: LineGroup): string {
  return joinItemsText(line.items);
}

function isCenteredLine(line: LineGroup, pageLeftMargin: number, viewportWidth: number): boolean {
  if (line.segments.length !== 1) return false;
  const text = lineText(line);
  if (/_{5,}/.test(text)) return false;
  const lineWidth = line.right - line.left;
  if (lineWidth > viewportWidth * 0.55) return false;
  const lineCenter = (line.left + line.right) / 2;
  const pageCenter = viewportWidth / 2;
  return line.left > pageLeftMargin + 35 && Math.abs(lineCenter - pageCenter) < 35;
}

function isRightAlignedLine(line: LineGroup, viewportWidth: number): boolean {
  if (line.segments.length !== 1) return false;
  return line.left > viewportWidth * 0.50 && line.right > viewportWidth * 0.65;
}

function makeTextRunsForItems(
  items: TextItem[],
  opts?: { forceBold?: boolean; prependSpace?: boolean }
): TextRun[] {
  const runs: TextRun[] = [];
  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    const prev = idx > 0 ? items[idx - 1] : null;
    let prefix = '';
    if (idx === 0) {
      if (opts?.prependSpace && !/^[,.;:)!?\]}]/.test(it.str)) {
        prefix = ' ';
      }
    } else if (prev) {
      if (/^[,.;:)!?\]}]/.test(it.str) || prev.str.endsWith('(') || prev.str.endsWith('[')) {
        prefix = '';
      } else {
        prefix = ' ';
      }
    }

    // OOXML font size is strictly in half-points (10pt = 20 half-points)
    const fontSizeHalfPts = Math.max(14, Math.min(56, Math.round(it.fontSize * 2)));
    runs.push(
      new TextRun({
        text: prefix + it.str,
        font: 'Calibri',
        size: fontSizeHalfPts,
        bold: Boolean(it.isBold || opts?.forceBold),
        italics: it.isItalic,
        color: it.color
      })
    );
  }
  return runs;
}

function canReflowLines(
  cur: LineGroup,
  next: LineGroup,
  pageLeftMargin: number,
  maxLineRight: number,
  viewportWidth: number
): boolean {
  // Never reflow centered, right-aligned, or multi-column lines
  if (
    cur.segments.length > 1 ||
    next.segments.length > 1 ||
    isCenteredLine(cur, pageLeftMargin, viewportWidth) ||
    isCenteredLine(next, pageLeftMargin, viewportWidth) ||
    isRightAlignedLine(cur, viewportWidth) ||
    isRightAlignedLine(next, viewportWidth)
  ) {
    return false;
  }

  // Normal intra-paragraph line leading vs paragraph spacing
  const lineHeight = Math.max(cur.height, next.height, 8);
  const verticalGap = next.top - cur.top;
  if (verticalGap < 0 || verticalGap > lineHeight * 1.85) return false;

  // Font size & heading checks
  const curFontSize = cur.items[0]?.fontSize || 10;
  const nextFontSize = next.items[0]?.fontSize || 10;
  if (Math.abs(curFontSize - nextFontSize) > 1.2) return false;

  const curAllBold = cur.items.every((it) => it.isBold);
  const nextAllBold = next.items.every((it) => it.isBold);
  if (curAllBold !== nextAllBold) return false;

  // Left margin alignment (allow slight first-line indent on cur)
  const leftDiff = next.left - cur.left;
  if (leftDiff > 18 || leftDiff < -40) return false;

  const nextStr = lineText(next);
  const curStr = lineText(cur);

  // Never merge into a new clause, bullet, section heading, or page footer
  if (LIST_OR_CLAUSE_START_RE.test(nextStr) || SECTION_BREAK_START_RE.test(nextStr)) {
    return false;
  }

  // Do not merge short standalone lines (addresses, Key: Value metadata, headings)
  const contentWidth = Math.max(200, maxLineRight - pageLeftMargin);
  const curFillRatio = (cur.right - pageLeftMargin) / contentWidth;
  if (LABEL_VALUE_RE.test(nextStr) && curFillRatio < 0.75) {
    return false;
  }
  if (curFillRatio < 0.62) {
    // Allow merge ONLY if cur clearly broke mid-sentence (no terminal punctuation and next starts lowercase)
    const endsMidSentence = !/[.:;!?]$/.test(curStr) && /^[a-z,(]/.test(nextStr);
    if (!endsMidSentence) return false;
  }

  return true;
}

export async function convertPdfToDocxBlob(
  pdfDoc: any,
  onProgress?: (percent: number) => void
): Promise<Blob> {
  const numPages = pdfDoc.numPages || 1;
  const sections: any[] = [];

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    if (onProgress) {
      onProgress(Math.round(((pageNum - 1) / numPages) * 80) + 10);
    }

    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.0 });
    const rawItems = await extractItemsWithColors(page, viewport);

    const pageWidthTwips = Math.round(viewport.width * 20);
    const pageHeightTwips = Math.round(viewport.height * 20);
    const marginTwips = 1080; // 0.75 in (54pt), standard clean margin
    const contentWidthTwips = pageWidthTwips - marginTwips * 2;

    // Detect explicit invoice-style top banner note ONLY when both "note" and "%" appear at very top
    let bannerItem: TextItem | null = null;
    const bodyItems: TextItem[] = [];
    for (const item of rawItems) {
      const lower = item.str.toLowerCase();
      if (item.top <= 75 && lower.includes('note') && item.str.includes('%')) {
        bannerItem = item;
      } else {
        bodyItems.push(item);
      }
    }

    bodyItems.sort((a, b) => a.top - b.top || a.x - b.x);

    // Group items into visual lines
    const rawLines: { top: number; height: number; items: TextItem[] }[] = [];
    for (const item of bodyItems) {
      let placed = false;
      for (const line of rawLines) {
        if (Math.abs(line.top - item.top) <= Math.max(3.5, Math.min(line.height, item.height) * 0.55)) {
          line.items.push(item);
          line.top = Math.min(line.top, item.top);
          line.height = Math.max(line.height, item.height);
          placed = true;
          break;
        }
      }
      if (!placed) {
        rawLines.push({ top: item.top, height: item.height, items: [item] });
      }
    }

    const lines: LineGroup[] = rawLines
      .sort((a, b) => a.top - b.top)
      .map((l) => {
        l.items.sort((a, b) => a.x - b.x);
        const segments = buildLineSegments(l.items);
        const left = l.items[0].x;
        const right = Math.max(...l.items.map((it) => it.x + it.width));
        return {
          top: l.top,
          height: l.height,
          left,
          right,
          items: l.items,
          segments
        };
      });

    // Estimate page left margin and max text right edge from body lines
    const pageLeftMargin =
      lines.length > 0 ? Math.min(...lines.map((l) => l.left)) : 54;
    const maxLineRight =
      lines.length > 0 ? Math.max(...lines.map((l) => l.right)) : viewport.width - 54;

    const children: any[] = [];

    // 1. Optional Top Banner (invoice note bar)
    if (bannerItem) {
      children.push(
        new Table({
          width: { size: contentWidthTwips, type: WidthType.DXA },
          borders: {
            top: { style: BorderStyle.NONE },
            bottom: { style: BorderStyle.NONE },
            left: { style: BorderStyle.NONE },
            right: { style: BorderStyle.NONE }
          },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: contentWidthTwips, type: WidthType.DXA },
                  shading: { fill: '283592', type: ShadingType.CLEAR, color: 'auto' },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 80, after: 80 },
                      children: [
                        new TextRun({
                          text: bannerItem.str,
                          font: 'Calibri',
                          size: 16,
                          bold: true,
                          color: 'FFFFFF'
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      );
      children.push(new Paragraph({ text: '', spacing: { before: 80, after: 80 } }));
    }

    let i = 0;
    let prevBlockBottom = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Attempt strict multi-row table detection ONLY when this line has >= 2 genuine column segments
      let emittedTable = false;
      if (line.segments.length >= 2) {
        const isHeaderStart = isExplicitTableHeader(line);
        const candidateLines: LineGroup[] = [line];
        let j = i + 1;

        while (j < lines.length) {
          const nextLine = lines[j];
          const prevLine = candidateLines[candidateLines.length - 1];
          const verticalGap = nextLine.top - prevLine.top;
          const maxGap = Math.max(44, prevLine.height * 4.5);

          if (verticalGap > maxGap) break;
          if (isFullWidthProseLine(nextLine, viewport.width)) break;
          if (nextLine.items.some((it) => it.str === 'Bank Details' || it.str === 'Description')) break;
          if (isRightAlignedLine(nextLine, viewport.width) && nextLine.segments.length === 1 && verticalGap > 30) break;

          // Stop if a single-segment line doesn't look like a continuation of a table cell
          if (nextLine.segments.length === 1) {
            const nextText = lineText(nextLine);
            if (SECTION_BREAK_START_RE.test(nextText) || LIST_OR_CLAUSE_START_RE.test(nextText)) break;
            // Allow at most 1 single-segment line (e.g. a wrapped address cell in an invoice metadata table)
            // only if another multi-column row follows right after it
            const lookahead = lines[j + 1];
            const hasFollowingMultiCol =
              lookahead &&
              lookahead.segments.length >= 2 &&
              lookahead.top - nextLine.top <= maxGap;
            if (!hasFollowingMultiCol) break;
          }

          candidateLines.push(nextLine);
          j++;
        }

        const multiColRowCount = candidateLines.filter((cl) => cl.segments.length >= 2).length;

        // Require at least 2 multi-column rows (or an explicit table header + at least 1 data row)
        if (multiColRowCount >= 2 || (isHeaderStart && candidateLines.length >= 2)) {
          // Cluster segment start X positions into columns
          const segXList: number[] = [];
          for (const cl of candidateLines) {
            for (const seg of cl.segments) segXList.push(seg.x);
          }
          segXList.sort((a, b) => a - b);

          const clusterTol = isHeaderStart ? 24 : 34;
          const colClusters: ColumnCluster[] = [];
          for (const x of segXList) {
            let placed = false;
            for (const c of colClusters) {
              if (Math.abs(c.avg - x) < clusterTol) {
                c.points.push(x);
                c.avg = c.points.reduce((a, b) => a + b, 0) / c.points.length;
                placed = true;
                break;
              }
            }
            if (!placed) colClusters.push({ avg: x, points: [x] });
          }
          colClusters.sort((a, b) => a.avg - b.avg);

          // Confirm at least 2 columns are genuinely populated (not scattered random prose positions)
          const populatedCols = colClusters.filter((c) => c.points.length >= 2).length;
          if (colClusters.length >= 2 && (populatedCols >= 2 || isHeaderStart)) {
            const colCount = colClusters.length;
            const colWidthsTwips: number[] = [];
            for (let cIdx = 0; cIdx < colCount; cIdx++) {
              const startX = cIdx === 0 ? pageLeftMargin : (colClusters[cIdx - 1].avg + colClusters[cIdx].avg) / 2;
              const endX =
                cIdx === colCount - 1
                  ? Math.max(viewport.width - pageLeftMargin, maxLineRight)
                  : (colClusters[cIdx].avg + colClusters[cIdx + 1].avg) / 2;
              const totalSpan = Math.max(200, Math.max(viewport.width - pageLeftMargin, maxLineRight) - pageLeftMargin);
              const fraction = Math.max(0.08, (endX - startX) / totalSpan);
              colWidthsTwips.push(Math.round(contentWidthTwips * fraction));
            }
            const sumWidths = colWidthsTwips.reduce((a, b) => a + b, 0);
            colWidthsTwips[colWidthsTwips.length - 1] += contentWidthTwips - sumWidths;

            const isLineItemsGrid = isHeaderStart;

            const rows = candidateLines.map((tl, rIdx) => {
              const isHeaderRow = isLineItemsGrid && rIdx === 0;
              const cells: TableCell[] = [];

              for (let cIdx = 0; cIdx < colCount; cIdx++) {
                const cellSegments = tl.segments.filter((seg) => {
                  const closestClusterIdx = colClusters.reduce((bestIdx, curr, idx) => {
                    return Math.abs(curr.avg - seg.x) < Math.abs(colClusters[bestIdx].avg - seg.x) ? idx : bestIdx;
                  }, 0);
                  return closestClusterIdx === cIdx;
                });

                const cellItems = cellSegments.flatMap((seg) => seg.items);
                const runs = makeTextRunsForItems(cellItems, { forceBold: isHeaderRow });

                const cellText = cellSegments.map((s) => s.text).join(' ');
                const align =
                  cIdx >= colCount - 2 && (cellText.includes('$') || cellText.includes('%') || /^\d+(\.\d+)?$/.test(cellText.trim()))
                    ? AlignmentType.RIGHT
                    : AlignmentType.LEFT;

                cells.push(
                  new TableCell({
                    width: { size: colWidthsTwips[cIdx], type: WidthType.DXA },
                    shading: isHeaderRow
                      ? { fill: 'F3F3F3', type: ShadingType.CLEAR, color: 'auto' }
                      : undefined,
                    borders: isLineItemsGrid
                      ? {
                          top: { style: BorderStyle.SINGLE, size: 4, color: 'E0E0E0' },
                          bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E0E0E0' },
                          left: { style: BorderStyle.NONE },
                          right: { style: BorderStyle.NONE }
                        }
                      : {
                          top: { style: BorderStyle.NONE },
                          bottom: { style: BorderStyle.NONE },
                          left: { style: BorderStyle.NONE },
                          right: { style: BorderStyle.NONE }
                        },
                    children: [
                      new Paragraph({
                        children: runs.length > 0 ? runs : [new TextRun({ text: '', size: 16 })],
                        alignment: align,
                        spacing: { before: 50, after: 50 }
                      })
                    ]
                  })
                );
              }
              return new TableRow({ children: cells });
            });

            children.push(
              new Table({
                width: { size: contentWidthTwips, type: WidthType.DXA },
                borders: {
                  top: { style: BorderStyle.NONE },
                  bottom: { style: BorderStyle.NONE },
                  left: { style: BorderStyle.NONE },
                  right: { style: BorderStyle.NONE }
                },
                rows
              })
            );

            children.push(new Paragraph({ text: '', spacing: { before: 40, after: 40 } }));
            prevBlockBottom = candidateLines[candidateLines.length - 1].top;
            i = j;
            emittedTable = true;
          }
        }
      }

      if (emittedTable) continue;

      // Standard flowing paragraph (reflow consecutive wrapped body lines into ONE Word paragraph)
      const paraLines: LineGroup[] = [line];
      let k = i + 1;
      while (k < lines.length) {
        const prevL = paraLines[paraLines.length - 1];
        const nextL = lines[k];
        if (canReflowLines(prevL, nextL, pageLeftMargin, maxLineRight, viewport.width)) {
          paraLines.push(nextL);
          k++;
        } else {
          break;
        }
      }

      const runs: TextRun[] = [];
      for (let lIdx = 0; lIdx < paraLines.length; lIdx++) {
        const lineRuns = makeTextRunsForItems(paraLines[lIdx].items, {
          prependSpace: lIdx > 0
        });
        runs.push(...lineRuns);
      }

      const firstLine = paraLines[0];
      const isCentered = paraLines.length === 1 && isCenteredLine(firstLine, pageLeftMargin, viewport.width);
      const isRight = paraLines.length === 1 && isRightAlignedLine(firstLine, viewport.width);

      // Compute natural vertical spacing before this paragraph based on PDF gap
      const gapFromPrev = prevBlockBottom > 0 ? Math.max(0, firstLine.top - prevBlockBottom - firstLine.height) : 0;
      const spacingBefore =
        prevBlockBottom === 0
          ? 0
          : Math.max(40, Math.min(220, Math.round(gapFromPrev * 10)));

      children.push(
        new Paragraph({
          children: runs,
          alignment: isCentered
            ? AlignmentType.CENTER
            : isRight
              ? AlignmentType.RIGHT
              : AlignmentType.LEFT,
          spacing: {
            before: spacingBefore,
            after: 60,
            line: 252 // Clean 1.05x line spacing matching standard legal/business PDFs
          }
        })
      );

      prevBlockBottom = paraLines[paraLines.length - 1].top;
      i = k;
    }

    sections.push({
      properties: {
        page: {
          size: { width: pageWidthTwips, height: pageHeightTwips },
          margin: { top: marginTwips, bottom: marginTwips, left: marginTwips, right: marginTwips }
        }
      },
      children
    });
  }

  if (onProgress) {
    onProgress(95);
  }

  const doc = new Document({ sections });
  return await Packer.toBlob(doc);
}
