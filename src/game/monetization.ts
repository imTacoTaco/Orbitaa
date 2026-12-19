import { getLocalDateKey, getSeasonKey } from './prng';
import {
  normalizeSeasonOdysseyState,
  PlayerProfile,
  SEASON_ODYSSEY_TIERS,
} from './rules';
import { BackgroundWorldId, TrailStyleId } from './skins';

// ─────────────────────────────────────────────────────────────────────────────
// ORBITA Storefront Catalog & Hybrid-Casual Monetization Rules
// App Store (StoreKit 2) & Google Play Billing SKU-aligned, 100% pure & testable
// ─────────────────────────────────────────────────────────────────────────────

export type StoreProductKind = 'non_consumable' | 'consumable' | 'season_pass';
export type StoreProductCategory = 'featured' | 'shards';

export interface StoreProductDefinition {
  id: string;
  /** Native iOS App Store & Google Play Console Product ID */
  sku: string;
  category: StoreProductCategory;
  kind: StoreProductKind;
  title: string;
  subtitle: string;
  priceUsd: number;
  priceLabel: string;
  valueTag?: string;
  accent: string;
  /** Exact items granted on purchase */
  grants: {
    shards?: number;
    noAds?: boolean;
    atelierPass?: boolean;
    odysseyPremium?: boolean;
    odysseyPoints?: number;
    shieldReady?: boolean;
    doubleShardsRuns?: number;
    skinId?: string;
    skinRebateShards?: number;
    trailId?: TrailStyleId;
    trailRebateShards?: number;
    backgroundId?: BackgroundWorldId;
    backgroundRebateShards?: number;
  };
  highlights: string[];
}

export type RewardedAdPlacementId =
  | 'revive_run'
  | 'double_run_shards'
  | 'wheel_bonus_spin'
  | 'daily_shard_drop';

export interface RewardedAdPlacement {
  id: RewardedAdPlacementId;
  /** Native AdMob / AppLovin MAX placement key */
  adUnitKey: string;
  title: string;
  rewardSummary: string;
  dailyCap: number | null; // null = per-run cap
  shardsReward?: number;
}

export interface PurchaseReceiptRecord {
  productId: string;
  sku: string;
  title: string;
  priceLabel: string;
  purchasedAt: string;
  platform: 'ios' | 'android' | 'web_preview';
}

export interface MonetizationProfileState {
  noAdsOwned: boolean;
  purchasedProductIds: string[];
  purchaseHistory: PurchaseReceiptRecord[];
  rewardedAdsDate: string | null;
  rewardedShardDropsUsed: number;
  rewardedWheelSpinsUsed: number;
  totalAdsWatched: number;
  lastRestoreAt: string | null;
}

export function createDefaultMonetizationState(): MonetizationProfileState {
  return {
    noAdsOwned: false,
    purchasedProductIds: [],
    purchaseHistory: [],
    rewardedAdsDate: null,
    rewardedShardDropsUsed: 0,
    rewardedWheelSpinsUsed: 0,
    totalAdsWatched: 0,
    lastRestoreAt: null,
  };
}

