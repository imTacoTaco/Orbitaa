import React, { useMemo } from 'react';
import {
  Activity,
  BarChart3,
  Crown,
  Disc3,
  Gem,
  Gift,
  HelpCircle,
  Music2,
  Play,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { SOUND_PROFILES } from '../game/audio';
import { CAMPAIGN_MISSIONS, formatMissionGoalLabel, getMissionByIndex } from '../game/missions';
import { DailyChallengeConfig } from '../game/prng';
import {
  canClaimDailyChest,
  canClaimDailyMasteryBonus,
  canClaimFreeDailySpin,
  canClaimLoginReward,
  canClaimWeeklyGrandCrate,
  GameMode,
  getAltitudeZone,
  getDailyQuests,
  getRankFromXp,
  getSeasonOdysseyProgress,
  getWeeklyContracts,
  isDailyQuestReady,
  isMilestoneReady,
  isTrophyReady,
  isWeeklyContractReady,
  MASTERY_TROPHIES,
  MILESTONE_REWARDS,
  PILOT_RANK_PERKS,
  PlayerProfile,
  SCREEN_SHAKE_PRESETS,
} from '../game/rules';
import {
  BACKGROUND_WORLDS,
  GAME_SKINS,
  GameSkin,
  getTrailById,
  TRAIL_STYLES,
} from '../game/skins';
import { OrbitaLogo } from './OrbitaLogo';
import { getUiChrome } from './uiTheme';

interface TitleOverlayProps {
  profile: PlayerProfile;
  skin: GameSkin;
  daily: DailyChallengeConfig;
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onStartSelectedMode: () => void;
  onOpenMissions: () => void;
  onOpenUpgrades: () => void;
  onOpenProgress: () => void;
  onOpenSkins: () => void;
  onOpenRanks: () => void;
  onOpenRewards: () => void;
  onOpenWheel: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onCycleScreenShake: () => void;
  onCycleSoundProfile: () => void;
  onStartTutorial: () => void;
}

const MODE_OPTIONS: Array<{ id: GameMode; label: string }> = [
  { id: 'endless', label: 'Endless' },
  { id: 'mission', label: 'Missions' },
  { id: 'blitz', label: 'Blitz 60s' },
  { id: 'daily', label: 'Daily' },
];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  profile,
  skin,
  daily,
  selectedMode,
  onSelectMode,
  onStartSelectedMode,
  onOpenMissions,
  onOpenUpgrades,
  onOpenProgress,
  onOpenSkins,
  onOpenRanks,
  onOpenRewards,
  onOpenWheel,
  onOpenShop,
  onToggleMute,
  onToggleHaptics,
  onCycleScreenShake,
  onCycleSoundProfile,
  onStartTutorial,
}) => {
  const { ink, muted, surfaceBorder, orbCore, sweetSpot, prismGate, shard } = skin.palette;
  const chrome = getUiChrome(skin);

  const shakePreset =
    SCREEN_SHAKE_PRESETS.find((p) => p.id === profile.screenShakeIntensity) ??
    SCREEN_SHAKE_PRESETS[2];
  const soundPreset =
    SOUND_PROFILES.find((p) => p.id === profile.soundProfile) ?? SOUND_PROFILES[0];

  const rank = useMemo(() => getRankFromXp(profile.xp), [profile.xp]);
  const bestZone = useMemo(() => getAltitudeZone(profile.bestAltitude), [profile.bestAltitude]);
  const atelierUnlockableCount = useMemo(() => {
    const skins = GAME_SKINS.filter(
      (s) => !profile.unlockedSkins.includes(s.id) && profile.shards >= s.cost
    ).length;
    const trails = TRAIL_STYLES.filter(
      (t) => !profile.unlockedTrails.includes(t.id) && profile.shards >= t.cost
    ).length;
    const worlds = BACKGROUND_WORLDS.filter(
      (w) => !profile.unlockedBackgrounds.includes(w.id) && profile.shards >= w.cost
    ).length;
    return skins + trails + worlds;
  }, [profile.shards, profile.unlockedSkins, profile.unlockedTrails, profile.unlockedBackgrounds]);

  const nextRankPerk = useMemo(
    () => PILOT_RANK_PERKS.find((p) => p.unlockLevel > rank.level) ?? null,
    [rank.level]
  );
  const dailyQuests = useMemo(
    () => getDailyQuests(daily.dateKey, rank.level),
    [daily.dateKey, rank.level]
  );
  const weeklyContracts = useMemo(
    () => getWeeklyContracts(daily.dateKey, rank.level),
    [daily.dateKey, rank.level]
  );
  const seasonOdyssey = useMemo(
    () => getSeasonOdysseyProgress(profile, daily.dateKey),
    [profile, daily.dateKey]
  );
  const equippedTrail = useMemo(
    () => getTrailById(profile.equippedTrailId),
    [profile.equippedTrailId]
  );
  const dailyRecord = profile.dailyBestScores[daily.dateKey];
  const dailyStars = dailyRecord?.stars ?? 0;

  const nextMissionIndex = Math.min(profile.highestUnlockedMission, CAMPAIGN_MISSIONS.length - 1);
  const nextMission = getMissionByIndex(nextMissionIndex);
  const totalMissionStars = Object.values(profile.missionStars).reduce((acc, s) => acc + s, 0);

  const loginReady = canClaimLoginReward(profile, daily.dateKey);
  const freeSpinReady = canClaimFreeDailySpin(profile, daily.dateKey);
  const readyTrophies = MASTERY_TROPHIES.filter((t) => isTrophyReady(profile, t)).length;
  const progressClaimable = (loginReady ? 1 : 0) + readyTrophies;

  const questsClaimable =
    (canClaimDailyChest(profile, daily.dateKey) ? 1 : 0) +
    (canClaimDailyMasteryBonus(profile, daily.dateKey) ? 1 : 0) +
    (canClaimWeeklyGrandCrate(profile, daily.dateKey) ? 1 : 0) +
    dailyQuests.filter((q) => isDailyQuestReady(profile, q, daily.dateKey)).length +
    weeklyContracts.filter((c) => isWeeklyContractReady(profile, c, daily.dateKey)).length +
    seasonOdyssey.claimableCount +
    MILESTONE_REWARDS.filter((m) => isMilestoneReady(profile, m)).length;

  const primaryCtaLabel =
    selectedMode === 'endless'
      ? !profile.tutorialCompleted
        ? 'Start Flight School'
        : 'Launch Endless'
      : selectedMode === 'mission'
        ? `Mission ${nextMission.index + 1}`
        : selectedMode === 'blitz'
          ? 'Launch 60s Blitz'
          : `Launch Daily #${daily.challengeNumber}`;

  const hangarSlots = [
    {
      id: 'style',
      testId: 'nav-style',
      label: 'Atelier',
      icon: (
        <Sparkles
          size={16}
          style={{ color: atelierUnlockableCount > 0 ? chrome.mint : chrome.gold }}
        />
      ),
      count: atelierUnlockableCount,
      countColor: chrome.mint,
      plusHint: atelierUnlockableCount === 0 && !profile.claimedAtelierGrant,
      highlight: atelierUnlockableCount > 0 || !profile.claimedAtelierGrant,
      onClick: onOpenSkins,
    },
    {
      id: 'gear',
      testId: 'nav-gear',
      label: 'Gear',
      icon: <SlidersHorizontal size={16} />,
      count: 0,
      countColor: prismGate,
      plusHint: false,
      highlight: false,
      onClick: onOpenUpgrades,
    },
    {
      id: 'progress',
      testId: 'nav-progress',
      label: 'Career',
      icon: <Activity size={16} style={{ color: progressClaimable > 0 ? prismGate : ink }} />,
      count: progressClaimable,
      countColor: prismGate,
      plusHint: false,
      highlight: progressClaimable > 0,
      onClick: onOpenProgress,
    },
    {
      id: 'ranks',
      testId: 'nav-ranks',
      label: 'Ranks',
      icon: <BarChart3 size={16} />,
      count: 0,
      countColor: prismGate,
      plusHint: false,
      highlight: false,
      onClick: onOpenRanks,
    },
    {
      id: 'quests',
      testId: 'nav-quests',
      label: 'Quests',
      icon: <Gift size={16} style={{ color: questsClaimable > 0 ? sweetSpot : ink }} />,
      count: questsClaimable,
      countColor: sweetSpot,
      plusHint: false,
      highlight: questsClaimable > 0,
      onClick: onOpenRewards,
    },
  ];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* TOP PERIMETER RAIL: Asymmetric Aerospace Brand Lockup (Left on Desktop) + Utility Instruments (Right) */}
      <div className="w-full flex flex-col lg:flex-row lg:items-start lg:justify-between gap-2.5 sm:gap-3">
        {/* Mobile/Tablet Top Utility Row (renders above centered brand on phones) */}
        <div className="flex lg:hidden items-center justify-between gap-2 w-full pointer-events-auto">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="open-lucky-wheel"
              onClick={onOpenWheel}
              aria-label={
                freeSpinReady
                  ? 'Open Daily Lucky Spin Wheel — Free spin ready'
                  : 'Open Daily Lucky Spin Wheel'
              }
              className={`h-10 px-2.5 rounded-lg border inline-flex items-center justify-center gap-1.5 text-xs font-display font-bold uppercase tracking-wider transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${chrome.hoverClass}`}
              style={{
                backgroundColor: chrome.panelBg,
                borderColor: freeSpinReady ? chrome.gold : chrome.border,
                color: ink,
                boxShadow: chrome.barShadow,
              }}
            >
              <Disc3 size={15} style={{ color: freeSpinReady ? chrome.gold : orbCore }} />
              <span>{freeSpinReady ? 'Free' : 'Spin'}</span>
            </button>

            <button
              type="button"
              data-testid="open-shop"
              onClick={onOpenShop}
              aria-label={`Shard balance ${profile.shards}. Open ORBITA Store.`}
              className={`h-10 px-2.5 rounded-lg border inline-flex items-center justify-center gap-1.5 font-mono-num text-xs font-bold transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${chrome.hoverClass}`}
              style={{
                backgroundColor: chrome.panelBg,
                borderColor: chrome.border,
                color: ink,
                boxShadow: chrome.barShadow,
              }}
            >
              <Gem size={14} style={{ color: shard }} />
              <span data-testid="title-shards">{profile.shards.toLocaleString()}</span>
              <span className="font-display font-extrabold text-[11px]" style={{ color: chrome.gold }}>
                +
              </span>
            </button>
          </div>

          <div
            className="flex items-center rounded-lg border overflow-hidden"
            style={{
              backgroundColor: chrome.panelBg,
              borderColor: chrome.border,
              color: ink,
              boxShadow: chrome.barShadow,
            }}
          >
            <button
              type="button"
              data-testid="open-tutorial"
              onClick={onStartTutorial}
              aria-label="Open interactive Flight School tutorial"
              className={`w-10 h-10 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              style={{ color: !profile.tutorialCompleted ? prismGate : ink }}
            >
              <HelpCircle size={16} />
            </button>
            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />
            <button
              type="button"
              data-testid="toggle-sound-profile"
              onClick={onCycleSoundProfile}
              aria-label={`Sound theme: ${soundPreset.label}. Click to switch.`}
              className={`w-10 h-10 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              style={{ opacity: profile.muted ? 0.45 : 1 }}
            >
              <Music2 size={15} style={{ color: prismGate }} />
            </button>
            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />
            <button
              type="button"
              data-testid="toggle-shake-title"
              onClick={onCycleScreenShake}
              aria-label={`Screen shake intensity: ${shakePreset.label}. Click to cycle.`}
              className={`w-10 h-10 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              style={{ opacity: profile.screenShakeIntensity === 'off' ? 0.45 : 1 }}
            >
              <Waves size={15} style={{ color: profile.screenShakeIntensity === 'high' ? sweetSpot : ink }} />
            </button>
            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />
            <button
              type="button"
              onClick={onToggleHaptics}
              aria-label={profile.hapticsEnabled ? 'Disable haptic feedback' : 'Enable haptic feedback'}
              className={`w-10 h-10 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              style={{ opacity: profile.hapticsEnabled ? 1 : 0.45 }}
            >
              <Smartphone size={16} />
            </button>
            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={profile.muted ? 'Unmute sound' : 'Mute sound'}
              className={`w-10 h-10 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              style={{ opacity: profile.muted ? 0.45 : 1 }}
            >
              {profile.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>
        </div>

        {/* Left Zone: Sculpted Orbital Emblem + Unboxed Pilot Telemetry */}
        <div className="flex flex-col items-center lg:items-start">
          <div className="hidden lg:block">
            <OrbitaLogo skin={skin} align="left" />
          </div>
          <div className="lg:hidden">
            <OrbitaLogo skin={skin} compact align="center" />
          </div>

          {/* Unboxed Precision Pilot Telemetry Line */}
          <div
            className="mt-1 flex flex-wrap items-center justify-center lg:justify-start gap-x-2.5 gap-y-0.5 text-xs font-semibold tabular-nums"
            style={{ color: muted }}
          >
            <span className="inline-flex items-center gap-1 font-display font-bold" style={{ color: ink }}>
              {profile.atelierPassActive && (
                <Crown size={13} style={{ color: chrome.gold }} aria-label="Atelier Pass Member" />
              )}
              <span>
                Lv.{rank.level} {rank.title}
              </span>
            </span>
            <span aria-hidden="true">/</span>
            <span>Best {profile.bestEndlessScore.toLocaleString()}</span>
            {profile.bestAltitude >= 120 && (
              <>
                <span aria-hidden="true">/</span>
                <span style={{ color: bestZone.accent }}>{bestZone.name}</span>
              </>
            )}
            <span aria-hidden="true">/</span>
            <span>{profile.streakCount}d Streak</span>
            {profile.perks.shieldReady && (
              <>
                <span aria-hidden="true">/</span>
                <span style={{ color: prismGate }}>Shield Armed</span>
              </>
            )}
            {profile.perks.doubleShardsRuns > 0 && (
              <>
                <span aria-hidden="true">/</span>
                <span style={{ color: sweetSpot }}>
                  2× Shards ({profile.perks.doubleShardsRuns})
                </span>
              </>
            )}
          </div>

          {/* Razor-Thin Pilot Rank Progress Bar */}
          <button
            type="button"
            data-testid="title-rank-strip"
            onClick={onOpenProgress}
            className="pointer-events-auto mt-1.5 flex items-center gap-2.5 cursor-pointer group"
            aria-label={`Pilot Rank Level ${rank.level} progress ${rank.progressPct} percent. Open Career progression.`}
          >
            <div
              className="w-28 sm:w-36 h-1 overflow-hidden"
              style={{ backgroundColor: surfaceBorder }}
            >
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${Math.max(4, rank.progressPct)}%`,
                  backgroundColor: prismGate,
                }}
              />
            </div>
            <span
              className="font-mono-num text-[10.5px] font-semibold leading-tight group-hover:underline underline-offset-2"
              style={{ color: muted }}
            >
              {nextRankPerk
                ? `${rank.xpIntoLevel}/${rank.xpForNextLevel} XP · Lv.${nextRankPerk.unlockLevel} ${nextRankPerk.title}`
                : `${rank.xpIntoLevel}/${rank.xpForNextLevel} XP · Maxed`}
            </span>
          </button>
        </div>

        {/* Desktop Right Zone: Machined Spin + Store + Utility Strip */}
        <div className="hidden lg:flex items-center gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            data-testid="open-lucky-wheel"
            onClick={onOpenWheel}
            aria-label={
              freeSpinReady
                ? 'Open Daily Lucky Spin Wheel — Free spin ready'
                : 'Open Daily Lucky Spin Wheel'
            }
            className={`h-11 px-3.5 rounded-lg border inline-flex items-center justify-center gap-2 font-display text-xs font-bold uppercase tracking-wider transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${chrome.hoverClass}`}
            style={{
              backgroundColor: chrome.panelBg,
              borderColor: freeSpinReady ? chrome.gold : chrome.border,
              color: ink,
              boxShadow: chrome.barShadow,
            }}
          >
            <Disc3 size={15} style={{ color: freeSpinReady ? chrome.gold : orbCore }} />
            <span>{freeSpinReady ? 'Spin · Free' : 'Lucky Spin'}</span>
          </button>

          <button
            type="button"
            data-testid="open-shop"
            onClick={onOpenShop}
            aria-label={`Shard balance ${profile.shards}. Open ORBITA Store.`}
            className={`h-11 px-3.5 rounded-lg border inline-flex items-center justify-center gap-1.5 font-mono-num text-xs font-bold transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${chrome.hoverClass}`}
            style={{
              backgroundColor: chrome.panelBg,
              borderColor: chrome.border,
              color: ink,
              boxShadow: chrome.barShadow,
            }}
          >
            <Gem size={14} style={{ color: shard }} />
            <span data-testid="title-shards">{profile.shards.toLocaleString()}</span>
            <span
              className="font-display font-extrabold uppercase tracking-wider text-[11px] pl-1 border-l"
              style={{ color: chrome.gold, borderColor: surfaceBorder }}
            >
              Store
            </span>
          </button>

          <div
            className="flex items-center rounded-lg border overflow-hidden"
            style={{
              backgroundColor: chrome.panelBg,
              borderColor: chrome.border,
              color: ink,
              boxShadow: chrome.barShadow,
            }}
          >
            <button
              type="button"
              data-testid="open-tutorial"
              onClick={onStartTutorial}
              aria-label="Open interactive Flight School tutorial"
              title="Flight School Tutorial"
              className={`w-11 h-11 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              style={{ color: !profile.tutorialCompleted ? prismGate : ink }}
            >
              <HelpCircle size={17} />
            </button>
            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />
            <button
              type="button"
              data-testid="toggle-sound-profile"
              onClick={onCycleSoundProfile}
              aria-label={`Sound theme: ${soundPreset.label}. Click to switch.`}
              title={`Sound Theme: ${soundPreset.label}`}
              className={`h-11 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${chrome.hoverClass}`}
              style={{ opacity: profile.muted ? 0.45 : 1 }}
            >
              <Music2 size={15} style={{ color: prismGate }} />
              <span className="font-mono-num text-[11px] uppercase tracking-wider">
                {soundPreset.shortLabel}
              </span>
            </button>
            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />
            <button
              type="button"
              data-testid="toggle-shake-title"
              onClick={onCycleScreenShake}
              aria-label={`Screen shake intensity: ${shakePreset.label}. Click to cycle.`}
              title={`Screen Shake: ${shakePreset.label} (V)`}
              className={`h-11 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${chrome.hoverClass}`}
              style={{ opacity: profile.screenShakeIntensity === 'off' ? 0.45 : 1 }}
            >
              <Waves
                size={15}
                style={{ color: profile.screenShakeIntensity === 'high' ? sweetSpot : ink }}
              />
              <span className="font-mono-num text-[11px] uppercase tracking-wider">
                {shakePreset.shortLabel}
              </span>
            </button>
            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />
            <button
              type="button"
              onClick={onToggleHaptics}
              aria-label={profile.hapticsEnabled ? 'Disable haptic feedback' : 'Enable haptic feedback'}
              title={profile.hapticsEnabled ? 'Haptics On' : 'Haptics Off'}
              className={`w-11 h-11 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              style={{ opacity: profile.hapticsEnabled ? 1 : 0.45 }}
            >
              <Smartphone size={17} />
            </button>
            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={profile.muted ? 'Unmute sound' : 'Mute sound'}
              title={profile.muted ? 'Sound Off (M)' : 'Sound On (M)'}
              className={`w-11 h-11 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              style={{ opacity: profile.muted ? 0.45 : 1 }}
            >
              {profile.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
          </div>
        </div>
      </div>

      {/* CENTER NEGATIVE SPACE: 100% Open Live 3D Orbital Astrolabe Showcase */}

      {/* BOTTOM PRECISION FLIGHT DECK: Wide Chamfered Aerospace Console on Desktop, Compact Stack on Mobile */}
      <div className="animate-console-enter flex flex-col items-center gap-2 w-full max-w-[440px] lg:max-w-[820px] mx-auto pointer-events-auto">
        <div
          className="w-full rounded-xl border overflow-hidden"
          style={{
            backgroundColor: chrome.panelBg,
            borderColor: chrome.border,
            color: ink,
            boxShadow: chrome.panelShadow,
          }}
        >
          {/* Top Accent Telemetry Strip: 4-Mode Underline Tabs + Mode Info */}
          <div
            className="grid grid-cols-4 border-b"
            style={{ borderColor: surfaceBorder }}
            role="tablist"
            aria-label="Game modes"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = selectedMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`mode-${opt.id}`}
                  onClick={() => onSelectMode(opt.id)}
                  className={`relative min-h-[42px] px-2 font-display text-xs sm:text-[13px] font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${chrome.hoverClass}`}
                  style={{
                    color: active ? ink : muted,
                    backgroundColor: active ? chrome.subtleBg : 'transparent',
                  }}
                >
                  <span>{opt.label}</span>
                  {active && (
                    <span
                      className="absolute left-2 right-2 bottom-0 h-[2.5px]"
                      style={{ backgroundColor: orbCore }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Main Console Body: Asymmetric Launch Bay (Left) + 5-Slot Hangar Instrument Rail (Right on Desktop) */}
          <div className="p-3 sm:p-3.5 flex flex-col lg:flex-row lg:items-center gap-3">
            {/* Launch Bay */}
            <div className="flex-1 min-w-0 flex flex-col gap-2.5">
              {/* Primary Chamfered Launch Button */}
              <button
                type="button"
                data-start="true"
                onClick={onStartSelectedMode}
                className="chamfer-cta w-full h-[52px] px-5 font-display font-extrabold text-base sm:text-lg uppercase tracking-[0.1em] flex items-center justify-center gap-2.5 transition-transform duration-150 hover:scale-[1.01] active:scale-[0.985] cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: chrome.ctaBg,
                  color: chrome.ctaInk,
                  boxShadow: skin.isDark
                    ? '0 10px 28px rgba(0, 0, 0, 0.45)'
                    : '0 8px 22px rgba(15, 23, 42, 0.16)',
                }}
              >
                <Play size={17} fill="currentColor" />
                <span>{primaryCtaLabel}</span>
              </button>

              {/* Compact Mode Brief / Loadout Line */}
              <div className="flex items-center justify-between gap-3 px-0.5 min-h-[26px]">
                {selectedMode === 'endless' && (
                  <button
                    type="button"
                    data-testid="title-loadout-btn"
                    onClick={onOpenSkins}
                    className="w-full flex items-center justify-between gap-3 text-left cursor-pointer group"
                    aria-label={`Active loadout ${skin.name} and ${equippedTrail.name}. Open ORBITA Atelier.`}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rotate-45 shrink-0"
                        style={{ backgroundColor: orbCore }}
                      />
                      <span className="text-xs font-semibold truncate group-hover:underline underline-offset-2">
                        {skin.name} · {equippedTrail.name}
                      </span>
                      {profile.perks.trialSkinId && (
                        <span
                          className="font-display text-[10px] font-extrabold uppercase tracking-wider shrink-0"
                          style={{ color: chrome.gold }}
                        >
                          Trial
                        </span>
                      )}
                    </div>
                    <span
                      className="font-mono-num text-xs font-bold shrink-0"
                      style={{ color: sweetSpot }}
                    >
                      {profile.bestEndlessCombo}× max
                    </span>
                  </button>
                )}

                {selectedMode === 'mission' && (
                  <>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        M{nextMission.index + 1}: {nextMission.name} ·{' '}
                        <span style={{ color: sweetSpot }}>{nextMission.difficultyTier}</span>
                      </p>
                      <p className="text-[11px] truncate" style={{ color: muted }}>
                        {nextMission.hudActionCue} · Goal: {formatMissionGoalLabel(nextMission)} · ★{' '}
                        {totalMissionStars}/{CAMPAIGN_MISSIONS.length * 3}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="browse-missions-btn"
                      onClick={onOpenMissions}
                      className={`min-h-[34px] px-3 rounded-lg border font-display text-xs font-bold uppercase tracking-wider shrink-0 cursor-pointer transition-transform active:scale-95 whitespace-nowrap ${chrome.hoverClass}`}
                      style={{
                        backgroundColor: chrome.subtleBg,
                        borderColor: chrome.border,
                        color: ink,
                      }}
                    >
                      All {CAMPAIGN_MISSIONS.length}
                    </button>
                  </>
                )}

                {selectedMode === 'blitz' && (
                  <>
                    <span className="text-xs font-semibold truncate">
                      60s time attack · Abyss rebounds (-3s)
                    </span>
                    <span
                      className="font-mono-num text-xs font-bold shrink-0"
                      style={{ color: prismGate }}
                    >
                      Best {profile.bestBlitzScore.toLocaleString()}
                    </span>
                  </>
                )}

                {selectedMode === 'daily' && (
                  <>
                    <p className="text-xs font-bold truncate">
                      {daily.title} · {daily.modifierLabel}
                    </p>
                    <span
                      className="font-mono-num text-xs font-bold shrink-0"
                      style={{ color: dailyStars > 0 ? sweetSpot : muted }}
                    >
                      {'★'.repeat(dailyStars)}
                      {'☆'.repeat(3 - dailyStars)}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Vertical Divider on Desktop / Horizontal Hairline on Mobile */}
            <div
              className="h-px w-full lg:w-px lg:h-[78px] shrink-0"
              style={{ backgroundColor: surfaceBorder }}
              aria-hidden="true"
            />

            {/* 5-Slot Hangar Instrument Dock */}
            <div className="grid grid-cols-5 gap-1.5 lg:w-[370px] shrink-0">
              {hangarSlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  data-testid={slot.testId}
                  onClick={slot.onClick}
                  className={`relative min-h-[54px] lg:min-h-[72px] py-1.5 px-1 rounded-lg border font-display font-bold text-[10px] sm:text-[10.5px] uppercase tracking-[0.06em] flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${chrome.hoverClass}`}
                  style={{
                    backgroundColor: slot.highlight ? chrome.subtleBg : 'transparent',
                    borderColor: slot.highlight ? chrome.accentBorder : 'transparent',
                    color: ink,
                  }}
                >
                  {slot.count > 0 ? (
                    <span
                      data-testid={slot.id === 'style' ? 'title-atelier-ready-count' : undefined}
                      className="absolute top-1 right-1.5 font-mono-num text-[9.5px] font-extrabold leading-none"
                      style={{ color: slot.countColor }}
                    >
                      {slot.count}
                    </span>
                  ) : (
                    slot.plusHint && (
                      <span
                        className="absolute top-1 right-1.5 font-mono-num text-[10px] font-extrabold leading-none"
                        style={{ color: chrome.gold }}
                      >
                        +
                      </span>
                    )
                  )}
                  {slot.icon}
                  <span>{slot.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Single-Line Borderless Control Hint */}
        <p
          className="text-[11px] sm:text-xs font-medium text-center tracking-wide"
          style={{ color: muted }}
        >
          <span className="sm:hidden">Hold Anywhere to Tether · Release on Gold Arc</span>
          <span className="hidden sm:inline">
            Hold Click or Space to Tether · Release on Gold Arc · P Pause
          </span>
        </p>
      </div>
    </div>
  );
};
