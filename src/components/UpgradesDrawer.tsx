import React from 'react';
import {
  getPilotMasteryBonuses,
  getRankFromXp,
  PlayerProfile,
  UPGRADE_CATALOG,
  UpgradeId,
} from '../game/rules';
import { GameSkin } from '../game/skins';
import { getContrastInk, getUiChrome } from './uiTheme';

interface UpgradesDrawerProps {
  profile: PlayerProfile;
  skin: GameSkin;
  onUpgrade: (upgradeId: UpgradeId) => void;
  onClose: () => void;
}

export const UpgradesDrawer: React.FC<UpgradesDrawerProps> = ({
  profile,
  skin,
  onUpgrade,
  onClose,
}) => {
  const { ink, muted, surface, surfaceBorder, orbCore, sweetSpot, prismGate } = skin.palette;
  const chrome = getUiChrome(skin);
  const rank = getRankFromXp(profile.xp);
  const pilotBonuses = getPilotMasteryBonuses(rank.level);
  const unlockedPerksCount = pilotBonuses.unlockedPerks.length;
  const nextPerk = pilotBonuses.nextPerk;
  const installedTiers = UPGRADE_CATALOG.reduce(
    (sum, u) => sum + (profile.upgrades[u.id] ?? 0),
    0
  );
  const totalTiers = UPGRADE_CATALOG.reduce((sum, u) => sum + u.maxLevel, 0);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: chrome.backdropScrim,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Pilot workshop upgrades"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-modal-enter w-full max-w-lg max-h-[86vh] rounded-t-xl sm:rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
          boxShadow: chrome.panelShadow,
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-4"
          style={{ borderColor: surfaceBorder }}
        >
          <div>
            <h2 className="font-display font-extrabold text-xl">Workshop &amp; Pilot Rank</h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums" style={{ color: muted }}>
              {installedTiers}/{totalTiers} Tiers (Standard + Masterwork) ·{' '}
              <span className="font-mono-num font-bold" style={{ color: ink }} data-testid="upgrades-shards">
                {profile.shards.toLocaleString()} Shards
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workshop upgrades"
            className="w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto thin-scroll flex flex-col gap-5">
          {/* Pilot Rank XP Card */}
          <div
            className="rounded-2xl border p-4 flex flex-col gap-2.5"
            style={{ backgroundColor: skin.palette.bgBottom, borderColor: surfaceBorder }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: muted }}>
                  Pilot Rank (Lv.1–100)
                </span>
                <h3 className="font-display font-extrabold text-lg">
                  Lv. {rank.level} · {rank.title}
                </h3>
              </div>
              <span className="font-mono-num text-xs font-semibold" style={{ color: muted }}>
                {rank.xpIntoLevel.toLocaleString()} / {rank.xpForNextLevel.toLocaleString()} XP
              </span>
            </div>

            <div
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: surfaceBorder }}
            >
              <div
                className="h-full rounded-full"
                style={{ width: `${rank.progressPct}%`, backgroundColor: prismGate }}
              />
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold tabular-nums pt-0.5"
              style={{ color: muted }}
            >
              <span>
                Active:{' '}
                <strong style={{ color: prismGate }}>
                  +{Math.round((pilotBonuses.scoreMultiplier - 1) * 100)}% Score Mastery
                </strong>
                {unlockedPerksCount > 0 ? ` · ${unlockedPerksCount}/10 Perks` : ' (+2%/Lv)'}
              </span>
              {nextPerk ? (
                <span>
                  Next: <strong style={{ color: ink }}>Lv.{nextPerk.unlockLevel} {nextPerk.title}</strong>
                </span>
              ) : (
                <span style={{ color: sweetSpot }}>All 10 Perks Active</span>
              )}
            </div>
          </div>

          {/* 4 Permanent Workshop Upgrades (Lv.1–4 Standard + Lv.5–8 Masterwork) */}
          <div className="flex flex-col gap-3">
            {UPGRADE_CATALOG.map((u) => {
              const level = profile.upgrades[u.id] ?? 0;
              const isMax = level >= u.maxLevel;
              const isMasterworkStage = level >= 4;
              const nextCost = isMax ? 0 : u.costs[level];
              const canAfford = !isMax && profile.shards >= nextCost;

              return (
                <div
                  key={u.id}
                  data-testid={`upgrade-card-${u.id}`}
                  className="rounded-xl border p-4 flex items-center justify-between gap-4"
                  style={{
                    backgroundColor: skin.palette.bgBottom,
                    borderColor: isMasterworkStage && !isMax ? sweetSpot : surfaceBorder,
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        <h4 className="font-display font-bold text-sm truncate">{u.name}</h4>
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider shrink-0"
                          style={{ color: isMasterworkStage ? sweetSpot : muted }}
                        >
                          {isMax ? 'Mastered' : isMasterworkStage ? 'Masterwork' : `Lv.${level}/${u.maxLevel}`}
                        </span>
                      </div>
                      <span
                        className="font-mono-num text-xs font-bold shrink-0"
                        style={{ color: level > 0 ? sweetSpot : muted }}
                      >
                        {level > 0 ? u.effectLabel(level) : 'Base'}
                      </span>
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: muted }}>
                      {u.description}
                    </p>

                    {/* 8-pip level meter: 4 Standard + divider + 4 Masterwork Gold */}
                    <div
                      className="flex items-center gap-1 mt-2.5"
                      aria-label={`${u.name} level ${level} of ${u.maxLevel}`}
                    >
                      {Array.from({ length: u.maxLevel }).map((_, idx) => {
                        const isMasterPip = idx >= 4;
                        const filled = idx < level;
                        return (
                          <span
                            key={idx}
                            className={`h-1.5 flex-1 rounded-full ${idx === 4 ? 'ml-1.5' : ''}`}
                            style={{
                              backgroundColor: filled
                                ? isMasterPip
                                  ? sweetSpot
                                  : orbCore
                                : surfaceBorder,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`upgrade-${u.id}`}
                    disabled={isMax || !canAfford}
                    onClick={() => onUpgrade(u.id)}
                    className="chamfer-sm min-h-[44px] px-3.5 font-display font-bold text-xs shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-transform active:scale-95 whitespace-nowrap"
                    style={{
                      backgroundColor: isMax
                        ? surface
                        : canAfford
                          ? isMasterworkStage
                            ? sweetSpot
                            : orbCore
                          : surface,
                      color: isMax
                        ? muted
                        : canAfford
                          ? isMasterworkStage
                            ? getContrastInk(sweetSpot)
                            : chrome.ctaInk
                          : muted,
                      border: isMax || !canAfford ? `1px solid ${surfaceBorder}` : 'none',
                    }}
                  >
                    {isMax ? 'Maxed' : `Lv.${level + 1} · ${nextCost.toLocaleString()}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
