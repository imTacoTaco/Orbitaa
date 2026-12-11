import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Eye,
  Gem,
  Gift,
  Globe,
  Layers,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { getBundlePricing, PlayerProfile } from '../game/rules';
import {
  ATELIER_PASS_COST,
  ATELIER_WELCOME_GRANT,
  BACKGROUND_WORLDS,
  BackgroundWorldId,
  COSMETIC_BUNDLES,
  CosmeticBundle,
  CosmeticRarity,
  GAME_SKINS,
  GameSkin,
  getBackgroundWorldById,
  getSkinById,
  getTrailById,
  RARITY_META,
  TRAIL_STYLES,
  TrailStyleId,
} from '../game/skins';
import { OrbPreviewGraphic } from './OrbPreviewGraphic';

interface SkinsDrawerProps {
  profile: PlayerProfile;
  activeSkin: GameSkin;
  previewSkinId: string | null;
  previewTrailId: TrailStyleId | null;
  previewBackgroundId: BackgroundWorldId | null;
  onPreviewSkin: (skinId: string | null) => void;
  onPreviewTrail: (trailId: TrailStyleId | null) => void;
  onPreviewBackground: (bgId: BackgroundWorldId | null) => void;
  onPreviewBundle: (bundle: CosmeticBundle | null) => void;
  onSelectOrUnlock: (skinId: string) => void;
  onActivateTrial: (skinId: string) => void;
  onSelectOrUnlockTrail: (trailId: TrailStyleId) => void;
  onSelectOrUnlockBackground: (bgId: BackgroundWorldId) => void;
  onSelectOrUnlockBundle: (bundleId: string) => void;
  onClaimAtelierGrant: () => void;
  onUnlockAtelierPass: () => void;
  onClose: () => void;
}

type StudioTab = 'sets' | 'themes' | 'trails' | 'worlds' | 'pass';
type QuickFilter = 'all' | 'new' | 'ready' | 'owned';

const AURA_LABELS: Record<GameSkin['auraStyle'], string> = {
  none: 'Classic Gimbal',
  satellites: 'Orbiting Satellites',
  crownRing: 'Sovereign Crown Halo',
  prismHalo: 'Faceted Prism Halo',
  solarCorona: 'Solar Corona Fins',
  bubbles: 'Floating Soap Bubbles',
  sprinkles: 'Zero-G Sprinkles',
  diamondHands: 'Diamond Crystals',
  alertPing: 'Alert Ping Aura',
};

const MATERIAL_FINISH_LABELS: Record<GameSkin['materialFinish'], string> = {
  porcelain: 'Porcelain',
  brushedMetal: 'Brushed Metal',
  anodized: 'Anodized Alloy',
  crystal: 'Cut Crystal',
  obsidianGold: 'Obsidian Gold',
  iridescent: 'Iridescent Pearl',
  velvetMatte: 'Velvet Matte',
};