export function normalizeMonetizationState(
  raw?: Partial<MonetizationProfileState> | null
): MonetizationProfileState {
  const defaults = createDefaultMonetizationState();
  if (!raw || typeof raw !== 'object') return defaults;

  const validIds = new Set(STORE_PRODUCTS.map((p) => p.id));
  const purchasedProductIds = Array.isArray(raw.purchasedProductIds)
    ? Array.from(
        new Set(
          raw.purchasedProductIds.filter(
            (id): id is string => typeof id === 'string' && validIds.has(id)
          )
        )
      )
    : [];

  const purchaseHistory: PurchaseReceiptRecord[] = Array.isArray(raw.purchaseHistory)
    ? raw.purchaseHistory
        .filter(
          (r): r is PurchaseReceiptRecord =>
            Boolean(r) &&
            typeof r === 'object' &&
            typeof r.productId === 'string' &&
            typeof r.sku === 'string' &&
            typeof r.title === 'string' &&
            typeof r.priceLabel === 'string' &&
            typeof r.purchasedAt === 'string'
        )
        .slice(0, 30)
    : [];

  const safeNonNeg = (val: unknown) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0;

  return {
    noAdsOwned: Boolean(raw.noAdsOwned) || purchasedProductIds.includes('founder_no_ads'),
    purchasedProductIds,
    purchaseHistory,
    rewardedAdsDate: typeof raw.rewardedAdsDate === 'string' ? raw.rewardedAdsDate : null,
    rewardedShardDropsUsed: Math.min(3, safeNonNeg(raw.rewardedShardDropsUsed)),
    rewardedWheelSpinsUsed: Math.min(2, safeNonNeg(raw.rewardedWheelSpinsUsed)),
    totalAdsWatched: safeNonNeg(raw.totalAdsWatched),
    lastRestoreAt: typeof raw.lastRestoreAt === 'string' ? raw.lastRestoreAt : null,
  };
}

export const STORE_PRODUCTS: StoreProductDefinition[] = [
  {
    id: 'founder_no_ads',
    sku: 'com.orbita.game.founder_no_ads',
    category: 'featured',
    kind: 'non_consumable',
    title: 'Atelier Founder Pack',
    subtitle: 'Remove ads permanently + Atelier Pass + Instant Revives',
    priceUsd: 4.99,
    priceLabel: '$4.99',
    valueTag: 'Most Popular',
    accent: '#F59E0B',
    grants: {
      noAds: true,
      atelierPass: true,
      shards: 1200,
      skinId: 'midnight-ink',
      skinRebateShards: 250,
      shieldReady: true,
      doubleShardsRuns: 3,
    },
    highlights: [
      'No interstitial ads & ad-free instant revives (1× per run)',
      'Permanent Atelier Pass (+25% Shards every run + Gilded Crest)',
      'Midnight Ink Orb + 1,200 Shards + 3× Double Shard Runs',
    ],
  },
  {
    id: 'odyssey_premium',
    sku: 'com.orbita.game.odyssey_premium_season',
    category: 'featured',
    kind: 'season_pass',
    title: 'Star Odyssey Premium Track',
    subtitle: 'Unlock the parallel 30-tier Premium Pass for this season',
    priceUsd: 3.99,
    priceLabel: '$3.99',
    valueTag: '30 Extra Tiers',
    accent: '#0EA5E9',
    grants: {
      odysseyPremium: true,
      odysseyPoints: 400,
      shards: 500,
    },
    highlights: [
      'Parallel Premium reward at all 30 monthly Odyssey tiers',
      'Retroactive claims for every tier already unlocked this month',
      'Instant +400 Odyssey Points head-start + 500 Shards',
    ],
  },
  {
    id: 'starter_vault',
    sku: 'com.orbita.game.starter_vault',
    category: 'featured',
    kind: 'non_consumable',
    title: 'Pilot Starter Kit',
    subtitle: 'One-time welcome vault to jumpstart Gear & Atelier',
    priceUsd: 1.99,
    priceLabel: '$1.99',
    valueTag: '3× Value · One-Time',
    accent: '#10B981',
    grants: {
      shards: 1000,
      skinId: 'solar-gold',
      skinRebateShards: 350,
      shieldReady: true,
      doubleShardsRuns: 5,
    },
    highlights: [
      '1,000 Star Shards for Workshop upgrades or Atelier pieces',
      'Solar Gold Orb unlocked immediately (+350 rebate if owned)',
      'Kinetic Shield armed + 5× Double Shard Runs',
    ],
  },
  {
    id: 'collector_sovereign_set',
    sku: 'com.orbita.game.sovereign_collection',
    category: 'featured',
    kind: 'non_consumable',
    title: 'Astral Sovereign Collection',
    subtitle: 'Signature 3-piece Mythic Orb, Trail & 3D World bundle',
    priceUsd: 5.99,
    priceLabel: '$5.99',
    valueTag: 'Mythic Set',
    accent: '#8B5CF6',
    grants: {
      skinId: 'celestial-crown',
      skinRebateShards: 500,
      trailId: 'stardust',
      trailRebateShards: 220,
      backgroundId: 'nebula',
      backgroundRebateShards: 300,
      shards: 1000,
    },
    highlights: [
      'Celestial Crown Mythic Orb with bespoke Sovereign aura',
      'Stardust Ribbon 3D Trail + Deep Nebula 3D World',
      '+1,000 Bonus Shards (+ rebates for any piece already owned)',
    ],
  },
  {
    id: 'shards_handful',
    sku: 'com.orbita.game.shards_600',
    category: 'shards',
    kind: 'consumable',
    title: 'Pocket of Stardust',
    subtitle: '600 Star Shards',
    priceUsd: 0.99,
    priceLabel: '$0.99',
    accent: '#F59E0B',
    grants: { shards: 600 },
    highlights: ['600 Shards delivered immediately'],
  },
  {
    id: 'shards_pouch',
    sku: 'com.orbita.game.shards_1800',
    category: 'shards',
    kind: 'consumable',
    title: 'Orbital Pouch',
    subtitle: '1,800 Star Shards',
    priceUsd: 2.99,
    priceLabel: '$2.99',
    valueTag: '+20% Bonus',
    accent: '#F59E0B',
    grants: { shards: 1800 },
    highlights: ['1,800 Shards (+20% bonus vs. base pack)'],
  },
  {
    id: 'shards_crate',
    sku: 'com.orbita.game.shards_4500',
    category: 'shards',
    kind: 'consumable',
    title: 'Astral Vault',
    subtitle: '4,500 Star Shards',
    priceUsd: 6.99,
    priceLabel: '$6.99',
    valueTag: '+35% Popular',
    accent: '#0EA5E9',
    grants: { shards: 4500 },
    highlights: ['4,500 Shards (+35% bonus value)'],
  },
  {
    id: 'shards_celestial',
    sku: 'com.orbita.game.shards_12000',
    category: 'shards',
    kind: 'consumable',
    title: 'Celestial Treasury',
    subtitle: '12,000 Star Shards',
    priceUsd: 14.99,
    priceLabel: '$14.99',
    valueTag: '+60% Best Value',
    accent: '#8B5CF6',
    grants: { shards: 12000 },
    highlights: ['12,000 Shards (+60% bonus value)'],
  },
];

