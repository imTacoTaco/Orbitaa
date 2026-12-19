import React, { useMemo, useState } from 'react';
import { getLocalDateKey } from '../game/prng';
import {
  ALTITUDE_ZONES,
  canClaimLoginReward,
  getAltitudeZone,
  getCollectionSummary,
  getNextAltitudeZone,
  getNextLoginStreakDay,
  getPilotMasteryBonuses,
  getRankFromXp,
  getSeasonOdysseyProgress,
  getTrophyProgress,
  isTrophyReady,
  LOGIN_STREAK_REWARDS,
  MASTERY_TROPHIES,
  PILOT_RANK_PERKS,
  PlayerProfile,
} from '../game/rules';
import { GameSkin } from '../game/skins';
import { getContrastInk, getUiChrome } from './uiTheme';

interface ProgressionDrawerProps {
  profile: PlayerProfile;
  skin: GameSkin;
  onClaimLoginReward: () => void;
  onClaimTrophy: (trophyId: string) => void;
  onJumpToStyle: () => void;
  onJumpToUpgrades: () => void;
  onJumpToMissions: () => void;
  onClose: () => void;
}

type ProgressTab = 'overview' | 'trophies' | 'history';

export const ProgressionDrawer: React.FC<ProgressionDrawerProps> = ({
  profile,
  skin,
  onClaimLoginReward,
  onClaimTrophy,
  onJumpToStyle,
  onJumpToUpgrades,
  onJumpToMissions,
  onClose,
}) => {
  const [tab, setTab] = useState<ProgressTab>('overview');
  const todayKey = getLocalDateKey();

  const { ink, muted, surface, surfaceBorder, bgBottom, orbCore, sweetSpot, prismGate } =
    skin.palette;
  const chrome = getUiChrome(skin);

  const rank = useMemo(() => getRankFromXp(profile.xp), [profile.xp]);
  const pilotBonuses = useMemo(() => getPilotMasteryBonuses(rank.level), [rank.level]);
  const peakZone = useMemo(() => getAltitudeZone(profile.bestAltitude), [profile.bestAltitude]);
  const nextZoneToConquer = useMemo(
    () => getNextAltitudeZone(profile.bestAltitude),
    [profile.bestAltitude]
  );
  const summary = useMemo(() => getCollectionSummary(profile), [profile]);
  const odyssey = useMemo(() => getSeasonOdysseyProgress(profile, todayKey), [profile, todayKey]);
  const loginClaimable = canClaimLoginReward(profile, todayKey);
  const activeLoginDay = getNextLoginStreakDay(profile, todayKey);
  const readyTrophiesCount = MASTERY_TROPHIES.filter((t) => isTrophyReady(profile, t)).length;

  const snapAccuracyPct =
    profile.totalSnaps > 0
      ? Math.min(100, Math.round((profile.totalPerfectSnaps / profile.totalSnaps) * 100))
      : 0;

  const collectionRows = [
    {
      label: '3D Themes',
      owned: summary.skinsOwned,
      total: summary.skinsTotal,
      color: orbCore,
      actionLabel: 'Atelier',
      onAction: onJumpToStyle,
    },
    {
      label: '3D Trails',
      owned: summary.trailsOwned,
      total: summary.trailsTotal,
      color: prismGate,
      actionLabel: 'Atelier',
      onAction: onJumpToStyle,
    },
    {
      label: '3D Worlds',
      owned: summary.worldsOwned,
      total: summary.worldsTotal,
      color: sweetSpot,
      actionLabel: 'Atelier',
      onAction: onJumpToStyle,
    },
    {
      label: 'Campaign Missions',
      owned: summary.missionsCleared,
      total: summary.missionsTotal,
      color: prismGate,
      actionLabel: 'Missions',
      onAction: onJumpToMissions,
    },
    {
      label: 'Workshop Gear',
      owned: summary.upgradeTiers,
      total: summary.upgradeTiersTotal,
      color: orbCore,
      actionLabel: 'Gear',
      onAction: onJumpToUpgrades,
    },
    {
      label: 'Mastery Trophies',
      owned: summary.trophiesClaimed,
      total: summary.trophiesTotal,
      color: sweetSpot,
      actionLabel: 'View',
      onAction: () => setTab('trophies'),
    },
  ];

  const careerStats = [
    { label: 'Endless Best', value: profile.bestEndlessScore.toLocaleString() },
    { label: '60s Blitz Best', value: profile.bestBlitzScore.toLocaleString() },
    { label: 'Peak Altitude', value: `${profile.bestAltitude.toLocaleString()}m` },
    { label: 'Total Climbed', value: `${profile.totalAltitudeClimbed.toLocaleString()}m` },
    { label: 'Odyssey Pass', value: `T${odyssey.currentTier}/${odyssey.maxTier}` },
    { label: 'Days Checked In', value: `${profile.totalLoginDays || 0}d` },
    { label: 'Snap Accuracy', value: `${snapAccuracyPct}%` },
    { label: 'Total Runs', value: profile.totalRunsPlayed.toLocaleString() },
  ];

  const modeLabelMap: Record<string, string> = {
    endless: 'Endless',
    blitz: '60s Blitz',
    daily: 'Daily',
    mission: 'Mission',
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: chrome.backdropScrim,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Career progression and mastery"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-modal-enter w-full max-w-2xl max-h-[88vh] rounded-t-xl sm:rounded-xl border shadow-2xl flex flex-col overflow-hidden"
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
            <h2 className="font-display font-extrabold text-xl">Career Progression</h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums" style={{ color: muted }}>
              Lv.{rank.level} {rank.title} · {summary.overallMasteryPct}% Overall Mastery ·{' '}
              <span className="font-mono-num font-bold" style={{ color: ink }}>
                {profile.shards.toLocaleString()} Shards
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close progression"
            className="w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Sub-Tabs */}
        <div
          className="px-6 py-3 border-b flex items-center justify-between gap-3"
          style={{ borderColor: surfaceBorder }}
        >
          <div
            className="flex items-center p-1 rounded-xl border gap-1"
            style={{ backgroundColor: bgBottom, borderColor: surfaceBorder }}
            role="tablist"
            aria-label="Progression sections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'overview'}
              data-testid="progress-tab-overview"
              onClick={() => setTab('overview')}
              className="min-h-[38px] px-4 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: tab === 'overview' ? surface : 'transparent',
                color: tab === 'overview' ? ink : muted,
              }}
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'trophies'}
              data-testid="progress-tab-trophies"
              onClick={() => setTab('trophies')}
              className="min-h-[38px] px-4 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: tab === 'trophies' ? surface : 'transparent',
                color: tab === 'trophies' ? ink : muted,
              }}
            >
              {readyTrophiesCount > 0
                ? `Trophies (${readyTrophiesCount})`
                : `Trophies (${summary.trophiesClaimed}/${summary.trophiesTotal})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'history'}
              data-testid="progress-tab-history"
              onClick={() => setTab('history')}
              className="min-h-[38px] px-4 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: tab === 'history' ? surface : 'transparent',
                color: tab === 'history' ? ink : muted,
              }}
            >
              Run Log ({profile.recentRuns.length})
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto thin-scroll flex flex-col gap-5">
          {tab === 'overview' && (
            <>
              {/* Pilot Rank & Overall Mastery Card */}
              <section
                className="rounded-2xl border p-4 flex flex-col gap-3"
                style={{ backgroundColor: bgBottom, borderColor: surfaceBorder }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className="text-[11px] font-bold uppercase tracking-[0.12em]"
                      style={{ color: muted }}
                    >
                      Pilot Mastery · Lv.1–100 Ladder
                    </p>
                    <h3 className="font-display font-extrabold text-xl mt-0.5">
                      Lv.{rank.level} {rank.title}
                    </h3>
                    <p className="text-xs font-medium tabular-nums mt-0.5" style={{ color: muted }}>
                      {rank.xpIntoLevel.toLocaleString()} / {rank.xpForNextLevel.toLocaleString()} XP to Lv.
                      {rank.level + 1} ·{' '}
                      <span style={{ color: prismGate }} className="font-bold">
                        +{Math.round((pilotBonuses.scoreMultiplier - 1) * 100)}% Score Mastery
                      </span>{' '}
                      (+2%/Lv)
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      data-testid="progress-mastery-pct"
                      className="font-display font-extrabold text-3xl leading-none tabular-nums"
                      style={{ color: sweetSpot }}
                    >
                      {summary.overallMasteryPct}%
                    </span>
                    <p className="text-[11px] font-semibold mt-0.5" style={{ color: muted }}>
                      Complete
                    </p>
                  </div>
                </div>

                <div
                  className="h-2.5 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: surfaceBorder }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(4, rank.progressPct)}%`,
                      backgroundColor: orbCore,
                    }}
                  />
                </div>
              </section>

              {/* Altitude Zones — Escalating Atmospheric Difficulty Ladder */}
              <section
                data-testid="career-altitude-zones"
                className="rounded-2xl border p-4 flex flex-col gap-3"
                style={{ backgroundColor: bgBottom, borderColor: surfaceBorder }}
              >
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="font-display font-bold text-base">Altitude Zones</h3>
                    <p className="text-xs mt-0.5" style={{ color: muted }}>
                      Higher altitude accelerates orbits, hazards & abyss — multiplying your score.
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-bold tabular-nums" style={{ color: peakZone.accent }}>
                    Peak: {profile.bestAltitude.toLocaleString()}m ({peakZone.name})
                  </span>
                </div>

                {nextZoneToConquer && (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                      <span style={{ color: muted }}>
                        Next Zone: <strong style={{ color: ink }}>{nextZoneToConquer.name}</strong> ({nextZoneToConquer.minAltitude}m)
                      </span>
                      <span className="font-mono-num" style={{ color: nextZoneToConquer.accent }}>
                        {Math.max(0, nextZoneToConquer.minAltitude - profile.bestAltitude)}m to go
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: surfaceBorder }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              4,
                              Math.round(
                                ((profile.bestAltitude - peakZone.minAltitude) /
                                  Math.max(1, nextZoneToConquer.minAltitude - peakZone.minAltitude)) *
                                  100
                              )
                            )
                          )}%`,
                          backgroundColor: nextZoneToConquer.accent,
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALTITUDE_ZONES.map((z) => {
                    const conquered = profile.bestAltitude >= z.minAltitude;
                    return (
                      <div
                        key={z.id}
                        className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: surface,
                          borderColor: conquered ? z.accent : surfaceBorder,
                          opacity: conquered ? 1 : 0.72,
                        }}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: z.accent }}
                            />
                            <span className="text-xs font-extrabold truncate">
                              Z{z.index + 1} · {z.name}
                            </span>
                            <span
                              className="font-mono-num text-[11px] font-bold shrink-0"
                              style={{ color: z.accent }}
                            >
                              {Number.isInteger(z.scoreMultiplier * 10)
                                ? `${z.scoreMultiplier.toFixed(1)}×`
                                : `${z.scoreMultiplier.toFixed(2)}×`}
                            </span>
                          </div>
                          <p className="text-[11px] leading-snug mt-0.5" style={{ color: muted }}>
                            {z.tagline}
                          </p>
                        </div>
                        <span
                          className="font-mono-num text-[11px] font-bold shrink-0"
                          style={{ color: conquered ? z.accent : muted }}
                        >
                          {conquered ? 'Reached' : `${z.minAltitude}m`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Permanent Pilot Mastery Perks Ladder */}
              <section
                data-testid="career-pilot-perks"
                className="rounded-2xl border p-4 flex flex-col gap-3"
                style={{ backgroundColor: bgBottom, borderColor: surfaceBorder }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-base">Pilot Mastery Perks</h3>
                    <p className="text-xs mt-0.5" style={{ color: muted }}>
                      Permanent flight skills unlocked automatically as your Pilot Rank climbs.
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-bold shrink-0" style={{ color: prismGate }}>
                    {PILOT_RANK_PERKS.filter((p) => rank.level >= p.unlockLevel).length}/{PILOT_RANK_PERKS.length} Active
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PILOT_RANK_PERKS.map((perk) => {
                    const unlocked = rank.level >= perk.unlockLevel;
                    return (
                      <div
                        key={perk.id}
                        className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2.5"
                        style={{
                          backgroundColor: surface,
                          borderColor: unlocked ? prismGate : surfaceBorder,
                          opacity: unlocked ? 1 : 0.72,
                        }}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold">{perk.title}</p>
                          <p className="text-[11px] leading-snug mt-0.5" style={{ color: muted }}>
                            {perk.summary}
                          </p>
                        </div>
                        <span
                          className="font-mono-num text-[11px] font-extrabold shrink-0"
                          style={{ color: unlocked ? prismGate : muted }}
                        >
                          {unlocked ? 'Active' : `Lv.${perk.unlockLevel}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 7-Day Comeback Login Streak Ladder */}
              <section
                className="rounded-2xl border p-4 flex flex-col gap-3"
                style={{
                  backgroundColor: bgBottom,
                  borderColor: loginClaimable ? sweetSpot : surfaceBorder,
                }}
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="font-display font-bold text-base">7-Day Comeback Streak</h3>
                    <p className="text-xs mt-0.5" style={{ color: muted }}>
                      {loginClaimable
                        ? `Day ${activeLoginDay} bonus is ready to claim now`
                        : `Day ${profile.loginStreakDay} claimed · Return tomorrow for Day ${
                            profile.loginStreakDay >= 7 ? 1 : profile.loginStreakDay + 1
                          }!`}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="claim-login-streak"
                    onClick={onClaimLoginReward}
                    disabled={!loginClaimable}
                    className="chamfer-sm min-h-[42px] px-4 font-display font-bold text-xs cursor-pointer disabled:opacity-55 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                    style={{
                      backgroundColor: loginClaimable ? sweetSpot : surface,
                      color: loginClaimable ? getContrastInk(sweetSpot) : muted,
                      border: loginClaimable ? 'none' : `1px solid ${surfaceBorder}`,
                    }}
                  >
                    {loginClaimable ? `Claim Day ${activeLoginDay}` : 'Claimed Today'}
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {LOGIN_STREAK_REWARDS.map((tier) => {
                    const isClaimed =
                      (!loginClaimable && tier.day <= profile.loginStreakDay) ||
                      (loginClaimable && tier.day < activeLoginDay);
                    const isCurrent = loginClaimable && tier.day === activeLoginDay;

                    return (
                      <div
                        key={tier.day}
                        className="rounded-xl border p-2 flex flex-col items-center justify-between text-center gap-1"
                        style={{
                          backgroundColor: isCurrent
                            ? skin.isDark
                              ? 'rgba(250, 204, 21, 0.14)'
                              : 'rgba(245, 158, 11, 0.14)'
                            : surface,
                          borderColor: isCurrent
                            ? sweetSpot
                            : isClaimed
                              ? prismGate
                              : surfaceBorder,
                          opacity: isClaimed ? 0.72 : 1,
                        }}
                      >
                        <span
                          className="text-[10px] font-bold uppercase"
                          style={{ color: isCurrent ? sweetSpot : muted }}
                        >
                          D{tier.day}
                        </span>
                        <span className="font-mono-num text-[11px] font-extrabold leading-tight">
                          +{tier.shards}
                        </span>
                        <span
                          className="text-[9.5px] font-semibold leading-tight"
                          style={{ color: isClaimed ? prismGate : muted }}
                        >
                          {isClaimed
                            ? 'Done'
                            : tier.perk === 'shield'
                              ? '+Shield'
                              : tier.perk === 'doubleShards'
                                ? '+2x'
                                : `+${tier.xp}XP`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Collection Mastery Bars */}
              <section className="flex flex-col gap-2.5">
                <h3 className="font-display font-bold text-base">Collection Progress</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {collectionRows.map((row) => {
                    const pct = Math.min(100, Math.round((row.owned / Math.max(1, row.total)) * 100));
                    return (
                      <div
                        key={row.label}
                        className="rounded-2xl border p-3.5 flex flex-col gap-2"
                        style={{ backgroundColor: bgBottom, borderColor: surfaceBorder }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{row.label}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-xs font-bold" style={{ color: muted }}>
                              {row.owned}/{row.total}
                            </span>
                            <button
                              type="button"
                              onClick={row.onAction}
                              className="text-[11px] font-bold underline underline-offset-2 cursor-pointer"
                              style={{ color: row.color }}
                            >
                              {row.actionLabel}
                            </button>
                          </div>
                        </div>
                        <div
                          className="h-1.5 w-full rounded-full overflow-hidden"
                          style={{ backgroundColor: surfaceBorder }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: row.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Career Records Grid */}
              <section className="flex flex-col gap-2.5">
                <h3 className="font-display font-bold text-base">Career Telemetry</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {careerStats.map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-2xl border p-3 flex flex-col gap-0.5"
                      style={{ backgroundColor: bgBottom, borderColor: surfaceBorder }}
                    >
                      <span className="text-[11px] font-medium" style={{ color: muted }}>
                        {stat.label}
                      </span>
                      <span className="font-mono-num text-base font-extrabold">{stat.value}</span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {tab === 'trophies' && (
            <section className="flex flex-col gap-2.5">
              {MASTERY_TROPHIES.map((trophy) => {
                const claimed = profile.claimedTrophies.includes(trophy.id);
                const ready = isTrophyReady(profile, trophy);
                const progress = getTrophyProgress(profile, trophy);
                const pct = Math.min(100, Math.round((progress / trophy.target) * 100));

                return (
                  <div
                    key={trophy.id}
                    className="rounded-2xl border p-4 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: bgBottom,
                      borderColor: ready ? sweetSpot : surfaceBorder,
                    }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold truncate">{trophy.title}</p>
                        <span className="font-mono-num text-xs font-semibold shrink-0" style={{ color: muted }}>
                          {progress.toLocaleString()}/{trophy.target.toLocaleString()}
                        </span>
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: muted }}>
                        {trophy.description} · +{trophy.rewardShards} Shards · +{trophy.rewardXp} XP
                      </p>
                      <div
                        className="mt-2 h-1.5 w-full rounded-full overflow-hidden"
                        style={{ backgroundColor: surfaceBorder }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: claimed ? prismGate : sweetSpot,
                          }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`claim-trophy-${trophy.id}`}
                      onClick={() => onClaimTrophy(trophy.id)}
                      disabled={!ready}
                      className="chamfer-sm min-h-[42px] px-4 font-display text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                      style={{
                        backgroundColor: ready ? orbCore : surface,
                        color: ready ? chrome.ctaInk : muted,
                        border: ready ? 'none' : `1px solid ${surfaceBorder}`,
                      }}
                    >
                      {claimed ? 'Earned' : ready ? 'Claim' : `${pct}%`}
                    </button>
                  </div>
                );
              })}
            </section>
          )}

          {tab === 'history' && (
            <section className="flex flex-col gap-2.5">
              {profile.recentRuns.length === 0 ? (
                <div
                  className="rounded-2xl border p-8 text-center flex flex-col items-center gap-2"
                  style={{ backgroundColor: bgBottom, borderColor: surfaceBorder }}
                >
                  <p className="font-display font-bold text-base">No Runs Logged Yet</p>
                  <p className="text-xs max-w-xs" style={{ color: muted }}>
                    Complete your first orbital climb in Endless, 60s Blitz, Missions, or Daily to
                    track your recent performances here.
                  </p>
                </div>
              ) : (
                profile.recentRuns.map((run) => (
                  <div
                    key={run.id}
                    className="rounded-2xl border px-4 py-3 flex items-center justify-between gap-3"
                    style={{ backgroundColor: bgBottom, borderColor: surfaceBorder }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-sm">
                          {modeLabelMap[run.mode] ?? run.mode}
                        </span>
                        <span className="text-[11px] font-medium" style={{ color: muted }}>
                          {run.dateKey}
                        </span>
                      </div>
                      <p className="text-xs font-mono-num mt-0.5" style={{ color: muted }}>
                        {run.altitude}m · {run.maxCombo}x max · {run.perfectSnaps} perfects · +
                        {run.shardsEarned} Shards
                      </p>
                    </div>
                    <span className="font-display font-extrabold text-xl tabular-nums shrink-0">
                      {run.score.toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
