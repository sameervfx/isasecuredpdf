import { Capacitor } from '@capacitor/core';
import { isNativeMobileApp, isIOSPlatform } from './platform';
import { detectUserCurrency, SUPPORTED_CURRENCIES } from './currencyFormatter';

export const PLAY_PRODUCT_IDS = {
  monthly: 'isasecuredpdf_pro_monthly',
  annual: 'isasecuredpdf_pro_annual',
  lifetime: 'isasecuredpdf_lifetime_vip',
} as const;

export type PlanType = 'monthly' | 'annual' | 'lifetime';

export interface PurchaseResult {
  success: boolean;
  productId: string;
  transactionId?: string;
  purchaseToken?: string;
  error?: string;
  cancelled?: boolean;
}

export function normalizePrice(rawPrice: string, _currency?: string, _productId?: string): string {
  if (!rawPrice) return rawPrice;
  const p = rawPrice.trim();
  const userCurr = detectUserCurrency();

  // Always trust the exact live price returned by Apple StoreKit / Google Play Billing
  // so the offer card matches the native payment sheet 100% (Guideline 3.1.2).
  if (userCurr === 'CAD' && p.startsWith('$') && !p.startsWith('CA$')) {
    return `CA${p}`;
  }

  return p;
}

// Initial baseline prices detected from device country before StoreKit completes loading
const initialCurrency = detectUserCurrency();
const initialConfig = SUPPORTED_CURRENCIES[initialCurrency] || SUPPORTED_CURRENCIES.USD;

// Global cached prices map initialized dynamically to user's country, updated live by Apple StoreKit
let livePricesMap: Record<string, string> = {
  [PLAY_PRODUCT_IDS.monthly]: initialConfig.monthly,
  [PLAY_PRODUCT_IDS.annual]: initialConfig.annual,
  [PLAY_PRODUCT_IDS.lifetime]: initialConfig.lifetime,
};
let isStoreInitialized = false;
const priceListeners: Array<(prices: Record<string, string>) => void> = [];

/**
 * Subscribe to live Apple StoreKit / In-App Purchase price updates.
 * Returns an unsubscribe function.
 */
export function subscribeToPriceUpdates(listener: (prices: Record<string, string>) => void): () => void {
  const safeListener = (prices: Record<string, string>) => {
    const sanitized: Record<string, string> = {};
    for (const [key, val] of Object.entries(prices)) {
      sanitized[key] = normalizePrice(val, undefined, key);
    }
    listener(sanitized);
  };
  priceListeners.push(safeListener);
  if (Object.keys(livePricesMap).length > 0) {
    safeListener({ ...livePricesMap });
  }
  return () => {
    const idx = priceListeners.indexOf(safeListener);
    if (idx !== -1) priceListeners.splice(idx, 1);
  };
}

function notifyPriceListeners() {
  priceListeners.forEach((listener) => {
    try {
      listener({ ...livePricesMap });
    } catch (e) {
      console.error('[GooglePlayBilling] Price listener error:', e);
    }
  });
}

let retryCount = 0;
const MAX_RETRIES = 30;

function getCdvPurchase(): any {
  if (typeof window === 'undefined') return null;
  return (
    (window as any).CdvPurchase ||
    (window as any).store?.CdvPurchase ||
    (window as any).cordova?.plugins?.purchase
  );
}

/**
 * Initializes CdvPurchase.store and registers product catalog on app boot.
 * Features an automatic polling retry mechanism (retries up to 30 times every 300ms)
 * to ensure store binding occurs even if Cordova/Capacitor plugin bridge loads asynchronously.
 */