export const REWARDED_AD_PLACEMENTS: Record<RewardedAdPlacementId, RewardedAdPlacement> = {
  revive_run: {
    id: 'revive_run',
    adUnitKey: 'orbita_rewarded_revive',
    title: 'Second-Chance Revive',
    rewardSummary: 'Continue your climb with 1.6s invulnerability',
    dailyCap: null,
  },
  double_run_shards: {
    id: 'double_run_shards',
    adUnitKey: 'orbita_rewarded_double_shards',
    title: 'Double Run Shards',
    rewardSummary: 'Double all Shards earned on this flight',
    dailyCap: null,
  },
  wheel_bonus_spin: {
    id: 'wheel_bonus_spin',
    adUnitKey: 'orbita_rewarded_wheel_spin',
    title: 'Free Bonus Wheel Spin',
    rewardSummary: 'Spin the Daily Lucky Wheel without spending Shards',
    dailyCap: 2,
  },
  daily_shard_drop: {
    id: 'daily_shard_drop',
    adUnitKey: 'orbita_rewarded_shop_drop',
    title: 'Daily Stardust Supply',
    rewardSummary: '+120 Star Shards (up to 3× daily)',
    dailyCap: 3,
    shardsReward: 120,
  },
};

export function getStoreProductById(productId: string): StoreProductDefinition | undefined {
  return STORE_PRODUCTS.find((p) => p.id === productId);
}

