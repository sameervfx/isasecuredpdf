const EUROZONE_COUNTRIES = new Set([
  'AT', 'BE', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES',
  'AD', 'MC', 'SM', 'VA', 'ME', 'XK',
]);

function mapCountryToCurrency(country: string): string {
  const cc = (country || '').trim().toUpperCase();
  if (cc === 'IN') return 'INR';
  if (cc === 'CA') return 'CAD';
  if (cc === 'GB' || cc === 'UK') return 'GBP';
  if (cc === 'AU' || cc === 'NZ') return 'AUD';
  if (EUROZONE_COUNTRIES.has(cc)) return 'EUR';
  return 'USD';
}

export default function handler(req: any, res: any) {
  const rawCountry =
    req?.headers?.['x-vercel-ip-country'] ||
    req?.headers?.['cf-ipcountry'] ||
    '';
  const country = String(Array.isArray(rawCountry) ? rawCountry[0] : rawCountry).trim().toUpperCase();
  const currency = country ? mapCountryToCurrency(country) : '';

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).json({ country, currency });
}
