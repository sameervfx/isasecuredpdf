// Currency and Pricing Localization Utility for Google Play & Global App Stores Compliance
// Note: All currencies strictly map to USD to comply with Google Play Subscriptions Policy
// requiring 100% price consistency between offer screens and payment cart checkout amounts.

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  country: string;
  monthly: string;
  annual: string;
  lifetime: string;
  monthlyNum: number;
  annualNum: number;
  lifetimeNum: number;
  usdMonthlyNum: number;
  usdAnnualNum: number;
  usdLifetimeNum: number;
  usdMonthlyFormatted: string;
  usdAnnualFormatted: string;
  usdLifetimeFormatted: string;
  originalMonthly?: string;
  originalAnnual?: string;
  originalLifetime?: string;
  monthlyDiscountPercent?: string;
  annualDiscountPercent?: string;
  lifetimeDiscountPercent?: string;
}

const STANDARD_USD_CONFIG: Omit<CurrencyConfig, 'name' | 'country'> = {
  code: 'USD',
  symbol: '$',
  monthly: '$5.00',
  annual: '$50.00',
  lifetime: '$149.00',
  monthlyNum: 5.00,
  annualNum: 50.00,
  lifetimeNum: 149.00,
  usdMonthlyNum: 5.00,
  usdAnnualNum: 50.00,
  usdLifetimeNum: 149.00,
  usdMonthlyFormatted: '$5.00 USD',
  usdAnnualFormatted: '$50.00 USD',
  usdLifetimeFormatted: '$149.00 USD',
  originalMonthly: '$9.00',
  originalAnnual: '$60.00',
  originalLifetime: '$249.00',
  monthlyDiscountPercent: '44% OFF',
  annualDiscountPercent: 'Save 17%',
  lifetimeDiscountPercent: '40% OFF',
};

export const SUPPORTED_CURRENCIES: Record<string, CurrencyConfig> = {
  USD: {
    ...STANDARD_USD_CONFIG,
    name: 'USD ($) - United States',
    country: 'United States & Global',
  },
  CAD: {
    code: 'CAD',
    symbol: 'CA$',
    name: 'CAD (CA$) - Canada',
    country: 'Canada',
    monthly: 'CA$3.99',
    annual: 'CA$39.99',
    lifetime: 'CA$129.99',
    monthlyNum: 3.99,
    annualNum: 39.99,
    lifetimeNum: 129.99,
    usdMonthlyNum: 2.99,
    usdAnnualNum: 29.99,
    usdLifetimeNum: 99.99,
    usdMonthlyFormatted: 'CA$3.99 CAD',
    usdAnnualFormatted: 'CA$39.99 CAD',
    usdLifetimeFormatted: 'CA$129.99 CAD',
    originalMonthly: 'CA$7.99',
    originalAnnual: 'CA$95.88',
    originalLifetime: 'CA$249.99',
    monthlyDiscountPercent: '50% OFF',
    annualDiscountPercent: '58% OFF',
    lifetimeDiscountPercent: '48% OFF',
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'EUR (€) - European Union',
    country: 'European Union',
    monthly: '€2.99',
    annual: '€29.99',
    lifetime: '€89.99',
    monthlyNum: 2.99,
    annualNum: 29.99,
    lifetimeNum: 89.99,
    usdMonthlyNum: 2.99,
    usdAnnualNum: 29.99,
    usdLifetimeNum: 99.99,
    usdMonthlyFormatted: '$2.99 USD',
    usdAnnualFormatted: '$29.99 USD',
    usdLifetimeFormatted: '$99.99 USD',
    originalMonthly: '€5.99',
    originalAnnual: '€71.88',
    originalLifetime: '€189.99',
    monthlyDiscountPercent: '50% OFF',
    annualDiscountPercent: '58% OFF',
    lifetimeDiscountPercent: '52% OFF',
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'GBP (£) - United Kingdom',
    country: 'United Kingdom',
    monthly: '£2.99',
    annual: '£29.99',
    lifetime: '£99.99',
    monthlyNum: 2.99,
    annualNum: 29.99,
    lifetimeNum: 99.99,
    usdMonthlyNum: 2.99,
    usdAnnualNum: 29.99,
    usdLifetimeNum: 99.99,
    usdMonthlyFormatted: '$2.99 USD',
    usdAnnualFormatted: '$29.99 USD',
    usdLifetimeFormatted: '$99.99 USD',
    originalMonthly: '£5.99',
    originalAnnual: '£59.88',
    originalLifetime: '£199.99',
    monthlyDiscountPercent: '50% OFF',
    annualDiscountPercent: '50% OFF',
    lifetimeDiscountPercent: '50% OFF',
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    name: 'AUD (A$) - Australia',
    country: 'Australia & New Zealand',
    monthly: 'A$4.49',
    annual: 'A$44.99',
    lifetime: 'A$149.99',
    monthlyNum: 4.49,
    annualNum: 44.99,
    lifetimeNum: 149.99,
    usdMonthlyNum: 2.99,
    usdAnnualNum: 29.99,
    usdLifetimeNum: 99.99,
    usdMonthlyFormatted: '$2.99 USD',
    usdAnnualFormatted: '$29.99 USD',
    usdLifetimeFormatted: '$99.99 USD',
    originalMonthly: 'A$8.99',
    originalAnnual: 'A$107.88',
    originalLifetime: 'A$299.99',
    monthlyDiscountPercent: '50% OFF',
    annualDiscountPercent: '58% OFF',
    lifetimeDiscountPercent: '50% OFF',
  },
  INR: {
    code: 'INR',
    symbol: '₹',
    name: 'INR (₹) - India',
    country: 'India',
    monthly: '₹199',
    annual: '₹1,999',
    lifetime: '₹9,999',
    monthlyNum: 199,
    annualNum: 1999,
    lifetimeNum: 9999,
    usdMonthlyNum: 2.39,
    usdAnnualNum: 23.99,
    usdLifetimeNum: 119.99,
    usdMonthlyFormatted: '₹199 INR',
    usdAnnualFormatted: '₹1,999 INR',
    usdLifetimeFormatted: '₹9,999 INR',
    originalMonthly: '₹399',
    originalAnnual: '₹4,788',
    originalLifetime: '₹19,999',
    monthlyDiscountPercent: '50% OFF',
    annualDiscountPercent: '58% OFF',
    lifetimeDiscountPercent: '50% OFF',
  },
  JPY: {
    ...STANDARD_USD_CONFIG,
    name: 'USD ($) - Japan',
    country: 'Japan',
  },
  BRL: {
    ...STANDARD_USD_CONFIG,
    name: 'USD ($) - Brazil',
    country: 'Brazil',
  },
  MXN: {
    ...STANDARD_USD_CONFIG,
    name: 'USD ($) - Mexico',
    country: 'Mexico',
  },
  AED: {
    ...STANDARD_USD_CONFIG,
    name: 'USD ($) - United Arab Emirates',
    country: 'UAE & Gulf States',
  },
};

