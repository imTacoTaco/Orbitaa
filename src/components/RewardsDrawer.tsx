import React, { useEffect, useMemo, useState } from 'react';
import {
  getOdysseyPremiumTierReward,
  isSeasonPremiumTierClaimable,
} from '../game/monetization';
import {
  DailyChallengeConfig,
  getDaysLeftInSeason,
  getDaysLeftInWeek,
  getIsoWeekKey,
  getPreviousDateKey,
  getSeasonName,
} from '../game/prng';
import {
  canClaimDailyChest,
  canClaimDailyMasteryBonus,
  canClaimFreeDailySpin,
  canClaimLoginReward,
  canClaimWeeklyGrandCrate,
  DAILY_QUEST_MASTERY_BONUS,
  GameMode,
  getDailyBonusSpinsRemaining,
  getDailyQuestProgressValue,
  getDailyQuestRankScale,
  getDailyQuests,
  getMilestoneProgress,
  getNextLoginStreakDay,
  getRankFromXp,
  getSeasonOdysseyProgress,
  getWeeklyContractProgressValue,
  getWeeklyContracts,
  isDailyQuestReady,
  isMilestoneReady,
  isSeasonTierClaimable,
  isWeeklyContractReady,
  LOGIN_STREAK_REWARDS,
  MILESTONE_REWARDS,
  normalizeDailyQuestDayState,
  normalizeWeeklyProgressState,
  PlayerProfile,
  SEASON_ODYSSEY_TIERS,
  WEEKLY_GRAND_CRATE,
} from '../game/rules';
import { GameSkin } from '../game/skins';
import { getContrastInk, getUiChrome } from './uiTheme';

type RewardsTab = 'daily' | 'weekly' | 'odyssey';