export function isStoreProductOwned(
  profile: PlayerProfile,
  productId: string,
  dateKey: string = getLocalDateKey()
): boolean {
  const product = getStoreProductById(productId);
  if (!product) return false;
  if (product.kind === 'consumable') return false;

  const mon = normalizeMonetizationState(profile.monetization);
  if (product.kind === 'season_pass') {
    const seasonKey = getSeasonKey(dateKey);
    const seasonState = normalizeSeasonOdysseyState(profile.seasonOdyssey[seasonKey]);
    return seasonState.premiumUnlocked;
  }
  return mon.purchasedProductIds.includes(productId);
}

export interface StorePurchaseOutcome {
  profile: PlayerProfile;
  purchased: boolean;
  alreadyOwned: boolean;
  shardsGranted: number;
  rebateShards: number;
  productTitle: string;
}

export function applyStorePurchase(
  profile: PlayerProfile,
  productId: string,
  dateKey: string = getLocalDateKey(),
  platform: PurchaseReceiptRecord['platform'] = 'web_preview'
): StorePurchaseOutcome {
  const product = getStoreProductById(productId);
  if (!product) {
    return {
      profile,
      purchased: false,
      alreadyOwned: false,
      shardsGranted: 0,
      rebateShards: 0,
      productTitle: '',
    };
  }

  if (isStoreProductOwned(profile, productId, dateKey)) {
    return {
      profile,
      purchased: false,
      alreadyOwned: true,
      shardsGranted: 0,
      rebateShards: 0,
      productTitle: product.title,
    };
  }

  const mon = normalizeMonetizationState(profile.monetization);
  const grants = product.grants;
  let shardsGranted = grants.shards ?? 0;
  let rebateShards = 0;

  let unlockedSkins = [...profile.unlockedSkins];
  let equippedSkinId = profile.equippedSkinId;
  if (grants.skinId) {
    if (unlockedSkins.includes(grants.skinId)) {
      rebateShards += grants.skinRebateShards ?? 0;
    } else {
      unlockedSkins.push(grants.skinId);
      if (productId === 'collector_sovereign_set') {
        equippedSkinId = grants.skinId;
      }
    }
  }

  let unlockedTrails = [...profile.unlockedTrails];
  let equippedTrailId = profile.equippedTrailId;
  if (grants.trailId) {
    if (unlockedTrails.includes(grants.trailId)) {
      rebateShards += grants.trailRebateShards ?? 0;
    } else {
      unlockedTrails.push(grants.trailId);
      if (productId === 'collector_sovereign_set') {
        equippedTrailId = grants.trailId;
      }
    }
  }

  let unlockedBackgrounds = [...profile.unlockedBackgrounds];
  let equippedBackgroundId = profile.equippedBackgroundId;
  if (grants.backgroundId) {
    if (unlockedBackgrounds.includes(grants.backgroundId)) {
      rebateShards += grants.backgroundRebateShards ?? 0;
    } else {
      unlockedBackgrounds.push(grants.backgroundId);
      if (productId === 'collector_sovereign_set') {
        equippedBackgroundId = grants.backgroundId;
      }
    }
  }

  const totalShardsAdded = shardsGranted + rebateShards;

  // Update Monthly Star Odyssey if Premium Track or Odyssey Points granted
  const seasonKey = getSeasonKey(dateKey);
  const prevSeason = normalizeSeasonOdysseyState(profile.seasonOdyssey[seasonKey]);
  const updatedSeason =
    grants.odysseyPremium || (grants.odysseyPoints ?? 0) > 0
      ? {
          ...prevSeason,
          points: prevSeason.points + (grants.odysseyPoints ?? 0),
          premiumUnlocked: prevSeason.premiumUnlocked || Boolean(grants.odysseyPremium),
        }
      : prevSeason;

  const purchasedProductIds =
    product.kind === 'consumable'
      ? mon.purchasedProductIds
      : Array.from(new Set([...mon.purchasedProductIds, product.id]));

  const receipt: PurchaseReceiptRecord = {
    productId: product.id,
    sku: product.sku,
    title: product.title,
    priceLabel: product.priceLabel,
    purchasedAt: new Date().toISOString(),
    platform,
  };

  const nextNoAds = mon.noAdsOwned || Boolean(grants.noAds);

  return {
    profile: {
      ...profile,
      shards: profile.shards + totalShardsAdded,
      totalShardsEarned: profile.totalShardsEarned + totalShardsAdded,
      unlockedSkins,
      equippedSkinId,
      unlockedTrails,
      equippedTrailId,
      unlockedBackgrounds,
      equippedBackgroundId,
      atelierPassActive: profile.atelierPassActive || Boolean(grants.atelierPass),
      adFreePassActive: nextNoAds,
      perks: {
        ...profile.perks,
        shieldReady: profile.perks.shieldReady || Boolean(grants.shieldReady),
        doubleShardsRuns: profile.perks.doubleShardsRuns + (grants.doubleShardsRuns ?? 0),
      },
      seasonOdyssey:
        grants.odysseyPremium || (grants.odysseyPoints ?? 0) > 0
          ? { ...profile.seasonOdyssey, [seasonKey]: updatedSeason }
          : profile.seasonOdyssey,
      monetization: {
        ...mon,
        noAdsOwned: nextNoAds,
        purchasedProductIds,
        purchaseHistory: [receipt, ...mon.purchaseHistory].slice(0, 30),
      },
    },
    purchased: true,
    alreadyOwned: false,
    shardsGranted: totalShardsAdded,
    rebateShards,
    productTitle: product.title,
  };
}

