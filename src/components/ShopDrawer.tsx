import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Gem,
  History,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getRewardedDropsRemainingToday,
  isStoreProductOwned,
  normalizeMonetizationState,
  REWARDED_AD_PLACEMENTS,
  STORE_PRODUCTS,
  StoreProductDefinition,
} from '../game/monetization';
import { PlayerProfile } from '../game/rules';
import { GameSkin, getSkinById } from '../game/skins';
import { detectStorePlatform, getStorePlatformLabel } from '../game/storeBridge';
import { OrbPreviewGraphic } from './OrbPreviewGraphic';
import { getContrastInk, getUiChrome } from './uiTheme';

type ShopTab = 'featured' | 'shards';

interface ShopDrawerProps {
  profile: PlayerProfile;
  skin: GameSkin;
  dateKey: string;
  initialTab?: ShopTab;
  busyProductId: string | null;
  restoring: boolean;
  statusMessage: string | null;
  onPurchaseProduct: (productId: string) => void;
  onClaimRewardedShardDrop: () => void;
  onRestorePurchases: () => void;
  onOpenAtelier: () => void;
  onOpenOdyssey: () => void;
  onClose: () => void;
}

export const ShopDrawer: React.FC<ShopDrawerProps> = ({
  profile,
  skin,
  dateKey,
  initialTab = 'featured',
  busyProductId,
  restoring,
  statusMessage,
  onPurchaseProduct,
  onClaimRewardedShardDrop,
  onRestorePurchases,
  onOpenAtelier,
  onOpenOdyssey,
  onClose,
}) => {
  const [tab, setTab] = useState<ShopTab>(initialTab);
  const [showReceipts, setShowReceipts] = useState(false);

  const isDark = skin.isDark;
  const { ink, muted, surface, surfaceBorder, bgBottom, orbCore, sweetSpot, prismGate, shard } =
    skin.palette;
  const chrome = getUiChrome(skin);

  const goldAccent = chrome.gold;
  const successAccent = chrome.mint;
  const subtleBg = chrome.subtleBg;

  const monetization = useMemo(
    () => normalizeMonetizationState(profile.monetization),
    [profile.monetization]
  );
  const platform = useMemo(() => detectStorePlatform(), []);
  const platformLabel = useMemo(() => getStorePlatformLabel(platform), [platform]);

  const featuredProducts = useMemo(
    () => STORE_PRODUCTS.filter((p) => p.category === 'featured'),
    []
  );
  const shardProducts = useMemo(
    () => STORE_PRODUCTS.filter((p) => p.category === 'shards'),
    []
  );
  const dropsRemaining = useMemo(
    () => getRewardedDropsRemainingToday(profile, dateKey),
    [profile, dateKey]
  );
  const shardDropDef = REWARDED_AD_PLACEMENTS.daily_shard_drop;

  const renderProductVisual = (product: StoreProductDefinition) => {
    if (product.grants.skinId) {
      const previewSkin = getSkinById(product.grants.skinId);
      return (
        <div
          className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0"
          style={{ backgroundColor: surface, borderColor: surfaceBorder }}
        >
          <OrbPreviewGraphic skin={previewSkin} size={40} />
        </div>
      );
    }
    if (product.grants.odysseyPremium) {
      return (
        <div
          className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0"
          style={{ backgroundColor: surface, borderColor: surfaceBorder, color: prismGate }}
        >
          <Sparkles size={22} />
        </div>
      );
    }
    return (
      <div
        className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0"
        style={{ backgroundColor: surface, borderColor: surfaceBorder, color: goldAccent }}
      >
        <Crown size={22} />
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: chrome.backdropScrim,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="ORBITA Store"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="shop-drawer"
        className="animate-modal-enter w-full max-w-xl max-h-[90vh] rounded-t-xl sm:rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
          boxShadow: chrome.panelShadow,
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-4 shrink-0"
          style={{ borderColor: surfaceBorder }}
        >
          <div>
            <h2 className="font-display font-extrabold text-xl tracking-tight">ORBITA Store</h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums" style={{ color: muted }}>
              <span className="font-bold" style={{ color: ink }} data-testid="shop-shards-balance">
                {profile.shards.toLocaleString()} Shards
              </span>
              {' · '}
              <span>{monetization.noAdsOwned ? 'Founder Ad-Free Active' : platformLabel}</span>
            </p>
          </div>
          <button
            type="button"
            data-testid="shop-close"
            onClick={onClose}
            aria-label="Close store"
            className="w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95 shrink-0"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Clean 2-Tab Segmented Switcher */}
        <div
          className="px-6 py-3 border-b shrink-0 flex items-center justify-between gap-3"
          style={{ borderColor: surfaceBorder }}
        >
          <div
            className="flex-1 grid grid-cols-2 gap-1 p-1 rounded-xl"
            style={{ backgroundColor: subtleBg }}
            role="tablist"
            aria-label="Store sections"
          >
            {(
              [
                { id: 'featured', label: 'Passes & Sets' },
                { id: 'shards', label: 'Star Shards' },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`shop-tab-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className="min-h-[38px] rounded-md font-display uppercase tracking-wider text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap px-3"
                  style={{
                    backgroundColor: active ? (isDark ? '#F2F8FB' : '#0F172A') : 'transparent',
                    color: active ? (isDark ? '#07111B' : '#FFFFFF') : muted,
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenAtelier}
            className="min-h-[40px] px-3 rounded-xl border text-xs font-bold shrink-0 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            Atelier →
          </button>
        </div>

        {/* Live Purchase / Restore Status Banner (pinned cleanly below tabs, never clipped) */}
        {statusMessage && (
          <div
            data-testid="shop-status-banner"
            className="px-6 py-2.5 border-b flex items-center gap-2.5 text-xs font-bold shrink-0"
            style={{
              backgroundColor: bgBottom,
              borderColor: surfaceBorder,
              color: successAccent,
            }}
          >
            <ShieldCheck size={15} className="shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Scrollable Storefront Body */}
        <div className="flex-1 overflow-y-auto thin-scroll px-6 py-5 flex flex-col gap-5">

          {tab === 'featured' && (
            <div className="flex flex-col gap-4">
              {featuredProducts.map((product) => {
                const owned = isStoreProductOwned(profile, product.id, dateKey);
                const busy = busyProductId === product.id;
                const isHero = product.id === 'founder_no_ads';
                return (
                  <div
                    key={product.id}
                    data-testid={`shop-product-${product.id}`}
                    className="rounded-xl border p-4 sm:p-5 flex flex-col gap-3.5"
                    style={{
                      backgroundColor: bgBottom,
                      borderColor: owned
                        ? successAccent
                        : isHero
                          ? goldAccent
                          : surfaceBorder,
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        {renderProductVisual(product)}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.12em]">
                            <span style={{ color: owned ? successAccent : product.accent }}>
                              {owned ? 'Owned' : product.valueTag ?? 'Featured'}
                            </span>
                            <span style={{ color: muted }} aria-hidden="true">
                              ·
                            </span>
                            <span style={{ color: muted }}>
                              {product.kind === 'season_pass' ? 'Seasonal' : 'One-Time'}
                            </span>
                          </div>
                          <h3 className="font-display font-extrabold text-base sm:text-lg leading-snug mt-0.5">
                            {product.title}
                          </h3>
                          <p className="text-xs mt-0.5 leading-snug" style={{ color: muted }}>
                            {product.subtitle}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Clean Unboxed Benefit List */}
                    <ul
                      className="flex flex-col gap-1.5 pt-3 border-t text-xs"
                      style={{ borderColor: surfaceBorder, color: ink }}
                    >
                      {product.highlights.map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <Check
                            size={14}
                            className="shrink-0 mt-0.5"
                            style={{ color: owned ? successAccent : product.accent }}
                          />
                          <span className="leading-snug">{line}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      {product.id === 'odyssey_premium' && owned ? (
                        <button
                          type="button"
                          onClick={onOpenOdyssey}
                          className="w-full min-h-[44px] px-4 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
                          style={{ borderColor: prismGate, color: prismGate }}
                        >
                          <Sparkles size={14} />
                          <span>Open Star Odyssey Pass</span>
                        </button>
                      ) : owned ? (
                        <div
                          data-testid={`shop-owned-${product.id}`}
                          className="w-full min-h-[42px] px-4 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5"
                          style={{ borderColor: successAccent, color: successAccent }}
                        >
                          <Check size={15} />
                          <span>Active on This Pilot Profile</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid={`shop-buy-${product.id}`}
                          disabled={Boolean(busyProductId)}
                          onClick={() => onPurchaseProduct(product.id)}
                          className="chamfer-sm w-full min-h-[44px] px-4 font-display font-extrabold uppercase tracking-wider text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 transition-transform active:scale-[0.98]"
                          style={{
                            backgroundColor: isHero ? goldAccent : orbCore,
                            color: isHero ? getContrastInk(goldAccent) : chrome.ctaInk,
                          }}
                        >
                          <span>{busy ? 'Processing…' : `Unlock · ${product.priceLabel}`}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'shards' && (
            <div className="flex flex-col gap-4">
              {/* Opt-In Rewarded Ad Daily Supply Drop */}
              <div
                data-testid="shop-rewarded-drop"
                className="rounded-2xl border p-4 flex items-center justify-between gap-4"
                style={{
                  backgroundColor: bgBottom,
                  borderColor: dropsRemaining > 0 ? prismGate : surfaceBorder,
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.12em]">
                    <span style={{ color: prismGate }}>
                      {monetization.noAdsOwned ? 'Founder Daily Perk' : 'Opt-In Reward'}
                    </span>
                    <span style={{ color: muted }} aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono-num" style={{ color: muted }}>
                      {dropsRemaining}/3 Left Today
                    </span>
                  </div>
                  <h3 className="font-display font-extrabold text-base mt-0.5">
                    {shardDropDef.title}
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: muted }}>
                    {monetization.noAdsOwned
                      ? 'Claim +120 Star Shards instantly with your Founder Ad-Free Pass.'
                      : 'Watch a short optional video to collect +120 Star Shards.'}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid="shop-claim-rewarded-drop"
                  disabled={dropsRemaining <= 0}
                  onClick={onClaimRewardedShardDrop}
                  className="chamfer-sm min-h-[42px] px-3.5 font-display font-extrabold text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-transform active:scale-95 whitespace-nowrap"
                  style={{
                    backgroundColor: dropsRemaining > 0 ? prismGate : subtleBg,
                    color: dropsRemaining > 0 ? getContrastInk(prismGate) : muted,
                  }}
                >
                  {monetization.noAdsOwned ? <Gem size={14} /> : <Play size={13} fill="currentColor" />}
                  <span>
                    {dropsRemaining <= 0
                      ? 'Claimed'
                      : monetization.noAdsOwned
                        ? 'Claim +120'
                        : 'Watch · +120'}
                  </span>
                </button>
              </div>

              {/* 4 Curated Star Shard Packs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {shardProducts.map((pack) => {
                  const busy = busyProductId === pack.id;
                  const highlighted = pack.id === 'shards_crate';
                  return (
                    <div
                      key={pack.id}
                      data-testid={`shop-product-${pack.id}`}
                      className="rounded-2xl border p-4 flex flex-col justify-between gap-3.5"
                      style={{
                        backgroundColor: bgBottom,
                        borderColor: highlighted ? sweetSpot : surfaceBorder,
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-[0.12em]">
                          <span style={{ color: pack.valueTag ? pack.accent : muted }}>
                            {pack.valueTag ?? 'Standard'}
                          </span>
                          <Gem size={14} style={{ color: shard }} />
                        </div>
                        <div className="font-display font-extrabold text-2xl tabular-nums mt-1.5">
                          {(pack.grants.shards ?? 0).toLocaleString()}
                          <span className="text-xs font-bold ml-1.5" style={{ color: muted }}>
                            Shards
                          </span>
                        </div>
                        <p className="text-xs font-semibold mt-0.5" style={{ color: muted }}>
                          {pack.title}
                        </p>
                      </div>

                      <button
                        type="button"
                        data-testid={`shop-buy-${pack.id}`}
                        disabled={Boolean(busyProductId)}
                        onClick={() => onPurchaseProduct(pack.id)}
                        className="chamfer-sm w-full min-h-[42px] px-4 font-display font-extrabold text-sm cursor-pointer disabled:opacity-55 transition-transform active:scale-[0.98]"
                        style={{
                          backgroundColor: highlighted
                            ? goldAccent
                            : isDark
                              ? '#F2F8FB'
                              : '#0F172A',
                          color: highlighted
                            ? getContrastInk(goldAccent)
                            : isDark
                              ? '#07111B'
                              : '#FFFFFF',
                        }}
                      >
                        {busy ? 'Processing…' : pack.priceLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* App Store & Google Play Compliance Footer (Restore Purchases + Receipts) */}
          <div
            className="pt-4 border-t flex flex-col gap-3"
            style={{ borderColor: surfaceBorder }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="shop-restore-btn"
                  disabled={restoring}
                  onClick={onRestorePurchases}
                  className="min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-transform active:scale-95 whitespace-nowrap"
                  style={{ borderColor: surfaceBorder, color: ink }}
                >
                  <RotateCcw size={13} />
                  <span>{restoring ? 'Restoring…' : 'Restore Purchases'}</span>
                </button>

                {monetization.purchaseHistory.length > 0 && (
                  <button
                    type="button"
                    data-testid="shop-receipts-toggle"
                    onClick={() => setShowReceipts((prev) => !prev)}
                    className="min-h-[40px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                    style={{ borderColor: surfaceBorder, color: muted }}
                  >
                    <History size={13} />
                    <span>Receipts ({monetization.purchaseHistory.length})</span>
                  </button>
                )}
              </div>

              <span className="text-[11px] font-semibold" style={{ color: muted }}>
                {platform === 'web_preview'
                  ? 'Web Sandbox · StoreKit 2 & Play Ready'
                  : `Billed via ${platformLabel}`}
              </span>
            </div>

            {showReceipts && monetization.purchaseHistory.length > 0 && (
              <div
                data-testid="shop-receipts-list"
                className="divide-y border-y text-xs"
                style={{ borderColor: surfaceBorder }}
              >
                {monetization.purchaseHistory.slice(0, 6).map((r, idx) => (
                  <div
                    key={`${r.sku}-${idx}`}
                    className="py-2 flex items-center justify-between gap-2 tabular-nums"
                    style={{ borderColor: surfaceBorder }}
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{r.title}</p>
                      <p className="text-[10.5px] font-mono-num truncate" style={{ color: muted }}>
                        {r.sku}
                      </p>
                    </div>
                    <span className="font-mono-num font-bold shrink-0">{r.priceLabel}</span>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] leading-relaxed" style={{ color: muted }}>
              All purchases are optional—every skill perk, mission, and core progression tier can
              be earned through play. Non-consumable packs restore automatically across your{' '}
              {platform === 'ios' ? 'Apple ID' : platform === 'android' ? 'Google Play' : 'Apple & Google Play'}{' '}
              account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