interface RewardsDrawerProps {
  profile: PlayerProfile;
  skin: GameSkin;
  daily: DailyChallengeConfig;
  onClaimDailyChest: () => void;
  onClaimLoginReward: () => void;
  onClaimDailyQuest: (questId: string) => void;
  onClaimDailyMasteryBonus: () => void;
  onClaimWeeklyContract: (contractId: string) => void;
  onClaimWeeklyGrandCrate: () => void;
  onClaimSeasonTier: (tierNumber: number) => void;
  onClaimSeasonPremiumTier: (tierNumber: number) => void;
  onOpenShopForOdyssey: () => void;
  onClaimMilestone: (milestoneId: string) => void;
  onActivateFreePerk: (perk: 'shield' | 'doubleShards') => void;
  onOpenWheel: () => void;
  onOpenMissions: () => void;
  onPlayMode: (mode: GameMode) => void;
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

function getQuestQuickActionLabel(recommendedMode: GameMode | 'any'): string {
  switch (recommendedMode) {
    case 'blitz':
      return 'Play Blitz';
    case 'mission':
      return 'Missions';
    case 'daily':
      return 'Play Daily';
    case 'endless':
      return 'Play Endless';
    default:
      return 'Fly Now';
  }
}

export const RewardsDrawer: React.FC<RewardsDrawerProps> = ({
  profile,
  skin,
  daily,
  onClaimDailyChest,
  onClaimLoginReward,
  onClaimDailyQuest,
  onClaimDailyMasteryBonus,
  onClaimWeeklyContract,
  onClaimWeeklyGrandCrate,
  onClaimSeasonTier,
  onClaimSeasonPremiumTier,
  onOpenShopForOdyssey,
  onClaimMilestone,
  onActivateFreePerk,
  onOpenWheel,
  onOpenMissions,
  onPlayMode,
  onPlayDaily,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<RewardsTab>('daily');
  const [resetCountdown, setResetCountdown] = useState<string>(() => formatTimeUntilMidnight());

  useEffect(() => {
    const id = window.setInterval(() => {
      setResetCountdown(formatTimeUntilMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const { ink, muted, surface, surfaceBorder, orbCore, sweetSpot, prismGate } = skin.palette;
  const chrome = getUiChrome(skin);
  const subtleBg = chrome.subtleBg;

  const pilotLevel = useMemo(() => getRankFromXp(profile.xp).level, [profile.xp]);
  const questScale = useMemo(() => getDailyQuestRankScale(pilotLevel), [pilotLevel]);
  const dailyQuests = useMemo(
    () => getDailyQuests(daily.dateKey, pilotLevel),
    [daily.dateKey, pilotLevel]
  );
  const questDayState = normalizeDailyQuestDayState(profile.dailyQuestProgress[daily.dateKey]);
  const claimedQuestsCount = dailyQuests.filter((q) =>
    questDayState.claimedIds.includes(q.id)
  ).length;
  const masteryBonusReady = canClaimDailyMasteryBonus(profile, daily.dateKey);
  const masteryBonusClaimed = questDayState.masteryBonusClaimed;

  // Weekly Flight Operations
  const weekKey = useMemo(() => getIsoWeekKey(daily.dateKey), [daily.dateKey]);
  const daysLeftInWeek = useMemo(() => getDaysLeftInWeek(daily.dateKey), [daily.dateKey]);
  const weeklyContracts = useMemo(
    () => getWeeklyContracts(daily.dateKey, pilotLevel),
    [daily.dateKey, pilotLevel]
  );
  const weekState = normalizeWeeklyProgressState(profile.weeklyProgress[weekKey]);
  const claimedWeeklyCount = weeklyContracts.filter((c) =>
    weekState.claimedIds.includes(c.id)
  ).length;
  const weeklyGrandReady = canClaimWeeklyGrandCrate(profile, daily.dateKey);
  const weeklyReadyBadge =
    weeklyContracts.filter((c) => isWeeklyContractReady(profile, c, daily.dateKey)).length +
    (weeklyGrandReady ? 1 : 0);

  // Monthly 30-Tier Star Odyssey Pass
  const odyssey = useMemo(
    () => getSeasonOdysseyProgress(profile, daily.dateKey),
    [profile, daily.dateKey]
  );
  const seasonName = useMemo(() => getSeasonName(odyssey.seasonKey), [odyssey.seasonKey]);
  const daysLeftInSeason = useMemo(() => getDaysLeftInSeason(daily.dateKey), [daily.dateKey]);

  const freeSpinReady = canClaimFreeDailySpin(profile, daily.dateKey);
  const bonusSpinsRemaining = getDailyBonusSpinsRemaining(profile, daily.dateKey);
  const chestReady = canClaimDailyChest(profile, daily.dateKey);
  const loginReady = canClaimLoginReward(profile, daily.dateKey);
  const nextLoginDay = getNextLoginStreakDay(profile, daily.dateKey);
  const nextLoginTier = LOGIN_STREAK_REWARDS[nextLoginDay - 1] ?? LOGIN_STREAK_REWARDS[0];
  const dailyBest = profile.dailyBestScores[daily.dateKey];
  const dailyStars = dailyBest?.stars ?? 0;

  const dailyReadyBadge =
    dailyQuests.filter((q) => isDailyQuestReady(profile, q, daily.dateKey)).length +
    (masteryBonusReady ? 1 : 0) +
    (chestReady ? 1 : 0) +
    MILESTONE_REWARDS.filter((m) => isMilestoneReady(profile, m)).length;

  const last7Days: string[] = [];
  let cursor = daily.dateKey;
  for (let i = 0; i < 7; i++) {
    last7Days.unshift(cursor);
    cursor = getPreviousDateKey(cursor);
  }

  const tierAccent = (tier: 1 | 2 | 3): string =>
    tier === 1 ? prismGate : tier === 2 ? sweetSpot : orbCore;

  const weeklyCategoryAccent = (category: string): string => {
    switch (category) {
      case 'Endurance':
        return prismGate;
      case 'Precision':
        return sweetSpot;
      case 'Attendance':
        return '#10B981';
      default:
        return orbCore;
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: chrome.backdropScrim,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Quests, weekly operations, and seasonal odyssey"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-modal-enter w-full max-w-xl max-h-[88vh] rounded-t-xl sm:rounded-xl border shadow-2xl flex flex-col overflow-hidden"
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
            <h2 className="font-display font-extrabold text-xl">Quests &amp; Odyssey</h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums" style={{ color: muted }}>
              Daily resets in{' '}
              <span className="font-mono-num font-bold" style={{ color: ink }}>
                {resetCountdown}
              </span>{' '}
              ·{' '}
              <span className="font-bold" style={{ color: ink }}>
                {profile.shards.toLocaleString()} Shards
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily and rewards"
            className="w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95 shrink-0"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* 3-Tab Switcher: Daily · Weekly Operations · 30-Tier Monthly Odyssey */}
        <div
          className="px-5 sm:px-6 py-2.5 border-b shrink-0"
          style={{ borderColor: surfaceBorder }}
        >
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl"
            style={{ backgroundColor: subtleBg }}
            role="tablist"
            aria-label="Quest and progression views"
          >
            {(
              [
                {
                  id: 'daily' as const,
                  label: dailyReadyBadge > 0 ? `Daily · ${dailyReadyBadge}` : 'Daily',
                },
                {
                  id: 'weekly' as const,
                  label: weeklyReadyBadge > 0 ? `Weekly · ${weeklyReadyBadge}` : 'Weekly (4)',
                },
                {
                  id: 'odyssey' as const,
                  label:
                    odyssey.claimableCount > 0
                      ? `Odyssey · ${odyssey.claimableCount}`
                      : `Odyssey T${odyssey.currentTier}`,
                },
              ] as const
            ).map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`quests-tab-${t.id}`}
                  onClick={() => setActiveTab(t.id)}
                  className="min-h-[38px] px-2 rounded-md font-display uppercase tracking-wider text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? ink : 'transparent',
                    color: active ? (skin.isDark ? '#07111B' : '#FFFFFF') : ink,
                    opacity: active ? 1 : 0.68,
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto thin-scroll flex flex-col gap-6">
          {activeTab === 'daily' && (
            <>
          {/* Section 1: 3-Tier Escalating Daily Quests + Daily Mastery Bonus */}
          <section className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-base">Daily Flight Contracts</h3>
                <p className="text-xs mt-0.5" style={{ color: muted }}>
                  {questScale.bracketLabel} · Scales up in challenge &amp; rewards as your Pilot
                  Rank grows
                </p>
              </div>
              <span className="font-mono-num text-xs font-bold shrink-0" style={{ color: ink }}>
                {claimedQuestsCount}/3
              </span>
            </div>

            {/* Daily Mastery Completion Bonus */}
            <div
              data-testid="daily-mastery-bonus"
              className="rounded-2xl border p-4 flex items-center justify-between gap-3"
              style={{
                backgroundColor: skin.palette.bgBottom,
                borderColor: masteryBonusReady ? sweetSpot : surfaceBorder,
              }}
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold">
                  Daily Mastery Bonus ({claimedQuestsCount}/3 Contracts)
                </p>
                <p className="text-[11px] mt-0.5 leading-snug" style={{ color: muted }}>
                  Claim all 3 contracts today for +{DAILY_QUEST_MASTERY_BONUS.shards} Shards, +
                  {DAILY_QUEST_MASTERY_BONUS.xp} XP &amp; a free Bounce Shield.
                </p>
                <div
                  className="mt-2 h-1.5 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: surfaceBorder }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.round((claimedQuestsCount / 3) * 100)}%`,
                      backgroundColor: masteryBonusClaimed ? muted : sweetSpot,
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                data-testid="claim-daily-mastery"
                onClick={onClaimDailyMasteryBonus}
                disabled={!masteryBonusReady}
                className="min-h-[40px] px-3.5 rounded-xl font-bold text-xs shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                style={{
                  backgroundColor: masteryBonusReady ? sweetSpot : surface,
                  color: masteryBonusReady ? '#18181B' : muted,
                  border: masteryBonusReady ? 'none' : `1px solid ${surfaceBorder}`,
                }}
              >
                {masteryBonusClaimed ? 'Claimed' : masteryBonusReady ? 'Claim Bonus' : 'In Progress'}
              </button>
            </div>

            {/* 3 Tiered Quests: Standard -> Hard -> Elite */}
            {dailyQuests.map((quest) => {
              const progress = getDailyQuestProgressValue(profile, quest, daily.dateKey);
              const claimed = questDayState.claimedIds.includes(quest.id);
              const ready = isDailyQuestReady(profile, quest, daily.dateKey);
              const pct = Math.min(100, Math.round((progress / Math.max(1, quest.target)) * 100));

              const handleQuickGo = () => {
                if (quest.recommendedMode === 'mission') {
                  onOpenMissions();
                } else if (quest.recommendedMode === 'daily') {
                  onPlayDaily();
                } else if (quest.recommendedMode === 'blitz') {
                  onPlayMode('blitz');
                } else {
                  onPlayMode('endless');
                }
              };

              return (
                <div
                  key={quest.id}
                  data-testid={`daily-quest-tier-${quest.tier}`}
                  className="rounded-2xl border p-4 flex flex-col gap-2.5"
                  style={{
                    backgroundColor: skin.palette.bgBottom,
                    borderColor: ready ? prismGate : surfaceBorder,
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold tabular-nums" style={{ color: muted }}>
                        <span className="font-bold" style={{ color: tierAccent(quest.tier) }}>
                          Tier {quest.tier} · {quest.tierLabel}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>
                          +{quest.rewardShards} Shards · +{quest.rewardXp} XP
                        </span>
                      </p>
                      <p className="text-sm font-bold leading-snug mt-0.5">{quest.title}</p>
                    </div>
                    <span
                      className="font-mono-num text-xs font-bold shrink-0 tabular-nums"
                      style={{ color: ready || claimed ? prismGate : ink }}
                    >
                      {progress.toLocaleString()}/{quest.target.toLocaleString()}
                    </span>
                  </div>

                  {/* Plain-English How-To Instruction */}
                  <p className="text-xs leading-relaxed" style={{ color: muted }}>
                    {quest.instruction}
                  </p>

                  <div className="flex items-center gap-3">
                    <div
                      className="h-1.5 flex-1 rounded-full overflow-hidden"
                      style={{ backgroundColor: surfaceBorder }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: claimed ? muted : tierAccent(quest.tier),
                        }}
                      />
                    </div>

                    {claimed ? (
                      <span
                        className="text-xs font-bold shrink-0 px-2"
                        style={{ color: muted }}
                      >
                        Completed
                      </span>
                    ) : ready ? (
                      <button
                        type="button"
                        data-testid={`claim-quest-${quest.tier}`}
                        onClick={() => onClaimDailyQuest(quest.id)}
                        className="chamfer-sm min-h-[38px] px-4 font-display text-xs font-bold shrink-0 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                        style={{ backgroundColor: orbCore, color: chrome.ctaInk }}
                      >
                        Claim
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid={`go-quest-${quest.tier}`}
                        onClick={handleQuickGo}
                        className="min-h-[38px] px-3.5 rounded-xl border text-xs font-bold shrink-0 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                        style={{
                          backgroundColor: surface,
                          borderColor: surfaceBorder,
                          color: ink,
                        }}
                      >
                        {getQuestQuickActionLabel(quest.recommendedMode)}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Section 2: Today's Daily Challenge & 7-Day Streak */}
          <section
            className="flex flex-col gap-3 pt-4 border-t"
            style={{ borderColor: surfaceBorder }}
          >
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
              <strong style={{ color: ink }}>{daily.modifierLabel}:</strong>{' '}
              {daily.modifierDescription}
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
                className="chamfer-sm min-h-[42px] px-4 font-display font-bold text-xs cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                style={{ backgroundColor: orbCore, color: chrome.ctaInk }}
              >
                Play Daily
              </button>
            </div>
          </section>

          {/* Section 3: Daily Gifts (Lucky Spin, Comeback Streak, Gift Chest) */}
          <section
            className="flex flex-col gap-3 pt-4 border-t"
            style={{ borderColor: surfaceBorder }}
          >
            <h3 className="font-display font-bold text-base">Daily Gifts</h3>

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
                className="chamfer-sm min-h-[42px] px-4 font-display font-bold text-xs cursor-pointer transition-transform active:scale-95 shrink-0 whitespace-nowrap"
                style={{
                  backgroundColor: freeSpinReady ? orbCore : surface,
                  color: freeSpinReady ? chrome.ctaInk : ink,
                  border: freeSpinReady ? 'none' : `1px solid ${surfaceBorder}`,
                }}
              >
                {freeSpinReady ? 'Spin Free' : 'Open Wheel'}
              </button>
            </div>

            <div
              className="rounded-xl border p-4 flex items-center justify-between gap-3"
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
                className="chamfer-sm min-h-[42px] px-4 font-display font-bold text-xs cursor-pointer disabled:opacity-55 disabled:cursor-default transition-transform active:scale-95 shrink-0 whitespace-nowrap"
                style={{
                  backgroundColor: loginReady ? prismGate : surface,
                  color: loginReady ? getContrastInk(prismGate) : muted,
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
                  +{60 + Math.min(120, profile.streakCount * 15)} Shards + 40 XP (
                  {profile.streakCount}d streak)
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
          </section>

          {/* Section 4: Optional Ad-Free Perks */}
          <section
            className="flex flex-col gap-3 pt-4 border-t"
            style={{ borderColor: surfaceBorder }}
          >
            <h3 className="font-display font-bold text-base">Pre-Flight Perks</h3>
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
                  <p className="text-xs font-bold">2× Shard Magnet</p>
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

          {/* Section 5: Escalating Career Milestones */}
          <section
            className="flex flex-col gap-2.5 pt-4 border-t"
            style={{ borderColor: surfaceBorder }}
          >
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
                      <span
                        className="font-mono-num text-[11px] font-semibold tabular-nums"
                        style={{ color: muted }}
                      >
                        {progress.toLocaleString()}/{m.target.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold mt-0.5" style={{ color: ink }}>
                      {m.description} · +{m.rewardShards} Shards
                    </p>
                    <p className="text-[11px] mt-0.5 leading-snug" style={{ color: muted }}>
                      {m.howTo}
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
                    className="chamfer-sm min-h-[40px] px-3 font-display text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                    style={{
                      backgroundColor: ready ? orbCore : surface,
                      color: ready ? chrome.ctaInk : muted,
                      border: ready ? 'none' : `1px solid ${surfaceBorder}`,
                    }}
                  >
                    {claimed ? 'Claimed' : ready ? 'Claim' : 'Locked'}
                  </button>
                </div>
              );
            })}
          </section>
            </>
          )}

          {activeTab === 'weekly' && (
            <section className="flex flex-col gap-3.5" data-testid="weekly-operations-panel">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base">Weekly Flight Operations</h3>
                  <p className="text-xs mt-0.5" style={{ color: muted }}>
                    {weekKey} · Multi-day operations reset Monday ({daysLeftInWeek}d left) ·{' '}
                    {questScale.bracketLabel}
                  </p>
                </div>
                <span className="font-mono-num text-xs font-bold shrink-0" style={{ color: ink }}>
                  {claimedWeeklyCount}/4
                </span>
              </div>

              {/* Weekly Grand Crate */}
              <div
                data-testid="weekly-grand-crate"
                className="rounded-2xl border p-4 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: skin.palette.bgBottom,
                  borderColor: weeklyGrandReady ? sweetSpot : surfaceBorder,
                }}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold">
                    Weekly Grand Crate ({claimedWeeklyCount}/4 Operations)
                  </p>
                  <p className="text-[11px] mt-0.5 leading-snug" style={{ color: muted }}>
                    Claim all 4 Weekly Operations for +{WEEKLY_GRAND_CRATE.shards} Shards, +
                    {WEEKLY_GRAND_CRATE.xp} XP, +{WEEKLY_GRAND_CRATE.seasonPoints} Odyssey Pts, a
                    Bounce Shield &amp; 3× Double Shards.
                  </p>
                  <div
                    className="mt-2 h-1.5 w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: surfaceBorder }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.round((claimedWeeklyCount / 4) * 100)}%`,
                        backgroundColor: weekState.grandCrateClaimed ? muted : sweetSpot,
                      }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="claim-weekly-grand-crate"
                  onClick={onClaimWeeklyGrandCrate}
                  disabled={!weeklyGrandReady}
                  className="min-h-[40px] px-3.5 rounded-xl font-bold text-xs shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                  style={{
                    backgroundColor: weeklyGrandReady ? sweetSpot : surface,
                    color: weeklyGrandReady ? '#18181B' : muted,
                    border: weeklyGrandReady ? 'none' : `1px solid ${surfaceBorder}`,
                  }}
                >
                  {weekState.grandCrateClaimed
                    ? 'Opened'
                    : weeklyGrandReady
                      ? 'Claim Crate'
                      : 'In Progress'}
                </button>
              </div>

              {/* 4 Multi-Day Weekly Operation Cards */}
              {weeklyContracts.map((contract) => {
                const progress = getWeeklyContractProgressValue(profile, contract, daily.dateKey);
                const claimed = weekState.claimedIds.includes(contract.id);
                const ready = isWeeklyContractReady(profile, contract, daily.dateKey);
                const pct = Math.min(
                  100,
                  Math.round((progress / Math.max(1, contract.target)) * 100)
                );

                const handleQuickGo = () => {
                  if (contract.recommendedMode === 'mission') {
                    onOpenMissions();
                  } else if (contract.recommendedMode === 'daily') {
                    onPlayDaily();
                  } else if (contract.recommendedMode === 'blitz') {
                    onPlayMode('blitz');
                  } else {
                    onPlayMode('endless');
                  }
                };

                return (
                  <div
                    key={contract.id}
                    data-testid={`weekly-contract-${contract.slot}`}
                    className="rounded-2xl border p-4 flex flex-col gap-2.5"
                    style={{
                      backgroundColor: skin.palette.bgBottom,
                      borderColor: ready ? sweetSpot : surfaceBorder,
                      opacity: claimed ? 0.68 : 1,
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold tabular-nums" style={{ color: muted }}>
                          <span style={{ color: weeklyCategoryAccent(contract.categoryLabel) }}>
                            {contract.categoryLabel}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>+{contract.rewardShards} Shards</span>
                          <span aria-hidden="true"> · </span>
                          <span>+{contract.rewardXp} XP</span>
                          <span aria-hidden="true"> · </span>
                          <span>+{contract.rewardSeasonPoints} Odyssey</span>
                        </p>
                        <p className="text-sm font-extrabold leading-snug mt-0.5">
                          {contract.title}
                        </p>
                      </div>
                      <span
                        className="font-mono-num text-xs font-bold shrink-0 tabular-nums"
                        style={{ color: ready || claimed ? sweetSpot : ink }}
                      >
                        {progress.toLocaleString()}/{contract.target.toLocaleString()}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed" style={{ color: muted }}>
                      {contract.instruction}
                    </p>

                    <div className="flex items-center gap-3">
                      <div
                        className="flex-1 h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: surfaceBorder }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: claimed
                              ? muted
                              : ready
                                ? sweetSpot
                                : weeklyCategoryAccent(contract.categoryLabel),
                          }}
                        />
                      </div>

                      {claimed ? (
                        <span
                          className="text-xs font-bold px-2.5 py-1.5 shrink-0"
                          style={{ color: muted }}
                        >
                          Claimed
                        </span>
                      ) : ready ? (
                        <button
                          type="button"
                          data-testid={`claim-weekly-${contract.slot}`}
                          onClick={() => onClaimWeeklyContract(contract.id)}
                          className="chamfer-sm min-h-[36px] px-4 font-display text-xs font-extrabold shrink-0 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                          style={{ backgroundColor: orbCore, color: chrome.ctaInk }}
                        >
                          Claim
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid={`go-weekly-${contract.slot}`}
                          onClick={handleQuickGo}
                          className="min-h-[36px] px-3.5 rounded-xl border text-xs font-bold shrink-0 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                          style={{
                            backgroundColor: surface,
                            borderColor: surfaceBorder,
                            color: ink,
                          }}
                        >
                          {getQuestQuickActionLabel(contract.recommendedMode)}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {activeTab === 'odyssey' && (
            <section className="flex flex-col gap-4" data-testid="season-odyssey-panel">
              {/* Monthly Star Odyssey Header Card */}
              <div
                data-testid="season-odyssey-header"
                className="rounded-2xl border p-4 flex flex-col gap-2.5"
                style={{ backgroundColor: skin.palette.bgBottom, borderColor: surfaceBorder }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className="text-[11px] font-bold uppercase tracking-[0.12em]"
                      style={{ color: sweetSpot }}
                    >
                      Monthly Star Odyssey · {odyssey.seasonKey}
                    </p>
                    <h3 className="font-display font-extrabold text-lg mt-0.5">{seasonName}</h3>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className="font-display font-extrabold text-xl tabular-nums"
                      style={{ color: orbCore }}
                    >
                      Tier {odyssey.currentTier}/{odyssey.maxTier}
                    </span>
                    <p className="text-[11px] font-semibold tabular-nums" style={{ color: muted }}>
                      {daysLeftInSeason}d left in season
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: muted }}>
                  Earn Odyssey Points from every flight, Daily Contract (+120), Weekly Operation
                  (+320–400), Star Vault (+280), and Daily Check-In (+90). Built for 2–4 weeks of
                  steady climbing.
                </p>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                    <span style={{ color: ink }}>
                      {odyssey.points.toLocaleString()} Odyssey Pts
                    </span>
                    <span style={{ color: muted }}>
                      {odyssey.nextTier
                        ? `Next: Tier ${odyssey.nextTier.tier} (${odyssey.nextTier.requiredPoints.toLocaleString()} pts)`
                        : 'All 30 Odyssey Tiers Mastered!'}
                    </span>
                  </div>
                  <div
                    className="h-2 w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: surfaceBorder }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(3, odyssey.progressPctToNext)}%`,
                        backgroundColor: sweetSpot,
                      }}
                    />
                  </div>
                </div>

                {/* Parallel Premium Odyssey Track Banner */}
                <div
                  data-testid="odyssey-premium-banner"
                  className="pt-2.5 border-t flex items-center justify-between gap-3"
                  style={{ borderColor: surfaceBorder }}
                >
                  <div className="min-w-0">
                    <p
                      className="text-xs font-extrabold"
                      style={{ color: odyssey.premiumUnlocked ? prismGate : sweetSpot }}
                    >
                      {odyssey.premiumUnlocked
                        ? 'Premium Track Active · Retroactive Claims Unlocked'
                        : 'Star Odyssey Premium Track · $3.99'}
                    </p>
                    <p className="text-[11px]" style={{ color: muted }}>
                      {odyssey.premiumUnlocked
                        ? 'Claim parallel Premium Shards, XP & Boosts on every reached tier.'
                        : 'Unlock parallel Premium rewards across all 30 tiers + 400 Odyssey Pts.'}
                    </p>
                  </div>
                  {!odyssey.premiumUnlocked && (
                    <button
                      type="button"
                      data-testid="odyssey-unlock-premium-btn"
                      onClick={onOpenShopForOdyssey}
                      className="min-h-[36px] px-3.5 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                      style={{
                        backgroundColor: skin.isDark ? sweetSpot : '#B45309',
                        color: skin.isDark ? '#18181B' : '#FFFFFF',
                      }}
                    >
                      Unlock · $3.99
                    </button>
                  )}
                </div>
              </div>

              {/* 30-Tier Escalating Reward Track (Free + Parallel Premium Track) */}
              <div className="flex flex-col gap-2">
                {SEASON_ODYSSEY_TIERS.map((tier) => {
                  const unlocked = odyssey.points >= tier.requiredPoints;
                  const claimed = odyssey.claimedTiers.includes(tier.tier);
                  const claimable = isSeasonTierClaimable(profile, tier.tier, daily.dateKey);
                  const premReward = getOdysseyPremiumTierReward(tier.tier);
                  const premClaimed = odyssey.claimedPremiumTiers.includes(tier.tier);
                  const premClaimable = isSeasonPremiumTierClaimable(
                    profile,
                    tier.tier,
                    daily.dateKey
                  );

                  const perkText =
                    tier.rewardPerk === 'both'
                      ? ' · Shield + 3× 2× Shards'
                      : tier.rewardPerk === 'shield'
                        ? ' · Free Bounce Shield'
                        : tier.rewardPerk === 'doubleShards'
                          ? ' · 3× Double Shards'
                          : '';

                  return (
                    <div
                      key={tier.tier}
                      data-testid={`odyssey-tier-${tier.tier}`}
                      className="rounded-2xl border px-4 py-3 flex flex-col gap-2"
                      style={{
                        backgroundColor: skin.palette.bgBottom,
                        borderColor:
                          claimable || premClaimable
                            ? sweetSpot
                            : tier.isMilestone
                              ? orbCore
                              : surfaceBorder,
                        opacity:
                          claimed && (!odyssey.premiumUnlocked || premClaimed)
                            ? 0.65
                            : unlocked
                              ? 1
                              : 0.84,
                      }}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="font-mono-num text-xs font-extrabold"
                              style={{ color: tier.isMilestone ? sweetSpot : prismGate }}
                            >
                              T{tier.tier}
                            </span>
                            <span className="text-xs font-bold truncate">{tier.label}</span>
                            <span
                              className="font-mono-num text-[10.5px] font-semibold ml-auto shrink-0"
                              style={{ color: muted }}
                            >
                              {tier.requiredPoints.toLocaleString()} pts
                            </span>
                          </div>
                          <p className="text-[11px] mt-0.5 tabular-nums" style={{ color: muted }}>
                            <span className="font-bold" style={{ color: ink }}>
                              +{tier.rewardShards.toLocaleString()} Shards
                            </span>{' '}
                            · +{tier.rewardXp.toLocaleString()} XP
                            {perkText}
                          </p>
                        </div>

                        <button
                          type="button"
                          data-testid={`claim-odyssey-tier-${tier.tier}`}
                          onClick={() => onClaimSeasonTier(tier.tier)}
                          disabled={!claimable}
                          className="chamfer-sm min-h-[34px] px-3 font-display text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                          style={{
                            backgroundColor: claimable
                              ? tier.isMilestone
                                ? sweetSpot
                                : orbCore
                              : surface,
                            color: claimable
                              ? tier.isMilestone
                                ? getContrastInk(sweetSpot)
                                : chrome.ctaInk
                              : muted,
                            border: claimable ? 'none' : `1px solid ${surfaceBorder}`,
                          }}
                        >
                          {claimed ? 'Claimed' : claimable ? 'Claim' : 'Locked'}
                        </button>
                      </div>

                      {/* Parallel Premium Track Row */}
                      {premReward && (
                        <div
                          className="pt-2 border-t flex items-center justify-between gap-3"
                          style={{ borderColor: surfaceBorder }}
                        >
                          <p className="text-[11px] tabular-nums min-w-0 truncate" style={{ color: muted }}>
                            <span
                              className="font-extrabold uppercase tracking-wider mr-1.5"
                              style={{ color: sweetSpot }}
                            >
                              Premium
                            </span>
                            <span className="font-bold" style={{ color: ink }}>
                              +{premReward.shards.toLocaleString()} Shards
                            </span>{' '}
                            · +{premReward.xp.toLocaleString()} XP
                            {premReward.perk === 'both'
                              ? ' · Shield + 3× 2×'
                              : premReward.perk === 'doubleShards'
                                ? ' · 2× Shards'
                                : premReward.perk === 'shield'
                                  ? ' · Shield'
                                  : ''}
                          </p>
                          <button
                            type="button"
                            data-testid={`claim-odyssey-premium-${tier.tier}`}
                            onClick={() =>
                              odyssey.premiumUnlocked
                                ? onClaimSeasonPremiumTier(tier.tier)
                                : onOpenShopForOdyssey()
                            }
                            disabled={odyssey.premiumUnlocked && !premClaimable}
                            className="min-h-[30px] px-2.5 rounded-lg text-[11px] font-extrabold shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                            style={{
                              backgroundColor: premClaimable
                                ? skin.isDark
                                  ? sweetSpot
                                  : '#B45309'
                                : 'transparent',
                              color: premClaimable
                                ? skin.isDark
                                  ? '#18181B'
                                  : '#FFFFFF'
                                : odyssey.premiumUnlocked
                                  ? muted
                                  : skin.isDark
                                    ? sweetSpot
                                    : '#B45309',
                              border: premClaimable
                                ? 'none'
                                : `1px solid ${
                                    odyssey.premiumUnlocked
                                      ? surfaceBorder
                                      : skin.isDark
                                        ? sweetSpot
                                        : '#B45309'
                                  }`,
                            }}
                          >
                            {!odyssey.premiumUnlocked
                              ? 'Pass'
                              : premClaimed
                                ? 'Claimed'
                                : premClaimable
                                  ? 'Claim'
                                  : 'Locked'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