export const SkinsDrawer: React.FC<SkinsDrawerProps> = ({
  profile,
  activeSkin,
  previewSkinId,
  previewTrailId,
  previewBackgroundId,
  onPreviewSkin,
  onPreviewTrail,
  onPreviewBackground,
  onPreviewBundle,
  onSelectOrUnlock,
  onActivateTrial,
  onSelectOrUnlockTrail,
  onSelectOrUnlockBackground,
  onSelectOrUnlockBundle,
  onClaimAtelierGrant,
  onUnlockAtelierPass,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('sets');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');

  const isDark = activeSkin.isDark;
  const pal = activeSkin.palette;

  const panelBg = isDark ? '#0B0F1A' : '#FCFAF6';
  const cardBg = isDark ? '#121827' : '#FFFFFF';
  const subtleBg = isDark ? '#171F33' : '#F4F0E9';
  const borderCol = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(24,24,27,0.09)';
  const strongBorder = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(24,24,27,0.16)';
  const mutedText = isDark ? '#94A3B8' : '#64748B';
  const goldAccent = isDark ? '#F59E0B' : '#B45309';
  const unlockAccent = isDark ? '#34D399' : '#059669';
  const unlockSurface = isDark ? 'rgba(16, 185, 129, 0.11)' : 'rgba(16, 185, 129, 0.07)';
  const unlockBorder = isDark ? 'rgba(52, 211, 153, 0.44)' : 'rgba(5, 150, 105, 0.36)';
  const newAccent = isDark ? '#38BDF8' : '#0284C7';
  const newSurface = isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.10)';

  const inspectedSkin = activeSkin;
  const inspectedTrail = useMemo(
    () => getTrailById(previewTrailId ?? profile.equippedTrailId),
    [previewTrailId, profile.equippedTrailId]
  );
  const inspectedWorld = useMemo(
    () => getBackgroundWorldById(previewBackgroundId ?? profile.equippedBackgroundId),
    [previewBackgroundId, profile.equippedBackgroundId]
  );

  const hasLivePreview =
    previewSkinId !== null || previewTrailId !== null || previewBackgroundId !== null;

  const rarityColor = (rarity: CosmeticRarity) =>
    isDark ? RARITY_META[rarity].accentDark : RARITY_META[rarity].accentLight;

  // Compute unlockable & new counts per tab so players immediately see what's ready
  const tabCounts = useMemo(() => {
    const setsReady = COSMETIC_BUNDLES.filter((b) => {
      const pricing = getBundlePricing(profile, b);
      return !pricing.allOwned && profile.shards >= pricing.bundleCost;
    }).length;
    const skinsReady = GAME_SKINS.filter(
      (s) => !profile.unlockedSkins.includes(s.id) && profile.shards >= s.cost
    ).length;
    const trailsReady = TRAIL_STYLES.filter(
      (t) => !profile.unlockedTrails.includes(t.id) && profile.shards >= t.cost
    ).length;
    const worldsReady = BACKGROUND_WORLDS.filter(
      (w) => !profile.unlockedBackgrounds.includes(w.id) && profile.shards >= w.cost
    ).length;
    const passReady =
      !profile.claimedAtelierGrant ||
      (!profile.atelierPassActive && profile.shards >= ATELIER_PASS_COST)
        ? 1
        : 0;
    return {
      sets: setsReady,
      themes: skinsReady,
      trails: trailsReady,
      worlds: worldsReady,
      pass: passReady,
      total: skinsReady + trailsReady + worldsReady,
    };
  }, [profile]);

  const filteredBundles = useMemo(() => {
    return COSMETIC_BUNDLES.filter((b) => {
      const pricing = getBundlePricing(profile, b);
      if (quickFilter === 'new') return Boolean(b.isNew);
      if (quickFilter === 'ready') return !pricing.allOwned && profile.shards >= pricing.bundleCost;
      if (quickFilter === 'owned') return pricing.allOwned;
      return true;
    }).sort((a, b) => {
      const aPrice = getBundlePricing(profile, a);
      const bPrice = getBundlePricing(profile, b);
      const aReady = !aPrice.allOwned && profile.shards >= aPrice.bundleCost ? 1 : 0;
      const bReady = !bPrice.allOwned && profile.shards >= bPrice.bundleCost ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      const aNew = a.isNew ? 1 : 0;
      const bNew = b.isNew ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;
      return 0;
    });
  }, [profile, quickFilter]);

  const filteredSkins = useMemo(() => {
    return GAME_SKINS.filter((skin) => {
      const owned = profile.unlockedSkins.includes(skin.id);
      if (quickFilter === 'new') return Boolean(skin.isNew);
      if (quickFilter === 'ready') return !owned && profile.shards >= skin.cost;
      if (quickFilter === 'owned') return owned;
      return true;
    }).sort((a, b) => {
      const aOwned = profile.unlockedSkins.includes(a.id);
      const bOwned = profile.unlockedSkins.includes(b.id);
      const aReady = !aOwned && profile.shards >= a.cost ? 1 : 0;
      const bReady = !bOwned && profile.shards >= b.cost ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      const aNew = a.isNew ? 1 : 0;
      const bNew = b.isNew ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;
      return a.cost - b.cost;
    });
  }, [profile, quickFilter]);

  const filteredTrails = useMemo(() => {
    return TRAIL_STYLES.filter((trail) => {
      const owned = profile.unlockedTrails.includes(trail.id);
      if (quickFilter === 'new') return Boolean(trail.isNew);
      if (quickFilter === 'ready') return !owned && profile.shards >= trail.cost;
      if (quickFilter === 'owned') return owned;
      return true;
    }).sort((a, b) => {
      const aOwned = profile.unlockedTrails.includes(a.id);
      const bOwned = profile.unlockedTrails.includes(b.id);
      const aReady = !aOwned && profile.shards >= a.cost ? 1 : 0;
      const bReady = !bOwned && profile.shards >= b.cost ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      const aNew = a.isNew ? 1 : 0;
      const bNew = b.isNew ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;
      return a.cost - b.cost;
    });
  }, [profile, quickFilter]);

  const filteredWorlds = useMemo(() => {
    return BACKGROUND_WORLDS.filter((world) => {
      const owned = profile.unlockedBackgrounds.includes(world.id);
      if (quickFilter === 'new') return Boolean(world.isNew);
      if (quickFilter === 'ready') return !owned && profile.shards >= world.cost;
      if (quickFilter === 'owned') return owned;
      return true;
    }).sort((a, b) => {
      const aOwned = profile.unlockedBackgrounds.includes(a.id);
      const bOwned = profile.unlockedBackgrounds.includes(b.id);
      const aReady = !aOwned && profile.shards >= a.cost ? 1 : 0;
      const bReady = !bOwned && profile.shards >= b.cost ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      const aNew = a.isNew ? 1 : 0;
      const bNew = b.isNew ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;
      return a.cost - b.cost;
    });
  }, [profile, quickFilter]);

  const totalCollectionCount =
    GAME_SKINS.length + TRAIL_STYLES.length + BACKGROUND_WORLDS.length;
  const ownedCollectionCount =
    profile.unlockedSkins.length +
    profile.unlockedTrails.length +
    profile.unlockedBackgrounds.length;

  const resetAllPreviews = () => {
    onPreviewSkin(null);
    onPreviewTrail(null);
    onPreviewBackground(null);
  };

  const inspectedSkinOwned = profile.unlockedSkins.includes(inspectedSkin.id);
  const inspectedSkinTrial = profile.perks.trialSkinId === inspectedSkin.id;

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-none flex flex-col lg:flex-row lg:items-stretch lg:justify-between"
      role="dialog"
      aria-modal="true"
      aria-label="ORBITA Atelier cosmetic boutique"
    >
      {/* OPEN LIVE 3D SHOWCASE STAGE (Desktop Left / Mobile Top) */}
      <div className="relative flex-1 min-h-[30vh] lg:min-h-0 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
        {/* Top-left serene showcase caption (Desktop) */}
        <div className="hidden lg:flex items-center justify-between max-w-md pointer-events-auto">
          <div
            className="px-4 py-3 rounded-2xl border shadow-lg"
            style={{
              backgroundColor: isDark ? 'rgba(11,15,26,0.92)' : 'rgba(252,250,246,0.94)',
              borderColor: borderCol,
              color: pal.ink,
            }}
          >
            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em]">
              <span style={{ color: rarityColor(inspectedSkin.rarity) }}>
                {RARITY_META[inspectedSkin.rarity].label}
              </span>
              {inspectedSkin.isNew && (
                <span
                  className="px-1.5 py-0.5 rounded text-[9px]"
                  style={{ backgroundColor: newSurface, color: newAccent }}
                >
                  NEW
                </span>
              )}
              {hasLivePreview && (
                <span style={{ color: goldAccent }}>· LIVE 3D PREVIEW</span>
              )}
            </div>
            <div className="mt-0.5 font-display text-lg font-extrabold tracking-tight">
              {inspectedSkin.name}
            </div>
            <div className="text-xs font-medium mt-0.5" style={{ color: mutedText }}>
              {inspectedSkin.tagline}
            </div>
          </div>
        </div>

        {/* Bottom-left Live 3D Stage Loadout Inspector (Desktop) */}
        <div className="hidden lg:flex flex-col gap-2.5 max-w-md pointer-events-auto">
          <div
            className="rounded-2xl border p-4 shadow-xl"
            style={{
              backgroundColor: isDark ? 'rgba(11,15,26,0.94)' : 'rgba(252,250,246,0.95)',
              borderColor: borderCol,
              color: pal.ink,
            }}
          >
            <div className="grid grid-cols-3 gap-3 text-left">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: mutedText }}>
                  Finish
                </div>
                <div className="text-xs font-bold mt-0.5 truncate">
                  {MATERIAL_FINISH_LABELS[inspectedSkin.materialFinish]}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: mutedText }}>
                  Trail
                </div>
                <div className="text-xs font-bold mt-0.5 truncate">{inspectedTrail.name}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: mutedText }}>
                  World
                </div>
                <div className="text-xs font-bold mt-0.5 truncate">{inspectedWorld.name}</div>
              </div>
            </div>

            <div
              className="mt-3 pt-2.5 border-t flex items-center justify-between gap-2"
              style={{ borderColor: borderCol }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: mutedText }}>
                <Sparkles size={13} style={{ color: rarityColor(inspectedSkin.rarity) }} />
                <span>{AURA_LABELS[inspectedSkin.auraStyle]}</span>
              </div>
              <div className="flex items-center gap-2">
                {hasLivePreview && (
                  <button
                    type="button"
                    onClick={resetAllPreviews}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors hover:opacity-90 cursor-pointer"
                    style={{
                      backgroundColor: subtleBg,
                      borderColor: borderCol,
                      color: pal.ink,
                    }}
                  >
                    <RotateCcw size={12} />
                    Reset
                  </button>
                )}
                {!inspectedSkinOwned && !inspectedSkinTrial && (
                  <button
                    type="button"
                    onClick={() => onActivateTrial(inspectedSkin.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-transform active:scale-95 cursor-pointer"
                    style={{
                      backgroundColor: pal.sweetSpot,
                      color: '#0B0F1A',
                    }}
                  >
                    <Eye size={12} />
                    Try 1 Run Free
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT-DOCKED GALLERY ATELIER PANEL (Desktop) / BOTTOM SHEET (Mobile) */}
      <aside
        data-testid="skins-drawer"
        className="pointer-events-auto relative z-10 isolate w-full lg:w-[540px] xl:w-[580px] h-[68vh] lg:h-full flex flex-col rounded-t-3xl lg:rounded-none border-t lg:border-t-0 lg:border-l shadow-2xl overflow-hidden"
        style={{
          backgroundColor: panelBg,
          borderColor: strongBorder,
          color: pal.ink,
          transform: 'translateZ(0)',
        }}
      >
        {/* Clean Gallery Header */}
        <div
          className="px-5 pt-4 pb-3.5 border-b shrink-0"
          style={{ borderColor: borderCol, backgroundColor: panelBg }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                  ORBITA Atelier
                </h2>
                {tabCounts.total > 0 && (
                  <span
                    data-testid="atelier-unlockable-banner"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                    style={{
                      backgroundColor: unlockSurface,
                      color: unlockAccent,
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: unlockAccent }}
                    />
                    {tabCounts.total} Ready
                  </span>
                )}
              </div>
              <p className="text-xs font-medium mt-0.5 truncate" style={{ color: mutedText }}>
                {ownedCollectionCount}/{totalCollectionCount} collected · tap any item to preview in 3D
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold font-mono-num"
                style={{
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                  color: pal.ink,
                }}
              >
                <Gem size={14} style={{ color: pal.shard }} />
                <span data-testid="atelier-shards">{profile.shards}</span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Atelier"
                className="w-10 h-10 rounded-xl border flex items-center justify-center transition-colors hover:opacity-85 active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                  color: pal.ink,
                }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Mobile compact live-preview bar */}
          <div
            className="flex lg:hidden items-center justify-between gap-2 mt-2.5 pt-2 border-t text-[11px]"
            style={{ borderColor: borderCol }}
          >
            <div className="truncate">
              <span className="font-bold">{inspectedSkin.name}</span>
              <span style={{ color: mutedText }}>
                {' '}· {inspectedTrail.name} · {inspectedWorld.name}
              </span>
            </div>
            {hasLivePreview && (
              <button
                type="button"
                onClick={resetAllPreviews}
                className="shrink-0 font-bold underline underline-offset-2 cursor-pointer"
                style={{ color: goldAccent }}
              >
                Reset
              </button>
            )}
          </div>

          {/* 5-Slot Navigation Tabs with Live Unlockable Count Dots */}
          <div
            className="grid grid-cols-5 gap-1 p-1 rounded-xl mt-3 border"
            style={{ backgroundColor: subtleBg, borderColor: borderCol }}
            role="tablist"
            aria-label="Atelier collections"
          >
            {(
              [
                { id: 'sets', label: 'Sets', icon: Layers, count: tabCounts.sets },
                { id: 'themes', label: 'Orbs', icon: Sparkles, count: tabCounts.themes },
                { id: 'trails', label: 'Trails', icon: Wind, count: tabCounts.trails },
                { id: 'worlds', label: 'Worlds', icon: Globe, count: tabCounts.worlds },
                { id: 'pass', label: 'Pass', icon: Crown, count: tabCounts.pass },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`atelier-tab-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className="relative flex items-center justify-center gap-1 py-2 px-1 rounded-lg text-xs font-bold transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? cardBg : 'transparent',
                    color: active ? pal.ink : mutedText,
                    boxShadow: active ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  <Icon
                    size={13}
                    style={{
                      color:
                        item.id === 'pass'
                          ? goldAccent
                          : active
                            ? pal.orbCore
                            : mutedText,
                    }}
                  />
                  <span>{item.label}</span>
                  {item.count > 0 && (
                    <span
                      className="text-[9px] font-extrabold font-mono-num px-1 rounded-full leading-tight"
                      style={{
                        backgroundColor: item.id === 'pass' ? `${goldAccent}22` : unlockSurface,
                        color: item.id === 'pass' ? goldAccent : unlockAccent,
                      }}
                    >
                      {item.id === 'pass' ? '+' : item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Smooth 4-Chip Gallery Filter (All / New / Ready to Unlock / Owned) */}
          {tab !== 'pass' && (
            <div className="flex items-center gap-1.5 mt-2.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'new', label: 'New Drops' },
                  { id: 'ready', label: 'Can Unlock' },
                  { id: 'owned', label: 'Owned' },
                ] as const
              ).map((f) => {
                const active = quickFilter === f.id;
                const isReadyChip = f.id === 'ready';
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`atelier-filter-${f.id}`}
                    onClick={() => setQuickFilter(f.id)}
                    className="px-3 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: active
                        ? isReadyChip
                          ? unlockAccent
                          : isDark
                            ? '#F8FAFC'
                            : '#18181B'
                        : 'transparent',
                      borderColor: active
                        ? 'transparent'
                        : isReadyChip && tabCounts.total > 0
                          ? unlockBorder
                          : borderCol,
                      color: active
                        ? isReadyChip
                          ? '#FFFFFF'
                          : isDark
                            ? '#0B0F1A'
                            : '#FFFFFF'
                        : isReadyChip && tabCounts.total > 0
                          ? unlockAccent
                          : mutedText,
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Spacious Scrollable Gallery */}
        <div
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
          style={{ backgroundColor: panelBg }}
        >
          {/* One-time Welcome Grant Banner if unclaimed (only on Sets & Pass) */}
          {!profile.claimedAtelierGrant && tab === 'sets' && (
            <div
              className="rounded-2xl border p-4 flex items-center justify-between gap-3"
              style={{
                backgroundColor: isDark ? '#1A1610' : '#FEF9EE',
                borderColor: isDark ? 'rgba(245,158,11,0.35)' : 'rgba(180,83,9,0.28)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : 'rgba(217,119,6,0.14)',
                    color: goldAccent,
                  }}
                >
                  <Gift size={17} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold" style={{ color: goldAccent }}>
                    Founder&apos;s Welcome Gift
                  </div>
                  <div className="text-xs font-semibold truncate" style={{ color: mutedText }}>
                    +{ATELIER_WELCOME_GRANT} free Shards toward your first set
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="claim-atelier-grant-btn"
                onClick={onClaimAtelierGrant}
                className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-transform active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: isDark ? '#F59E0B' : '#18181B',
                  color: isDark ? '#0B0F1A' : '#FFFFFF',
                }}
              >
                Claim +{ATELIER_WELCOME_GRANT}
              </button>
            </div>
          )}

          {/* TAB 1: CURATED 3-PIECE SETS — Clean, Spacious & Breathable */}
          {tab === 'sets' && (
            <div className="space-y-3">
              {filteredBundles.length === 0 ? (
                <p className="text-xs text-center py-10" style={{ color: mutedText }}>
                  No sets match this filter yet.
                </p>
              ) : (
                filteredBundles.map((bundle) => {
                  const bundleSkin = getSkinById(bundle.skinId);
                  const bundleTrail = getTrailById(bundle.trailId);
                  const bundleWorld = getBackgroundWorldById(bundle.worldId);
                  const pricing = getBundlePricing(profile, bundle);
                  const isPreviewingBundle =
                    previewSkinId === bundle.skinId &&
                    previewTrailId === bundle.trailId &&
                    previewBackgroundId === bundle.worldId;
                  const isFullyEquipped =
                    pricing.allOwned &&
                    profile.equippedSkinId === bundle.skinId &&
                    profile.equippedTrailId === bundle.trailId &&
                    profile.equippedBackgroundId === bundle.worldId;
                  const canUnlockNow = !pricing.allOwned && profile.shards >= pricing.bundleCost;
                  const rColor = rarityColor(bundle.rarity);

                  return (
                    <div
                      key={bundle.id}
                      data-testid={`bundle-card-${bundle.id}`}
                      onClick={() => onPreviewBundle(isPreviewingBundle ? null : bundle)}
                      className="rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                      style={{
                        backgroundColor: canUnlockNow ? unlockSurface : cardBg,
                        borderColor: isPreviewingBundle
                          ? rColor
                          : canUnlockNow
                            ? unlockBorder
                            : isFullyEquipped
                              ? pal.sweetSpot
                              : borderCol,
                        boxShadow: isPreviewingBundle ? `0 0 0 1px ${rColor}` : 'none',
                      }}
                    >
                      <div className="flex items-center gap-3.5">
                        <OrbPreviewGraphic skin={bundleSkin} size={56} className="shrink-0" />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-base font-extrabold tracking-tight truncate">
                              {bundle.name}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {bundle.isNew && (
                                <span
                                  className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider"
                                  style={{ backgroundColor: newSurface, color: newAccent }}
                                >
                                  NEW
                                </span>
                              )}
                              {canUnlockNow && (
                                <span
                                  className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider"
                                  style={{ backgroundColor: unlockSurface, color: unlockAccent }}
                                >
                                  Ready
                                </span>
                              )}
                              {!pricing.allOwned && !canUnlockNow && (
                                <span
                                  className="text-[10px] font-extrabold font-mono-num"
                                  style={{ color: goldAccent }}
                                >
                                  -{pricing.savingsPct}%
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Single serene line listing all 3 matched pieces */}
                          <p className="text-xs truncate mt-0.5" style={{ color: mutedText }}>
                            {bundleSkin.name} · {bundleTrail.name} · {bundleWorld.name}
                          </p>

                          <div className="mt-2.5 flex items-center gap-2">
                            <button
                              type="button"
                              data-testid={`preview-bundle-${bundle.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onPreviewBundle(isPreviewingBundle ? null : bundle);
                              }}
                              className="px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-colors hover:opacity-85 cursor-pointer"
                              style={{
                                backgroundColor: isPreviewingBundle ? subtleBg : 'transparent',
                                borderColor: isPreviewingBundle ? rColor : borderCol,
                                color: pal.ink,
                              }}
                            >
                              {isPreviewingBundle ? 'Previewing' : 'Preview'}
                            </button>

                            <button
                              type="button"
                              data-testid={`unlock-bundle-${bundle.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectOrUnlockBundle(bundle.id);
                              }}
                              disabled={!pricing.allOwned && !canUnlockNow}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-extrabold transition-transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                              style={{
                                backgroundColor: isFullyEquipped
                                  ? subtleBg
                                  : canUnlockNow
                                    ? unlockAccent
                                    : pricing.allOwned
                                      ? isDark
                                        ? '#F8FAFC'
                                        : '#18181B'
                                      : subtleBg,
                                color: isFullyEquipped
                                  ? pal.ink
                                  : canUnlockNow
                                    ? '#FFFFFF'
                                    : pricing.allOwned
                                      ? isDark
                                        ? '#0B0F1A'
                                        : '#FFFFFF'
                                      : mutedText,
                              }}
                            >
                              {isFullyEquipped ? (
                                <>
                                  <Check size={13} />
                                  Equipped
                                </>
                              ) : pricing.allOwned ? (
                                'Equip Set'
                              ) : (
                                <>
                                  {canUnlockNow ? <Gem size={12} /> : <Lock size={11} />}
                                  <span className="font-mono-num">{pricing.bundleCost}</span>
                                  {pricing.remainingOriginalCost > pricing.bundleCost && (
                                    <span className="line-through opacity-60 font-mono-num text-[10px]">
                                      {pricing.remainingOriginalCost}
                                    </span>
                                  )}
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: ORBS — Airy, Minimalist 2-Column Gallery */}
          {tab === 'themes' && (
            <>
              {filteredSkins.length === 0 ? (
                <p className="text-xs text-center py-10" style={{ color: mutedText }}>
                  No orbs match this filter yet.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {filteredSkins.map((skin) => {
                    const owned = profile.unlockedSkins.includes(skin.id);
                    const equipped = profile.equippedSkinId === skin.id;
                    const onTrial = profile.perks.trialSkinId === skin.id;
                    const isPreviewing = previewSkinId === skin.id;
                    const canUnlockNow = !owned && profile.shards >= skin.cost;
                    const rColor = rarityColor(skin.rarity);

                    return (
                      <div
                        key={skin.id}
                        data-testid={`skin-card-${skin.id}`}
                        onMouseEnter={() => onPreviewSkin(skin.id)}
                        onClick={() => onPreviewSkin(skin.id)}
                        className="relative rounded-2xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between gap-3"
                        style={{
                          backgroundColor: canUnlockNow ? unlockSurface : cardBg,
                          borderColor: isPreviewing
                            ? rColor
                            : canUnlockNow
                              ? unlockBorder
                              : equipped
                                ? pal.sweetSpot
                                : borderCol,
                          boxShadow: isPreviewing ? `0 0 0 1px ${rColor}` : 'none',
                        }}
                      >
                        {/* Top clean corner indicator: NEW or READY */}
                        {(skin.isNew || canUnlockNow) && (
                          <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                            {skin.isNew && (
                              <span
                                className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider"
                                style={{ backgroundColor: newSurface, color: newAccent }}
                              >
                                NEW
                              </span>
                            )}
                            {canUnlockNow && (
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: unlockAccent }}
                                title="Enough Shards to unlock now"
                              />
                            )}
                          </div>
                        )}

                        <div className="flex flex-col items-center text-center pt-1">
                          <OrbPreviewGraphic skin={skin} size={58} />
                          <div className="font-display text-sm font-extrabold tracking-tight mt-2.5 truncate w-full">
                            {skin.name}
                          </div>
                          <div
                            className="text-[10px] font-bold uppercase tracking-[0.14em] mt-0.5"
                            style={{ color: canUnlockNow ? unlockAccent : rColor }}
                          >
                            {canUnlockNow ? 'Ready to Unlock' : RARITY_META[skin.rarity].label}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectOrUnlock(skin.id);
                            }}
                            disabled={!owned && !canUnlockNow}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-extrabold transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            style={{
                              backgroundColor: equipped
                                ? subtleBg
                                : canUnlockNow
                                  ? unlockAccent
                                  : owned
                                    ? isDark
                                      ? '#F8FAFC'
                                      : '#18181B'
                                    : subtleBg,
                              color: equipped
                                ? pal.ink
                                : canUnlockNow
                                  ? '#FFFFFF'
                                  : owned
                                    ? isDark
                                      ? '#0B0F1A'
                                      : '#FFFFFF'
                                    : mutedText,
                            }}
                          >
                            {equipped ? (
                              <>
                                <Check size={13} />
                                Equipped
                              </>
                            ) : onTrial ? (
                              'Trial On'
                            ) : owned ? (
                              'Equip'
                            ) : (
                              <>
                                {canUnlockNow ? <Gem size={12} /> : <Lock size={11} />}
                                <span className="font-mono-num">{skin.cost}</span>
                              </>
                            )}
                          </button>

                          {!owned && !onTrial && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onActivateTrial(skin.id);
                              }}
                              title="Test fly this orb for 1 free run"
                              className="px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors hover:opacity-85 cursor-pointer"
                              style={{
                                backgroundColor: 'transparent',
                                borderColor: borderCol,
                                color: mutedText,
                              }}
                            >
                              Try
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 3: 3D TRAILS — Smooth Color-Ribbon Cards */}
          {tab === 'trails' && (
            <>
              {filteredTrails.length === 0 ? (
                <p className="text-xs text-center py-10" style={{ color: mutedText }}>
                  No trails match this filter yet.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {filteredTrails.map((trail) => {
                    const owned = profile.unlockedTrails.includes(trail.id);
                    const equipped = profile.equippedTrailId === trail.id;
                    const isPreviewing = previewTrailId === trail.id;
                    const canUnlockNow = !owned && profile.shards >= trail.cost;
                    const rColor = rarityColor(trail.rarity);

                    return (
                      <div
                        key={trail.id}
                        data-testid={`trail-card-${trail.id}`}
                        onMouseEnter={() => onPreviewTrail(trail.id)}
                        onClick={() => onPreviewTrail(trail.id)}
                        className="relative rounded-2xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between gap-3"
                        style={{
                          backgroundColor: canUnlockNow ? unlockSurface : cardBg,
                          borderColor: isPreviewing
                            ? rColor
                            : canUnlockNow
                              ? unlockBorder
                              : equipped
                                ? pal.sweetSpot
                                : borderCol,
                          boxShadow: isPreviewing ? `0 0 0 1px ${rColor}` : 'none',
                        }}
                      >
                        <div>
                          {/* Smooth Live Gradient Stream Swatch */}
                          <div
                            className="h-9 rounded-xl border relative overflow-hidden flex items-center justify-end px-2.5"
                            style={{
                              background: `linear-gradient(90deg, ${trail.previewColors[0]}22 0%, ${trail.previewColors[0]} 35%, ${trail.previewColors[1]} 70%, ${trail.previewColors[2]} 100%)`,
                              borderColor: borderCol,
                            }}
                          >
                            {trail.isNew && (
                              <span
                                className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider"
                                style={{
                                  backgroundColor: isDark
                                    ? 'rgba(11,15,26,0.86)'
                                    : 'rgba(255,255,255,0.92)',
                                  color: newAccent,
                                }}
                              >
                                NEW
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1.5 mt-2.5">
                            <span className="font-display text-sm font-extrabold truncate">
                              {trail.name}
                            </span>
                            {canUnlockNow && (
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: unlockAccent }}
                                title="Ready to unlock"
                              />
                            )}
                          </div>
                          <p
                            className="text-[11px] leading-snug mt-0.5 line-clamp-1"
                            style={{ color: canUnlockNow ? unlockAccent : mutedText }}
                          >
                            {canUnlockNow ? 'Ready to unlock now' : trail.tagline}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectOrUnlockTrail(trail.id);
                          }}
                          disabled={!owned && !canUnlockNow}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          style={{
                            backgroundColor: equipped
                              ? subtleBg
                              : canUnlockNow
                                ? unlockAccent
                                : owned
                                  ? isDark
                                    ? '#F8FAFC'
                                    : '#18181B'
                                  : subtleBg,
                            color: equipped
                              ? pal.ink
                              : canUnlockNow
                                ? '#FFFFFF'
                                : owned
                                  ? isDark
                                    ? '#0B0F1A'
                                    : '#FFFFFF'
                                  : mutedText,
                          }}
                        >
                          {equipped ? (
                            <>
                              <Check size={13} />
                              Equipped
                            </>
                          ) : owned ? (
                            'Equip'
                          ) : (
                            <>
                              {canUnlockNow ? <Gem size={12} /> : <Lock size={11} />}
                              <span className="font-mono-num">{trail.cost}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 4: 3D WORLDS — Clean Scenic Horizon Cards */}
          {tab === 'worlds' && (
            <>
              {filteredWorlds.length === 0 ? (
                <p className="text-xs text-center py-10" style={{ color: mutedText }}>
                  No worlds match this filter yet.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {filteredWorlds.map((world) => {
                    const owned = profile.unlockedBackgrounds.includes(world.id);
                    const equipped = profile.equippedBackgroundId === world.id;
                    const isPreviewing = previewBackgroundId === world.id;
                    const canUnlockNow = !owned && profile.shards >= world.cost;
                    const rColor = rarityColor(world.rarity);

                    return (
                      <div
                        key={world.id}
                        data-testid={`world-card-${world.id}`}
                        onMouseEnter={() => onPreviewBackground(world.id)}
                        onClick={() => onPreviewBackground(world.id)}
                        className="relative rounded-2xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between gap-3"
                        style={{
                          backgroundColor: canUnlockNow ? unlockSurface : cardBg,
                          borderColor: isPreviewing
                            ? rColor
                            : canUnlockNow
                              ? unlockBorder
                              : equipped
                                ? pal.sweetSpot
                                : borderCol,
                          boxShadow: isPreviewing ? `0 0 0 1px ${rColor}` : 'none',
                        }}
                      >
                        <div>
                          {/* Crisp True-Palette Horizon Swatch */}
                          <div
                            className="h-14 rounded-xl border relative overflow-hidden p-2 flex items-start justify-between"
                            style={{
                              background: `linear-gradient(135deg, ${world.previewGradient[0]} 0%, ${world.previewGradient[1]} 100%)`,
                              borderColor: borderCol,
                            }}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full shadow-sm"
                              style={{ backgroundColor: world.accentColor }}
                            />
                            {world.isNew && (
                              <span
                                className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider"
                                style={{
                                  backgroundColor: isDark
                                    ? 'rgba(11,15,26,0.86)'
                                    : 'rgba(255,255,255,0.92)',
                                  color: newAccent,
                                }}
                              >
                                NEW
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1.5 mt-2.5">
                            <span className="font-display text-sm font-extrabold truncate">
                              {world.name}
                            </span>
                            {canUnlockNow && (
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: unlockAccent }}
                                title="Ready to unlock"
                              />
                            )}
                          </div>
                          <p
                            className="text-[11px] leading-snug mt-0.5 line-clamp-1"
                            style={{ color: canUnlockNow ? unlockAccent : mutedText }}
                          >
                            {canUnlockNow ? 'Ready to unlock now' : world.tagline}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectOrUnlockBackground(world.id);
                          }}
                          disabled={!owned && !canUnlockNow}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          style={{
                            backgroundColor: equipped
                              ? subtleBg
                              : canUnlockNow
                                ? unlockAccent
                                : owned
                                  ? isDark
                                    ? '#F8FAFC'
                                    : '#18181B'
                                  : subtleBg,
                            color: equipped
                              ? pal.ink
                              : canUnlockNow
                                ? '#FFFFFF'
                                : owned
                                  ? isDark
                                    ? '#0B0F1A'
                                    : '#FFFFFF'
                                  : mutedText,
                          }}
                        >
                          {equipped ? (
                            <>
                              <Check size={13} />
                              Equipped
                            </>
                          ) : owned ? (
                            'Equip'
                          ) : (
                            <>
                              {canUnlockNow ? <Gem size={12} /> : <Lock size={11} />}
                              <span className="font-mono-num">{world.cost}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 5: ATELIER PASS & COLLECTOR PRIVILEGES */}
          {tab === 'pass' && (
            <div className="space-y-4">
              <div
                className="rounded-2xl border p-5 relative overflow-hidden"
                style={{
                  background: isDark
                    ? 'linear-gradient(145deg, #171D2E 0%, #1C1610 100%)'
                    : 'linear-gradient(145deg, #FFFFFF 0%, #FDF5E4 100%)',
                  borderColor: isDark ? 'rgba(245,158,11,0.45)' : 'rgba(180,83,9,0.35)',
                }}
              >
                <div
                  className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em]"
                  style={{ color: goldAccent }}
                >
                  <Crown size={14} />
                  Season I Membership
                </div>
                <h3 className="font-display text-2xl font-extrabold tracking-tight mt-1">
                  Atelier Pass
                </h3>
                <p className="text-xs leading-relaxed mt-1" style={{ color: mutedText }}>
                  Permanent collector status unlocked purely with Shards—boost every flight and carry the gilded crest.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
                  {[
                    { icon: Zap, title: '+25% Shard Yield', desc: 'Permanent bonus on every run' },
                    { icon: Crown, title: 'Gilded Pilot Crest', desc: 'Shown on Title & Ranks' },
                    { icon: Sparkles, title: 'Midnight Ink Orb', desc: 'Included (+200 rebate if owned)' },
                    { icon: Shield, title: 'Flight Supply Drop', desc: 'Shield + 3× Double Shard Runs' },
                  ].map((perk) => {
                    const Icon = perk.icon;
                    return (
                      <div
                        key={perk.title}
                        className="rounded-xl border p-3 flex items-start gap-2.5"
                        style={{
                          backgroundColor: isDark ? 'rgba(11,15,26,0.72)' : 'rgba(255,255,255,0.86)',
                          borderColor: borderCol,
                        }}
                      >
                        <Icon size={15} className="shrink-0 mt-0.5" style={{ color: goldAccent }} />
                        <div>
                          <div className="text-xs font-extrabold">{perk.title}</div>
                          <div className="text-[11px] leading-snug mt-0.5" style={{ color: mutedText }}>
                            {perk.desc}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4">
                  {profile.atelierPassActive ? (
                    <div
                      className="w-full py-3 px-4 rounded-xl border text-center text-xs font-extrabold flex items-center justify-center gap-2"
                      style={{
                        backgroundColor: unlockSurface,
                        borderColor: unlockBorder,
                        color: unlockAccent,
                      }}
                    >
                      <Check size={16} />
                      Atelier Pass Active · +25% Shard Yield
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="unlock-atelier-pass-btn"
                      onClick={onUnlockAtelierPass}
                      disabled={profile.shards < ATELIER_PASS_COST}
                      className="w-full py-3 px-4 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      style={{
                        backgroundColor:
                          profile.shards >= ATELIER_PASS_COST ? unlockAccent : subtleBg,
                        color: profile.shards >= ATELIER_PASS_COST ? '#FFFFFF' : mutedText,
                      }}
                    >
                      <Gem size={15} />
                      <span className="font-mono-num">
                        Activate Pass · {ATELIER_PASS_COST} Shards
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 flex items-center justify-between gap-3"
                style={{ backgroundColor: cardBg, borderColor: borderCol }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold">Founder&apos;s Welcome Grant</div>
                  <p className="text-[11px] mt-0.5" style={{ color: mutedText }}>
                    {profile.claimedAtelierGrant
                      ? 'Already claimed for this pilot profile.'
                      : `One-time complimentary +${ATELIER_WELCOME_GRANT} Shards toward your first piece.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClaimAtelierGrant}
                  disabled={profile.claimedAtelierGrant}
                  className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-transform active:scale-95 disabled:opacity-50 cursor-pointer"
                  style={{
                    backgroundColor: profile.claimedAtelierGrant
                      ? subtleBg
                      : isDark
                        ? '#F8FAFC'
                        : '#18181B',
                    borderColor: borderCol,
                    color: profile.claimedAtelierGrant
                      ? mutedText
                      : isDark
                        ? '#0B0F1A'
                        : '#FFFFFF',
                  }}
                >
                  {profile.claimedAtelierGrant ? 'Claimed' : `Claim +${ATELIER_WELCOME_GRANT}`}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
