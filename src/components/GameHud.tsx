import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Gem,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { HudSnapshot } from '../game/engine';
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
  const { ink, muted: mutedColor, surface, surfaceBorder, sweetSpot, shard, prismGate, orbCore } =
    skin.palette;
  const comboTier = getComboFeedbackTier(hud.combo);
  const shakePreset =
    SCREEN_SHAKE_PRESETS.find((p) => p.id === screenShakeIntensity) ?? SCREEN_SHAKE_PRESETS[2];

  const barBg = skin.isDark ? 'rgba(13, 18, 30, 0.92)' : 'rgba(255, 255, 255, 0.94)';
  const hoverTintClass = skin.isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-black/[0.04]';
  const barShadow = skin.isDark
    ? '0 8px 20px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
    : '0 6px 16px rgba(24, 24, 27, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.92)';

  const feverProgress = hud.feverActive ? 1 : Math.min(1, Math.max(0, (hud.combo - 1) / 4));

  const dailyGoalPct = hud.dailyTargets
    ? Math.min(100, Math.round((hud.score / hud.dailyTargets.gold) * 100))
    : 0;

  const isTutorial = hud.tutorialStep !== null;
  const activeTutorialInfo = hud.tutorialStep ? TUTORIAL_STEPS[hud.tutorialStep] : null;

  const modeLabel = isTutorial
    ? 'Flight School'
    : hud.mode === 'daily' && hud.dailyTargets
      ? `Daily #${hud.dailyTargets.number}`
      : hud.mode === 'blitz'
        ? '60s Blitz'
        : hud.mode === 'mission' && hud.missionInfo
          ? `Mission ${hud.missionInfo.index + 1}`
          : 'Score';

  const blitzSeconds = hud.blitzTimeLeft ?? 0;
  const blitzLow = blitzSeconds <= 10;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Perimeter Stack */}
      <div className="flex flex-col gap-2.5">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        {/* Top-Left: Sculpted Score, Combo, Solar Fever Gauge, Dual Shield Sockets & Altitude */}
        <div className="flex flex-col items-start min-w-0">
          <span
            className="text-[10.5px] font-extrabold uppercase tracking-[0.18em]"
            style={{ color: mutedColor }}
          >
            {modeLabel}
          </span>

          <div className="flex items-baseline gap-2.5 mt-0.5">
            <span
              data-testid="hud-score"
              className={`font-display font-extrabold text-4xl sm:text-5xl leading-none tabular-nums ${
                skin.isDark ? 'hud-text-shadow-dark' : 'hud-text-shadow'
              }`}
              style={{ color: ink }}
            >
              {hud.score.toLocaleString()}
            </span>
            {hud.combo > 1 && (
              <span
                key={hud.combo}
                data-testid="hud-combo"
                className="animate-combo-pop font-display font-extrabold text-xl sm:text-2xl leading-none tabular-nums"
                style={{
                  color: hud.combo >= 3 ? comboTier.gradientEnd : sweetSpot,
                }}
              >
                {hud.combo}×
              </span>
            )}
            {hud.combo >= 3 && (
              <span
                data-testid="hud-combo-tier"
                className="text-[10px] font-extrabold uppercase tracking-[0.14em]"
                style={{ color: comboTier.gradientEnd }}
              >
                {comboTier.headline}
              </span>
            )}
          </div>

          {/* Sleek Solar Fever Momentum Gauge (visible from 2x chain upward) */}
          {(hud.combo >= 2 || hud.feverActive) && (
            <div
              className="mt-1.5 w-28 sm:w-32 h-1 rounded-full overflow-hidden"
              style={{ backgroundColor: surfaceBorder }}
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full transition-transform duration-150 origin-left"
                style={{
                  width: '100%',
                  transform: `scaleX(${feverProgress})`,
                  backgroundColor: hud.feverActive ? sweetSpot : comboTier.gradientEnd,
                }}
              />
            </div>
          )}

          {/* Unboxed Precision Telemetry Strip: Altitude · Zone · Dual Shield Sockets · Flow / Fever */}
          <div
            className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold tabular-nums"
            style={{ color: mutedColor }}
          >
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span data-testid="hud-altitude" className="font-mono-num" style={{ color: ink }}>
                {hud.altitude}m
              </span>
              <span aria-hidden="true">·</span>
              <span
                data-testid="hud-zone"
                className="font-bold tracking-tight"
                style={{ color: hud.zoneIndex > 0 ? hud.zoneAccent : ink }}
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
            </span>

            {/* 2 Tactile SVG Shield Sockets */}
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
                    <path
                      d="M10 2L3.5 4.8v4.6c0 4.1 2.7 7.9 6.5 9.1 3.8-1.2 6.5-5 6.5-9.1V4.8L10 2z"
                      fill={filled ? prismGate : 'none'}
                      fillOpacity={filled ? 0.92 : 0}
                      stroke={filled ? ink : mutedColor}
                      strokeOpacity={filled ? 0.9 : 0.48}
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                );
              })}
            </span>

            {hud.flowShieldProgress > 0 && hud.shieldCount < 2 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-[11px]" style={{ color: prismGate }}>
                  Flow {hud.flowShieldProgress}/{hud.flowShieldGoal}
                </span>
              </>
            )}

            {hud.feverActive && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="hud-fever"
                  className="font-extrabold uppercase tracking-[0.14em] text-[11px]"
                  style={{ color: sweetSpot }}
                >
                  Solar Fever 1.5×
                </span>
              </>
            )}

            {hud.hyperDash && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className="font-extrabold uppercase tracking-[0.12em] text-[11px]"
                  style={{ color: prismGate }}
                >
                  Hyper Dash
                </span>
              </>
            )}
          </div>

          {/* Sleek Atmospheric Zone Escalation Meter (hidden during Flight School so newcomers stay focused) */}
          {!isTutorial && (
            <div
              data-testid="hud-zone-meter"
              className="mt-1.5 flex flex-col gap-1 w-36 sm:w-44"
            >
              <div
                className="w-full h-1 rounded-full overflow-hidden"
                style={{ backgroundColor: surfaceBorder }}
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full transition-transform duration-200 origin-left"
                  style={{
                    width: '100%',
                    transform: `scaleX(${Math.max(0.03, hud.nextZoneProgressPct / 100)})`,
                    backgroundColor: hud.zoneAccent,
                  }}
                />
              </div>
              <span
                className="text-[10px] font-semibold tabular-nums leading-none"
                style={{ color: mutedColor }}
              >
                {hud.nextZoneName && hud.nextZoneAltitude !== null
                  ? `${Math.max(0, hud.nextZoneAltitude - hud.altitude)}m to ${hud.nextZoneName}`
                  : 'Overdrive · Difficulty Scaling'}
              </span>
            </div>
          )}
        </div>

        {/* Top-Center: Mode-Specific Live Telemetry (Blitz Timer, Mission Progress, or Daily Track) */}
        {hud.mode === 'blitz' && (
          <div className="flex flex-col items-center pt-0.5">
            <span
              className="text-[10px] font-extrabold uppercase tracking-[0.18em]"
              style={{ color: blitzLow ? orbCore : mutedColor }}
            >
              Time Left
            </span>
            <span
              data-testid="hud-blitz-timer"
              className={`font-display font-extrabold text-3xl sm:text-4xl leading-none tabular-nums mt-0.5 ${
                skin.isDark ? 'hud-text-shadow-dark' : 'hud-text-shadow'
              }`}
              style={{ color: blitzLow ? orbCore : ink }}
            >
              {blitzSeconds.toFixed(1)}s
            </span>
          </div>
        )}

        {hud.mode === 'mission' && hud.missionInfo && (
          <div
            data-testid="hud-mission-bar"
            className="hidden sm:flex flex-col items-center w-56 pt-1"
          >
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5 tabular-nums">
              <span className="truncate" style={{ color: ink }}>
                {hud.missionInfo.name}
              </span>
              <span
                className="shrink-0"
                style={{ color: hud.missionInfo.cleared ? sweetSpot : mutedColor }}
              >
                {'★'.repeat(hud.missionInfo.stars)}
                {'☆'.repeat(3 - hud.missionInfo.stars)}
              </span>
            </div>
            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: surfaceBorder }}
            >
              <div
                className="h-full rounded-full transition-transform duration-150 origin-left"
                style={{
                  width: '100%',
                  transform: `scaleX(${Math.max(0, Math.min(1, hud.missionInfo.progressPct / 100))})`,
                  backgroundColor: hud.missionInfo.cleared ? prismGate : sweetSpot,
                }}
              />
            </div>
            <div
              className="w-full flex items-center justify-between text-[10px] font-semibold mt-1"
              style={{ color: mutedColor }}
            >
              <span>Goal: {hud.missionInfo.goalLabel}</span>
              <span
                className="font-mono-num"
                style={{ color: hud.missionInfo.cleared ? prismGate : mutedColor }}
              >
                {hud.missionInfo.cleared ? 'Cleared' : `${hud.missionInfo.progressPct}%`}
              </span>
            </div>
          </div>
        )}

        {hud.mode === 'daily' && hud.dailyTargets && (
          <div className="hidden sm:flex flex-col items-center w-52 pt-1">
            <div className="w-full flex items-center justify-between text-[11px] font-bold mb-1.5 tabular-nums">
              <span style={{ color: mutedColor }}>Daily Targets</span>
              <span style={{ color: sweetSpot }}>
                {'★'.repeat(hud.dailyStars)}
                {'☆'.repeat(3 - hud.dailyStars)}
              </span>
            </div>
            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: surfaceBorder }}
            >
              <div
                className="h-full rounded-full transition-transform duration-150 origin-left"
                style={{
                  width: '100%',
                  transform: `scaleX(${dailyGoalPct / 100})`,
                  backgroundColor: sweetSpot,
                }}
              />
            </div>
            <div
              className="w-full flex justify-between text-[10px] font-mono-num mt-1"
              style={{ color: mutedColor }}
            >
              <span>{hud.dailyTargets.bronze}</span>
              <span>{hud.dailyTargets.silver}</span>
              <span>{hud.dailyTargets.gold}</span>
            </div>
          </div>
        )}

        {/* Top-Right: Shards Counter + Unified Hairline-Divided Control Bar */}
        <div className="flex items-center gap-2 pointer-events-auto shrink-0">
          <div
            data-testid="hud-shards"
            className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 h-10 sm:h-11 rounded-2xl border font-mono-num text-xs sm:text-sm font-bold"
            style={{
              backgroundColor: barBg,
              borderColor: surfaceBorder,
              color: ink,
              boxShadow: barShadow,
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
            className="flex items-center rounded-2xl border overflow-hidden"
            style={{
              backgroundColor: barBg,
              borderColor: surfaceBorder,
              color: ink,
              boxShadow: barShadow,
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
              className={`h-10 sm:h-11 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${hoverTintClass}`}
              style={{
                opacity: screenShakeIntensity === 'off' ? 0.45 : 1,
              }}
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
              className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center transition-colors cursor-pointer ${hoverTintClass}`}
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
              className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center transition-colors cursor-pointer ${hoverTintClass}`}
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
              className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center transition-colors cursor-pointer ${hoverTintClass}`}
            >
              <Pause size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Compact Mission or Daily Objective Line (pinned neatly under top HUD) */}
      {hud.mode === 'mission' && hud.missionInfo && (
        <div className="sm:hidden flex flex-col items-center">
          <div className="w-full flex items-center justify-between text-[11px] font-bold mb-1 tabular-nums">
            <span style={{ color: ink }}>Goal: {hud.missionInfo.goalLabel}</span>
            <span style={{ color: hud.missionInfo.cleared ? prismGate : sweetSpot }}>
              {'★'.repeat(hud.missionInfo.stars)}
              {'☆'.repeat(3 - hud.missionInfo.stars)}
            </span>
          </div>
          <div
            className="w-full h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: surfaceBorder }}
          >
            <div
              className="h-full rounded-full transition-transform duration-150 origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${Math.max(0, Math.min(1, hud.missionInfo.progressPct / 100))})`,
                backgroundColor: hud.missionInfo.cleared ? prismGate : sweetSpot,
              }}
            />
          </div>
        </div>
      )}

      {hud.mode === 'daily' && hud.dailyTargets && (
        <div
          data-testid="hud-daily-mobile-bar"
          className="sm:hidden flex flex-col items-center"
        >
          <div className="w-full flex items-center justify-between text-[11px] font-bold mb-1 tabular-nums">
            <span style={{ color: mutedColor }}>Daily #{hud.dailyTargets.number} Targets</span>
            <span style={{ color: sweetSpot }}>
              {'★'.repeat(hud.dailyStars)}
              {'☆'.repeat(3 - hud.dailyStars)}
            </span>
          </div>
          <div
            className="w-full h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: surfaceBorder }}
          >
            <div
              className="h-full rounded-full transition-transform duration-150 origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${dailyGoalPct / 100})`,
                backgroundColor: sweetSpot,
              }}
            />
          </div>
        </div>
      )}
      </div>

      {/* Interactive Flight School Coach (time-frozen briefing + 3-tab Skills & Features Codex) OR First-Orbit Launch Cue */}
      <div className="flex justify-center pb-2 sm:pb-3">
        {isTutorial && activeTutorialInfo ? (
          <div
            data-testid="tutorial-coach"
            className={`pointer-events-auto animate-modal-enter w-full rounded-[24px] border p-4 flex flex-col gap-3 ${
              activeTutorialInfo.id === 'codex'
                ? 'max-w-[540px] max-h-[76vh] overflow-y-auto'
                : activeTutorialInfo.id === 'complete'
                  ? 'max-w-[440px]'
                  : 'max-w-[430px] lg:fixed lg:left-6 lg:top-32 lg:max-w-[368px]'
            }`}
            style={{
              backgroundColor: barBg,
              borderColor:
                activeTutorialInfo.id === 'complete'
                  ? prismGate
                  : hud.tutorialFrozen
                    ? prismGate
                    : surfaceBorder,
              color: ink,
              boxShadow: skin.isDark
                ? '0 18px 42px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.1)'
                : '0 14px 36px rgba(24, 24, 27, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.96)',
            }}
          >
            {/* Header Row: Step Progress + Frozen Status + Skip Action */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {activeTutorialInfo.id === 'complete' ? (
                  <CheckCircle2 size={16} style={{ color: prismGate }} className="shrink-0" />
                ) : hud.tutorialFrozen ? (
                  <Snowflake size={15} style={{ color: prismGate }} className="shrink-0" />
                ) : (
                  <Sparkles size={15} style={{ color: sweetSpot }} className="shrink-0" />
                )}
                <span
                  className="text-[11px] font-extrabold uppercase tracking-[0.13em] truncate"
                  style={{
                    color:
                      activeTutorialInfo.id === 'complete' || hud.tutorialFrozen
                        ? prismGate
                        : sweetSpot,
                  }}
                >
                  {activeTutorialInfo.id === 'complete'
                    ? 'Certified Pilot'
                    : hud.tutorialFrozen
                      ? `Step ${activeTutorialInfo.stepNumber}/${activeTutorialInfo.totalSteps} · Frozen`
                      : `Step ${activeTutorialInfo.stepNumber} of ${activeTutorialInfo.totalSteps}`}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {activeTutorialInfo.id !== 'codex' &&
                  activeTutorialInfo.id !== 'complete' &&
                  onOpenTutorialCodex && (
                    <button
                      type="button"
                      data-testid="tutorial-open-codex"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTutorialCodex();
                      }}
                      className="text-[11px] font-bold px-2 py-1 rounded-lg transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap flex items-center gap-1"
                      style={{ color: prismGate }}
                      title="Open complete Skills & Collectibles Guide"
                    >
                      <BookOpen size={12} />
                      <span>Skills</span>
                    </button>
                  )}

                {activeTutorialInfo.id !== 'complete' && onSkipTutorial && (
                  <button
                    type="button"
                    data-testid="tutorial-skip"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSkipTutorial();
                    }}
                    className="text-[11px] font-bold px-2 py-1 rounded-lg transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap"
                    style={{ color: mutedColor }}
                  >
                    Skip →
                  </button>
                )}
              </div>
            </div>

            {/* 5-Segment Step Meter */}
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
                    className="h-1.5 rounded-full transition-colors duration-200"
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

            {/* Step Headline & Guidance */}
            <div>
              <h3 className="font-display font-extrabold text-base leading-snug">
                {activeTutorialInfo.title}
              </h3>
              <p className="text-xs leading-relaxed mt-1" style={{ color: mutedColor }}>
                {activeTutorialInfo.instruction}
              </p>
              {activeTutorialInfo.id !== 'codex' && activeTutorialInfo.id !== 'complete' && (
                <p
                  className="text-[11px] leading-snug mt-1.5 font-medium"
                  style={{ color: ink, opacity: 0.78 }}
                >
                  {activeTutorialInfo.proTip}
                </p>
              )}
            </div>

            {/* STEP 5: Complete 3-Tab Skills, Collectibles & Features Codex (Time Frozen) */}
            {activeTutorialInfo.id === 'codex' && (
              <div className="flex flex-col gap-2.5" data-testid="tutorial-codex">
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-xl"
                  style={{
                    backgroundColor: skin.isDark
                      ? 'rgba(255,255,255,0.06)'
                      : 'rgba(24,24,27,0.05)',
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
                        className="h-8 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap px-2"
                        style={{
                          backgroundColor: active ? ink : 'transparent',
                          color: active ? (skin.isDark ? '#0B0F1A' : '#FFFFFF') : mutedColor,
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
                        className="rounded-xl border p-2.5 flex flex-col gap-1"
                        style={{
                          borderColor: surfaceBorder,
                          backgroundColor: skin.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(24,24,27,0.02)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: item.accent }}
                              aria-hidden="true"
                            />
                            <span className="text-xs font-extrabold truncate">{item.name}</span>
                          </div>
                          <span
                            className="text-[10px] font-bold shrink-0"
                            style={{ color: item.accent }}
                          >
                            {item.badge}
                          </span>
                        </div>
                        <p
                          className="text-[11px] leading-snug"
                          style={{ color: mutedColor }}
                        >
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
                  className="w-full h-11 rounded-2xl font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
                  style={{ backgroundColor: orbCore, color: '#FFFFFF' }}
                >
                  <CheckCircle2 size={16} />
                  <span>{activeTutorialInfo.actionLabel}</span>
                </button>
              </div>
            )}

            {/* Graduation Card + Start Real Flight CTA */}
            {activeTutorialInfo.id === 'complete' && (
              <div className="flex flex-col gap-2.5 pt-0.5">
                <div
                  className="grid grid-cols-3 gap-2 pt-2 border-t text-[11px]"
                  style={{ borderColor: surfaceBorder }}
                >
                  <div>
                    <p className="font-extrabold" style={{ color: sweetSpot }}>
                      Solar Fever
                    </p>
                    <p style={{ color: mutedColor }}>5× = 1.5× + Magnet</p>
                  </div>
                  <div>
                    <p className="font-extrabold" style={{ color: prismGate }}>
                      Flow Shield
                    </p>
                    <p style={{ color: mutedColor }}>Perfects = Free Shield</p>
                  </div>
                  <div>
                    <p className="font-extrabold" style={{ color: orbCore }}>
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
                  className="w-full h-11 rounded-2xl font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
                  style={{ backgroundColor: orbCore, color: '#FFFFFF' }}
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

            {/* Steps 1–4 Action Controls: Frozen Unfreeze CTA OR Live Freeze Toggle */}
            {activeTutorialInfo.id !== 'codex' && activeTutorialInfo.id !== 'complete' && (
              <div className="flex flex-col gap-2 pt-0.5">
                {hud.tutorialFrozen ? (
                  <button
                    type="button"
                    data-testid="tutorial-unfreeze"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetTutorialFrozen?.(false);
                    }}
                    className="w-full h-10 rounded-xl font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
                    style={{ backgroundColor: orbCore, color: '#FFFFFF' }}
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
                      data-testid="tutorial-freeze"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetTutorialFrozen?.(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                      style={{ borderColor: surfaceBorder, color: prismGate }}
                    >
                      <Snowflake size={12} />
                      <span>Freeze &amp; Read</span>
                    </button>
                    {activeTutorialInfo.id === 'powerups' ? (
                      <button
                        type="button"
                        data-testid="tutorial-next-codex"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAdvanceTutorialManual?.();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer transition-opacity hover:opacity-80 whitespace-nowrap"
                        style={{ backgroundColor: prismGate, color: '#FFFFFF' }}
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
            )}
          </div>
        ) : (
          hud.isFirstOrbit && (
            <p
              className="text-xs sm:text-sm font-semibold tracking-tight text-center"
              style={{ color: mutedColor }}
            >
              {hud.mode === 'blitz'
                ? '60 seconds on the clock · Chain gold snaps for Solar Fever'
                : 'Tap or release Space on the gold arc to launch · Hold in mid-air to tether'}
            </p>
          )
        )}
      </div>
    </div>
  );
};
