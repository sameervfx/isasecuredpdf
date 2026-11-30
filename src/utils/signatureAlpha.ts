/**
 * Extracts transparent wet-ink from a JPG/PNG photo signature by subtracting light
 * background pixels via feathered luminance thresholding and tightly cropping margins.
 */
export async function extractSignatureWithAlpha(
  rawDataUrl: string,
  options: { removeBg?: boolean; bgThreshold?: number } = {}
): Promise<string> {
  const { removeBg = true, bgThreshold = 200 } = options;
  if (!removeBg) return rawDataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;

        const feather = 36;
        const lowCut = Math.max(0, bgThreshold - feather);
        for (let i = 0; i < data.length; i += 4) {
          const origA = data[i + 3];
          if (origA === 0) continue;
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (lum >= bgThreshold) {
            data[i + 3] = 0;
          } else if (lum > lowCut) {
            const ratio = (bgThreshold - lum) / feather;
            data[i + 3] = Math.round(origA * ratio);
          }
        }
        ctx.putImageData(imgData, 0, 0);

        // Tightly crop transparent margins around extracted ink
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        let found = false;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 15) {
              found = true;
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (!found) {
          resolve(canvas.toDataURL('image/png'));
          return;
        }

        const pad = 6;
        const cx = Math.max(0, minX - pad);
        const cy = Math.max(0, minY - pad);
        const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
        const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

        const cropCanvas = document.createElement('canvas');
        cropCanvas.width = cw;
        cropCanvas.height = ch;
        const cropCtx = cropCanvas.getContext('2d');
        if (!cropCtx) {
          resolve(canvas.toDataURL('image/png'));
          return;
        }
        cropCtx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
        resolve(cropCanvas.toDataURL('image/png'));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