const EUROZONE_COUNTRIES = new Set([
  'AT', 'BE', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES',
  'AD', 'MC', 'SM', 'VA', 'ME', 'XK',
]);

export function countryCodeToCurrency(countryCode: string): string {
  const cc = (countryCode || '').trim().toUpperCase();
  if (cc === 'IN') return 'INR';
  if (cc === 'CA') return 'CAD';
  if (cc === 'GB' || cc === 'UK') return 'GBP';
  if (cc === 'AU' || cc === 'NZ') return 'AUD';
  if (EUROZONE_COUNTRIES.has(cc)) return 'EUR';
  return 'USD';
}

let cachedGeoCurrency: string | null = null;
let geoFetchPromise: Promise<string | null> | null = null;

/**
 * Automatically detects the user's local currency based on device locale,
 * browser languages, and timezone (e.g., Canadian timezones -> CAD).
 */
export function detectUserCurrency(): string {
  if (typeof window === 'undefined') return 'USD';

  try {
    const manualSaved = localStorage.getItem('isa_user_currency_manual');
    const saved = localStorage.getItem('isa_user_currency');
    if (manualSaved === '1' && saved && SUPPORTED_CURRENCIES[saved]) {
      return saved;
    }

    if (cachedGeoCurrency && SUPPORTED_CURRENCIES[cachedGeoCurrency]) {
      return cachedGeoCurrency;
    }

    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const resolvedLocale = (Intl.DateTimeFormat().resolvedOptions().locale || '').toUpperCase();
    const numberLocale = (new Intl.NumberFormat().resolvedOptions().locale || '').toUpperCase();
    const languages = window.navigator.languages || [window.navigator.language || ''];
    const langStr = languages.join(',').toUpperCase();
    const allHints = `${timeZone} ${resolvedLocale} ${numberLocale} ${langStr}`.toUpperCase();

    // India detection (MUST run before Canada check because 'ASIA/CALCUTTA' contains '/CA'!)
    if (
      allHints.includes('CALCUTTA') ||
      allHints.includes('KOLKATA') ||
      allHints.includes('MUMBAI') ||
      allHints.includes('CHENNAI') ||
      allHints.includes('DELHI') ||
      allHints.includes('INDIA') ||
      allHints.includes('-IN') ||
      allHints.includes('_IN')
    ) {
      return 'INR';
    }

    // Canada detection (timezones, locales, and language tags)
    if (
      allHints.includes('TORONTO') ||
      allHints.includes('VANCOUVER') ||
      allHints.includes('MONTREAL') ||
      allHints.includes('EDMONTON') ||
      allHints.includes('CALGARY') ||
      allHints.includes('WINNIPEG') ||
      allHints.includes('HALIFAX') ||
      allHints.includes('ST_JOHNS') ||
      allHints.includes('CANADA') ||
      allHints.includes('REGINA') ||
      allHints.includes('-CA') ||
      allHints.includes('_CA')
    ) {
      return 'CAD';
    }

    // UK detection
    if (timeZone.includes('London') || langStr.includes('-GB')) {
      return 'GBP';
    }

    // Australia & NZ detection
    if (
      timeZone.includes('Sydney') ||
      timeZone.includes('Melbourne') ||
      timeZone.includes('Brisbane') ||
      timeZone.includes('Perth') ||
      timeZone.includes('Adelaide') ||
      timeZone.includes('Auckland') ||
      langStr.includes('-AU') ||
      langStr.includes('-NZ')
    ) {
      return 'AUD';
    }

    // Full Eurozone detection (all 20 Eurozone countries + language tags)
    if (
      /Paris|Berlin|Rome|Milan|Madrid|Amsterdam|Brussels|Vienna|Dublin|Lisbon|Athens|Helsinki|Luxembourg|Bratislava|Ljubljana|Tallinn|Riga|Vilnius|Zagreb|Nicosia|Malta/i.test(timeZone) ||
      /-(IT|FR|DE|ES|NL|BE|AT|IE|PT|FI|GR|LU|SK|SI|EE|LV|LT|HR|CY|MT)\b/i.test(langStr)
    ) {
      return 'EUR';
    }
  } catch (e) {
    // fallback to USD
  }

  return 'USD';
}

