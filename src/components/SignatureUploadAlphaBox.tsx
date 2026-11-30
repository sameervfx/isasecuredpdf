import React, { useEffect, useState } from 'react';
import { Sparkles, Upload } from 'lucide-react';
import { extractSignatureWithAlpha } from '../utils/signatureAlpha';

interface SignatureUploadAlphaBoxProps {
  processedDataUrl: string;
  onChangeProcessed: (dataUrl: string) => void;
}

export const SignatureUploadAlphaBox: React.FC<SignatureUploadAlphaBoxProps> = ({
  processedDataUrl,
  onChangeProcessed,
}) => {
  const [rawDataUrl, setRawDataUrl] = useState<string>('');
  const [removeBg, setRemoveBg] = useState<boolean>(true);
  const [bgThreshold, setBgThreshold] = useState<number>(200);

  useEffect(() => {
    if (!rawDataUrl) return;
    let cancelled = false;
    extractSignatureWithAlpha(rawDataUrl, { removeBg, bgThreshold }).then((out) => {
      if (!cancelled) onChangeProcessed(out);
    });
    return () => {
      cancelled = true;
    };
  }, [rawDataUrl, removeBg, bgThreshold]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-700 hover:border-cyan-400 rounded-xl p-4 cursor-pointer bg-slate-950/70 transition text-center">
        <Upload className="w-5 h-5 text-cyan-400 mb-1" />
        <span className="text-xs font-bold text-slate-200">
          {rawDataUrl ? 'Replace Signature Photo (JPG / PNG)' : 'Upload Signature Photo (JPG / PNG)'}
        </span>
        <span className="text-[10px] text-slate-400 mt-0.5">
          White paper background is automatically removed with Auto-Alpha
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png"
          className="hidden"
          onChange={handleFileChange}
        />
      </label>

      {processedDataUrl && (
        <>
          <div
            className="rounded-xl border border-slate-700 p-3 flex items-center justify-center min-h-[96px] max-h-[130px] overflow-hidden"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
              backgroundSize: '14px 14px',
              backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
              backgroundColor: '#ffffff',
            }}
          >
            <img
              src={processedDataUrl}
              alt="Extracted Signature"
              className="max-h-[105px] max-w-full object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2">
            <button
              type="button"
              onClick={() => setRemoveBg((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center space-x-1 border transition ${
                removeBg
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{removeBg ? 'AUTO-ALPHA ON' : 'ORIGINAL'}</span>
            </button>

            {removeBg && (
              <label className="flex items-center space-x-2 text-[11px] text-slate-300 flex-1 max-w-[230px]">
                <span className="shrink-0">Sensitivity:</span>
                <input
                  type="range"
                  min={120}
                  max={245}
                  value={bgThreshold}
                  onChange={(e) => setBgThreshold(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </label>
            )}
          </div>
        </>
      )}
    </div>
  );
};
