import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Gem, Play, RotateCcw, Shield, Sparkles, TrendingUp } from 'lucide-react';
import { normalizeMonetizationState } from '../game/monetization';
import { SOUND_PROFILES } from '../game/audio';
import { formatMissionTargetValue, getMissionByIndex } from '../game/missions';
import {
  computeSnapAccuracyPct,
  formatShareSummary,
  getNextUnlockNudge,
  PlayerProfile,
  RunGrowthInsights,
  RunSummary,
  SCREEN_SHAKE_PRESETS,
  ScreenShakeIntensity,
  SoundProfileId,
} from '../game/rules';
import { GAME_SKINS, GameSkin } from '../game/skins';
import { OrbPreviewGraphic } from './OrbPreviewGraphic';
import { getUiChrome } from './uiTheme';

interface PauseModalProps {
  skin: GameSkin;
  muted: boolean;
  hapticsEnabled: boolean;
  screenShakeIntensity: ScreenShakeIntensity;
  soundProfile: SoundProfileId;
  onResume: () => void;
  onRestart: () => void;
  onStartTutorial: () => void;
  onExitToTitle: () => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onSelectScreenShake: (intensity: ScreenShakeIntensity) => void;
  onSelectSoundProfile: (profile: SoundProfileId) => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  skin,
  muted,
  hapticsEnabled,
  screenShakeIntensity,
  soundProfile,
  onResume,
  onRestart,
  onStartTutorial,
  onExitToTitle,
  onToggleMute,
  onToggleHaptics,
  onSelectScreenShake,
  onSelectSoundProfile,
}) => {
  const { ink, muted: mutedColor, surface, surfaceBorder } = skin.palette;
  const chrome = getUiChrome(skin);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-5"
      style={{ backgroundColor: chrome.backdropScrim }}
      role="dialog"
      aria-modal="true"
      aria-label="Game paused"
    >
      <div
        className="animate-modal-enter w-full max-w-xs rounded-xl border p-6 shadow-2xl flex flex-col gap-4"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
          boxShadow: chrome.panelShadow,
        }}
      >
        <div className="text-center">
          <span
            className="text-[10px] font-extrabold uppercase tracking-[0.2em]"
            style={{ color: mutedColor }}
          >
            Flight Hold
          </span>
          <h2 className="font-display font-extrabold text-2xl tracking-tight mt-0.5">Paused</h2>
          <p className="text-xs font-medium mt-1" style={{ color: mutedColor }}>
            Breathe in · Catch the next golden arc
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onToggleMute}
            className="min-h-[44px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition-transform active:scale-95"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            Sound: {muted ? 'Off' : 'On'}
          </button>
          <button
            type="button"
            onClick={onToggleHaptics}
            className="min-h-[44px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition-transform active:scale-95"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            Haptics: {hapticsEnabled ? 'On' : 'Off'}
          </button>
        </div>

        {/* 4-Level Screen Shake Intensity Selector */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span style={{ color: mutedColor }}>Screen Shake</span>
            <span className="font-mono-num" style={{ color: ink }}>
              {SCREEN_SHAKE_PRESETS.find((p) => p.id === screenShakeIntensity)?.label ?? 'Medium'}
            </span>
          </div>
          <div
            className="grid grid-cols-4 gap-1 p-1 rounded-xl border"
            style={{
              borderColor: surfaceBorder,
              backgroundColor: skin.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(24,24,27,0.04)',
            }}
            role="radiogroup"
            aria-label="Screen shake intensity"
          >
            {SCREEN_SHAKE_PRESETS.map((preset) => {
              const active = screenShakeIntensity === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`shake-option-${preset.id}`}
                  onClick={() => onSelectScreenShake(preset.id)}
                  className="min-h-[36px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? ink : 'transparent',
                    color: active ? (skin.isDark ? '#0B0F1A' : '#FFFFFF') : mutedColor,
                  }}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3-Option Sound Theme Selector */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span style={{ color: mutedColor }}>Sound Theme</span>
            <span className="font-mono-num" style={{ color: ink }}>
              {SOUND_PROFILES.find((p) => p.id === soundProfile)?.label ?? 'Warm Glass'}
            </span>
          </div>
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl border"
            style={{
              borderColor: surfaceBorder,
              backgroundColor: skin.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(24,24,27,0.04)',
            }}
            role="radiogroup"
            aria-label="Sound theme"
          >
            {SOUND_PROFILES.map((preset) => {
              const active = soundProfile === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`sound-profile-${preset.id}`}
                  onClick={() => onSelectSoundProfile(preset.id)}
                  className="min-h-[36px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? ink : 'transparent',
                    color: active ? (skin.isDark ? '#0B0F1A' : '#FFFFFF') : mutedColor,
                  }}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={onResume}
            className="chamfer-cta w-full h-12 font-display font-extrabold text-base uppercase tracking-wider cursor-pointer transition-transform active:scale-[0.98]"
            style={{ backgroundColor: chrome.ctaBg, color: chrome.ctaInk }}
          >
            Resume Flight
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="w-full h-11 rounded-lg border font-bold text-xs cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
              style={{ borderColor: surfaceBorder, color: ink }}
            >
              Restart Run
            </button>
            <button
              type="button"
              onClick={onStartTutorial}
              className="w-full h-11 rounded-lg border font-bold text-xs cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
              style={{ borderColor: surfaceBorder, color: ink }}
            >
              Flight School
            </button>
          </div>
          <button
            type="button"
            onClick={onExitToTitle}
            className="w-full h-10 rounded-2xl font-semibold text-sm cursor-pointer transition-opacity hover:opacity-80"
            style={{ color: mutedColor }}
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};