export const initPlayStore = (onPricesLoaded?: (prices: Record<string, string>) => void) => {
  if (onPricesLoaded) {
    subscribeToPriceUpdates(onPricesLoaded);
  }

  if (typeof window === 'undefined') return;

  // On standard web browsers (isasecuredpdf.com), completely skip the CdvPurchase attachment poll.
  // Ensure CdvPurchase retry loops only run if running natively on Capacitor / native mobile app.
  if (!Capacitor.isNativePlatform() && !isNativeMobileApp()) {
    return;
  }

  const cdv = getCdvPurchase();
  const store = cdv?.store || (window as any).store;

  if (!cdv || !store) {
    if (!Capacitor.isNativePlatform() && !isNativeMobileApp()) {
      return;
    }
    if (retryCount < MAX_RETRIES) {
      retryCount++;
      console.log(`[StoreKit/PlayBilling] CdvPurchase not ready yet. Scheduling retry ${retryCount}/${MAX_RETRIES}...`);
      setTimeout(() => initPlayStore(), 300);
    } else {
      console.warn('[StoreKit/PlayBilling] CdvPurchase failed to attach after max retries.');
    }
    return;
  }

  const Platform = cdv.Platform;
  const ProductType = cdv.ProductType;
  const applePlatform = (Platform && Platform.APPLE_APPSTORE) || 'ios-appstore';
  const googlePlatform = (Platform && Platform.GOOGLE_PLAY) || 'android-playstore';

  if (!isStoreInitialized) {
    isStoreInitialized = true;

    try {
      console.log('[StoreKit/PlayBilling] CdvPurchase detected! Registering catalog for iOS & Android...');
      store.register([
        {
          id: PLAY_PRODUCT_IDS.monthly,
          type: ProductType?.PAID_SUBSCRIPTION || 'paid subscription',
          platform: applePlatform,
        },
        {
          id: PLAY_PRODUCT_IDS.annual,
          type: ProductType?.PAID_SUBSCRIPTION || 'paid subscription',
          platform: applePlatform,
        },
        {
          id: PLAY_PRODUCT_IDS.lifetime,
          type: ProductType?.NON_CONSUMABLE || 'non consumable',
          platform: applePlatform,
        },
        {
          id: PLAY_PRODUCT_IDS.monthly,
          type: ProductType?.PAID_SUBSCRIPTION || 'paid subscription',
          platform: googlePlatform,
        },
        {
          id: PLAY_PRODUCT_IDS.annual,
          type: ProductType?.PAID_SUBSCRIPTION || 'paid subscription',
          platform: googlePlatform,
        },
        {
          id: PLAY_PRODUCT_IDS.lifetime,
          type: ProductType?.NON_CONSUMABLE || 'non consumable',
          platform: googlePlatform,
        },
      ]);

      const getFirstPaidPhase = (off: any): any => {
        const phases: any[] = Array.isArray(off?.pricingPhases) ? off.pricingPhases : [];
        return (
          phases.find((ph: any) => typeof ph?.priceMicros === 'number' && ph.priceMicros > 0) ||
          phases[phases.length - 1] ||
          null
        );
      };

      const hasFreeTrialPhase = (off: any): boolean => {
        const phases: any[] = Array.isArray(off?.pricingPhases) ? off.pricingPhases : [];
        return phases.some(
          (ph: any) =>
            ph?.priceMicros === 0 ||
            String(ph?.paymentMode || '').toLowerCase() === 'freetrial'
        );
      };

      const pickBestPromotionalOffer = (prod: any): any => {
        const offers: any[] = Array.isArray(prod?.offers) ? prod.offers : [];
        if (offers.length === 0) {
          return typeof prod?.getOffer === 'function' ? prod.getOffer() : null;
        }
        // Prefer the offer with the lowest paid priceMicros (so Google Play Introductory / Limited-Time
        // Discount Offers automatically win over the permanent Base Plan price).
        // On a tie in paid price, prefer an offer that also includes a Free Trial phase.
        let bestOffer: any = null;
        let bestMicros = Number.POSITIVE_INFINITY;
        let bestHasTrial = false;

        for (const off of offers) {
          const paidPhase = getFirstPaidPhase(off);
          const micros =
            typeof paidPhase?.priceMicros === 'number' && paidPhase.priceMicros > 0
              ? paidPhase.priceMicros
              : Number.POSITIVE_INFINITY;
          const trial = hasFreeTrialPhase(off);

          if (
            !bestOffer ||
            micros < bestMicros ||
            (micros === bestMicros && trial && !bestHasTrial)
          ) {
            bestOffer = off;
            bestMicros = micros;
            bestHasTrial = trial;
          }
        }

        return bestOffer || (typeof prod?.getOffer === 'function' ? prod.getOffer() : offers[0]);
      };

      const extractPaidPriceFromProduct = (prod: any): { price: string | null; currency: string } => {
        const offers: any[] = Array.isArray(prod?.offers) ? prod.offers : [];
        const bestOffer = pickBestPromotionalOffer(prod);
        const defaultOffer = typeof prod?.getOffer === 'function' ? prod.getOffer() : offers[0];
        const candidateOffers = [bestOffer, defaultOffer, ...offers].filter(Boolean);

        for (const off of candidateOffers) {
          const paidPhase = getFirstPaidPhase(off);
          if (paidPhase?.price && typeof paidPhase.price === 'string' && paidPhase.price.trim()) {
            return {
              price: paidPhase.price.trim(),
              currency: paidPhase.currency || prod?.pricing?.currency || detectUserCurrency(),
            };
          }
        }

        const fallbackPrice =
          prod?.pricing?.price ||
          prod?.raw?.oneTimePurchaseOfferDetails?.formattedPrice ||
          prod?.price ||
          (prod?.pricing && typeof prod.pricing === 'string' ? prod.pricing : null);
        const fallbackCurrency =
          prod?.pricing?.currency ||
          prod?.raw?.oneTimePurchaseOfferDetails?.priceCurrencyCode ||
          prod?.currency ||
          detectUserCurrency();
        return {
          price: typeof fallbackPrice === 'string' && fallbackPrice.trim() ? fallbackPrice.trim() : null,
          currency: fallbackCurrency,
        };
      };

      const extractPrices = () => {
        const newPrices: Record<string, string> = {};
        const activePlatform = isIOSPlatform() ? applePlatform : googlePlatform;
        [PLAY_PRODUCT_IDS.monthly, PLAY_PRODUCT_IDS.annual, PLAY_PRODUCT_IDS.lifetime].forEach((id) => {
          const prod =
            (store.get && (store.get(id, activePlatform) || store.get(id))) ||
            (store.products && store.products.find((p: any) => p.id === id && (!p.platform || p.platform === activePlatform))) ||
            (store.products && store.products.find((p: any) => p.id === id));
          if (prod) {
            const { price, currency } = extractPaidPriceFromProduct(prod);
            if (price) {
              newPrices[id] = normalizePrice(price, currency, id);
            }
          }
        });

        if (Object.keys(newPrices).length > 0) {
          console.log('[StoreKit/PlayBilling] Extracted live store prices:', newPrices);
          livePricesMap = { ...livePricesMap, ...newPrices };
          notifyPriceListeners();
        }
      };

      // Transaction approval handler
      if (typeof store.when === 'function') {
        store.when().approved((transaction: any) => {
          console.log('[StoreKit/PlayBilling] Transaction approved:', transaction);
          if (typeof transaction.finish === 'function') {
            transaction.finish();
          }
        });

        // Listen for product updates and extract pricing
        store.when().updated(() => {
          console.log('[StoreKit/PlayBilling] store.when().updated event triggered');
          extractPrices();
        });

        if (typeof store.when().productUpdated === 'function') {
          store.when().productUpdated((p: any) => {
            console.log('[StoreKit/PlayBilling] productUpdated event triggered for:', p?.id);
            if (p?.id && (p.id === PLAY_PRODUCT_IDS.monthly || p.id === PLAY_PRODUCT_IDS.annual || p.id === PLAY_PRODUCT_IDS.lifetime)) {
              const { price, currency } = extractPaidPriceFromProduct(p);
              if (price) {
                livePricesMap[p.id] = normalizePrice(price, currency, p.id);
                notifyPriceListeners();
              }
            }
            extractPrices();
          });
        }
      }

      if (typeof store.ready === 'function') {
        store.ready(() => {
          console.log('[StoreKit/PlayBilling] store.ready() fired');
          extractPrices();
        });
      }

      // Initialize store with active device platform
      const isIOS = isIOSPlatform();
      const platformsToInit = isIOS ? [applePlatform] : [googlePlatform];
      const initPromise = typeof store.initialize === 'function'
        ? store.initialize(platformsToInit)
        : Promise.resolve();

      initPromise
        .then(() => {
          console.log('[StoreKit/PlayBilling] Store initialize completed. Executing store.update()');
          if (typeof store.update === 'function') {
            store.update();
          }
          extractPrices();
        })
        .catch((err: any) => {
          console.error('[StoreKit/PlayBilling] Store init error:', err);
        });
    } catch (err) {
      console.error('[StoreKit/PlayBilling] Error during store setup:', err);
    }
  } else {
    if (typeof store.update === 'function') {
      store.update();
    }
  }
};

