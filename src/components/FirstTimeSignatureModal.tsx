import React, { useRef, useState } from 'react';
import { CheckCircle2, PenTool, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { saveSignatureToStorage } from '../utils/savedSignatures';

export const ISA_SIGNATURE_PROFILE_KEY = 'isa_saved_signature_profile';

export interface SavedSignatureProfile {
  fullName: string;
  initials: string;
  styleIndex: number;
  uploadedSignatureDataUrl?: string;
  createdAt: number;
}

const CURSIVE_STYLES = [
  { name: 'Executive Script', fontFamily: "'Brush Script MT', 'Segoe Script', cursive", fontStyle: 'italic' as const },
  { name: 'Classic Serif', fontFamily: "Georgia, 'Times New Roman', serif", fontStyle: 'italic' as const },
  { name: 'Clean Modern', fontFamily: "'Segoe Script', 'Comic Sans MS', cursive", fontStyle: 'normal' as const },
];

function computeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface FirstTimeSignatureModalProps {
  isOpen: boolean;
  defaultName: string;
  onComplete: (profile: SavedSignatureProfile) => void;
  onClose: () => void;
}

export const FirstTimeSignatureModal: React.FC<FirstTimeSignatureModalProps> = ({
  isOpen,
  defaultName,
  onComplete,
  onClose,
}) => {
  const [fullName, setFullName] = useState(defaultName || '');
  const [initials, setInitials] = useState(() => computeInitials(defaultName || ''));
  const [styleIndex, setStyleIndex] = useState(0);
  const [sigMode, setSigMode] = useState<'type' | 'upload'>('type');
  const [uploadedSigDataUrl, setUploadedSigDataUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const activeStyle = CURSIVE_STYLES[styleIndex] || CURSIVE_STYLES[0];

  const handleNameChange = (val: string) => {
    setFullName(val);
    setInitials(computeInitials(val));
  };

  const handleUploadSignature = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please upload a PNG, JPG, or WebP signature image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setUploadError('Please choose an image smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (result) {
        setUploadedSigDataUrl(result);
        setSigMode('upload');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const profile: SavedSignatureProfile = {
      fullName: fullName.trim() || defaultName || 'Authorized Signer',
      initials: initials.trim().toUpperCase() || computeInitials(fullName),
      styleIndex,
      ...(sigMode === 'upload' && uploadedSigDataUrl ? { uploadedSignatureDataUrl: uploadedSigDataUrl } : {}),
      createdAt: Date.now(),
    };
    try {
      localStorage.setItem(ISA_SIGNATURE_PROFILE_KEY, JSON.stringify(profile));
      if (sigMode === 'upload' && uploadedSigDataUrl) {
        saveSignatureToStorage(uploadedSigDataUrl);
      }
    } catch {
      // ignore
    }
    onComplete(profile);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-[#090e1c] border border-emerald-500/40 shadow-2xl p-6 sm:p-7 space-y-5 text-slate-100"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 mb-2">
              <Sparkles className="w-3 h-3" />
              <span>Email Verified • Account Active</span>
            </span>
            <h3 className="text-xl font-extrabold text-white">Your Signature &amp; Initials Are Ready</h3>
            <p className="text-xs text-slate-400 mt-1">
              Keep your auto-generated signature or upload your own PNG/JPG signature image below. You can change it anytime inside ISA Sign™.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Signature Setup"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleUploadSignature}
        />

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Initials</label>
              <input
                type="text"
                maxLength={4}
                required
                value={initials}
                onChange={(e) => setInitials(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-white font-bold uppercase text-center"
              />
            </div>
          </div>

          {/* Mode Toggle: Type Signature vs Upload Signature Image */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setSigMode('type')}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                sigMode === 'type'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Type Signature</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSigMode('upload');
                if (!uploadedSigDataUrl) fileInputRef.current?.click();
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                sigMode === 'upload'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Signature</span>
            </button>
          </div>

          {/* Live Preview Boxes */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 rounded-2xl bg-white p-4 text-slate-900 border border-slate-200 flex flex-col justify-between min-h-[104px] relative">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {sigMode === 'upload' ? 'Uploaded Signature' : 'Signature Preview'}
                </span>
                {sigMode === 'upload' && uploadedSigDataUrl && (
                  <button
                    type="button"
                    onClick={() => setUploadedSigDataUrl(null)}
                    className="text-[10px] font-bold text-rose-500 hover:text-rose-600 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {sigMode === 'upload' ? (
                uploadedSigDataUrl ? (
                  <div className="flex items-center justify-center py-1">
                    <img
                      src={uploadedSigDataUrl}
                      alt="Uploaded signature preview"
                      className="max-h-14 max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="my-1 py-3 px-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-cyan-500 text-slate-500 hover:text-cyan-700 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choose PNG / JPG Signature</span>
                  </button>
                )
              ) : (
                <div
                  className="text-3xl font-bold text-slate-900 truncate py-1"
                  style={{ fontFamily: activeStyle.fontFamily, fontStyle: activeStyle.fontStyle }}
                >
                  {fullName || 'Your Signature'}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white p-4 text-slate-900 border border-slate-200 flex flex-col justify-between min-h-[104px] text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Initials</span>
              <div
                className="text-3xl font-bold text-slate-900 py-1"
                style={{ fontFamily: activeStyle.fontFamily, fontStyle: activeStyle.fontStyle }}
              >
                {initials || 'IS'}
              </div>
            </div>
          </div>

          {uploadError && <p className="text-xs font-semibold text-rose-400">{uploadError}</p>}

          {/* Style Picker (Type mode) OR Change Image button (Upload mode) */}
          {sigMode === 'type' ? (
            <div className="flex items-center gap-2">
              {CURSIVE_STYLES.map((s, idx) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => setStyleIndex(idx)}
                  className={`flex-1 py-2 px-2.5 rounded-xl text-[11px] font-bold border transition ${
                    styleIndex === idx
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-700 hover:border-cyan-400 text-xs font-bold text-cyan-300 flex items-center justify-center gap-1.5 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadedSigDataUrl ? 'Upload a Different Signature Image' : 'Select PNG / JPG Signature Image'}</span>
            </button>
          )}

          <button
            type="submit"
            className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm shadow-xl flex items-center justify-center gap-2 transition"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Save Signature &amp; Open ISA Sign™ Studio</span>
            <PenTool className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