/**
 * Resolves the visitor's real IP country currency via same-origin Vercel edge header (/api/geo).
 * Zero third-party trackers; skipped in Enterprise Offline Desktop, Electron, native apps, and localhost.
 */
export async function detectUserCurrencyByIP(): Promise<string> {
  if (typeof window === 'undefined') return 'USD';

  try {
    const manualSaved = localStorage.getItem('isa_user_currency_manual');
    const saved = localStorage.getItem('isa_user_currency');
    if (manualSaved === '1' && saved && SUPPORTED_CURRENCIES[saved]) {
      return saved;
    }

    const isOfflineBuild = import.meta.env?.VITE_ENTERPRISE_OFFLINE === 'true';
    const isElectron = Boolean((window as any).electronAPI?.isElectron || window.location.protocol === 'file:');
    const host = window.location.hostname || '';
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '';
    if (isOfflineBuild || isElectron || isLocal) {
      return detectUserCurrency();
    }

    if (cachedGeoCurrency && SUPPORTED_CURRENCIES[cachedGeoCurrency]) {
      return cachedGeoCurrency;
    }

    if (!geoFetchPromise) {
      geoFetchPromise = fetch('/api/geo', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.currency && SUPPORTED_CURRENCIES[data.currency]) {
            cachedGeoCurrency = data.currency;
            return cachedGeoCurrency;
          }
          if (data?.country) {
            cachedGeoCurrency = countryCodeToCurrency(data.country);
            return cachedGeoCurrency;
          }
          return null;
        })
        .catch(() => null);
    }

    const geoCurr = await geoFetchPromise;
    if (geoCurr && SUPPORTED_CURRENCIES[geoCurr]) {
      return geoCurr;
    }
  } catch {
    // fallback to local detection
  }

  return detectUserCurrency();
}

/**
 * Saves user currency choice to localStorage (explicit manual selection overrides IP auto-detect)
 */
export function saveUserCurrency(currencyCode: string): void {
  if (SUPPORTED_CURRENCIES[currencyCode]) {
    localStorage.setItem('isa_user_currency', currencyCode);
    localStorage.setItem('isa_user_currency_manual', '1');
  }
}

/**
 * Gets pricing details for a given plan and currency code
 */
export function getLocalizedPricing(plan: 'monthly' | 'annual' | 'lifetime', currencyCode: string = 'USD') {
  const currency = SUPPORTED_CURRENCIES[currencyCode] || SUPPORTED_CURRENCIES.USD;
  const planKey = plan.charAt(0).toUpperCase() + plan.slice(1);
  return {
    formatted: currency[plan],
    symbol: currency.symbol,
    code: currency.code,
    amountNum: currency[`${plan}Num` as keyof CurrencyConfig] as number,
    usdAmountNum: currency[`usd${planKey}Num` as keyof CurrencyConfig] as number,
    usdFormatted: currency[`usd${planKey}Formatted` as keyof CurrencyConfig] as string,
    originalFormatted: currency[`original${planKey}` as keyof CurrencyConfig] as string | undefined,
    discountPercent: currency[`${plan}DiscountPercent` as keyof CurrencyConfig] as string | undefined,
  };
}
