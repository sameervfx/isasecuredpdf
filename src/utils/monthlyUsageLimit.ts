// Usage Quota Tracker (Save, Export, Sign, Split, Add Image / Logo, Scanner)
// Free Starter users can process up to 3 documents per month (30 days) and max 6 documents per 3-month period (90 days) before upgrading to Pro.

export const FREE_MONTHLY_DOC_LIMIT = 3; // Max 3 free documents per 30-day month
export const FREE_DOC_LIMIT_PER_PERIOD = 6; // Max 6 free documents per 90-day (3-month) period
const STORAGE_KEY = 'isa_usage_quota_v2';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000; // 30 days in milliseconds
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000; // 90 days in milliseconds

export type QuotaFeatureType = 'sign' | 'split' | 'image' | 'save' | 'scan_export' | 'export';

interface QuotaData {
  periodStart: number; // Timestamp when the 3-month (90-day) window started
  usedCount: number; // Total documents used in the current 3-month window (max 6)
  monthStart: number; // Timestamp when the current 30-day monthly window started
  monthUsedCount: number; // Total documents used in the current 30-day month (max 3)
  processedDocTokens: string[];
  monthDocTokens: string[];
}

function loadQuotaData(): QuotaData {
  const now = Date.now();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<QuotaData>;
      // Check if current 90-day (3 months) period is still active
      if (parsed && typeof parsed.periodStart === 'number' && (now - parsed.periodStart) < NINETY_DAYS_MS) {
        const periodUsed = typeof parsed.usedCount === 'number' ? parsed.usedCount : 0;
        const periodTokens = Array.isArray(parsed.processedDocTokens) ? parsed.processedDocTokens : [];

        // Check if current 30-day monthly sub-window is still active
        const hasValidMonth =
          typeof parsed.monthStart === 'number' && (now - parsed.monthStart) < THIRTY_DAYS_MS;

        if (hasValidMonth) {
          return {
            periodStart: parsed.periodStart,
            usedCount: periodUsed,
            monthStart: parsed.monthStart!,
            monthUsedCount: typeof parsed.monthUsedCount === 'number' ? parsed.monthUsedCount : Math.min(periodUsed, FREE_MONTHLY_DOC_LIMIT),
            processedDocTokens: periodTokens,
            monthDocTokens: Array.isArray(parsed.monthDocTokens) ? parsed.monthDocTokens : periodTokens,
          };
        }

        // Backwards compatibility: migrated legacy record created < 30 days ago counts toward current month
        if (parsed.monthStart === undefined && (now - parsed.periodStart) < THIRTY_DAYS_MS) {
          return {
            periodStart: parsed.periodStart,
            usedCount: periodUsed,
            monthStart: parsed.periodStart,
            monthUsedCount: periodUsed,
            processedDocTokens: periodTokens,
            monthDocTokens: [...periodTokens],
          };
        }

        // New 30-day monthly window inside an active 90-day period
        return {
          periodStart: parsed.periodStart,
          usedCount: periodUsed,
          monthStart: now,
          monthUsedCount: 0,
          processedDocTokens: periodTokens,
          monthDocTokens: [],
        };
      }
    }
  } catch (e) {
    // Ignore storage parse errors
  }

  // Brand new or refreshed 3-month period
  return {
    periodStart: now,
    usedCount: 0,
    monthStart: now,
    monthUsedCount: 0,
    processedDocTokens: [],
    monthDocTokens: [],
  };
}

function saveQuotaData(data: QuotaData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    // Ignore storage write errors
  }
}

/**
 * Checks if the free user can perform a gated action (Sign, Split, Add Image/Logo, Save, Export, Scan Export).
 * Enforces BOTH: max 3 documents per month (30 days) AND max 6 documents per 3 months (90 days).
 */
