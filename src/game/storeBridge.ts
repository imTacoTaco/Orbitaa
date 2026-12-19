import {
  getStoreProductById,
  PurchaseReceiptRecord,
  REWARDED_AD_PLACEMENTS,
  RewardedAdPlacementId,
} from './monetization';

// ─────────────────────────────────────────────────────────────────────────────
// Capacitor-Ready Native Billing (RevenueCat / StoreKit 2 / Google Play)
// & Rewarded Video Ad Adapter (AdMob / AppLovin MAX)
// Automatically invokes native mobile plugins when wrapped in Capacitor,
// and cleanly falls back to an interactive Store Preview in web browsers.
// ─────────────────────────────────────────────────────────────────────────────

export type NativeStorePlatform = 'ios' | 'android' | 'web_preview';

interface CapacitorRuntime {
  getPlatform?: () => string;
  isNativePlatform?: () => boolean;
  Plugins?: {
    Purchases?: {
      purchaseProduct?: (opts: { productIdentifier: string }) => Promise<{
        customerInfo?: { activeSubscriptions?: string[]; allPurchasedProductIdentifiers?: string[] };
      }>;
      restorePurchases?: () => Promise<{
        customerInfo?: { allPurchasedProductIdentifiers?: string[] };
      }>;
    };
    AdMob?: {
      prepareRewardVideoAd?: (opts: { adId: string }) => Promise<void>;
      showRewardVideoAd?: () => Promise<{ type?: string; amount?: number }>;
    };
  };
}

declare global {
  interface Window {
    Capacitor?: CapacitorRuntime;
  }
}

export function detectStorePlatform(): NativeStorePlatform {
  if (typeof window === 'undefined') return 'web_preview';
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.()) {
    const plat = cap.getPlatform?.();
    if (plat === 'ios') return 'ios';
    if (plat === 'android') return 'android';
  }
  return 'web_preview';
}

export function getStorePlatformLabel(platform: NativeStorePlatform = detectStorePlatform()): string {
  switch (platform) {
    case 'ios':
      return 'Apple App Store';
    case 'android':
      return 'Google Play';
    default:
      return 'Web Store Preview';
  }
}

export interface NativePurchaseResult {
  success: boolean;
  cancelled?: boolean;
  platform: PurchaseReceiptRecord['platform'];
  errorMessage?: string;
}

export async function executeStorePurchase(productId: string): Promise<NativePurchaseResult> {
  const product = getStoreProductById(productId);
  const platform = detectStorePlatform();
  if (!product) {
    return { success: false, platform, errorMessage: 'Unknown store item.' };
  }

  // Native iOS / Android path (RevenueCat Capacitor plugin -> StoreKit 2 / Google Play Billing)
  const nativePurchases =
    typeof window !== 'undefined' ? window.Capacitor?.Plugins?.Purchases : undefined;
  if (platform !== 'web_preview' && nativePurchases?.purchaseProduct) {
    try {
      await nativePurchases.purchaseProduct({ productIdentifier: product.sku });
      return { success: true, platform };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Purchase cancelled';
      const cancelled = /cancel/i.test(msg);
      return { success: false, cancelled, platform, errorMessage: msg };
    }
  }

  // Web Store Preview path (instant sandbox test purchase with realistic confirmation tick)
  await new Promise((resolve) => window.setTimeout(resolve, 260));
  return { success: true, platform: 'web_preview' };
}

export interface NativeRestoreResult {
  success: boolean;
  platform: NativeStorePlatform;
  nativeProductIds?: string[];
  errorMessage?: string;
}

export async function executeRestorePurchases(): Promise<NativeRestoreResult> {
  const platform = detectStorePlatform();
  const nativePurchases =
    typeof window !== 'undefined' ? window.Capacitor?.Plugins?.Purchases : undefined;

  if (platform !== 'web_preview' && nativePurchases?.restorePurchases) {
    try {
      const res = await nativePurchases.restorePurchases();
      const skus = res?.customerInfo?.allPurchasedProductIdentifiers ?? [];
      return { success: true, platform, nativeProductIds: skus };
    } catch (err) {
      return {
        success: false,
        platform,
        errorMessage: err instanceof Error ? err.message : 'Unable to reach store.',
      };
    }
  }

  await new Promise((resolve) => window.setTimeout(resolve, 240));
  return { success: true, platform: 'web_preview' };
}

export function hasNativeRewardedAdPlugin(): boolean {
  if (typeof window === 'undefined') return false;
  const platform = detectStorePlatform();
  return platform !== 'web_preview' && Boolean(window.Capacitor?.Plugins?.AdMob?.showRewardVideoAd);
}

export async function executeNativeRewardedAd(
  placementId: RewardedAdPlacementId
): Promise<{ rewarded: boolean; errorMessage?: string }> {
  const placement = REWARDED_AD_PLACEMENTS[placementId];
  const admob = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.AdMob : undefined;
  if (!admob?.showRewardVideoAd) {
    return { rewarded: false, errorMessage: 'Native AdMob plugin unavailable' };
  }
  try {
    if (admob.prepareRewardVideoAd) {
      await admob.prepareRewardVideoAd({ adId: placement.adUnitKey });
    }
    const res = await admob.showRewardVideoAd();
    return { rewarded: Boolean(res) };
  } catch (err) {
    return {
      rewarded: false,
      errorMessage: err instanceof Error ? err.message : 'Ad unavailable',
    };
  }
}
