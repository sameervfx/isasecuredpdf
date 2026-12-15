import { isNativeMobileApp } from './platform';

export const MOBILE_FREE_SIGN_LIMIT = 2;
const MOBILE_FREE_SIGN_KEY = 'isa_mobile_free_sign_count_v1';

export function isMobilePreviewMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('mobile_preview') === '1';
  } catch {
    return false;
  }
}

export function isNativeOrMobilePreview(): boolean {
  return isNativeMobileApp() || isMobilePreviewMode();
}

export function getMobileFreeSignUsed(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(MOBILE_FREE_SIGN_KEY);
    const parsed = Number(raw || '0');
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function getMobileFreeSignRemaining(): number {
  return Math.max(0, MOBILE_FREE_SIGN_LIMIT - getMobileFreeSignUsed());
}

export function incrementMobileFreeSignUsed(): number {
  const next = getMobileFreeSignUsed() + 1;
  try {
    localStorage.setItem(MOBILE_FREE_SIGN_KEY, String(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