export function checkAndConsumeMonthlyQuota(
  isProActive: boolean,
  feature: QuotaFeatureType,
  docIdentifier?: string
): { allowed: boolean; used: number; limit: number; remaining: number; reason?: 'monthly' | 'quarterly' } {
  if (isProActive) {
    return { allowed: true, used: 0, limit: FREE_MONTHLY_DOC_LIMIT, remaining: FREE_MONTHLY_DOC_LIMIT };
  }

  const data = loadQuotaData();
  const token = docIdentifier ? `doc:${docIdentifier}` : `${feature}:${Date.now()}`;

  // If this exact document was already counted in the current month, allow repeat edits/exports on it
  if (docIdentifier && data.monthDocTokens.includes(token)) {
    const monthlyRem = Math.max(0, FREE_MONTHLY_DOC_LIMIT - data.monthUsedCount);
    const periodRem = Math.max(0, FREE_DOC_LIMIT_PER_PERIOD - data.usedCount);
    return {
      allowed: true,
      used: data.monthUsedCount,
      limit: FREE_MONTHLY_DOC_LIMIT,
      remaining: Math.min(monthlyRem, periodRem),
    };
  }

  // Enforce 3 documents/month cap first
  if (data.monthUsedCount >= FREE_MONTHLY_DOC_LIMIT) {
    return {
      allowed: false,
      used: data.monthUsedCount,
      limit: FREE_MONTHLY_DOC_LIMIT,
      remaining: 0,
      reason: 'monthly',
    };
  }

  // Enforce 6 documents per 3-month period cap
  if (data.usedCount >= FREE_DOC_LIMIT_PER_PERIOD) {
    return {
      allowed: false,
      used: data.usedCount,
      limit: FREE_DOC_LIMIT_PER_PERIOD,
      remaining: 0,
      reason: 'quarterly',
    };
  }

  data.monthUsedCount += 1;
  if (!docIdentifier || !data.processedDocTokens.includes(token)) {
    data.usedCount += 1;
  }
  if (docIdentifier) {
    if (!data.monthDocTokens.includes(token)) data.monthDocTokens.push(token);
    if (!data.processedDocTokens.includes(token)) data.processedDocTokens.push(token);
  }
  saveQuotaData(data);

  const monthlyRem = Math.max(0, FREE_MONTHLY_DOC_LIMIT - data.monthUsedCount);
  const periodRem = Math.max(0, FREE_DOC_LIMIT_PER_PERIOD - data.usedCount);
  return {
    allowed: true,
    used: data.monthUsedCount,
    limit: FREE_MONTHLY_DOC_LIMIT,
    remaining: Math.min(monthlyRem, periodRem),
  };
}

/**
 * Peek at current monthly (3/mo) and 3-month (6/3mo) usage without incrementing the counter.
 */
export function canUseMonthlyQuotaFeature(
  isProActive: boolean,
  feature: QuotaFeatureType,
  docIdentifier?: string
): boolean {
  if (isProActive) return true;
  const data = loadQuotaData();
  const token = docIdentifier ? `doc:${docIdentifier}` : '';
  if (token && data.monthDocTokens.includes(token)) {
    return true;
  }
  return data.monthUsedCount < FREE_MONTHLY_DOC_LIMIT && data.usedCount < FREE_DOC_LIMIT_PER_PERIOD;
}

export function getMonthlyQuotaStatus(): {
  used: number;
  limit: number;
  remaining: number;
  daysRemaining: number;
  periodUsed: number;
  periodLimit: number;
} {
  const data = loadQuotaData();
  const monthElapsed = Date.now() - data.monthStart;
  const daysRemaining = Math.max(1, Math.ceil((THIRTY_DAYS_MS - monthElapsed) / (24 * 60 * 60 * 1000)));
  const monthlyRem = Math.max(0, FREE_MONTHLY_DOC_LIMIT - data.monthUsedCount);
  const periodRem = Math.max(0, FREE_DOC_LIMIT_PER_PERIOD - data.usedCount);
  return {
    used: data.monthUsedCount,
    limit: FREE_MONTHLY_DOC_LIMIT,
    remaining: Math.min(monthlyRem, periodRem),
    daysRemaining,
    periodUsed: data.usedCount,
    periodLimit: FREE_DOC_LIMIT_PER_PERIOD,
  };
}
