import React from 'react';
import {
  getPilotMasteryBonuses,
  getRankFromXp,
  PlayerProfile,
  UPGRADE_CATALOG,
  UpgradeId,
} from '../game/rules';
import { GameSkin } from '../game/skins';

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
  const rank = getRankFromXp(profile.xp);
  const pilotBonuses = getPilotMasteryBonuses(rank.level);
  const unlockedPerksCount = pilotBonuses.unlockedPerks.length;
  const nextPerk = pilotBonuses.nextPerk;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: skin.isDark ? 'rgba(8, 10, 16, 0.74)' : 'rgba(24, 24, 27, 0.36)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Pilot workshop upgrades"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-modal-enter w-full max-w-lg max-h-[86vh] rounded-t-3xl sm:rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
          boxShadow: skin.isDark
            ? '0 24px 60px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.09)'
            : '0 20px 54px rgba(24, 24, 27, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.96)',
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-4"
          style={{ borderColor: surfaceBorder }}
        >
          <div>
            <h2 className="font-display font-extrabold text-xl">Workshop & Pilot Rank</h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums" style={{ color: muted }}>
              Permanent gear upgrades ·{' '}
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
                  Pilot Rank
                </span>
                <h3 className="font-display font-extrabold text-lg">
                  Lv. {rank.level} · {rank.title}
                </h3>
              </div>
              <span className="font-mono-num text-xs font-semibold" style={{ color: muted }}>
                {rank.xpIntoLevel} / {rank.xpForNextLevel} XP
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
                {unlockedPerksCount > 0 ? ` · ${unlockedPerksCount} Rank Perks` : ' (+2%/Lv)'}
              </span>
              {nextPerk ? (
                <span>
                  Next: <strong style={{ color: ink }}>Lv.{nextPerk.unlockLevel} {nextPerk.title}</strong>
                </span>
              ) : (
                <span style={{ color: sweetSpot }}>All Perks Active</span>
              )}
            </div>
          </div>

          {/* 4 Permanent Workshop Upgrades */}
          <div className="flex flex-col gap-3">
            {UPGRADE_CATALOG.map((u) => {
              const level = profile.upgrades[u.id] ?? 0;
              const isMax = level >= u.maxLevel;
              const nextCost = isMax ? 0 : u.costs[level];
              const canAfford = !isMax && profile.shards >= nextCost;

              return (
                <div
                  key={u.id}
                  className="rounded-2xl border p-4 flex items-center justify-between gap-4"
                  style={{
                    backgroundColor: skin.palette.bgBottom,
                    borderColor: surfaceBorder,
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display font-bold text-sm">{u.name}</h4>
                      <span
                        className="font-mono-num text-xs font-bold"
                        style={{ color: level > 0 ? sweetSpot : muted }}
                      >
                        {level > 0 ? u.effectLabel(level) : 'Base'}
                      </span>
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: muted }}>
                      {u.description}
                    </p>

                    {/* 4-pip level meter */}
                    <div className="flex items-center gap-1.5 mt-2.5" aria-label={`${u.name} level ${level} of ${u.maxLevel}`}>
                      {Array.from({ length: u.maxLevel }).map((_, idx) => (
                        <span
                          key={idx}
                          className="h-1.5 flex-1 rounded-full"
                          style={{
                            backgroundColor: idx < level ? orbCore : surfaceBorder,
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`upgrade-${u.id}`}
                    disabled={isMax || !canAfford}
                    onClick={() => onUpgrade(u.id)}
                    className="min-h-[44px] px-3.5 rounded-xl font-bold text-xs shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-transform active:scale-95 whitespace-nowrap"
                    style={{
                      backgroundColor: isMax
                        ? surface
                        : canAfford
                          ? orbCore
                          : surface,
                      color: isMax ? muted : canAfford ? '#FFFFFF' : muted,
                      border: isMax || !canAfford ? `1px solid ${surfaceBorder}` : 'none',
                    }}
                  >
                    {isMax ? 'Maxed' : `Lv.${level + 1} · ${nextCost}`}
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
