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
  canClaimFreeDailySpin,
  canClaimLoginReward,
  GameMode,
  getAltitudeZone,
  getDailyQuests,
  getRankFromXp,
  isDailyQuestReady,
  isMilestoneReady,
  isTrophyReady,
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
  onToggleMute,
  onToggleHaptics,
  onCycleScreenShake,
  onCycleSoundProfile,
  onStartTutorial,
}) => {
  const { ink, muted, surfaceBorder, orbCore, sweetSpot, prismGate, shard } = skin.palette;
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
  const dailyQuests = useMemo(() => getDailyQuests(daily.dateKey), [daily.dateKey]);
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
    dailyQuests.filter((q) => isDailyQuestReady(profile, q, daily.dateKey)).length +
    MILESTONE_REWARDS.filter((m) => isMilestoneReady(profile, m)).length;

  const goldAccent = skin.isDark ? '#F59E0B' : '#B45309';
  const consoleBg = skin.isDark ? 'rgba(13, 18, 30, 0.94)' : 'rgba(255, 255, 255, 0.95)';
  const subtleBg = skin.isDark ? 'rgba(255, 255, 255, 0.055)' : 'rgba(24, 24, 27, 0.045)';
  const hoverTintClass = skin.isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-black/[0.04]';

  const floatingShadow = skin.isDark
    ? '0 14px 36px rgba(0, 0, 0, 0.54), inset 0 1px 0 rgba(255, 255, 255, 0.09)'
    : '0 12px 32px rgba(24, 24, 27, 0.09), 0 2px 6px rgba(24, 24, 27, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.95)';

  const barShadow = skin.isDark
    ? '0 8px 22px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
    : '0 6px 18px rgba(24, 24, 27, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.92)';

  const primaryCtaLabel =
    selectedMode === 'endless'
      ? !profile.tutorialCompleted
        ? 'Start Flight School'
        : 'Play Endless'
      : selectedMode === 'mission'
        ? `Launch Mission ${nextMission.index + 1}`
        : selectedMode === 'blitz'
          ? 'Play 60s Blitz'
          : `Play Daily #${daily.challengeNumber}`;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* TOP PERIMETER: Symmetrical Controls + Serene Brand Emblem */}
      <div className="relative flex flex-col items-center pt-0.5 sm:pt-1">
        {/* Top Perimeter Bar */}
        <div className="w-full flex items-center justify-between gap-2 mb-1.5 sm:mb-0 sm:pointer-events-none">
          {/* Top-Left: Lucky Spin + Stardust Vault Entry */}
          <div className="flex items-center gap-2 sm:absolute sm:left-0 sm:top-0 pointer-events-auto">
            <button
              type="button"
              data-testid="open-lucky-wheel"
              onClick={onOpenWheel}
              aria-label={
                freeSpinReady
                  ? 'Open Daily Lucky Spin Wheel — Free spin ready'
                  : 'Open Daily Lucky Spin Wheel'
              }
              className={`h-11 px-3.5 rounded-2xl border inline-flex items-center justify-center gap-2 text-xs font-bold transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${hoverTintClass}`}
              style={{
                backgroundColor: consoleBg,
                borderColor: freeSpinReady ? goldAccent : surfaceBorder,
                color: ink,
                boxShadow: barShadow,
              }}
            >
              <Disc3 size={16} style={{ color: freeSpinReady ? goldAccent : orbCore }} />
              <span>{freeSpinReady ? 'Spin · Free' : 'Lucky Spin'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSkins}
              aria-label={`Shard balance ${profile.shards}. Open ORBITA Atelier.`}
              className={`h-11 px-3 rounded-2xl border inline-flex items-center justify-center gap-1.5 font-mono-num text-xs font-bold transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${hoverTintClass}`}
              style={{
                backgroundColor: consoleBg,
                borderColor: surfaceBorder,
                color: ink,
                boxShadow: barShadow,
              }}
            >
              <Gem size={14} style={{ color: shard }} />
              <span data-testid="title-shards">{profile.shards.toLocaleString()}</span>
            </button>
          </div>

          {/* Top-Right: Unified Hairline-Divided Utility Bar */}
          <div
            className="flex items-center rounded-2xl border overflow-hidden sm:absolute sm:right-0 sm:top-0 pointer-events-auto"
            style={{
              backgroundColor: consoleBg,
              borderColor: surfaceBorder,
              color: ink,
              boxShadow: barShadow,
            }}
          >
            <button
              type="button"
              data-testid="open-tutorial"
              onClick={onStartTutorial}
              aria-label="Open interactive Flight School tutorial"
              title="Flight School Tutorial"
              className={`w-10 sm:w-11 h-11 flex items-center justify-center transition-colors cursor-pointer ${hoverTintClass}`}
              style={{
                color: !profile.tutorialCompleted ? prismGate : ink,
              }}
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
              className={`h-11 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${hoverTintClass}`}
              style={{
                opacity: profile.muted ? 0.45 : 1,
              }}
            >
              <Music2 size={15} style={{ color: prismGate }} />
              <span className="hidden sm:inline font-mono-num text-[11px] uppercase tracking-wider">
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
              className={`h-11 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${hoverTintClass}`}
              style={{
                opacity: profile.screenShakeIntensity === 'off' ? 0.5 : 1,
              }}
            >
              <Waves
                size={15}
                style={{ color: profile.screenShakeIntensity === 'high' ? sweetSpot : ink }}
              />
              <span className="hidden sm:inline font-mono-num text-[11px] uppercase tracking-wider">
                {shakePreset.shortLabel}
              </span>
            </button>

            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />

            <button
              type="button"
              onClick={onToggleHaptics}
              aria-label={profile.hapticsEnabled ? 'Disable haptic feedback' : 'Enable haptic feedback'}
              title={profile.hapticsEnabled ? 'Haptics On' : 'Haptics Off'}
              className={`w-10 sm:w-11 h-11 flex items-center justify-center transition-colors cursor-pointer ${hoverTintClass}`}
              style={{
                opacity: profile.hapticsEnabled ? 1 : 0.45,
              }}
            >
              <Smartphone size={17} />
            </button>

            <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={profile.muted ? 'Unmute sound' : 'Mute sound'}
              title={profile.muted ? 'Sound Off (M)' : 'Sound On (M)'}
              className={`w-10 sm:w-11 h-11 flex items-center justify-center transition-colors cursor-pointer ${hoverTintClass}`}
              style={{
                opacity: profile.muted ? 0.45 : 1,
              }}
            >
              {profile.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
          </div>
        </div>

        {/* Brand Emblem */}
        <OrbitaLogo skin={skin} />

        {/* Serene Unboxed Pilot Telemetry Line */}
        <div
          className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-xs sm:text-[13px] font-semibold tabular-nums"
          style={{ color: muted }}
        >
          <span className="inline-flex items-center gap-1" style={{ color: ink }}>
            {profile.atelierPassActive && (
              <Crown size={13} style={{ color: goldAccent }} aria-label="Atelier Pass Member" />
            )}
            <span>
              Lv.{rank.level} {rank.title}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>Best {profile.bestEndlessScore.toLocaleString()}</span>
          {profile.bestAltitude >= 120 && (
            <>
              <span aria-hidden="true">·</span>
              <span style={{ color: bestZone.accent }}>{bestZone.name}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{profile.streakCount}d Streak</span>
          {profile.perks.shieldReady && (
            <>
              <span aria-hidden="true">·</span>
              <span style={{ color: prismGate }}>Shield Armed</span>
            </>
          )}
          {profile.perks.doubleShardsRuns > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span style={{ color: sweetSpot }}>
                2× Shards ({profile.perks.doubleShardsRuns})
              </span>
            </>
          )}
        </div>

        {/* Feather-Light Pilot Rank XP & Next Mastery Perk Strip */}
        <button
          type="button"
          data-testid="title-rank-strip"
          onClick={onOpenProgress}
          className="pointer-events-auto mt-1 flex flex-col items-center gap-0.5 cursor-pointer group"
          aria-label={`Pilot Rank Level ${rank.level} progress ${rank.progressPct} percent. Open Career progression.`}
        >
          <div
            className="w-40 h-1 rounded-full overflow-hidden"
            style={{ backgroundColor: surfaceBorder }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(4, rank.progressPct)}%`,
                backgroundColor: prismGate,
              }}
            />
          </div>
          <span
            className="text-[10.5px] font-semibold tabular-nums leading-tight group-hover:underline underline-offset-2"
            style={{ color: muted }}
          >
            {nextRankPerk
              ? `${rank.xpIntoLevel}/${rank.xpForNextLevel} XP · Next Lv.${nextRankPerk.unlockLevel} ${nextRankPerk.title}`
              : `${rank.xpIntoLevel}/${rank.xpForNextLevel} XP · All Perks Mastered`}
          </span>
        </button>
      </div>

      {/* CENTER NEGATIVE SPACE: 100% Open Live 3D Astrolabe Orbiting Showcase */}

      {/* BOTTOM SCULPTED FLOATING LAUNCH CONSOLE + MINIMALIST 5-SLOT DOCK */}
      <div className="animate-console-enter flex flex-col items-center gap-2.5 w-full max-w-[448px] mx-auto pointer-events-auto">
        {/* Unified Floating Launch Console */}
        <div
          className="w-full rounded-[28px] border p-2.5 sm:p-3 flex flex-col gap-2.5"
          style={{
            backgroundColor: consoleBg,
            borderColor: surfaceBorder,
            color: ink,
            boxShadow: floatingShadow,
          }}
        >
          {/* 4-Mode Precision Track */}
          <div
            className="w-full p-1 rounded-2xl grid grid-cols-4 gap-1"
            style={{ backgroundColor: subtleBg }}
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
                  className="min-h-[38px] px-1 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? ink : 'transparent',
                    color: active ? (skin.isDark ? '#0B0F1A' : '#FFFFFF') : muted,
                    boxShadow: active
                      ? skin.isDark
                        ? '0 2px 8px rgba(0,0,0,0.4)'
                        : '0 2px 8px rgba(24,24,27,0.16)'
                      : 'none',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Dominant Sculpted Launch CTA */}
          <button
            type="button"
            data-start="true"
            onClick={onStartSelectedMode}
            className="w-full h-[54px] rounded-2xl font-display font-extrabold text-lg tracking-wide flex items-center justify-center gap-2.5 transition-transform duration-150 hover:scale-[1.01] active:scale-[0.985] cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: orbCore,
              color: '#FFFFFF',
              boxShadow: skin.isDark
                ? '0 10px 26px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.28)'
                : '0 10px 24px rgba(24, 24, 27, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.34)',
            }}
          >
            <Play size={18} fill="currentColor" />
            <span>{primaryCtaLabel}</span>
          </button>

          {/* Integrated Hairline-Separated Mode & Active Loadout Row */}
          <div
            className="w-full pt-2 px-1 border-t flex items-center justify-between gap-3 min-h-[34px]"
            style={{ borderColor: surfaceBorder }}
          >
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
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: orbCore }}
                  />
                  <span className="text-xs font-semibold truncate group-hover:underline underline-offset-2">
                    {skin.name} · {equippedTrail.name}
                  </span>
                  {profile.perks.trialSkinId && (
                    <span
                      className="text-[10px] font-extrabold uppercase tracking-wider shrink-0"
                      style={{ color: goldAccent }}
                    >
                      Trial
                    </span>
                  )}
                </div>
                <span className="font-mono-num text-xs font-bold shrink-0" style={{ color: sweetSpot }}>
                  {profile.bestEndlessCombo}× max
                </span>
              </button>
            )}

            {selectedMode === 'mission' && (
              <>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    M{nextMission.index + 1}: {nextMission.name}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: muted }}>
                    Goal: {formatMissionGoalLabel(nextMission)} · ★ {totalMissionStars}/
                    {CAMPAIGN_MISSIONS.length * 3}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="browse-missions-btn"
                  onClick={onOpenMissions}
                  className="min-h-[34px] px-3 rounded-xl border text-xs font-bold shrink-0 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                  style={{ backgroundColor: subtleBg, borderColor: surfaceBorder, color: ink }}
                >
                  All 15
                </button>
              </>
            )}

            {selectedMode === 'blitz' && (
              <>
                <span className="text-xs font-semibold truncate">
                  60s time attack · Abyss rebounds (-3s)
                </span>
                <span className="font-mono-num text-xs font-bold shrink-0" style={{ color: prismGate }}>
                  Best {profile.bestBlitzScore.toLocaleString()}
                </span>
              </>
            )}

            {selectedMode === 'daily' && (
              <>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {daily.title} · {daily.modifierLabel}
                  </p>
                </div>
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

        {/* Unified 5-Slot Minimalist Bottom Navigation Dock */}
        <div
          className="w-full rounded-2xl border p-1 grid grid-cols-5 gap-1"
          style={{
            backgroundColor: consoleBg,
            borderColor: surfaceBorder,
            color: ink,
            boxShadow: barShadow,
          }}
        >
          <button
            type="button"
            data-testid="nav-style"
            onClick={onOpenSkins}
            className={`relative min-h-[48px] py-1.5 px-1 rounded-xl font-bold text-[11px] flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${hoverTintClass}`}
            style={{
              backgroundColor:
                atelierUnlockableCount > 0 || !profile.claimedAtelierGrant ? subtleBg : 'transparent',
              color: ink,
            }}
          >
            <Sparkles
              size={16}
              style={{
                color: atelierUnlockableCount > 0 ? '#10B981' : goldAccent,
              }}
            />
            <span className="inline-flex items-center gap-0.5">
              Atelier
              {atelierUnlockableCount > 0 ? (
                <span
                  data-testid="title-atelier-ready-count"
                  className="font-mono-num text-[10px]"
                  style={{ color: '#10B981' }}
                >
                  ·{atelierUnlockableCount}
                </span>
              ) : (
                !profile.claimedAtelierGrant && (
                  <span className="font-mono-num text-[10px]" style={{ color: goldAccent }}>
                    +
                  </span>
                )
              )}
            </span>
          </button>

          <button
            type="button"
            data-testid="nav-gear"
            onClick={onOpenUpgrades}
            className={`min-h-[48px] py-1.5 px-1 rounded-xl font-bold text-[11px] flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${hoverTintClass}`}
            style={{ color: ink }}
          >
            <SlidersHorizontal size={16} />
            <span>Gear</span>
          </button>

          <button
            type="button"
            data-testid="nav-progress"
            onClick={onOpenProgress}
            className={`min-h-[48px] py-1.5 px-1 rounded-xl font-bold text-[11px] flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${hoverTintClass}`}
            style={{
              backgroundColor: progressClaimable > 0 ? subtleBg : 'transparent',
              color: ink,
            }}
          >
            <Activity size={16} style={{ color: progressClaimable > 0 ? prismGate : ink }} />
            <span className="inline-flex items-center gap-0.5">
              Career
              {progressClaimable > 0 && (
                <span className="font-mono-num text-[10px]" style={{ color: prismGate }}>
                  ·{progressClaimable}
                </span>
              )}
            </span>
          </button>

          <button
            type="button"
            data-testid="nav-ranks"
            onClick={onOpenRanks}
            className={`min-h-[48px] py-1.5 px-1 rounded-xl font-bold text-[11px] flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${hoverTintClass}`}
            style={{ color: ink }}
          >
            <BarChart3 size={16} />
            <span>Ranks</span>
          </button>

          <button
            type="button"
            data-testid="nav-quests"
            onClick={onOpenRewards}
            className={`min-h-[48px] py-1.5 px-1 rounded-xl font-bold text-[11px] flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${hoverTintClass}`}
            style={{
              backgroundColor: questsClaimable > 0 ? subtleBg : 'transparent',
              color: ink,
            }}
          >
            <Gift size={16} style={{ color: questsClaimable > 0 ? sweetSpot : ink }} />
            <span className="inline-flex items-center gap-0.5">
              Quests
              {questsClaimable > 0 && (
                <span className="font-mono-num text-[10px]" style={{ color: sweetSpot }}>
                  ·{questsClaimable}
                </span>
              )}
            </span>
          </button>
        </div>

        {/* Single-Line Keyboard & Touch Hint */}
        <p
          className="text-[11px] sm:text-xs font-medium text-center"
          style={{ color: muted }}
        >
          Hold Click or Space to Tether · Release on Gold Arc · P Pause
        </p>
      </div>
    </div>
  );
};
