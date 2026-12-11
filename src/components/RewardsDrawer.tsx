import React, { useEffect, useMemo, useState } from 'react';
import { DailyChallengeConfig, getPreviousDateKey } from '../game/prng';
import {
  canClaimDailyChest,
  canClaimFreeDailySpin,
  canClaimLoginReward,
  createEmptyDailyQuestState,
  getDailyBonusSpinsRemaining,
  getDailyQuestProgressValue,
  getDailyQuests,
  getMilestoneProgress,
  getNextLoginStreakDay,
  isDailyQuestReady,
  isMilestoneReady,
  LOGIN_STREAK_REWARDS,
  MILESTONE_REWARDS,
  PlayerProfile,
} from '../game/rules';
import { GameSkin } from '../game/skins';

interface RewardsDrawerProps {
  profile: PlayerProfile;
  skin: GameSkin;
  daily: DailyChallengeConfig;
  onClaimDailyChest: () => void;
  onClaimLoginReward: () => void;
  onClaimDailyQuest: (questId: string) => void;
  onClaimMilestone: (milestoneId: string) => void;
  onActivateFreePerk: (perk: 'shield' | 'doubleShards') => void;
  onOpenWheel: () => void;
  onPlayDaily: () => void;
  onClose: () => void;
}

function formatTimeUntilMidnight(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const RewardsDrawer: React.FC<RewardsDrawerProps> = ({
  profile,
  skin,
  daily,
  onClaimDailyChest,
  onClaimLoginReward,
  onClaimDailyQuest,
  onClaimMilestone,
  onActivateFreePerk,
  onOpenWheel,
  onPlayDaily,
  onClose,
}) => {
  const [resetCountdown, setResetCountdown] = useState<string>(() => formatTimeUntilMidnight());

  useEffect(() => {
    const id = window.setInterval(() => {
      setResetCountdown(formatTimeUntilMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const { ink, muted, surface, surfaceBorder, orbCore, sweetSpot, prismGate } = skin.palette;

  const freeSpinReady = canClaimFreeDailySpin(profile, daily.dateKey);
  const bonusSpinsRemaining = getDailyBonusSpinsRemaining(profile, daily.dateKey);
  const chestReady = canClaimDailyChest(profile, daily.dateKey);
  const loginReady = canClaimLoginReward(profile, daily.dateKey);
  const nextLoginDay = getNextLoginStreakDay(profile, daily.dateKey);
  const nextLoginTier = LOGIN_STREAK_REWARDS[nextLoginDay - 1] ?? LOGIN_STREAK_REWARDS[0];
  const dailyBest = profile.dailyBestScores[daily.dateKey];
  const dailyStars = dailyBest?.stars ?? 0;
  const dailyQuests = useMemo(() => getDailyQuests(daily.dateKey), [daily.dateKey]);
  const questDayState = profile.dailyQuestProgress[daily.dateKey] ?? createEmptyDailyQuestState();

  const last7Days: string[] = [];
  let cursor = daily.dateKey;
  for (let i = 0; i < 7; i++) {
    last7Days.unshift(cursor);
    cursor = getPreviousDateKey(cursor);
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: skin.isDark ? 'rgba(8, 10, 16, 0.74)' : 'rgba(24, 24, 27, 0.36)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Daily quests and ad-free rewards"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[86vh] rounded-t-3xl sm:rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-4"
          style={{ borderColor: surfaceBorder }}
        >
          <div>
            <h2 className="font-display font-extrabold text-xl">Quests & Ad-Free Rewards</h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums" style={{ color: muted }}>
              Resets in <span className="font-mono-num font-bold" style={{ color: ink }}>{resetCountdown}</span> ·{' '}
              <span className="font-bold" style={{ color: ink }}>
                {profile.shards.toLocaleString()} Shards
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily and rewards"
            className="w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto thin-scroll flex flex-col gap-6">
          {/* Section 1: Daily Lucky Spin, Comeback Bonus, Gift Chest & 3 Rotating Daily Quests */}
          <section className="flex flex-col gap-3">
            <h3 className="font-display font-bold text-base">Today&apos;s Gifts & Quests</h3>

            <div
              className="rounded-2xl border p-4 flex items-center justify-between gap-3"
              style={{
                backgroundColor: skin.palette.bgBottom,
                borderColor: freeSpinReady ? orbCore : surfaceBorder,
              }}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold">Daily Lucky Spin Wheel</p>
                <p className="text-xs mt-0.5" style={{ color: muted }}>
                  {freeSpinReady
                    ? '1 Free Spin ready · Win Stardust, Rare Skins & Power-Up Bundles'
                    : bonusSpinsRemaining > 0
                      ? `${bonusSpinsRemaining} Bonus Spin${bonusSpinsRemaining === 1 ? '' : 's'} remaining today`
                      : `All spins used today · Resets in ${resetCountdown}`}
                </p>
              </div>
              <button
                type="button"
                data-testid="rewards-open-wheel"
                onClick={onOpenWheel}
                className="min-h-[42px] px-4 rounded-xl font-bold text-xs cursor-pointer transition-transform active:scale-95 shrink-0 whitespace-nowrap"
                style={{
                  backgroundColor: freeSpinReady ? orbCore : surface,
                  color: freeSpinReady ? '#FFFFFF' : ink,
                  border: freeSpinReady ? 'none' : `1px solid ${surfaceBorder}`,
                }}
              >
                {freeSpinReady ? 'Spin Free' : 'Open Wheel'}
              </button>
            </div>

            <div
              className="rounded-2xl border p-4 flex items-center justify-between gap-3"
              style={{
                backgroundColor: skin.palette.bgBottom,
                borderColor: loginReady ? prismGate : surfaceBorder,
              }}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold">7-Day Comeback · Day {nextLoginDay}</p>
                <p className="text-xs mt-0.5" style={{ color: muted }}>
                  {nextLoginTier.label} (+{nextLoginTier.xp} XP)
                </p>
              </div>
              <button
                type="button"
                onClick={onClaimLoginReward}
                disabled={!loginReady}
                className="min-h-[42px] px-4 rounded-xl font-bold text-xs cursor-pointer disabled:opacity-55 disabled:cursor-default transition-transform active:scale-95 shrink-0 whitespace-nowrap"
                style={{
                  backgroundColor: loginReady ? prismGate : surface,
                  color: loginReady ? '#FFFFFF' : muted,
                  border: loginReady ? 'none' : `1px solid ${surfaceBorder}`,
                }}
              >
                {loginReady ? `Claim Day ${nextLoginDay}` : 'Claimed'}
              </button>
            </div>

            <div
              className="rounded-2xl border p-4 flex items-center justify-between gap-3"
              style={{
                backgroundColor: skin.palette.bgBottom,
                borderColor: chestReady ? sweetSpot : surfaceBorder,
              }}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold">Daily Gift Chest</p>
                <p className="text-xs mt-0.5" style={{ color: muted }}>
                  +{60 + Math.min(120, profile.streakCount * 15)} Shards + 40 XP ({profile.streakCount}d streak)
                </p>
              </div>
              <button
                type="button"
                onClick={onClaimDailyChest}
                disabled={!chestReady}
                data-testid="claim-daily-chest"
                className="min-h-[42px] px-4 rounded-xl font-bold text-xs cursor-pointer disabled:opacity-55 disabled:cursor-default transition-transform active:scale-95 shrink-0 whitespace-nowrap"
                style={{
                  backgroundColor: chestReady ? sweetSpot : surface,
                  color: chestReady ? '#18181B' : muted,
                  border: chestReady ? 'none' : `1px solid ${surfaceBorder}`,
                }}
              >
                {chestReady ? 'Claim Free' : 'Claimed Today'}
              </button>
            </div>

            {dailyQuests.map((quest) => {
              const progress = getDailyQuestProgressValue(profile, quest, daily.dateKey);
              const claimed = questDayState.claimedIds.includes(quest.id);
              const ready = isDailyQuestReady(profile, quest, daily.dateKey);
              const pct = Math.min(100, Math.round((progress / quest.target) * 100));

              return (
                <div
                  key={quest.id}
                  className="rounded-2xl border p-3.5 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: skin.palette.bgBottom,
                    borderColor: ready ? prismGate : surfaceBorder,
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold truncate">{quest.title}</p>
                      <span className="font-mono-num text-[11px] font-semibold" style={{ color: muted }}>
                        {progress}/{quest.target}
                      </span>
                    </div>
                    <p className="text-[11px] mt-0.5" style={{ color: muted }}>
                      +{quest.rewardShards} Shards · +{quest.rewardXp} XP
                    </p>
                    <div
                      className="mt-2 h-1.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: surfaceBorder }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: claimed ? muted : prismGate,
                        }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onClaimDailyQuest(quest.id)}
                    disabled={!ready}
                    className="min-h-[40px] px-3 rounded-xl text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                    style={{
                      backgroundColor: ready ? orbCore : surface,
                      color: ready ? '#FFFFFF' : muted,
                      border: ready ? 'none' : `1px solid ${surfaceBorder}`,
                    }}
                  >
                    {claimed ? 'Done' : ready ? 'Claim' : 'Active'}
                  </button>
                </div>
              );
            })}
          </section>

          {/* Section 2: Today's Daily Challenge & 7-Day Streak */}
          <section className="flex flex-col gap-3 pt-4 border-t" style={{ borderColor: surfaceBorder }}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base">
                Daily #{daily.challengeNumber} · {daily.title}
              </h3>
              <span className="font-mono-num text-sm font-bold" style={{ color: sweetSpot }}>
                {'★'.repeat(dailyStars)}
                {'☆'.repeat(3 - dailyStars)}
              </span>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: muted }}>
              <strong style={{ color: ink }}>{daily.modifierLabel}:</strong> {daily.modifierDescription}
            </p>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {last7Days.map((dKey) => {
                  const done = profile.completedDailyDates.includes(dKey);
                  const isToday = dKey === daily.dateKey;
                  const dayNum = dKey.slice(-2);
                  return (
                    <div
                      key={dKey}
                      className="w-8 h-8 rounded-lg border flex items-center justify-center font-mono-num text-[11px] font-bold"
                      style={{
                        backgroundColor: done ? sweetSpot : skin.palette.bgBottom,
                        borderColor: isToday ? orbCore : surfaceBorder,
                        color: done ? '#FFFFFF' : muted,
                      }}
                      title={`${dKey}${done ? ' · Completed' : ''}`}
                    >
                      {dayNum}
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={onPlayDaily}
                className="min-h-[42px] px-4 rounded-xl font-display font-bold text-xs cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                style={{ backgroundColor: orbCore, color: '#FFFFFF' }}
              >
                Play Daily
              </button>
            </div>
          </section>

          {/* Section 3: Optional Ad-Free Perks */}
          <section className="flex flex-col gap-3 pt-4 border-t" style={{ borderColor: surfaceBorder }}>
            <h3 className="font-display font-bold text-base">Optional Ad-Free Perks</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div
                className="rounded-2xl border p-3.5 flex flex-col justify-between gap-3"
                style={{ backgroundColor: skin.palette.bgBottom, borderColor: surfaceBorder }}
              >
                <div>
                  <p className="text-xs font-bold">Bounce Shield</p>
                  <p className="text-[11px] mt-0.5" style={{ color: muted }}>
                    Survive 1 hazard or abyss fall on your next run.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onActivateFreePerk('shield')}
                  disabled={profile.perks.shieldReady}
                  className="w-full min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-60 disabled:cursor-default transition-transform active:scale-95"
                  style={{
                    borderColor: prismGate,
                    color: profile.perks.shieldReady ? muted : prismGate,
                    backgroundColor: surface,
                  }}
                >
                  {profile.perks.shieldReady ? 'Armed for Next Run' : 'Activate Free'}
                </button>
              </div>

              <div
                className="rounded-2xl border p-3.5 flex flex-col justify-between gap-3"
                style={{ backgroundColor: skin.palette.bgBottom, borderColor: surfaceBorder }}
              >
                <div>
                  <p className="text-xs font-bold">2x Shard Magnet</p>
                  <p className="text-[11px] mt-0.5" style={{ color: muted }}>
                    Double all shards earned for 2 runs (currently {profile.perks.doubleShardsRuns}).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onActivateFreePerk('doubleShards')}
                  disabled={profile.perks.doubleShardsRuns >= 6}
                  className="w-full min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-60 disabled:cursor-default transition-transform active:scale-95"
                  style={{
                    borderColor: sweetSpot,
                    color: profile.perks.doubleShardsRuns >= 6 ? muted : ink,
                    backgroundColor: surface,
                  }}
                >
                  {profile.perks.doubleShardsRuns > 0
                    ? `Add +2 Runs (${profile.perks.doubleShardsRuns} left)`
                    : 'Activate Free (+2 Runs)'}
                </button>
              </div>
            </div>
          </section>

          {/* Section 4: Lifetime Milestones */}
          <section className="flex flex-col gap-2.5 pt-4 border-t" style={{ borderColor: surfaceBorder }}>
            <h3 className="font-display font-bold text-base">Career Milestones</h3>
            {MILESTONE_REWARDS.map((m) => {
              const claimed = profile.claimedMilestones.includes(m.id);
              const ready = isMilestoneReady(profile, m);
              const progress = getMilestoneProgress(profile, m);
              const pct = Math.min(100, Math.round((progress / m.target) * 100));

              return (
                <div
                  key={m.id}
                  className="rounded-2xl border p-3.5 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: skin.palette.bgBottom,
                    borderColor: ready ? sweetSpot : surfaceBorder,
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold truncate">{m.title}</p>
                      <span className="font-mono-num text-[11px] font-semibold" style={{ color: muted }}>
                        {progress}/{m.target}
                      </span>
                    </div>
                    <p className="text-[11px] mt-0.5" style={{ color: muted }}>
                      {m.description} · +{m.rewardShards} Shards
                    </p>
                    <div
                      className="mt-2 h-1.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: surfaceBorder }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: claimed ? muted : sweetSpot,
                        }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onClaimMilestone(m.id)}
                    disabled={!ready}
                    className="min-h-[40px] px-3 rounded-xl text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                    style={{
                      backgroundColor: ready ? orbCore : surface,
                      color: ready ? '#FFFFFF' : muted,
                      border: ready ? 'none' : `1px solid ${surfaceBorder}`,
                    }}
                  >
                    {claimed ? 'Claimed' : ready ? 'Claim' : 'Locked'}
                  </button>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};
