import React, { useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Crosshair,
  Flame,
  Gauge,
  Gem,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import { HudSnapshot } from '../game/engine';
import { formatCompactMissionGoal, MissionGoalType } from '../game/missions';
import {
  getComboFeedbackTier,
  SCREEN_SHAKE_PRESETS,
  ScreenShakeIntensity,
  TUTORIAL_GRADUATION_SHARDS,
  TUTORIAL_GUIDE_ITEMS,
  TUTORIAL_STEPS,
  TutorialGuideCategory,
} from '../game/rules';
import { GameSkin } from '../game/skins';
import { getUiChrome } from './uiTheme';

function renderGoalIcon(goalType: MissionGoalType, color: string, size = 17) {
  switch (goalType) {
    case 'combo':
      return <Flame size={size} style={{ color }} className="shrink-0" />;
    case 'altitude':
      return <ArrowUp size={size} strokeWidth={2.75} style={{ color }} className="shrink-0" />;
    case 'perfects':
      return <Crosshair size={size} style={{ color }} className="shrink-0" />;
    case 'prisms':
      return <Zap size={size} style={{ color }} className="shrink-0" />;
    case 'shards':
      return <Gem size={size} style={{ color }} className="shrink-0" />;
    case 'score':
      return <Trophy size={size} style={{ color }} className="shrink-0" />;
  }
}

interface GameHudProps {
  hud: HudSnapshot;
  skin: GameSkin;
  muted: boolean;
  screenShakeIntensity: ScreenShakeIntensity;
  tutorialBonusAwarded?: boolean;
  onToggleMute: () => void;
  onCycleScreenShake: () => void;
  onPause: () => void;
  onRestart: () => void;
  onSkipTutorial?: () => void;
  onFinishTutorial?: () => void;
  onSetTutorialFrozen?: (frozen: boolean) => void;
  onAdvanceTutorialManual?: () => void;
  onOpenTutorialCodex?: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  skin,
  muted,
  screenShakeIntensity,
  tutorialBonusAwarded = false,
  onToggleMute,
  onCycleScreenShake,
  onPause,
  onRestart,
  onSkipTutorial,
  onFinishTutorial,
  onSetTutorialFrozen,
  onAdvanceTutorialManual,
  onOpenTutorialCodex,
}) => {
  const [codexTab, setCodexTab] = useState<TutorialGuideCategory>('collectibles');
  const { ink, muted: mutedColor, surfaceBorder, sweetSpot, shard, prismGate, orbCore } =
    skin.palette;
  const chrome = getUiChrome(skin);
  const comboTier = getComboFeedbackTier(hud.combo);
  const shakePreset =
    SCREEN_SHAKE_PRESETS.find((p) => p.id === screenShakeIntensity) ?? SCREEN_SHAKE_PRESETS[2];

  const dailyGoalPct = hud.dailyTargets
    ? Math.min(100, Math.round((hud.score / hud.dailyTargets.gold) * 100))
    : 0;
  const nextDailyTarget = hud.dailyTargets
    ? hud.dailyStars === 0
      ? hud.dailyTargets.bronze
      : hud.dailyStars === 1
        ? hud.dailyTargets.silver
        : hud.dailyTargets.gold
    : 0;

  const isTutorial = hud.tutorialStep !== null;
  const activeTutorialInfo = hud.tutorialStep ? TUTORIAL_STEPS[hud.tutorialStep] : null;

  const blitzSeconds = hud.blitzTimeLeft ?? 0;
  const blitzLow = blitzSeconds <= 10;

  const compactMission = hud.missionInfo
    ? formatCompactMissionGoal(
        hud.missionInfo.goalType,
        hud.missionInfo.currentValue,
        hud.missionInfo.activeTarget
      )
    : null;
  const missionAccent =
    hud.missionInfo?.goalType === 'combo'
      ? sweetSpot
      : hud.missionInfo?.cleared
        ? prismGate
        : sweetSpot;
  const hudShadowClass = skin.isDark ? 'hud-text-shadow-dark' : 'hud-text-shadow';
  const comboStepsFilled = hud.feverActive ? 4 : Math.max(0, Math.min(4, hud.combo - 1));
  const showComboDisplay = hud.combo > 1 || hud.feverActive;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Perimeter Stack */}
      <div className="flex flex-col gap-2">
        {/* Top Perimeter Row */}
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          {/* Top-Left: Angular Oxanium Score, Skewed Fever Pips, Diamond Shield Sockets & Zone Track */}
          <div className="flex flex-col items-start min-w-0">
            {isTutorial && (
              <span
                className="font-display text-[10px] sm:text-[10.5px] font-bold uppercase tracking-[0.2em] mb-0.5 whitespace-nowrap"
                style={{ color: prismGate }}
              >
                Flight School
              </span>
            )}

            <div className="flex items-baseline gap-2.5 sm:gap-3">
              <span
                data-testid="hud-score"
                className={`font-display font-extrabold text-4xl sm:text-5xl leading-none tracking-tight tabular-nums ${hudShadowClass}`}
                style={{ color: ink }}
              >
                {hud.score.toLocaleString()}
              </span>

              {showComboDisplay && (
                <div className="inline-flex items-baseline gap-1.5">
                  <span
                    className="font-display text-lg font-bold opacity-35"
                    style={{ color: prismGate }}
                    aria-hidden="true"
                  >
                    /
                  </span>
                  {hud.feverActive && (
                    <Flame
                      size={19}
                      style={{ color: sweetSpot }}
                      className="shrink-0 self-center"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    key={hud.combo}
                    data-testid="hud-combo"
                    className={`animate-combo-pop font-display font-extrabold text-2xl sm:text-3xl leading-none tabular-nums ${hudShadowClass}`}
                    style={{
                      color: hud.feverActive
                        ? sweetSpot
                        : hud.combo >= 3
                          ? comboTier.gradientEnd
                          : sweetSpot,
                    }}
                  >
                    {hud.combo}×
                  </span>
                  {hud.feverActive && (
                    <span
                      data-testid="hud-fever"
                      className={`font-display font-extrabold uppercase tracking-[0.14em] text-[11px] sm:text-xs leading-none ${hudShadowClass}`}
                      style={{ color: sweetSpot }}
                    >
                      FEVER
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* 4-Segment Skewed Aerospace Solar Fever Momentum Pips */}
            {showComboDisplay && (
              <div
                className="mt-1.5 grid grid-cols-4 gap-1.5 w-28 sm:w-32"
                aria-hidden="true"
              >
                {[0, 1, 2, 3].map((pipIdx) => {
                  const lit = pipIdx < comboStepsFilled;
                  return (
                    <div
                      key={pipIdx}
                      className="h-1.5 -skew-x-12 transition-colors duration-150"
                      style={{
                        backgroundColor: lit
                          ? hud.feverActive
                            ? sweetSpot
                            : comboTier.gradientEnd
                          : surfaceBorder,
                      }}
                    />
                  );
                })}
              </div>
            )}

            {/* Compact Telemetry Line: Altitude · Diamond Shield Sockets · Flow Dots · Dash */}
            <div
              className="mt-2 flex items-center gap-2 text-xs font-bold tabular-nums"
              style={{ color: mutedColor }}
            >
              <span
                data-testid="hud-altitude"
                className={`font-mono-num text-xs sm:text-sm font-extrabold ${hudShadowClass}`}
                style={{ color: ink }}
              >
                {hud.altitude}m
              </span>

              {/* 2 Diamond-Cut SVG Shield Sockets */}
              <span
                className="inline-flex items-center gap-1"
                aria-label={`Shields: ${hud.shieldCount} of 2`}
                title={`Shields: ${hud.shieldCount}/2`}
              >
                {[0, 1].map((slotIdx) => {
                  const filled = slotIdx < hud.shieldCount;
                  return (
                    <svg
                      key={slotIdx}
                      viewBox="0 0 20 20"
                      className="w-4 h-4"
                      aria-hidden="true"
                    >
                      <polygon
                        points="10,2 17,6 15.5,14 10,18.5 4.5,14 3,6"
                        fill={filled ? prismGate : 'none'}
                        fillOpacity={filled ? 0.92 : 0}
                        stroke={filled ? ink : mutedColor}
                        strokeOpacity={filled ? 0.92 : 0.45}
                        strokeWidth="1.7"
                        strokeLinejoin="miter"
                      />
                    </svg>
                  );
                })}
              </span>

              {/* Visual Flow Shield Charge Squares */}
              {hud.flowShieldProgress > 0 && hud.shieldCount < 2 && (
                <span
                  className="inline-flex items-center gap-0.5"
                  aria-label={`Shield charge ${hud.flowShieldProgress} of ${hud.flowShieldGoal}`}
                >
                  {Array.from({ length: hud.flowShieldGoal }).map((_, dotIdx) => (
                    <span
                      key={dotIdx}
                      className="w-1.5 h-1.5 rotate-45"
                      style={{
                        backgroundColor:
                          dotIdx < hud.flowShieldProgress ? prismGate : surfaceBorder,
                      }}
                    />
                  ))}
                </span>
              )}

              {hud.hyperDash && (
                <Zap
                  size={14}
                  style={{ color: prismGate }}
                  className="shrink-0"
                  aria-label="Hyper Dash active"
                />
              )}
            </div>

            {/* Razor-Sharp Atmospheric Zone Progress Track */}
            {!isTutorial && (
              <div data-testid="hud-zone-meter" className="mt-1.5 flex items-center gap-2">
                <div
                  className="w-16 sm:w-20 h-1 overflow-hidden shrink-0"
                  style={{ backgroundColor: surfaceBorder }}
                  aria-hidden="true"
                >
                  <div
                    className="h-full transition-transform duration-200 origin-left"
                    style={{
                      width: '100%',
                      transform: `scaleX(${Math.max(0.05, hud.nextZoneProgressPct / 100)})`,
                      backgroundColor: hud.zoneAccent,
                    }}
                  />
                </div>
                <span
                  data-testid="hud-zone"
                  className={`font-display text-[11px] font-bold uppercase tracking-wider leading-none whitespace-nowrap ${hudShadowClass}`}
                  style={{
                    color: skin.isDark ? (hud.zoneIndex > 0 ? hud.zoneAccent : mutedColor) : ink,
                  }}
                >
                  {hud.zoneName}
                  {hud.zoneScoreMultiplier > 1
                    ? ` ${
                        Number.isInteger(hud.zoneScoreMultiplier * 10)
                          ? hud.zoneScoreMultiplier.toFixed(1)
                          : hud.zoneScoreMultiplier.toFixed(2)
                      }×`
                    : ''}
                </span>
                {hud.mapSpeedMultiplier >= 1.05 && (
                  <span
                    data-testid="hud-pace"
                    className={`inline-flex items-center gap-0.5 font-mono-num text-[10.5px] font-extrabold leading-none whitespace-nowrap ${hudShadowClass}`}
                    style={{
                      color: skin.isDark ? hud.zoneAccent : ink,
                      opacity: skin.isDark ? 1 : 0.78,
                    }}
                    title={`Altitude speed ${hud.mapSpeedMultiplier.toFixed(2)}×`}
                  >
                    <Gauge size={11} style={{ color: hud.zoneAccent }} aria-hidden="true" />
                    {hud.mapSpeedMultiplier.toFixed(2)}×
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Top-Center: Zero-Prose Glanceable Objective Gauge (Blitz / Mission / Daily) */}
          {hud.mode === 'blitz' && (
            <div className="flex items-center gap-1.5 pt-1">
              <Timer
                size={21}
                style={{ color: blitzLow ? orbCore : prismGate }}
                className="shrink-0"
                aria-hidden="true"
              />
              <span
                data-testid="hud-blitz-timer"
                className={`font-display font-extrabold text-3xl sm:text-4xl leading-none tabular-nums ${hudShadowClass}`}
                style={{ color: blitzLow ? orbCore : ink }}
              >
                {blitzSeconds.toFixed(1)}s
              </span>
            </div>
          )}

          {hud.mode === 'mission' && hud.missionInfo && compactMission && (
            <div
              data-testid="hud-mission-bar"
              className="hidden sm:flex flex-col items-center w-56 md:w-64 pt-0.5"
            >
              <div className="w-full flex items-center justify-between gap-2 mb-1.5 tabular-nums">
                <div className="inline-flex items-baseline gap-1.5 min-w-0">
                  <span className="self-center">
                    {renderGoalIcon(hud.missionInfo.goalType, missionAccent, 18)}
                  </span>
                  <span
                    data-testid="hud-mission-fraction"
                    className={`font-display font-extrabold text-xl leading-none ${hudShadowClass}`}
                    style={{ color: ink }}
                  >
                    {compactMission.currentText}
                    <span className="text-sm font-bold opacity-65">
                      {' '}/ {compactMission.targetText}
                    </span>
                  </span>
                  {compactMission.unit === '' && (
                    <span
                      className={`font-display text-[10px] font-extrabold uppercase tracking-[0.14em] leading-none ${hudShadowClass}`}
                      style={{ color: mutedColor }}
                    >
                      {compactMission.shortTag}
                    </span>
                  )}
                </div>

                <span
                  className={`shrink-0 text-sm tracking-tight leading-none ${hudShadowClass}`}
                  style={{ color: hud.missionInfo.cleared ? prismGate : sweetSpot }}
                  aria-label={`${hud.missionInfo.stars} of 3 stars earned`}
                >
                  {'★'.repeat(hud.missionInfo.stars)}
                  {'☆'.repeat(3 - hud.missionInfo.stars)}
                </span>
              </div>

              {hud.missionInfo.goalType === 'combo' && compactMission.activeTarget <= 12 ? (
                <div
                  className="w-full grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${compactMission.activeTarget}, minmax(0, 1fr))`,
                  }}
                  aria-hidden="true"
                >
                  {Array.from({ length: compactMission.activeTarget }).map((_, pipIdx) => {
                    const filled = pipIdx < compactMission.shownValue;
                    return (
                      <div
                        key={pipIdx}
                        className="h-2 -skew-x-12 transition-colors duration-150"
                        style={{
                          backgroundColor: filled ? missionAccent : surfaceBorder,
                        }}
                      />
                    );
                  })}
                </div>
              ) : (
                <div
                  className="relative w-full h-2 overflow-hidden"
                  style={{ backgroundColor: surfaceBorder }}
                >
                  <div
                    className="h-full transition-transform duration-150 origin-left"
                    style={{
                      width: '100%',
                      transform: `scaleX(${Math.max(0.03, Math.min(1, hud.missionInfo.masteryPct / 100))})`,
                      backgroundColor: missionAccent,
                    }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-[2px]"
                    style={{
                      left: `${hud.missionInfo.oneStarPctPos}%`,
                      backgroundColor: skin.isDark ? 'rgba(7,17,27,0.85)' : 'rgba(255,255,255,0.9)',
                    }}
                    aria-hidden="true"
                  />
                  <div
                    className="absolute top-0 bottom-0 w-[2px]"
                    style={{
                      left: `${hud.missionInfo.twoStarPctPos}%`,
                      backgroundColor: skin.isDark ? 'rgba(7,17,27,0.85)' : 'rgba(255,255,255,0.9)',
                    }}
                    aria-hidden="true"
                  />
                </div>
              )}
            </div>
          )}

          {hud.mode === 'daily' && hud.dailyTargets && (
            <div className="hidden sm:flex flex-col items-center w-48 pt-1">
              <div className="w-full flex items-center justify-between gap-2 mb-1.5 tabular-nums">
                <span
                  className={`text-sm tracking-tight leading-none ${hudShadowClass}`}
                  style={{ color: sweetSpot }}
                  aria-label={`${hud.dailyStars} of 3 stars`}
                >
                  {'★'.repeat(hud.dailyStars)}
                  {'☆'.repeat(3 - hud.dailyStars)}
                </span>
                <span
                  className={`font-display font-extrabold text-base leading-none ${hudShadowClass}`}
                  style={{ color: ink }}
                >
                  {nextDailyTarget.toLocaleString()}
                </span>
              </div>
              <div
                className="w-full h-1.5 overflow-hidden"
                style={{ backgroundColor: surfaceBorder }}
              >
                <div
                  className="h-full transition-transform duration-150 origin-left"
                  style={{
                    width: '100%',
                    transform: `scaleX(${Math.max(0.03, dailyGoalPct / 100)})`,
                    backgroundColor: sweetSpot,
                  }}
                />
              </div>
            </div>
          )}

          {/* Top-Right: Compact Machined Shards + Utility Instrument Strip */}
          <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
            <div
              data-testid="hud-shards"
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 h-10 sm:h-11 rounded-lg border font-mono-num text-xs sm:text-sm font-bold"
              style={{
                backgroundColor: chrome.panelBg,
                borderColor: chrome.border,
                color: ink,
                boxShadow: chrome.barShadow,
              }}
              aria-label={`Shards collected this run: ${hud.shardsRun}`}
            >
              <Gem size={14} style={{ color: shard }} />
              <span>+{hud.shardsRun}</span>
              {hud.doubleShardsActive && (
                <span className="text-[10px] sm:text-[11px] font-extrabold" style={{ color: sweetSpot }}>
                  2×
                </span>
              )}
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
                tabIndex={-1}
                data-testid="hud-shake-toggle"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleScreenShake();
                }}
                aria-label={`Screen shake: ${shakePreset.label} (V)`}
                title={`Screen Shake: ${shakePreset.label} (V)`}
                className={`h-10 sm:h-11 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${chrome.hoverClass}`}
                style={{ opacity: screenShakeIntensity === 'off' ? 0.45 : 1 }}
              >
                <Waves size={15} style={{ color: screenShakeIntensity === 'high' ? sweetSpot : ink }} />
                <span className="hidden sm:inline font-mono-num uppercase tracking-wider">
                  {shakePreset.shortLabel}
                </span>
              </button>

              <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
                title={muted ? 'Unmute (M)' : 'Mute (M)'}
                className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
                style={{ opacity: muted ? 0.5 : 1 }}
              >
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>

              <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                aria-label="Restart run (R)"
                title="Restart (R)"
                className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              >
                <RotateCcw size={16} />
              </button>

              <div className="w-px h-5 shrink-0" style={{ backgroundColor: surfaceBorder }} />

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                aria-label="Pause game (P)"
                title="Pause (P)"
                className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center transition-colors cursor-pointer ${chrome.hoverClass}`}
              >
                <Pause size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Glanceable Objective Strip */}
        {hud.mode === 'mission' && hud.missionInfo && compactMission && (
          <div data-testid="hud-mission-mobile-bar" className="sm:hidden flex flex-col gap-1">
            <div className="w-full flex items-center justify-between gap-2 tabular-nums">
              <div className="inline-flex items-baseline gap-1.5 min-w-0">
                <span className="self-center">
                  {renderGoalIcon(hud.missionInfo.goalType, missionAccent, 15)}
                </span>
                <span
                  className={`font-display font-extrabold text-base leading-none ${hudShadowClass}`}
                  style={{ color: ink }}
                >
                  {compactMission.currentText}
                  <span className="text-xs font-bold opacity-65">
                    {' '}/ {compactMission.targetText}
                  </span>
                </span>
                {compactMission.unit === '' && (
                  <span
                    className={`font-display text-[9.5px] font-extrabold uppercase tracking-[0.12em] leading-none ${hudShadowClass}`}
                    style={{ color: mutedColor }}
                  >
                    {compactMission.shortTag}
                  </span>
                )}
              </div>
              <span
                className={`shrink-0 text-xs leading-none ${hudShadowClass}`}
                style={{ color: hud.missionInfo.cleared ? prismGate : sweetSpot }}
              >
                {'★'.repeat(hud.missionInfo.stars)}
                {'☆'.repeat(3 - hud.missionInfo.stars)}
              </span>
            </div>

            {hud.missionInfo.goalType === 'combo' && compactMission.activeTarget <= 12 ? (
              <div
                className="w-full grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${compactMission.activeTarget}, minmax(0, 1fr))`,
                }}
                aria-hidden="true"
              >
                {Array.from({ length: compactMission.activeTarget }).map((_, pipIdx) => {
                  const filled = pipIdx < compactMission.shownValue;
                  return (
                    <div
                      key={pipIdx}
                      className="h-1.5 -skew-x-12 transition-colors duration-150"
                      style={{
                        backgroundColor: filled ? missionAccent : surfaceBorder,
                      }}
                    />
                  );
                })}
              </div>
            ) : (
              <div
                className="relative w-full h-1.5 overflow-hidden"
                style={{ backgroundColor: surfaceBorder }}
              >
                <div
                  className="h-full transition-transform duration-150 origin-left"
                  style={{
                    width: '100%',
                    transform: `scaleX(${Math.max(0.03, Math.min(1, hud.missionInfo.masteryPct / 100))})`,
                    backgroundColor: missionAccent,
                  }}
                />
                <div
                  className="absolute top-0 bottom-0 w-[2px]"
                  style={{
                    left: `${hud.missionInfo.oneStarPctPos}%`,
                    backgroundColor: skin.isDark ? 'rgba(7,17,27,0.85)' : 'rgba(255,255,255,0.9)',
                  }}
                  aria-hidden="true"
                />
                <div
                  className="absolute top-0 bottom-0 w-[2px]"
                  style={{
                    left: `${hud.missionInfo.twoStarPctPos}%`,
                    backgroundColor: skin.isDark ? 'rgba(7,17,27,0.85)' : 'rgba(255,255,255,0.9)',
                  }}
                  aria-hidden="true"
                />
              </div>
            )}
          </div>
        )}

        {hud.mode === 'daily' && hud.dailyTargets && (
          <div data-testid="hud-daily-mobile-bar" className="sm:hidden flex flex-col gap-1">
            <div className="w-full flex items-center justify-between text-xs font-extrabold tabular-nums">
              <span className={hudShadowClass} style={{ color: sweetSpot }}>
                {'★'.repeat(hud.dailyStars)}
                {'☆'.repeat(3 - hud.dailyStars)}
              </span>
              <span className={`font-display ${hudShadowClass}`} style={{ color: ink }}>
                {nextDailyTarget.toLocaleString()}
              </span>
            </div>
            <div
              className="w-full h-1.5 overflow-hidden"
              style={{ backgroundColor: surfaceBorder }}
            >
              <div
                className="h-full transition-transform duration-150 origin-left"
                style={{
                  width: '100%',
                  transform: `scaleX(${Math.max(0.03, dailyGoalPct / 100)})`,
                  backgroundColor: sweetSpot,
                }}
              />
            </div>
          </div>
        )}

        {/* Steps 1–4 Interactive Flight School Coach: docked compactly below top HUD on phones so orb stays 100% clear, left-docked on desktop */}
        {isTutorial &&
          activeTutorialInfo &&
          activeTutorialInfo.id !== 'codex' &&
          activeTutorialInfo.id !== 'complete' && (
            <div className="flex justify-center lg:block">
              <div
                data-testid="tutorial-coach"
                className={`pointer-events-auto animate-modal-enter w-full border flex flex-col lg:fixed lg:left-6 lg:top-32 lg:max-w-[368px] lg:rounded-xl lg:p-4 lg:gap-3 ${
                  hud.tutorialFrozen
                    ? 'max-w-[430px] rounded-xl p-3 sm:p-3.5 gap-2'
                    : 'max-w-[430px] rounded-lg px-3 py-2 gap-1.5'
                }`}
                style={{
                  backgroundColor: chrome.panelBg,
                  borderColor: hud.tutorialFrozen ? prismGate : chrome.border,
                  color: ink,
                  boxShadow: chrome.panelShadow,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    {hud.tutorialFrozen ? (
                      <Snowflake size={14} style={{ color: prismGate }} className="shrink-0" />
                    ) : (
                      <Sparkles size={14} style={{ color: sweetSpot }} className="shrink-0" />
                    )}
                    {hud.tutorialFrozen ? (
                      <span
                        className="font-display text-[11px] font-bold uppercase tracking-[0.14em] truncate"
                        style={{ color: prismGate }}
                      >
                        Step {activeTutorialInfo.stepNumber}/{activeTutorialInfo.totalSteps} · Frozen
                      </span>
                    ) : (
                      <>
                        <span
                          className="hidden lg:inline font-display text-[11px] font-bold uppercase tracking-[0.14em] truncate"
                          style={{ color: sweetSpot }}
                        >
                          Step {activeTutorialInfo.stepNumber} of {activeTutorialInfo.totalSteps}
                        </span>
                        <div className="flex lg:hidden items-center gap-1.5 min-w-0">
                          <span
                            className="font-mono-num text-[11px] font-extrabold shrink-0"
                            style={{ color: sweetSpot }}
                          >
                            {activeTutorialInfo.stepNumber}/{activeTutorialInfo.totalSteps}
                          </span>
                          <span className="font-display text-xs font-bold truncate" style={{ color: ink }}>
                            {activeTutorialInfo.title}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!hud.tutorialFrozen && (
                      <>
                        <button
                          type="button"
                          data-testid="tutorial-freeze"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSetTutorialFrozen?.(true);
                          }}
                          className="lg:hidden inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                          style={{ borderColor: surfaceBorder, color: prismGate }}
                        >
                          <Snowflake size={12} />
                          <span>Read</span>
                        </button>

                        {activeTutorialInfo.id === 'powerups' && (
                          <button
                            type="button"
                            data-testid="tutorial-next-codex"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAdvanceTutorialManual?.();
                            }}
                            className="lg:hidden inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                            style={{ backgroundColor: prismGate, color: '#07111B' }}
                          >
                            <span>Guide →</span>
                          </button>
                        )}
                      </>
                    )}

                    {onOpenTutorialCodex && (
                      <button
                        type="button"
                        data-testid="tutorial-open-codex"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenTutorialCodex();
                        }}
                        className={`text-[11px] font-bold px-2 py-1 rounded transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap items-center gap-1 ${
                          hud.tutorialFrozen ? 'flex' : 'hidden lg:flex'
                        }`}
                        style={{ color: prismGate }}
                        title="Open complete Skills & Collectibles Guide"
                      >
                        <BookOpen size={12} />
                        <span>Skills</span>
                      </button>
                    )}

                    {onSkipTutorial && (
                      <button
                        type="button"
                        data-testid="tutorial-skip"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSkipTutorial();
                        }}
                        className="text-[11px] font-bold px-1.5 sm:px-2 py-1 rounded transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap"
                        style={{ color: mutedColor }}
                      >
                        Skip →
                      </button>
                    )}
                  </div>
                </div>

                {!hud.tutorialFrozen && (
                  <div className="flex lg:hidden items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="truncate" style={{ color: mutedColor }}>
                      {activeTutorialInfo.controlHint}
                    </span>
                    <div className="grid grid-cols-5 gap-1 w-14 shrink-0" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((idx) => {
                        const done = idx < activeTutorialInfo.stepNumber;
                        const current = idx === activeTutorialInfo.stepNumber;
                        return (
                          <div
                            key={idx}
                            className="h-1"
                            style={{
                              backgroundColor: done
                                ? prismGate
                                : current
                                  ? sweetSpot
                                  : surfaceBorder,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                <div
                  className={
                    hud.tutorialFrozen
                      ? 'flex flex-col gap-2 sm:gap-2.5'
                      : 'hidden lg:flex lg:flex-col lg:gap-3'
                  }
                >
                  <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((idx) => {
                      const done = idx < activeTutorialInfo.stepNumber;
                      const current = idx === activeTutorialInfo.stepNumber;
                      return (
                        <div
                          key={idx}
                          className="h-1 sm:h-1.5 transition-colors duration-200"
                          style={{
                            backgroundColor: done
                              ? prismGate
                              : current
                                ? sweetSpot
                                : surfaceBorder,
                          }}
                        />
                      );
                    })}
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-sm sm:text-base leading-snug">
                      {activeTutorialInfo.title}
                    </h3>
                    <p
                      className="text-[11.5px] sm:text-xs leading-snug sm:leading-relaxed mt-0.5 sm:mt-1"
                      style={{ color: mutedColor }}
                    >
                      {activeTutorialInfo.instruction}
                    </p>
                    <p
                      className="hidden sm:block text-[11px] leading-snug mt-1.5 font-medium"
                      style={{ color: ink, opacity: 0.78 }}
                    >
                      {activeTutorialInfo.proTip}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 pt-0.5">
                    {hud.tutorialFrozen ? (
                      <button
                        type="button"
                        data-testid="tutorial-unfreeze"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSetTutorialFrozen?.(false);
                        }}
                        className="chamfer-sm w-full h-9 sm:h-10 font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
                        style={{ backgroundColor: chrome.ctaBg, color: chrome.ctaInk }}
                      >
                        <Play size={14} fill="currentColor" />
                        <span>{activeTutorialInfo.actionLabel}</span>
                      </button>
                    ) : (
                      <div
                        className="flex items-center justify-between gap-2 text-[11px] font-bold pt-1.5 border-t"
                        style={{ borderColor: surfaceBorder }}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSetTutorialFrozen?.(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                          style={{ borderColor: surfaceBorder, color: prismGate }}
                        >
                          <Snowflake size={12} />
                          <span>Freeze &amp; Read</span>
                        </button>
                        {activeTutorialInfo.id === 'powerups' ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAdvanceTutorialManual?.();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                            style={{ backgroundColor: prismGate, color: '#07111B' }}
                          >
                            <span>All Skills Guide →</span>
                          </button>
                        ) : (
                          <span className="truncate" style={{ color: ink }}>
                            {activeTutorialInfo.controlHint}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
      </div>

      {/* Centered Codex / Graduation Overlay OR Bottom First-Orbit Launch Cue */}
      {isTutorial &&
      activeTutorialInfo &&
      (activeTutorialInfo.id === 'codex' || activeTutorialInfo.id === 'complete') ? (
        <div className="flex-1 flex items-center justify-center py-2">
          <div
            data-testid="tutorial-coach"
            className={`pointer-events-auto animate-modal-enter w-full rounded-xl border p-4 flex flex-col gap-3 ${
              activeTutorialInfo.id === 'codex'
                ? 'max-w-[540px] max-h-[74vh] overflow-y-auto thin-scroll'
                : 'max-w-[440px]'
            }`}
            style={{
              backgroundColor: chrome.panelBg,
              borderColor: prismGate,
              color: ink,
              boxShadow: chrome.panelShadow,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {activeTutorialInfo.id === 'complete' ? (
                  <CheckCircle2 size={16} style={{ color: prismGate }} className="shrink-0" />
                ) : (
                  <Snowflake size={15} style={{ color: prismGate }} className="shrink-0" />
                )}
                <span
                  className="font-display text-[11px] font-bold uppercase tracking-[0.14em] truncate"
                  style={{ color: prismGate }}
                >
                  {activeTutorialInfo.id === 'complete'
                    ? 'Certified Pilot'
                    : `Step ${activeTutorialInfo.stepNumber}/${activeTutorialInfo.totalSteps} · Frozen`}
                </span>
              </div>

              {activeTutorialInfo.id !== 'complete' && onSkipTutorial && (
                <button
                  type="button"
                  data-testid="tutorial-skip"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSkipTutorial();
                  }}
                  className="text-[11px] font-bold px-2 py-1 rounded transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap"
                  style={{ color: mutedColor }}
                >
                  Skip →
                </button>
              )}
            </div>

            <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((idx) => {
                const done =
                  activeTutorialInfo.id === 'complete' ||
                  idx < activeTutorialInfo.stepNumber;
                const current =
                  activeTutorialInfo.id !== 'complete' &&
                  idx === activeTutorialInfo.stepNumber;
                return (
                  <div
                    key={idx}
                    className="h-1.5 transition-colors duration-200"
                    style={{
                      backgroundColor: done
                        ? prismGate
                        : current
                          ? sweetSpot
                          : surfaceBorder,
                    }}
                  />
                );
              })}
            </div>

            <div>
              <h3 className="font-display font-bold text-base leading-snug">
                {activeTutorialInfo.title}
              </h3>
              <p className="text-xs leading-relaxed mt-1" style={{ color: mutedColor }}>
                {activeTutorialInfo.instruction}
              </p>
            </div>

            {activeTutorialInfo.id === 'codex' && (
              <div className="flex flex-col gap-2.5" data-testid="tutorial-codex">
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-lg border"
                  style={{
                    backgroundColor: chrome.subtleBg,
                    borderColor: surfaceBorder,
                  }}
                  role="tablist"
                  aria-label="ORBITA Skills and Features categories"
                >
                  {(
                    [
                      { id: 'collectibles', label: 'Pickups' },
                      { id: 'anchors', label: 'Rings & Hazards' },
                      { id: 'skills', label: 'Skills & Gear' },
                    ] as const
                  ).map((t) => {
                    const active = codexTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`codex-tab-${t.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setCodexTab(t.id);
                        }}
                        className="h-8 rounded font-display text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap px-2"
                        style={{
                          backgroundColor: active ? ink : 'transparent',
                          color: active ? (skin.isDark ? '#07111B' : '#FFFFFF') : mutedColor,
                        }}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TUTORIAL_GUIDE_ITEMS.filter((item) => item.category === codexTab).map(
                    (item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border p-2.5 flex flex-col gap-1"
                        style={{
                          borderColor: surfaceBorder,
                          backgroundColor: chrome.subtleBg,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2 h-2 rotate-45 shrink-0"
                              style={{ backgroundColor: item.accent }}
                              aria-hidden="true"
                            />
                            <span className="font-display text-xs font-bold truncate">
                              {item.name}
                            </span>
                          </div>
                          <span
                            className="text-[10px] font-bold shrink-0"
                            style={{ color: item.accent }}
                          >
                            {item.badge}
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug" style={{ color: mutedColor }}>
                          {item.howToUse}
                        </p>
                      </div>
                    )
                  )}
                </div>

                <button
                  type="button"
                  data-testid="tutorial-graduate"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAdvanceTutorialManual?.();
                  }}
                  className="chamfer-sm w-full h-11 font-display font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
                  style={{ backgroundColor: chrome.ctaBg, color: chrome.ctaInk }}
                >
                  <CheckCircle2 size={16} />
                  <span>{activeTutorialInfo.actionLabel}</span>
                </button>
              </div>
            )}

            {activeTutorialInfo.id === 'complete' && (
              <div className="flex flex-col gap-2.5 pt-0.5">
                <div
                  className="grid grid-cols-3 gap-2 pt-2 border-t text-[11px]"
                  style={{ borderColor: surfaceBorder }}
                >
                  <div>
                    <p className="font-display font-bold" style={{ color: sweetSpot }}>
                      Solar Fever
                    </p>
                    <p style={{ color: mutedColor }}>5× = 1.5× + Magnet</p>
                  </div>
                  <div>
                    <p className="font-display font-bold" style={{ color: prismGate }}>
                      Flow Shield
                    </p>
                    <p style={{ color: mutedColor }}>Perfects = Free Shield</p>
                  </div>
                  <div>
                    <p className="font-display font-bold" style={{ color: orbCore }}>
                      6 Sky Zones
                    </p>
                    <p style={{ color: mutedColor }}>Up to 2.2× Score</p>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="tutorial-start-real"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFinishTutorial?.();
                  }}
                  className="chamfer-sm w-full h-11 font-display font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
                  style={{ backgroundColor: chrome.ctaBg, color: chrome.ctaInk }}
                >
                  <Play size={15} fill="currentColor" />
                  <span>
                    {tutorialBonusAwarded
                      ? `Start Real Flight (+${TUTORIAL_GRADUATION_SHARDS} Shards)`
                      : 'Start Real Flight'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex justify-center pb-2 sm:pb-3">
          {hud.isFirstOrbit && hud.mode === 'mission' && hud.missionInfo ? (
            <div
              data-testid="mission-briefing-card"
              className="animate-modal-enter inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg border px-3.5 py-2 text-xs font-bold tabular-nums"
              style={{
                backgroundColor: chrome.panelBg,
                borderColor: chrome.border,
                color: ink,
                boxShadow: chrome.barShadow,
              }}
            >
              <span className="inline-flex items-center gap-1.5" style={{ color: sweetSpot }}>
                {renderGoalIcon(hud.missionInfo.goalType, missionAccent, 14)}
                <span>★ {hud.missionInfo.oneStarCompact}</span>
                <span className="opacity-45">·</span>
                <span>★★ {hud.missionInfo.twoStarCompact}</span>
                <span className="opacity-45">·</span>
                <span>★★★ {hud.missionInfo.threeStarCompact}</span>
              </span>
              <span className="hidden sm:inline opacity-30">|</span>
              <span style={{ color: prismGate }}>Release on gold</span>
            </div>
          ) : (
            !isTutorial &&
            hud.isFirstOrbit && (
              <p
                className={`font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-center ${hudShadowClass}`}
                style={{ color: mutedColor }}
              >
                {hud.mode === 'blitz' ? '60s · Release on gold' : 'Release on gold · Hold to catch'}
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
};