export interface RestorePurchasesOutcome {
  profile: PlayerProfile;
  restoredCount: number;
  restoredTitles: string[];
}

/**
 * Re-applies all owned non-consumable entitlements (Apple App Store Guideline 3.1.1
 * & Google Play Billing compliance). Accepts optional native entitlement SKU list
 * returned by RevenueCat / StoreKit / Google Play.
 */
export function restoreStorePurchases(
  profile: PlayerProfile,
  dateKey: string = getLocalDateKey(),
  nativeProductIds?: string[]
): RestorePurchasesOutcome {
  const mon = normalizeMonetizationState(profile.monetization);
  const candidateIds = Array.from(
    new Set([...mon.purchasedProductIds, ...(nativeProductIds ?? [])])
  );

  let nextProfile: PlayerProfile = {
    ...profile,
    monetization: {
      ...mon,
      lastRestoreAt: new Date().toISOString(),
    },
  };

  const restoredTitles: string[] = [];

  for (const pid of candidateIds) {
    const product = getStoreProductById(pid);
    if (!product || product.kind === 'consumable') continue;

    restoredTitles.push(product.title);
    const grants = product.grants;

    if (grants.noAds) {
      nextProfile = {
        ...nextProfile,
        adFreePassActive: true,
        monetization: {
          ...normalizeMonetizationState(nextProfile.monetization),
          noAdsOwned: true,
          purchasedProductIds: Array.from(
            new Set([...normalizeMonetizationState(nextProfile.monetization).purchasedProductIds, pid])
          ),
        },
      };
    }
    if (grants.atelierPass) {
      nextProfile = { ...nextProfile, atelierPassActive: true };
    }
    if (grants.skinId && !nextProfile.unlockedSkins.includes(grants.skinId)) {
      nextProfile = {
        ...nextProfile,
        unlockedSkins: [...nextProfile.unlockedSkins, grants.skinId],
      };
    }
    if (grants.trailId && !nextProfile.unlockedTrails.includes(grants.trailId)) {
      nextProfile = {
        ...nextProfile,
        unlockedTrails: [...nextProfile.unlockedTrails, grants.trailId],
      };
    }
    if (grants.backgroundId && !nextProfile.unlockedBackgrounds.includes(grants.backgroundId)) {
      nextProfile = {
        ...nextProfile,
        unlockedBackgrounds: [...nextProfile.unlockedBackgrounds, grants.backgroundId],
      };
    }
    if (grants.odysseyPremium) {
      const seasonKey = getSeasonKey(dateKey);
      const prevSeason = normalizeSeasonOdysseyState(nextProfile.seasonOdyssey[seasonKey]);
      nextProfile = {
        ...nextProfile,
        seasonOdyssey: {
          ...nextProfile.seasonOdyssey,
          [seasonKey]: { ...prevSeason, premiumUnlocked: true },
        },
      };
    }
  }

  return {
    profile: nextProfile,
    restoredCount: restoredTitles.length,
    restoredTitles,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Opt-In Rewarded Ad Placements (Daily Caps & Entitlements)
// ─────────────────────────────────────────────────────────────────────────────

export function getRewardedDropsRemainingToday(
  profile: PlayerProfile,
  dateKey: string = getLocalDateKey()
): number {
  const mon = normalizeMonetizationState(profile.monetization);
  const usedToday = mon.rewardedAdsDate === dateKey ? mon.rewardedShardDropsUsed : 0;
  return Math.max(0, (REWARDED_AD_PLACEMENTS.daily_shard_drop.dailyCap ?? 3) - usedToday);
}

export function getRewardedWheelSpinsRemainingToday(
  profile: PlayerProfile,
  dateKey: string = getLocalDateKey()
): number {
  const mon = normalizeMonetizationState(profile.monetization);
  const usedToday = mon.rewardedAdsDate === dateKey ? mon.rewardedWheelSpinsUsed : 0;
  return Math.max(0, (REWARDED_AD_PLACEMENTS.wheel_bonus_spin.dailyCap ?? 2) - usedToday);
}

export function applyRewardedDailyShardDrop(
  profile: PlayerProfile,
  dateKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean; shardsAwarded: number } {
  const remaining = getRewardedDropsRemainingToday(profile, dateKey);
  if (remaining <= 0) {
    return { profile, claimed: false, shardsAwarded: 0 };
  }

  const mon = normalizeMonetizationState(profile.monetization);
  const sameDay = mon.rewardedAdsDate === dateKey;
  const shardsAwarded = REWARDED_AD_PLACEMENTS.daily_shard_drop.shardsReward ?? 120;

  return {
    profile: {
      ...profile,
      shards: profile.shards + shardsAwarded,
      totalShardsEarned: profile.totalShardsEarned + shardsAwarded,
      monetization: {
        ...mon,
        rewardedAdsDate: dateKey,
        rewardedShardDropsUsed: (sameDay ? mon.rewardedShardDropsUsed : 0) + 1,
        rewardedWheelSpinsUsed: sameDay ? mon.rewardedWheelSpinsUsed : 0,
        totalAdsWatched: mon.noAdsOwned ? mon.totalAdsWatched : mon.totalAdsWatched + 1,
      },
    },
    claimed: true,
    shardsAwarded,
  };
}

export function applyRewardedDoubleRunShards(
  profile: PlayerProfile,
  runShardsEarned: number,
  dateKey: string = getLocalDateKey()
): { profile: PlayerProfile; bonusShards: number } {
  const bonusShards = Math.max(25, Math.round(runShardsEarned));
  const mon = normalizeMonetizationState(profile.monetization);
  const sameDay = mon.rewardedAdsDate === dateKey;

  return {
    profile: {
      ...profile,
      shards: profile.shards + bonusShards,
      totalShardsEarned: profile.totalShardsEarned + bonusShards,
      monetization: {
        ...mon,
        rewardedAdsDate: dateKey,
        rewardedShardDropsUsed: sameDay ? mon.rewardedShardDropsUsed : 0,
        rewardedWheelSpinsUsed: sameDay ? mon.rewardedWheelSpinsUsed : 0,
        totalAdsWatched: mon.noAdsOwned ? mon.totalAdsWatched : mon.totalAdsWatched + 1,
      },
    },
    bonusShards,
  };
}

export function recordRewardedWheelSpinUsed(
  profile: PlayerProfile,
  dateKey: string = getLocalDateKey()
): PlayerProfile {
  const mon = normalizeMonetizationState(profile.monetization);
  const sameDay = mon.rewardedAdsDate === dateKey;
  return {
    ...profile,
    monetization: {
      ...mon,
      rewardedAdsDate: dateKey,
      rewardedShardDropsUsed: sameDay ? mon.rewardedShardDropsUsed : 0,
      rewardedWheelSpinsUsed: Math.min(2, (sameDay ? mon.rewardedWheelSpinsUsed : 0) + 1),
      totalAdsWatched: mon.noAdsOwned ? mon.totalAdsWatched : mon.totalAdsWatched + 1,
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Star Odyssey Parallel Premium Track Rewards (All 30 Monthly Tiers)
// ─────────────────────────────────────────────────────────────────────────────

export interface OdysseyPremiumTierReward {
  tier: number;
  shards: number;
  xp: number;
  perk?: 'shield' | 'doubleShards' | 'both';
  label: string;
}

export function getOdysseyPremiumTierReward(tierNumber: number): OdysseyPremiumTierReward | null {
  const base = SEASON_ODYSSEY_TIERS.find((t) => t.tier === tierNumber);
  if (!base) return null;
  const shards = Math.round(base.rewardShards * 1.4);
  const xp = Math.round(base.rewardXp * 0.75);
  const perk: OdysseyPremiumTierReward['perk'] =
    tierNumber === 30
      ? 'both'
      : tierNumber % 10 === 0
        ? 'both'
        : tierNumber % 5 === 0
          ? 'doubleShards'
          : tierNumber % 3 === 0
            ? 'shield'
            : undefined;
  const label =
    tierNumber === 30
      ? 'Mythic Odyssey Crown Cache'
      : base.isMilestone
        ? `Premium Vault ${tierNumber / 5}`
        : `Premium Tier ${tierNumber}`;
  return { tier: tierNumber, shards, xp, perk, label };
}

export function isSeasonPremiumTierClaimable(
  profile: PlayerProfile,
  tierNumber: number,
  dateKey: string = getLocalDateKey()
): boolean {
  const tierDef = SEASON_ODYSSEY_TIERS.find((t) => t.tier === tierNumber);
  if (!tierDef) return false;
  const seasonKey = getSeasonKey(dateKey);
  const state = normalizeSeasonOdysseyState(profile.seasonOdyssey[seasonKey]);
  return (
    state.premiumUnlocked &&
    state.points >= tierDef.requiredPoints &&
    !state.claimedPremiumTiers.includes(tierNumber)
  );
}

export function claimSeasonOdysseyPremiumTier(
  profile: PlayerProfile,
  tierNumber: number,
  dateKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean; shardsAwarded: number; xpAwarded: number } {
  const tierDef = SEASON_ODYSSEY_TIERS.find((t) => t.tier === tierNumber);
  const premReward = getOdysseyPremiumTierReward(tierNumber);
  if (!tierDef || !premReward || !isSeasonPremiumTierClaimable(profile, tierNumber, dateKey)) {
    return { profile, claimed: false, shardsAwarded: 0, xpAwarded: 0 };
  }

  const seasonKey = getSeasonKey(dateKey);
  const state = normalizeSeasonOdysseyState(profile.seasonOdyssey[seasonKey]);
  const updatedSeason = {
    ...state,
    claimedPremiumTiers: [...state.claimedPremiumTiers, tierNumber].sort((a, b) => a - b),
  };

  let nextPerks = { ...profile.perks };
  if (premReward.perk === 'shield') {
    nextPerks.shieldReady = true;
  } else if (premReward.perk === 'doubleShards') {
    nextPerks.doubleShardsRuns += 2;
  } else if (premReward.perk === 'both') {
    nextPerks.shieldReady = true;
    nextPerks.doubleShardsRuns += 3;
  }

  return {
    profile: {
      ...profile,
      shards: profile.shards + premReward.shards,
      totalShardsEarned: profile.totalShardsEarned + premReward.shards,
      xp: profile.xp + premReward.xp,
      perks: nextPerks,
      seasonOdyssey: {
        ...profile.seasonOdyssey,
        [seasonKey]: updatedSeason,
      },
    },
    claimed: true,
    shardsAwarded: premReward.shards,
    xpAwarded: premReward.xp,
  };
}
