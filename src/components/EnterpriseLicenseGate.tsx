import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, KeyRound, Upload, Copy, Check, AlertTriangle, X, Building2, Calendar, Users, Laptop } from 'lucide-react';
import { IS_ENTERPRISE_OFFLINE } from '../config/runtimeConfig';

interface LicensePayloadInfo {
  licenseId: string;
  company: string;
  plan: string;
  seats: number;
  issuedAt: string;
  expiresAt: string;
  machineLocked?: boolean;
}

interface LicenseStatus {
  valid: boolean;
  reason: string;
  message?: string;
  machineId?: string;
  sourcePath?: string | null;
  license?: LicensePayloadInfo;
  daysRemaining?: number;
  expiringSoon?: boolean;
  canceled?: boolean;
}

export const EnterpriseLicenseGate: React.FC = () => {
  const [status, setStatus] = useState<LicenseStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [busy, setBusy] = useState(false);

  const api = typeof window !== 'undefined' ? (window as any).electronAPI : null;
  const isEnabled = IS_ENTERPRISE_OFFLINE && Boolean(api?.getEnterpriseLicenseStatus);

  const refreshStatus = useCallback(async () => {
    if (!isEnabled) {
      setLoading(false);
      return;
    }
    try {
      const res: LicenseStatus = await api.getEnterpriseLicenseStatus();
      setStatus(res);
      setErrorMsg(res.valid ? null : (res.reason === 'not_installed' ? null : res.message || null));
    } catch (err: any) {
      setStatus({
        valid: false,
        reason: 'error',
        message: err?.message || 'Unable to verify Enterprise license.',
      });
    } finally {
      setLoading(false);
    }
  }, [api, isEnabled]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  if (!isEnabled || loading || !status) return null;

  const handleImportFile = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res: LicenseStatus = await api.importEnterpriseLicenseDialog();
      if (res?.canceled) {
        setBusy(false);
        return;
      }
      if (res?.valid) {
        setStatus(res);
        setShowDetailsModal(false);
        setShowPasteBox(false);
        setPastedJson('');
      } else {
        setErrorMsg(res?.message || 'Invalid license file (.isalic).');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to import license file.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportText = async () => {
    if (!pastedJson.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res: LicenseStatus = await api.importEnterpriseLicenseText(pastedJson.trim());
      if (res?.valid) {
        setStatus(res);
        setShowDetailsModal(false);
        setShowPasteBox(false);
        setPastedJson('');
      } else {
        setErrorMsg(res?.message || 'Invalid license text.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to validate license text.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyMachineId = () => {
    if (!status.machineId) return;
    navigator.clipboard?.writeText(status.machineId).catch(() => {});
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  // Valid license: render sleek status pill + optional details/renewal modal
  if (status.valid && status.license) {
    const lic = status.license;
    return (
      <>
        <button
          type="button"
          onClick={() => setShowDetailsModal(true)}
          title="View Enterprise License Details"
          className={`fixed bottom-2.5 right-3 z-[900] flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border shadow-md backdrop-blur-md transition cursor-pointer ${
            status.expiringSoon
              ? 'bg-amber-950/90 border-amber-500/60 text-amber-200 hover:bg-amber-900/90'
              : 'bg-slate-900/85 border-teal-500/40 text-slate-200 hover:border-teal-400/70'
          }`}
        >
          {status.expiringSoon ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          )}
          <span className="truncate max-w-[220px]">{lic.company}</span>
          <span className="text-slate-400">&middot;</span>
          <span className="text-teal-300">{lic.seats} {lic.seats === 1 ? 'Seat' : 'Seats'}</span>
          {status.expiringSoon && typeof status.daysRemaining === 'number' && (
            <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">
              {status.daysRemaining}d left
            </span>
          )}
        </button>

        {showDetailsModal && (
          <div className="fixed inset-0 z-[10000] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-slate-100">
              <div className="px-5 py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5 text-teal-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Enterprise Offline License</h3>
                    <p className="text-[11px] text-teal-400 font-medium">Cryptographically Verified &middot; 100% Air-Gapped</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDetailsModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 col-span-2">
                    <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase tracking-wider mb-1">
                      <Building2 className="w-3 h-3" /> Licensed Organization
                    </div>
                    <div className="text-sm font-bold text-white">{lic.company}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{lic.plan} &middot; ID: {lic.licenseId}</div>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                    <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase tracking-wider mb-1">
                      <Users className="w-3 h-3" /> Authorized Seats
                    </div>
                    <div className="text-sm font-bold text-teal-300">{lic.seats} {lic.seats === 1 ? 'Workstation' : 'Workstations'}</div>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                    <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase tracking-wider mb-1">
                      <Calendar className="w-3 h-3" /> Valid Through
                    </div>
                    <div className="text-sm font-bold text-white">{lic.expiresAt}</div>
                    <div className={`text-[10px] mt-0.5 ${status.expiringSoon ? 'text-amber-400 font-semibold' : 'text-slate-400'}`}>
                      {status.daysRemaining} days remaining
                    </div>
                  </div>
                </div>

                {status.machineId && (
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase tracking-wider">
                        <Laptop className="w-3 h-3" /> Workstation Machine ID
                      </div>
                      <div className="font-mono text-xs font-bold text-slate-200 mt-0.5">{status.machineId}</div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyMachineId}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5 text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-500/40 text-red-200 text-[11px]">
                    {errorMsg}
                  </div>
                )}

                <div className="pt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleImportFile}
                    disabled={busy}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Load Renewal / New License (.isalic)</span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 text-center">
                  Renewal &amp; seat expansion: support@isasecuredpdf.com
                </p>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // Unlicensed or expired: blocking Enterprise Offline Activation Gate
  return (
    <div className="fixed inset-0 z-[10000] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4 text-slate-100">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-slate-950 via-slate-900 to-teal-950/50 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-teal-400" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white tracking-tight">
                ISA Secured PDF &mdash; Enterprise Offline
              </h2>
              <p className="text-xs text-teal-400 font-semibold">
                Offline License Activation &middot; Zero Internet Required
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-slate-950 border border-teal-500/40 text-teal-300 text-[10px] font-bold uppercase tracking-wider">
            Air-Gapped
          </span>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            {status.reason === 'expired'
              ? status.message
              : 'Import your signed ISA Enterprise license file (.isalic) to unlock this workstation. Verification runs 100% locally with zero outbound network traffic.'}
          </p>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-red-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {status.machineId && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Workstation Machine ID (Local Only)
                </div>
                <div className="font-mono text-sm font-extrabold text-teal-300 mt-0.5 tracking-wide">
                  {status.machineId}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyMachineId}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                {copiedId ? <Check className="w-3.5 h-3.5 text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleImportFile}
            disabled={busy}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-400 hover:to-cyan-500 text-slate-950 font-extrabold text-sm shadow-lg shadow-teal-500/20 flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>{busy ? 'Verifying Signature...' : 'Import License File (.isalic)'}</span>
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="text-[11px] text-slate-400 hover:text-teal-300 underline transition"
            >
              {showPasteBox ? 'Hide manual license paste' : 'Or paste license contents manually'}
            </button>
          </div>

          {showPasteBox && (
            <div className="space-y-2">
              <textarea
                value={pastedJson}
                onChange={(e) => setPastedJson(e.target.value)}
                rows={4}
                placeholder='Paste the full contents of your .isalic file here...'
                className="w-full bg-slate-950 border border-slate-700 focus:border-teal-400 rounded-xl p-3 font-mono text-[11px] text-slate-200 outline-none"
              />
              <button
                type="button"
                onClick={handleImportText}
                disabled={busy || !pastedJson.trim()}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition disabled:opacity-50"
              >
                Verify &amp; Activate Pasted License
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
            <div>
              <strong className="text-slate-300">IT MDM Silent Deployment:</strong> Place <code>license.isalic</code> in{' '}
              <code>C:\ProgramData\ISASecuredPDF\</code> (Windows) or <code>/Library/Application Support/ISASecuredPDF/</code> (macOS).
            </div>
            <div>
              Need a license or renewal? Contact <span className="text-teal-300">support@isasecuredpdf.com</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