// Auto-boot listener for Cordova / Capacitor deviceready & DOM loaded
if (typeof window !== 'undefined') {
  const bootBilling = () => {
    if (Capacitor.isNativePlatform() || isNativeMobileApp()) {
      initPlayStore();
    }
  };

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(bootBilling, 100);
  } else {
    window.addEventListener('DOMContentLoaded', bootBilling);
  }
  document.addEventListener('deviceready', bootBilling, false);
}

/**
 * Returns live cached prices map.
 */
export function getLivePrices(): Record<string, string> {
  return livePricesMap;
}

/**
 * Triggers native purchase flow for a plan.
 * Executes store.order(offer || product).
 * If catalog is not ready, triggers store.update() and alerts user to retry.
 */
export const handleNativePurchase = async (plan: PlanType): Promise<PurchaseResult> => {
  const productId = PLAY_PRODUCT_IDS[plan] || PLAY_PRODUCT_IDS.annual;
  console.log(`[GooglePlayBilling] Executing handleNativePurchase for ${plan} (${productId})`);

  if (typeof window === 'undefined') {
    return { success: false, productId, error: 'Window environment not available' };
  }

  // Ensure catalog is registered & updated
  initPlayStore();

  const cdv = getCdvPurchase();
  const store = cdv?.store || (window as any).store;

  if (!cdv || !store) {
    alert('Connecting to store service. Please verify your internet connection and retry in a moment.');
    return { success: false, productId, error: 'CdvPurchase store not available' };
  }

  const Platform = cdv.Platform;
  const isIOS = isIOSPlatform();
  const applePlatform = (Platform && Platform.APPLE_APPSTORE) || 'ios-appstore';
  const googlePlatform = (Platform && Platform.GOOGLE_PLAY) || 'android-playstore';
  const targetPlatform = isIOS ? applePlatform : googlePlatform;

  const product = store.get 
    ? (store.get(productId, targetPlatform) || store.get(productId, applePlatform) || store.get(productId, googlePlatform) || store.get(productId)) 
    : (store.products && store.products.find((p: any) => p.id === productId));
  // Prefer the lowest-priced eligible promotional / introductory offer (e.g., a Google Play
  // Limited-Time Discount Offer), breaking ties in favor of offers that include a Free Trial,
  // and falling back cleanly to the default base plan offer.
  const allOffers: any[] = Array.isArray(product?.offers) ? product.offers : [];
  let bestPromoOffer: any = null;
  let bestPromoMicros = Number.POSITIVE_INFINITY;
  let bestPromoHasTrial = false;

  for (const o of allOffers) {
    const phases: any[] = Array.isArray(o?.pricingPhases) ? o.pricingPhases : [];
    const paidPhase =
      phases.find((ph: any) => typeof ph?.priceMicros === 'number' && ph.priceMicros > 0) ||
      phases[phases.length - 1];
    const micros =
      typeof paidPhase?.priceMicros === 'number' && paidPhase.priceMicros > 0
        ? paidPhase.priceMicros
        : Number.POSITIVE_INFINITY;
    const hasTrial = phases.some(
      (ph: any) =>
        ph?.priceMicros === 0 ||
        String(ph?.paymentMode || '').toLowerCase() === 'freetrial'
    );
    if (
      !bestPromoOffer ||
      micros < bestPromoMicros ||
      (micros === bestPromoMicros && hasTrial && !bestPromoHasTrial)
    ) {
      bestPromoOffer = o;
      bestPromoMicros = micros;
      bestPromoHasTrial = hasTrial;
    }
  }

  const offer =
    bestPromoOffer ||
    (product && typeof product.getOffer === 'function' ? product.getOffer() : allOffers[0]);

  const targetToOrder = offer || product;

  if (!targetToOrder) {
    console.warn(`[StoreBilling] Product not found in ${targetPlatform} catalog yet. Triggering store.update()`);
    if (typeof store.update === 'function') {
      store.update();
    }
    alert(isIOS ? 'Connecting to App Store catalog. Please retry in a moment.' : 'Connecting to Google Play catalog. Please ensure your account has access and retry.');
    return { success: false, productId, error: 'Product not ready' };
  }

  try {
    console.log('[GooglePlayBilling] Executing store.order():', targetToOrder);
    // In cordova-plugin-purchase v13:
    // store.order() returns Promise<IError | undefined>
    // - On SUCCESSFUL purchase: resolves with undefined.
    // - On user CANCEL / DISMISS: resolves with an IError object (code 6777006 or 1 / USER_CANCELED).
    // - On FAILURE: resolves with an IError object or throws.
    const orderRes: any = await store.order(targetToOrder);
    console.log('[GooglePlayBilling] store.order resolved with:', orderRes);

    if (orderRes && (orderRes.isError || typeof orderRes === 'object')) {
      const isCancelled =
        orderRes.code === 6777006 || // CdvPurchase.ErrorCode.PAYMENT_CANCELLED
        orderRes.code === 1 || // BillingResponseCode.USER_CANCELED
        (typeof orderRes.message === 'string' && /cancel/i.test(orderRes.message)) ||
        orderRes.isCancelled === true;

      if (isCancelled) {
        console.log('[GooglePlayBilling] Purchase dismissed or cancelled by user.');
        return { success: false, productId, cancelled: true };
      }

      console.warn('[GooglePlayBilling] Purchase error returned from store:', orderRes);
      return {
        success: false,
        productId,
        error: orderRes.message || 'Unable to complete purchase via Google Play. Please try again.',
      };
    }

    // Undefined returned means genuine Google Play approval
    console.log('[GooglePlayBilling] Purchase successfully approved by Google Play for:', productId);
    return {
      success: true,
      productId,
      transactionId: `gp_${Date.now()}`,
    };
  } catch (e: any) {
    console.error('[GooglePlayBilling] Order exception:', e);
    const isCancelled = typeof e?.message === 'string' && /cancel/i.test(e.message);
    if (isCancelled) {
      return { success: false, productId, cancelled: true };
    }
    return { success: false, productId, error: e?.message || 'Purchase cancelled or failed' };
  }
};

// Backwards compatibility alias
export const launchNativeGooglePlayBilling = handleNativePurchase;

/**
 * Restores previously purchased subscriptions / non-consumables.
 * Mandatory for Apple App Store Review Guideline 3.1.1.
 */
export const restoreNativePurchases = async (): Promise<{ success: boolean; message: string }> => {
  console.log('[StoreBilling] Triggering restoreNativePurchases...');
  if (typeof window === 'undefined') {
    return { success: false, message: 'Window environment not available' };
  }

  const cdv = getCdvPurchase();
  const store = cdv?.store || (window as any).store;

  if (!store) {
    return { success: false, message: 'Store connection unavailable. Please check your connection and retry.' };
  }

  try {
    if (typeof store.restorePurchases === 'function') {
      await store.restorePurchases();
    } else if (typeof store.update === 'function') {
      await store.update();
    }
    return { success: true, message: 'Your previous purchases were successfully restored!' };
  } catch (err: any) {
    console.error('[StoreBilling] Restore error:', err);
    return { success: false, message: err?.message || 'Unable to restore purchases. Please try again later.' };
  }
};
