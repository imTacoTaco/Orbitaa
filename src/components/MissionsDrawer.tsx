import React, { useMemo, useState } from 'react';
import { Lock, Play } from 'lucide-react';
import {
  CAMPAIGN_MISSIONS,
  CHAPTER_META,
  formatMissionGoalLabel,
  formatMissionTargetValue,
  getMissionConditionTags,
  MissionDifficultyTier,
} from '../game/missions';
import {
  CONSTELLATION_STAR_CHESTS,
  isStarChestReady,
  PlayerProfile,
} from '../game/rules';
import { GameSkin } from '../game/skins';
import { getContrastInk, getUiChrome } from './uiTheme';

interface MissionsDrawerProps {
  profile: PlayerProfile;
  skin: GameSkin;
  onPlayMission: (missionIndex: number) => void;
  onClaimStarChest: (chestId: string) => void;
  onClose: () => void;
}

const CHAPTERS = [1, 2, 3, 4] as const;
type ChapterFilter = 'all' | 1 | 2 | 3 | 4;

export const MissionsDrawer: React.FC<MissionsDrawerProps> = ({
  profile,
  skin,
  onPlayMission,
  onClaimStarChest,
  onClose,
}) => {
  const { ink, muted, surface, surfaceBorder, orbCore, sweetSpot, prismGate } = skin.palette;

  const defaultSelected = Math.min(profile.highestUnlockedMission, CAMPAIGN_MISSIONS.length - 1);
  const [selectedIndex, setSelectedIndex] = useState<number>(defaultSelected);
  const [chapterFilter, setChapterFilter] = useState<ChapterFilter>('all');

  const selectedMission = CAMPAIGN_MISSIONS[selectedIndex] ?? CAMPAIGN_MISSIONS[0];
  const selectedUnlocked = selectedMission.index <= profile.highestUnlockedMission;
  const selectedStars: number = profile.missionStars[selectedMission.index] ?? 0;
  const selectedConditions = useMemo(
    () => getMissionConditionTags(selectedMission),
    [selectedMission]
  );

  const totalStars = Object.values(profile.missionStars).reduce((acc, s) => acc + s, 0);
  const clearedTotal = Object.keys(profile.missionStars).length;
  const maxStars = CAMPAIGN_MISSIONS.length * 3;

  const chrome = getUiChrome(skin);
  const subtleBg = chrome.subtleBg;
  const tierColor = (tier: MissionDifficultyTier): string => {
    switch (tier) {
      case 'Novice':
        return prismGate;
      case 'Skilled':
        return '#10B981';
      case 'Veteran':
        return sweetSpot;
      case 'Master':
        return orbCore;
    }
  };

  const visibleChapters =
    chapterFilter === 'all' ? CHAPTERS : ([chapterFilter] as readonly (1 | 2 | 3 | 4)[]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: chrome.backdropScrim,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Campaign missions"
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
          className="px-5 sm:px-6 py-4 border-b flex items-center justify-between gap-4 shrink-0"
          style={{ borderColor: surfaceBorder }}
        >
          <div>
            <h2 className="font-display font-extrabold text-xl">Constellation Missions</h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums" style={{ color: muted }}>
              {clearedTotal} of {CAMPAIGN_MISSIONS.length} cleared · 4 Chapters ·{' '}
              <span style={{ color: sweetSpot }} className="font-bold">
                ★ {totalStars}/{maxStars}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close campaign missions"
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

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto thin-scroll flex flex-col gap-5">
          {/* Selected Mission Briefing Card (always crystal-clear instructions & difficulty) */}
          <section
            data-testid="mission-briefing-panel"
            className="rounded-2xl border p-4 sm:p-5 flex flex-col gap-3.5"
            style={{
              backgroundColor: skin.palette.bgBottom,
              borderColor: selectedUnlocked ? orbCore : surfaceBorder,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p
                  className="text-xs font-semibold tabular-nums"
                  style={{ color: muted }}
                >
                  <span>Mission {selectedMission.index + 1}</span>
                  <span aria-hidden="true"> · </span>
                  <span>Ch.{selectedMission.chapter} {selectedMission.chapterTitle}</span>
                  <span aria-hidden="true"> · </span>
                  <span
                    className="font-bold"
                    style={{ color: tierColor(selectedMission.difficultyTier) }}
                  >
                    {selectedMission.difficultyTier}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>{selectedMission.estimatedDuration}</span>
                </p>
                <h3 className="font-display font-extrabold text-lg sm:text-xl leading-tight mt-1">
                  {selectedMission.name}
                </h3>
              </div>

              <span
                className="font-mono-num text-sm font-bold shrink-0"
                style={{ color: selectedStars > 0 ? sweetSpot : muted }}
                aria-label={`${selectedStars} of 3 stars`}
              >
                {'★'.repeat(selectedStars)}
                {'☆'.repeat(3 - selectedStars)}
              </span>
            </div>

            {/* Plain-English Instruction Block */}
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-bold" style={{ color: ink }}>
                What to do
              </p>
              <p className="text-xs sm:text-[13px] leading-relaxed" style={{ color: ink }}>
                {selectedMission.howToComplete}
              </p>
              <p className="text-xs leading-relaxed mt-0.5" style={{ color: muted }}>
                {selectedMission.tacticalNote}
              </p>
            </div>

            {/* Active Conditions (clean unboxed typographic metadata) */}
            <div
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold"
              style={{ color: muted }}
            >
              {selectedConditions.map((cond, idx) => (
                <React.Fragment key={cond}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>{cond}</span>
                </React.Fragment>
              ))}
            </div>

            {/* 3-Star Targets Breakdown */}
            <div
              className="grid grid-cols-3 gap-2 pt-3 border-t text-xs tabular-nums"
              style={{ borderColor: surfaceBorder }}
            >
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold" style={{ color: muted }}>
                  ★ Clear
                </span>
                <span className="font-mono-num font-bold mt-0.5" style={{ color: ink }}>
                  {formatMissionTargetValue(selectedMission.goalType, selectedMission.goalTarget)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold" style={{ color: muted }}>
                  ★★ Strong
                </span>
                <span className="font-mono-num font-bold mt-0.5" style={{ color: ink }}>
                  {formatMissionTargetValue(selectedMission.goalType, selectedMission.twoStarTarget)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold" style={{ color: muted }}>
                  ★★★ Mastery
                </span>
                <span className="font-mono-num font-bold mt-0.5" style={{ color: sweetSpot }}>
                  {formatMissionTargetValue(
                    selectedMission.goalType,
                    selectedMission.threeStarTarget
                  )}
                </span>
              </div>
            </div>

            {/* Launch Footer */}
            <div
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t"
              style={{ borderColor: surfaceBorder }}
            >
              <div className="text-xs tabular-nums" style={{ color: muted }}>
                {selectedStars === 0 ? (
                  <>
                    First-clear reward:{' '}
                    <span className="font-bold" style={{ color: prismGate }}>
                      +{selectedMission.rewardShards} Shards
                    </span>{' '}
                    ·{' '}
                    <span className="font-bold" style={{ color: ink }}>
                      +{selectedMission.rewardXp} XP
                    </span>
                  </>
                ) : (
                  <>
                    Cleared ({selectedStars}★) · Replay for +{selectedMission.rewardXp} XP &amp; 3★
                    Mastery
                  </>
                )}
              </div>

              <button
                type="button"
                data-testid="launch-selected-mission"
                disabled={!selectedUnlocked}
                onClick={() => onPlayMission(selectedMission.index)}
                className="chamfer-sm min-h-[44px] px-5 font-display font-extrabold uppercase tracking-wider text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: selectedUnlocked ? orbCore : surface,
                  color: selectedUnlocked ? chrome.ctaInk : muted,
                  border: selectedUnlocked ? 'none' : `1px solid ${surfaceBorder}`,
                }}
              >
                {selectedUnlocked ? (
                  <>
                    <Play size={15} fill="currentColor" />
                    <span>
                      {selectedStars > 0
                        ? `Replay Mission ${selectedMission.index + 1}`
                        : `Launch Mission ${selectedMission.index + 1}`}
                    </span>
                  </>
                ) : (
                  <>
                    <Lock size={14} />
                    <span>Clear Mission {selectedMission.index} to Unlock</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Constellation Star Chests: Long-Term 3★ Mastery Vaults (15★ / 30★ / 45★ / 60★) */}
          <section
            data-testid="constellation-star-chests"
            className="rounded-2xl border p-4 flex flex-col gap-3"
            style={{ backgroundColor: skin.palette.bgBottom, borderColor: surfaceBorder }}
          >
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <div>
                <h3 className="font-display font-bold text-sm">Constellation Star Vaults</h3>
                <p className="text-[11px] mt-0.5" style={{ color: muted }}>
                  Replay chapters for ★★ and ★★★ Mastery to unlock high-tier Shard &amp; Odyssey vaults.
                </p>
              </div>
              <span className="font-mono-num text-xs font-bold tabular-nums" style={{ color: sweetSpot }}>
                ★ {totalStars} / {maxStars}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CONSTELLATION_STAR_CHESTS.map((chest) => {
                const claimed = profile.claimedStarChests.includes(chest.id);
                const ready = isStarChestReady(profile, chest);
                const pct = Math.min(100, Math.round((totalStars / chest.starsRequired) * 100));
                return (
                  <div
                    key={chest.id}
                    className="rounded-xl border p-2.5 flex flex-col justify-between gap-2"
                    style={{
                      backgroundColor: surface,
                      borderColor: ready ? sweetSpot : surfaceBorder,
                      opacity: claimed ? 0.68 : 1,
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold tabular-nums">
                        <span style={{ color: sweetSpot }}>★ {chest.starsRequired}</span>
                        <span className="font-mono-num" style={{ color: prismGate }}>
                          +{chest.rewardShards}
                        </span>
                      </div>
                      <p className="text-[11px] font-bold truncate mt-0.5">{chest.title}</p>
                      <p className="text-[10px] leading-tight mt-0.5" style={{ color: muted }}>
                        +{chest.rewardXp} XP ·{' '}
                        {chest.rewardPerk === 'both'
                          ? 'Shield & 2×'
                          : chest.rewardPerk === 'shield'
                            ? 'Shield'
                            : '3× 2× Shards'}
                      </p>
                    </div>

                    <button
                      type="button"
                      data-testid={`claim-star-chest-${chest.id}`}
                      onClick={() => onClaimStarChest(chest.id)}
                      disabled={!ready}
                      className="min-h-[32px] w-full rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-55 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
                      style={{
                        backgroundColor: ready ? sweetSpot : subtleBg,
                        color: ready ? getContrastInk(sweetSpot) : muted,
                      }}
                    >
                      {claimed ? 'Opened' : ready ? 'Claim' : `${pct}%`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Interactive Chapter Filter Tabs */}
          <div
            className="grid grid-cols-5 gap-1 p-1 rounded-xl"
            style={{ backgroundColor: subtleBg }}
            role="tablist"
            aria-label="Filter missions by chapter"
          >
            {(
              [
                { id: 'all', label: 'All (20)' },
                { id: 1, label: 'Ch.1' },
                { id: 2, label: 'Ch.2' },
                { id: 3, label: 'Ch.3' },
                { id: 4, label: 'Ch.4' },
              ] as const
            ).map((tab) => {
              const active = chapterFilter === tab.id;
              return (
                <button
                  key={String(tab.id)}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`missions-chapter-tab-${tab.id}`}
                  onClick={() => setChapterFilter(tab.id)}
                  className="min-h-[38px] px-2 rounded-md font-display uppercase tracking-wider text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? ink : 'transparent',
                    color: active ? (skin.isDark ? '#07111B' : '#FFFFFF') : muted,
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Chapters & Mission Grid */}
          {visibleChapters.map((chapterNum) => {
            const chapterMissions = CAMPAIGN_MISSIONS.filter((m) => m.chapter === chapterNum);
            const meta = CHAPTER_META[chapterNum];
            const clearedInChapter = chapterMissions.filter(
              (m) => (profile.missionStars[m.index] ?? 0) > 0
            ).length;

            return (
              <section key={chapterNum} className="flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display font-bold text-base">
                      0{chapterNum}. {meta.title}
                    </h3>
                    <span
                      className="text-xs font-mono-num font-semibold tabular-nums shrink-0"
                      style={{ color: muted }}
                    >
                      <span style={{ color: tierColor(meta.tier) }}>{meta.tier}</span> ·{' '}
                      {clearedInChapter}/{chapterMissions.length}
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: muted }}>
                    {meta.summary}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {chapterMissions.map((mission) => {
                    const unlocked = mission.index <= profile.highestUnlockedMission;
                    const stars: number = profile.missionStars[mission.index] ?? 0;
                    const isCurrent = mission.index === profile.highestUnlockedMission;
                    const isSelected = mission.index === selectedIndex;

                    return (
                      <button
                        key={mission.index}
                        type="button"
                        data-testid={`mission-card-${mission.index}`}
                        onClick={() => {
                          if (isSelected && unlocked) {
                            onPlayMission(mission.index);
                          } else {
                            setSelectedIndex(mission.index);
                          }
                        }}
                        className="text-left rounded-2xl border p-4 flex flex-col justify-between gap-2 transition-transform duration-150 hover:scale-[1.01] active:scale-[0.985] cursor-pointer"
                        style={{
                          backgroundColor: skin.palette.bgBottom,
                          borderColor: isSelected
                            ? orbCore
                            : isCurrent
                              ? prismGate
                              : surfaceBorder,
                          opacity: unlocked ? 1 : 0.62,
                          color: ink,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span
                              className="text-[11px] font-mono-num font-bold"
                              style={{
                                color: isSelected ? orbCore : isCurrent ? prismGate : muted,
                              }}
                            >
                              Mission {mission.index + 1} · {mission.estimatedDuration}
                              {!unlocked ? ' · Locked' : isCurrent ? ' · Next' : ''}
                            </span>
                            <p className="font-display font-bold text-sm leading-tight truncate mt-0.5">
                              {mission.name}
                            </p>
                          </div>
                          <span
                            className="font-mono-num text-xs font-bold shrink-0"
                            style={{ color: stars > 0 ? sweetSpot : muted }}
                            aria-label={`${stars} of 3 stars`}
                          >
                            {'★'.repeat(stars)}
                            {'☆'.repeat(3 - stars)}
                          </span>
                        </div>

                        <p className="text-xs leading-snug" style={{ color: muted }}>
                          {mission.subtitle}
                        </p>

                        <div
                          className="flex items-center justify-between text-[11px] font-mono-num font-semibold pt-2 border-t tabular-nums"
                          style={{ borderColor: surfaceBorder, color: muted }}
                        >
                          <span style={{ color: unlocked ? ink : muted }}>
                            Goal: {formatMissionGoalLabel(mission)}
                          </span>
                          <span style={{ color: stars === 0 ? prismGate : muted }}>
                            {stars === 0 ? `+${mission.rewardShards} ★` : 'Replay'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