interface ReviveOfferModalProps {
  skin: GameSkin;
  score: number;
  altitude: number;
  noAdsOwned: boolean;
  paused?: boolean;
  onAcceptRevive: () => void;
  onDeclineRevive: () => void;
}

const REVIVE_OFFER_SECONDS = 6;

export const ReviveOfferModal: React.FC<ReviveOfferModalProps> = ({
  skin,
  score,
  altitude,
  noAdsOwned,
  paused = false,
  onAcceptRevive,
  onDeclineRevive,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(REVIVE_OFFER_SECONDS);
  const { ink, muted, surface, surfaceBorder, bgBottom, prismGate, sweetSpot } = skin.palette;
  const chrome = getUiChrome(skin);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 0.1) {
          window.clearInterval(id);
          onDeclineRevive();
          return 0;
        }
        return Math.max(0, Number((prev - 0.1).toFixed(1)));
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [paused, onDeclineRevive]);

  const pct = Math.max(0, Math.min(1, secondsLeft / REVIVE_OFFER_SECONDS));

  return (
    <div
      data-testid="revive-offer-modal"
      className="fixed inset-0 z-30 flex items-center justify-center p-5"
      style={{ backgroundColor: chrome.backdropScrim }}
      role="dialog"
      aria-modal="true"
      aria-label="Second-chance revive offer"
    >
      <div
        className="animate-modal-enter w-full max-w-xs rounded-xl border p-6 shadow-2xl flex flex-col gap-4"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
          boxShadow: chrome.panelShadow,
        }}
      >
        <div className="text-center">
          <span
            className="text-[11px] font-extrabold uppercase tracking-[0.16em]"
            style={{ color: noAdsOwned ? sweetSpot : prismGate }}
          >
            {noAdsOwned ? 'Founder Perk · Free Save' : 'Second Chance'}
          </span>
          <h2 className="font-display font-extrabold text-2xl tracking-tight mt-0.5">
            Keep Climbing?
          </h2>
          <p className="text-xs font-semibold mt-1 tabular-nums" style={{ color: muted }}>
            {score.toLocaleString()} pts · {altitude}m · 1.6s invulnerable boost
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <div
            className="w-full h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: surfaceBorder }}
          >
            <div
              className="h-full rounded-full origin-left transition-transform duration-100"
              style={{
                width: '100%',
                transform: `scaleX(${pct})`,
                backgroundColor: noAdsOwned ? sweetSpot : prismGate,
              }}
            />
          </div>
          <span
            className="text-[11px] font-mono-num font-bold text-center tabular-nums"
            style={{ color: muted }}
          >
            {Math.ceil(secondsLeft)}s remaining
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-testid="revive-accept-btn"
            onClick={onAcceptRevive}
            className="chamfer-cta w-full min-h-[48px] px-4 font-display font-extrabold text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: noAdsOwned ? sweetSpot : chrome.ctaBg,
              color: noAdsOwned ? '#07111B' : chrome.ctaInk,
            }}
          >
            {noAdsOwned ? <RotateCcw size={16} /> : <Play size={15} fill="currentColor" />}
            <span>{noAdsOwned ? 'Instant Revive (Free)' : 'Continue · Watch Video'}</span>
          </button>

          <button
            type="button"
            data-testid="revive-decline-btn"
            onClick={onDeclineRevive}
            className="w-full min-h-[40px] rounded-xl text-xs font-bold cursor-pointer transition-opacity hover:opacity-75"
            style={{ color: muted, backgroundColor: bgBottom }}
          >
            No Thanks · End Run
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  summary: RunSummary;
  growth?: RunGrowthInsights | null;
  profile: PlayerProfile;
  skin: GameSkin;
  hasNextMission?: boolean;
  doubleShardsClaimedThisRun?: boolean;
  onDoubleRunShards?: () => void;
  onPlayAgain: () => void;
  onNextMission?: () => void;
  onActivateFreeShield: () => void;
  onOpenShop: () => void;
  onOpenSkins: () => void;
  onOpenUpgrades: () => void;
  onOpenProgress: () => void;
  onOpenRanks: () => void;
  onExitToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  growth = null,
  profile,
  skin,
  hasNextMission = false,
  doubleShardsClaimedThisRun = false,
  onDoubleRunShards,
  onPlayAgain,
  onNextMission,
  onActivateFreeShield,
  onOpenShop,
  onOpenSkins,
  onOpenUpgrades,
  onOpenProgress,
  onOpenRanks,
  onExitToTitle,
}) => {
  const noAdsOwned = normalizeMonetizationState(profile.monetization).noAdsOwned;
  const bonusDoubleAmount = Math.max(25, Math.round(summary.shardsEarned));
  const [copied, setCopied] = useState(false);
  const { ink, muted, surface, surfaceBorder, bgBottom, sweetSpot, prismGate } = skin.palette;
  const chrome = getUiChrome(skin);
  const goldAccent = chrome.gold;
  const nextUnlock = useMemo(() => getNextUnlockNudge(profile), [profile]);
  const nextUnlockSkin = useMemo(() => {
    if (!nextUnlock || nextUnlock.category !== 'Theme') return null;
    return GAME_SKINS.find((s) => s.name === nextUnlock.title) ?? null;
  }, [nextUnlock]);

  const isMission = summary.mode === 'mission';
  const isMissionCleared = isMission && summary.missionCleared === true;
  const missionNum = (summary.missionIndex ?? 0) + 1;
  const mission = isMission ? getMissionByIndex(summary.missionIndex ?? 0) : null;
  const achievedMissionMetric = summary.missionMetric ?? 0;
  const missionStarsEarned = summary.missionStars ?? 0;

  const headerEyebrow = isMission
    ? isMissionCleared
      ? `Mission ${missionNum} Cleared`
      : `Mission ${missionNum} · Try Again`
    : summary.mode === 'blitz'
      ? summary.isNewBest
        ? 'New 60s Blitz Best'
        : '60s Blitz Complete'
      : summary.mode === 'daily'
        ? `Daily #${summary.challengeNumber}`
        : summary.isNewBest
          ? 'New Personal Best'
          : 'Flight Summary';

  const handleShare = async () => {
    const text = formatShareSummary(summary);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-5"
      style={{ backgroundColor: chrome.backdropScrim }}
      role="dialog"
      aria-modal="true"
      aria-label="Run results"
    >
      <div
        className="animate-modal-enter w-full max-w-sm max-h-[92vh] overflow-y-auto thin-scroll rounded-xl border p-6 shadow-2xl flex flex-col gap-4"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
          boxShadow: chrome.panelShadow,
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p
              className="text-[11px] font-extrabold uppercase tracking-[0.16em]"
              style={{ color: isMissionCleared || summary.isNewBest ? goldAccent : muted }}
            >
              {headerEyebrow}
            </p>
            <h2
              data-testid="gameover-score"
              className="font-display font-extrabold text-4xl leading-none mt-1 tabular-nums"
            >
              {summary.score.toLocaleString()}
            </h2>
            {isMission && summary.missionGoalLabel && (
              <p className="text-xs font-semibold mt-1" style={{ color: muted }}>
                Goal: {summary.missionGoalLabel}
              </p>
            )}
          </div>

          {summary.mode === 'daily' ? (
            <div className="text-right">
              <div className="text-xl font-bold tracking-wider" style={{ color: sweetSpot }}>
                {'★'.repeat(summary.dailyStars)}
                {'☆'.repeat(3 - summary.dailyStars)}
              </div>
              <span className="text-xs font-semibold" style={{ color: muted }}>
                Daily Medal
              </span>
            </div>
          ) : isMission ? (
            <div className="text-right">
              <div className="text-xl font-bold tracking-wider" style={{ color: sweetSpot }}>
                {'★'.repeat(summary.missionStars ?? 0)}
                {'☆'.repeat(3 - (summary.missionStars ?? 0))}
              </div>
              <span className="text-xs font-semibold" style={{ color: muted }}>
                {isMissionCleared ? 'Victory' : 'Goal Missed'}
              </span>
            </div>
          ) : (
            <div className="text-right">
              <div className="font-mono-num text-sm font-extrabold" style={{ color: ink }}>
                {summary.bestScore.toLocaleString()}
              </div>
              <span
                className="text-[11px] font-semibold tabular-nums"
                style={{
                  color:
                    !summary.isNewBest && summary.bestScore > summary.score && summary.bestScore - summary.score <= 250
                      ? goldAccent
                      : muted,
                }}
              >
                {!summary.isNewBest && summary.bestScore > summary.score && summary.bestScore - summary.score <= 250
                  ? `${(summary.bestScore - summary.score).toLocaleString()} from Best`
                  : summary.mode === 'blitz'
                    ? 'Blitz Best'
                    : 'Personal Best'}
              </span>
            </div>
          )}
        </div>

        {/* 4 Clean Tabular Stat Tiles */}
        <div
          className="grid grid-cols-4 gap-2 pt-3 pb-3 border-y"
          style={{ borderColor: surfaceBorder }}
        >
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: muted }}>
              Altitude
            </span>
            <span className="font-mono-num text-sm font-extrabold mt-0.5">{summary.altitude}m</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: muted }}>
              Combo
            </span>
            <span className="font-mono-num text-sm font-extrabold mt-0.5" style={{ color: sweetSpot }}>
              {summary.maxCombo}x
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: muted }}>
              Shards
            </span>
            <span className="font-mono-num text-sm font-extrabold mt-0.5">
              +{summary.shardsEarned}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: muted }}>
              Pilot XP
            </span>
            <span className="font-mono-num text-sm font-extrabold mt-0.5" style={{ color: prismGate }}>
              +{summary.xpEarned}
            </span>
          </div>
        </div>

        {/* Snap Rhythm Telemetry + Perfect Accuracy % + Atelier Pass Bonus Indicator */}
        {(summary.snapHistory.length > 0 || profile.atelierPassActive) && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            {summary.snapHistory.length > 0 ? (
              <div className="flex items-center gap-1 min-w-0 overflow-hidden" aria-label="Snap rhythm">
                <span className="font-bold uppercase tracking-wider mr-1 shrink-0" style={{ color: muted }}>
                  {computeSnapAccuracyPct(summary.perfectSnaps, summary.totalSnaps)}% Perfect
                </span>
                {summary.snapHistory.slice(-12).map((snap, idx) => (
                  <span
                    key={idx}
                    className="inline-block w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        snap === 'perfect'
                          ? sweetSpot
                          : snap === 'prism'
                            ? prismGate
                            : muted,
                      opacity: snap === 'good' ? 0.45 : 1,
                    }}
                  />
                ))}
              </div>
            ) : (
              <span />
            )}

            {profile.atelierPassActive && (
              <span
                className="inline-flex items-center gap-1 font-extrabold shrink-0"
                style={{ color: goldAccent }}
              >
                <Crown size={12} />
                +25% Pass
              </span>
            )}
          </div>
        )}

        {/* Mission Debrief Card: Exact Star Thresholds & Tactical Retry Tip */}
        {isMission && mission && (
          <div
            data-testid="gameover-mission-debrief"
            className="rounded-2xl border p-3 flex flex-col gap-2"
            style={{
              backgroundColor: bgBottom,
              borderColor: isMissionCleared ? goldAccent : surfaceBorder,
            }}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-extrabold truncate">
                Ch.{mission.chapter} · {mission.name}
              </span>
              <span
                className="font-mono-num text-[11px] font-bold shrink-0"
                style={{ color: isMissionCleared ? goldAccent : prismGate }}
              >
                {formatMissionTargetValue(mission.goalType, achievedMissionMetric)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[10.5px] font-bold tabular-nums">
              {[
                { stars: 1, label: '★', target: mission.goalTarget },
                { stars: 2, label: '★★', target: mission.twoStarTarget },
                { stars: 3, label: '★★★', target: mission.threeStarTarget },
              ].map((tier) => {
                const met = achievedMissionMetric >= tier.target;
                return (
                  <div
                    key={tier.stars}
                    className="rounded-xl border px-2 py-1.5 flex flex-col items-center text-center"
                    style={{
                      borderColor: met ? goldAccent : surfaceBorder,
                      backgroundColor: met
                        ? skin.isDark
                          ? 'rgba(245, 158, 11, 0.12)'
                          : 'rgba(180, 83, 9, 0.08)'
                        : 'transparent',
                    }}
                  >
                    <span style={{ color: met ? goldAccent : muted }}>{tier.label}</span>
                    <span className="font-mono-num text-[11px] mt-0.5" style={{ color: ink }}>
                      {formatMissionTargetValue(mission.goalType, tier.target)}
                    </span>
                  </div>
                );
              })}
            </div>

            {!isMissionCleared ? (
              <div className="flex flex-col gap-0.5 text-[11px] leading-snug">
                <p className="font-bold" style={{ color: ink }}>
                  Short by{' '}
                  {formatMissionTargetValue(
                    mission.goalType,
                    Math.max(1, mission.goalTarget - achievedMissionMetric)
                  )}{' '}
                  for ★ Clear
                </p>
                <p style={{ color: muted }}>Tip: {mission.tacticalNote}</p>
              </div>
            ) : missionStarsEarned < 3 ? (
              <p className="text-[11px] leading-snug" style={{ color: muted }}>
                Next star target:{' '}
                <span className="font-bold" style={{ color: ink }}>
                  {formatMissionTargetValue(
                    mission.goalType,
                    missionStarsEarned === 1 ? mission.twoStarTarget : mission.threeStarTarget
                  )}
                </span>{' '}
                ({missionStarsEarned === 1 ? '★★' : '★★★'} Mastery).
              </p>
            ) : (
              <p className="text-[11px] font-bold" style={{ color: goldAccent }}>
                Perfect 3-Star Mastery achieved on {mission.name}.
              </p>
            )}
          </div>
        )}

        {/* Pilot Growth, Rank-Up & Zone Ascent Card */}
        {growth && (
          <div
            data-testid="gameover-growth-card"
            className="rounded-2xl border p-3 flex flex-col gap-2"
            style={{
              backgroundColor: bgBottom,
              borderColor: growth.leveledUp
                ? goldAccent
                : growth.isNewPeakZone
                  ? growth.zoneReached.accent
                  : surfaceBorder,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <TrendingUp
                  size={14}
                  style={{ color: growth.leveledUp ? goldAccent : prismGate }}
                  className="shrink-0"
                />
                <span className="text-xs font-extrabold truncate">
                  {growth.leveledUp
                    ? `Rank Up! Lv.${growth.prevRank.level} → Lv.${growth.nextRank.level} ${growth.nextRank.title}`
                    : `Lv.${growth.nextRank.level} ${growth.nextRank.title}`}
                </span>
              </div>
              <span
                className="font-mono-num text-[11px] font-bold shrink-0"
                style={{ color: growth.leveledUp ? goldAccent : prismGate }}
              >
                {growth.leveledUp
                  ? `+${growth.rankBonusShards} Shards`
                  : `${growth.nextRank.xpIntoLevel}/${growth.nextRank.xpForNextLevel} XP`}
              </span>
            </div>

            <div
              className="h-1.5 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: surfaceBorder }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(4, growth.nextRank.progressPct)}%`,
                  backgroundColor: growth.leveledUp ? goldAccent : prismGate,
                }}
              />
            </div>

            {growth.newlyUnlockedPerks.length > 0 && (
              <div
                className="text-[11px] font-bold"
                style={{ color: goldAccent }}
              >
                Unlocked: {growth.newlyUnlockedPerks.map((p) => `${p.title} (${p.summary})`).join(' · ')}
              </div>
            )}

            <div
              className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] font-semibold tabular-nums"
              style={{ color: muted }}
            >
              <span>
                Zone {growth.zoneReached.index + 1} ·{' '}
                <span style={{ color: growth.zoneReached.accent }} className="font-bold">
                  {growth.zoneReached.name}
                </span>
                {growth.zoneReached.scoreMultiplier > 1 && (
                  <span>
                    {' '}
                    (
                    {Number.isInteger(growth.zoneReached.scoreMultiplier * 10)
                      ? growth.zoneReached.scoreMultiplier.toFixed(1)
                      : growth.zoneReached.scoreMultiplier.toFixed(2)}
                    ×)
                  </span>
                )}
              </span>

              {growth.isNewPeakZone ? (
                <span className="font-extrabold" style={{ color: growth.zoneReached.accent }}>
                  New Peak Zone
                </span>
              ) : growth.altitudeDeltaVsBest > 0 ? (
                <span className="font-extrabold" style={{ color: prismGate }}>
                  Peak +{growth.altitudeDeltaVsBest}m
                </span>
              ) : growth.scoreDeltaVsRecentAvgPct !== null && growth.scoreDeltaVsRecentAvgPct > 0 ? (
                <span className="font-extrabold" style={{ color: prismGate }}>
                  ↑ +{growth.scoreDeltaVsRecentAvgPct}% vs. recent avg
                </span>
              ) : growth.accuracyImproved ? (
                <span className="font-extrabold" style={{ color: sweetSpot }}>
                  Accuracy ↑ {growth.accuracyPct}%
                </span>
              ) : (
                <span>
                  {growth.nextRank.xpForNextLevel - growth.nextRank.xpIntoLevel} XP to Lv.
                  {growth.nextRank.level + 1}
                </span>
              )}
            </div>
          </div>
        )}

        {/* High-Desire Atelier Next-Unlock Spotlight */}
        {nextUnlock && (
          <div
            className="rounded-2xl border p-3 flex flex-col gap-2"
            style={{
              backgroundColor: bgBottom,
              borderColor: nextUnlock.shardsNeeded === 0 ? goldAccent : surfaceBorder,
            }}
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {nextUnlockSkin ? (
                  <OrbPreviewGraphic skin={nextUnlockSkin} size={36} className="shrink-0" />
                ) : (
                  <div
                    className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                    style={{ borderColor: surfaceBorder, color: goldAccent }}
                  >
                    <Sparkles size={16} />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">
                    {nextUnlock.title}
                  </p>
                  <p className="text-[11px] tabular-nums" style={{ color: muted }}>
                    {nextUnlock.shardsNeeded === 0
                      ? 'Ready to unlock in Atelier'
                      : `${nextUnlock.shardsNeeded.toLocaleString()} more shards to unlock`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={nextUnlock.category === 'Upgrade' ? onOpenUpgrades : onOpenSkins}
                className="min-h-[34px] px-3 rounded-lg text-xs font-extrabold shrink-0 cursor-pointer whitespace-nowrap transition-transform active:scale-95"
                style={{
                  backgroundColor:
                    nextUnlock.shardsNeeded === 0
                      ? goldAccent
                      : skin.isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(24,24,27,0.07)',
                  color: nextUnlock.shardsNeeded === 0 ? '#0B0F1A' : ink,
                }}
              >
                {nextUnlock.shardsNeeded === 0 ? 'Unlock' : 'Preview'}
              </button>
            </div>
            <div
              className="h-1.5 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: surfaceBorder }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${nextUnlock.progressPct}%`,
                  backgroundColor: nextUnlock.shardsNeeded === 0 ? goldAccent : prismGate,
                }}
              />
            </div>
          </div>
        )}

        {/* Opt-In 2x Run Shards Reward Hook */}
        {onDoubleRunShards && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Gem size={16} style={{ color: goldAccent }} className="shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold">2× Flight Shards</p>
                <p className="text-[11px]" style={{ color: muted }}>
                  {doubleShardsClaimedThisRun
                    ? `Bonus +${bonusDoubleAmount} Shards claimed`
                    : noAdsOwned
                      ? `Founder instant bonus: +${bonusDoubleAmount} Shards`
                      : `Watch optional video for +${bonusDoubleAmount} Shards`}
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="gameover-double-shards-btn"
              onClick={onDoubleRunShards}
              disabled={doubleShardsClaimedThisRun}
              className="min-h-[38px] px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
              style={{
                borderColor: doubleShardsClaimedThisRun ? surfaceBorder : goldAccent,
                backgroundColor: doubleShardsClaimedThisRun ? 'transparent' : goldAccent,
                color: doubleShardsClaimedThisRun ? muted : '#0B0F1A',
              }}
            >
              {!doubleShardsClaimedThisRun && !noAdsOwned && (
                <Play size={12} fill="currentColor" />
              )}
              <span>
                {doubleShardsClaimedThisRun
                  ? 'Claimed'
                  : noAdsOwned
                    ? `Claim +${bonusDoubleAmount}`
                    : `2× (+${bonusDoubleAmount})`}
              </span>
            </button>
          </div>
        )}

        {/* Free Kinetic Shield Perk Trigger */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Shield size={16} style={{ color: prismGate }} className="shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold">Kinetic Shield</p>
              <p className="text-[11px]" style={{ color: muted }}>
                {profile.perks.shieldReady
                  ? 'Armed for your next run (1 free save)'
                  : 'Arm a free 1-hit safety shield'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onActivateFreeShield}
            disabled={profile.perks.shieldReady}
            className="min-h-[38px] px-3.5 rounded-xl border text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-default transition-transform active:scale-95 whitespace-nowrap"
            style={{
              borderColor: prismGate,
              color: profile.perks.shieldReady ? muted : prismGate,
            }}
          >
            {profile.perks.shieldReady ? 'Armed' : 'Arm Free'}
          </button>
        </div>

        {/* Primary Actions */}
        <div className="flex flex-col gap-2.5">
          {isMissionCleared && hasNextMission && onNextMission ? (
            <div className="flex gap-2">
              <button
                type="button"
                data-start="true"
                onClick={onNextMission}
                className="chamfer-cta flex-1 h-12 font-display font-extrabold text-base uppercase tracking-wider cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
                style={{ backgroundColor: chrome.ctaBg, color: chrome.ctaInk }}
              >
                Next Mission
              </button>
              <button
                type="button"
                onClick={onPlayAgain}
                className="px-4 h-12 rounded-lg border font-bold text-sm cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                style={{ borderColor: surfaceBorder, color: ink }}
              >
                Replay
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="chamfer-cta w-full h-12 font-display font-extrabold text-base uppercase tracking-wider cursor-pointer transition-transform active:scale-[0.98]"
              style={{ backgroundColor: chrome.ctaBg, color: chrome.ctaInk }}
            >
              {isMission ? 'Try Again' : 'Fly Again'}
            </button>
          )}

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[42px] px-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
              style={{ borderColor: surfaceBorder, color: ink }}
            >
              {copied ? 'Copied' : 'Share'}
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="min-h-[42px] px-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
              style={{ borderColor: goldAccent, color: ink }}
            >
              Store
            </button>
            <button
              type="button"
              onClick={onOpenRanks}
              className="min-h-[42px] px-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
              style={{ borderColor: surfaceBorder, color: ink }}
            >
              Ranks
            </button>
            <button
              type="button"
              onClick={onOpenSkins}
              className="min-h-[42px] px-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
              style={{ borderColor: surfaceBorder, color: ink }}
            >
              Atelier
            </button>
          </div>

          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={onOpenProgress}
              className="h-9 text-xs font-semibold cursor-pointer transition-opacity hover:opacity-75"
              style={{ color: muted }}
            >
              Career
            </button>
            <span style={{ color: surfaceBorder }} aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={onExitToTitle}
              className="h-9 text-xs font-semibold cursor-pointer transition-opacity hover:opacity-75"
              style={{ color: muted }}
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
