import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Crown,
  Gem,
  Play,
  Shield,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { hapticEngine } from '../game/haptics';
import {
  getRewardedWheelSpinsRemainingToday,
  normalizeMonetizationState,
} from '../game/monetization';
import {
  canClaimFreeDailySpin,
  getDailyBonusSpinsRemaining,
  getSpinsUntilRarePity,
  LUCKY_WHEEL_BONUS_COST,
  LUCKY_WHEEL_PITY_INTERVAL,
  LUCKY_WHEEL_SEGMENTS,
  LuckyWheelSegment,
  LuckyWheelSpinOutcome,
  pickLuckyWheelSegment,
  PlayerProfile,
} from '../game/rules';
import { GameSkin, getSkinById, RARITY_META } from '../game/skins';
import { OrbPreviewGraphic } from './OrbPreviewGraphic';
import { getUiChrome } from './uiTheme';

interface LuckyWheelDrawerProps {
  profile: PlayerProfile;
  skin: GameSkin;
  dateKey: string;
  onCommitSpin: (segmentId: string, adSponsored?: boolean) => LuckyWheelSpinOutcome | null;
  onRequestAdBonusSpin: (onGranted: () => void) => void;
  onEquipSkin: (skinId: string) => void;
  onClose: () => void;
}

const SLICE_DEG = 360 / LUCKY_WHEEL_SEGMENTS.length; // 45°
const PEG_COUNT = 24;
const PEG_STEP_DEG = 360 / PEG_COUNT; // 15°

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

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeWedgePath(
  cx: number,
  cy: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToCartesian(cx, cy, rOuter, endDeg);
  const end = polarToCartesian(cx, cy, rOuter, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return [
    `M ${cx} ${cy}`,
    `L ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function describeArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const TIER_LABEL: Record<LuckyWheelSegment['tier'], string> = {
  common: 'Standard',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  jackpot: 'Jackpot',
};

export const LuckyWheelDrawer: React.FC<LuckyWheelDrawerProps> = ({
  profile,
  skin,
  dateKey,
  onCommitSpin,
  onRequestAdBonusSpin,
  onEquipSkin,
  onClose,
}) => {
  const { ink, muted, surface, surfaceBorder, bgBottom, orbCore, sweetSpot, prismGate, shard } =
    skin.palette;

  const [rotationDeg, setRotationDeg] = useState<number>(22.5);
  const [pointerKickDeg, setPointerKickDeg] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [lastOutcome, setLastOutcome] = useState<LuckyWheelSpinOutcome | null>(null);
  const [resetCountdown, setResetCountdown] = useState<string>(() => formatTimeUntilMidnight());

  const rotationRef = useRef<number>(22.5);
  const rafRef = useRef<number | null>(null);
  const pointerTimeoutRef = useRef<number | null>(null);
  const pendingSegmentRef = useRef<{ id: string; adSponsored: boolean } | null>(null);
  const onCommitSpinRef = useRef(onCommitSpin);
  onCommitSpinRef.current = onCommitSpin;

  useEffect(() => {
    const id = window.setInterval(() => {
      setResetCountdown(formatTimeUntilMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Ensure any in-flight spin commits cleanly if the modal unmounts early
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (pointerTimeoutRef.current !== null) {
        window.clearTimeout(pointerTimeoutRef.current);
      }
      if (pendingSegmentRef.current) {
        const pending = pendingSegmentRef.current;
        pendingSegmentRef.current = null;
        onCommitSpinRef.current(pending.id, pending.adSponsored);
      }
    };
  }, []);

  const freeSpinReady = canClaimFreeDailySpin(profile, dateKey);
  const bonusSpinsRemaining = getDailyBonusSpinsRemaining(profile, dateKey);
  const adSpinsRemaining = getRewardedWheelSpinsRemainingToday(profile, dateKey);
  const noAdsOwned = normalizeMonetizationState(profile.monetization).noAdsOwned;
  const spinsUntilPity = getSpinsUntilRarePity(profile);
  const pityFilled = LUCKY_WHEEL_PITY_INTERVAL - spinsUntilPity;
  const canAffordBonus = profile.shards >= LUCKY_WHEEL_BONUS_COST;
  const canSpinNow =
    !isSpinning && (freeSpinReady || (bonusSpinsRemaining > 0 && canAffordBonus));
  const canUseAdBonusSpin =
    !isSpinning && !freeSpinReady && bonusSpinsRemaining > 0 && adSpinsRemaining > 0;

  const chrome = getUiChrome(skin);
  const goldAccent = chrome.gold;

  const triggerPointerKick = useCallback((strength: number) => {
    setPointerKickDeg(-Math.min(20, 9 + strength * 11));
    if (pointerTimeoutRef.current !== null) {
      window.clearTimeout(pointerTimeoutRef.current);
    }
    pointerTimeoutRef.current = window.setTimeout(() => {
      setPointerKickDeg(0);
    }, 65);
  }, []);

  const launchWheelSpin = useCallback((adSponsored: boolean) => {
    const pick = pickLuckyWheelSegment(profile);
    pendingSegmentRef.current = { id: pick.segment.id, adSponsored };
    setIsSpinning(true);
    setLastOutcome(null);
    soundEngine.playUiTap();
    hapticEngine.trigger('tap');

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const startRot = rotationRef.current;
    const segmentCenter = pick.index * SLICE_DEG + SLICE_DEG / 2;
    const microOffset = (Math.random() - 0.5) * 16; // stay comfortably inside the 45° wedge
    const desiredMod = (360 - ((segmentCenter + microOffset) % 360) + 360) % 360;
    const currentMod = ((startRot % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const fullTurns = prefersReducedMotion ? 1 : 5 + Math.floor(Math.random() * 2);
    const totalDelta = fullTurns * 360 + deltaMod;
    const targetRot = startRot + totalDelta;
    const durationMs = prefersReducedMotion ? 480 : 3800;

    let lastPegIndex = Math.floor(startRot / PEG_STEP_DEG);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth quintic ease-out for authentic weighted flywheel deceleration
      const eased = 1 - Math.pow(1 - t, 4.2);
      const current = startRot + totalDelta * eased;

      rotationRef.current = current;
      setRotationDeg(current);

      const pegIndex = Math.floor(current / PEG_STEP_DEG);
      if (pegIndex !== lastPegIndex) {
        lastPegIndex = pegIndex;
        const velocityNorm = Math.pow(1 - t, 2.2);
        soundEngine.playWheelTick(velocityNorm);
        triggerPointerKick(velocityNorm);
        if (t > 0.72) {
          hapticEngine.trigger('tap');
        }
      }

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        rotationRef.current = targetRot;
        setRotationDeg(targetRot);
        setPointerKickDeg(0);
        setIsSpinning(false);

        const pending = pendingSegmentRef.current;
        pendingSegmentRef.current = null;
        if (pending) {
          const outcome = onCommitSpinRef.current(pending.id, pending.adSponsored);
          if (outcome) {
            setLastOutcome(outcome);
            if (
              outcome.unlockedSkinId ||
              outcome.segment.tier === 'jackpot' ||
              outcome.segment.tier === 'epic'
            ) {
              soundEngine.playWheelJackpot();
              hapticEngine.trigger('reward');
            } else {
              soundEngine.playRewardChime();
              hapticEngine.trigger('reward');
            }
          }
        }
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [profile, triggerPointerKick]);

  const handleSpin = useCallback(() => {
    if (!canSpinNow) return;
    launchWheelSpin(false);
  }, [canSpinNow, launchWheelSpin]);

  const handleAdBonusSpin = useCallback(() => {
    if (!canUseAdBonusSpin) return;
    onRequestAdBonusSpin(() => {
      launchWheelSpin(true);
    });
  }, [canUseAdBonusSpin, onRequestAdBonusSpin, launchWheelSpin]);

  const wonSkin = useMemo(
    () => (lastOutcome?.unlockedSkinId ? getSkinById(lastOutcome.unlockedSkinId) : null),
    [lastOutcome]
  );

  const isWonSkinEquipped = Boolean(wonSkin && profile.equippedSkinId === wonSkin.id);

  const wedgeSurfaceA = skin.isDark ? '#102232' : '#FFFFFF';
  const wedgeSurfaceB = skin.isDark ? '#091521' : '#F1F5F9';
  const rimOuterColor = skin.isDark ? '#193247' : '#E2E8F0';
  const rimInnerStroke = skin.isDark ? 'rgba(142,224,232,0.18)' : 'rgba(15,23,42,0.12)';
  const hubSurface = skin.isDark ? '#07111B' : '#0F172A';

  const ctaLabel = isSpinning
    ? 'Spinning…'
    : freeSpinReady
      ? 'Spin Free Daily Wheel'
      : bonusSpinsRemaining > 0
        ? canAffordBonus
          ? `Bonus Spin · ${LUCKY_WHEEL_BONUS_COST} Stardust (${bonusSpinsRemaining} left)`
          : `Need ${LUCKY_WHEEL_BONUS_COST} Stardust (${bonusSpinsRemaining} left)`
        : `All Spins Used · Resets in ${resetCountdown}`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: chrome.backdropScrim,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Daily Lucky Spin Wheel"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSpinning) onClose();
      }}
    >
      <div
        className="animate-modal-enter w-full max-w-3xl max-h-[90vh] rounded-t-xl sm:rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
          boxShadow: chrome.panelShadow,
        }}
      >
        {/* Header */}
        <div
          className="px-5 sm:px-6 py-4 border-b flex items-center justify-between gap-4"
          style={{ borderColor: surfaceBorder }}
        >
          <div className="min-w-0">
            <h2 className="font-display font-extrabold text-lg sm:text-xl tracking-tight">
              Daily Lucky Spin
            </h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5" style={{ color: muted }}>
              <span className="inline-flex items-center gap-1">
                <Clock size={12} />
                Resets in{' '}
                <strong className="font-mono-num" style={{ color: ink }}>
                  {resetCountdown}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono-num font-bold" style={{ color: ink }}>
                <Gem size={12} style={{ color: shard }} />
                <span data-testid="wheel-stardust-balance">{profile.shards.toLocaleString()}</span> Stardust
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Daily Lucky Spin"
            className="w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95 shrink-0"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            <X size={19} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto thin-scroll grid grid-cols-1 md:grid-cols-[1.08fr_0.92fr] gap-6 items-start">
          {/* Left Column: Sculpted Horological Wheel + Spin Controls */}
          <div className="flex flex-col items-center gap-4">
            {/* Wheel Assembly */}
            <div className="relative w-full max-w-[310px] sm:max-w-[332px] aspect-square flex items-center justify-center">
              {/* Top Pointer Fin */}
              <div
                className="absolute -top-1.5 left-1/2 z-20 pointer-events-none"
                style={{
                  transformOrigin: '50% 6px',
                  transform: `translateX(-50%) rotate(${pointerKickDeg}deg)`,
                  transition: pointerKickDeg === 0 ? 'transform 110ms ease-out' : 'none',
                }}
                aria-hidden="true"
              >
                <svg width="34" height="38" viewBox="0 0 34 38">
                  <path
                    d="M17 36 L4 9 C3 6 5.5 2 9 2 L25 2 C28.5 2 31 6 30 9 Z"
                    fill={orbCore}
                    stroke={skin.isDark ? '#F8FAFC' : '#FFFFFF'}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <circle cx="17" cy="11" r="3.4" fill="#FFFFFF" />
                </svg>
              </div>

              {/* Rotating Wheel SVG */}
              <svg
                viewBox="0 0 360 360"
                className="w-full h-full drop-shadow-xl select-none"
                role="img"
                aria-label="Eight-segment orbital reward wheel with Stardust, Power-Up Bundles, and Rare Skins"
              >
                {/* Outer Stationary Bezel Shadow Ring */}
                <circle
                  cx="180"
                  cy="180"
                  r="174"
                  fill={rimOuterColor}
                  stroke={rimInnerStroke}
                  strokeWidth="2"
                />
                <circle
                  cx="180"
                  cy="180"
                  r="160"
                  fill={bgBottom}
                  stroke={rimInnerStroke}
                  strokeWidth="1.5"
                />

                {/* Rotating Disc Group */}
                <g transform={`rotate(${rotationDeg.toFixed(3)} 180 180)`}>
                  {LUCKY_WHEEL_SEGMENTS.map((seg, i) => {
                    const startDeg = i * SLICE_DEG;
                    const endDeg = (i + 1) * SLICE_DEG;
                    const midDeg = startDeg + SLICE_DEG / 2;
                    const isEven = i % 2 === 0;
                    const isWinning =
                      !isSpinning && lastOutcome?.segmentIndex === i;

                    const labelPos = polarToCartesian(180, 180, 108, midDeg);
                    const tierDotPos = polarToCartesian(180, 180, 144, midDeg);

                    return (
                      <g key={seg.id}>
                        {/* Base Wedge */}
                        <path
                          d={describeWedgePath(180, 180, 158, startDeg, endDeg)}
                          fill={isEven ? wedgeSurfaceA : wedgeSurfaceB}
                          stroke={rimInnerStroke}
                          strokeWidth="1.2"
                        />

                        {/* Winning Highlight Wash */}
                        {isWinning && (
                          <path
                            d={describeWedgePath(180, 180, 158, startDeg, endDeg)}
                            fill={seg.accent}
                            fillOpacity={skin.isDark ? 0.24 : 0.16}
                          />
                        )}

                        {/* Outer Colored Category Arc Band */}
                        <path
                          d={describeArcPath(180, 180, 152, startDeg + 2.5, endDeg - 2.5)}
                          fill="none"
                          stroke={seg.accent}
                          strokeWidth={seg.tier === 'jackpot' || seg.tier === 'epic' ? 9 : 7}
                          strokeLinecap="butt"
                        />

                        {/* Accent Jewel Pip near rim */}
                        <circle
                          cx={tierDotPos.x}
                          cy={tierDotPos.y}
                          r={seg.tier === 'jackpot' ? 4.2 : 3}
                          fill={seg.accent}
                        />

                        {/* Radial Segment Label */}
                        <g
                          transform={`translate(${labelPos.x.toFixed(2)}, ${labelPos.y.toFixed(
                            2
                          )}) rotate(${midDeg})`}
                        >
                          <text
                            x="0"
                            y="-2"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={ink}
                            fontSize={seg.shortLabel.length > 7 ? '10.5' : '11.5'}
                            fontWeight="800"
                            fontFamily="Oxanium, sans-serif"
                            letterSpacing="0.04em"
                          >
                            {seg.shortLabel}
                          </text>
                          <text
                            x="0"
                            y="13"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={seg.accent}
                            fontSize="8.5"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {seg.weight}%
                          </text>
                        </g>
                      </g>
                    );
                  })}

                  {/* 24 Precision Perimeter Pegs */}
                  {Array.from({ length: PEG_COUNT }).map((_, idx) => {
                    const pt = polarToCartesian(180, 180, 166, idx * PEG_STEP_DEG);
                    const isMajor = idx % 3 === 0;
                    return (
                      <circle
                        key={idx}
                        cx={pt.x}
                        cy={pt.y}
                        r={isMajor ? 3.2 : 2.1}
                        fill={isMajor ? goldAccent : muted}
                      />
                    );
                  })}

                  {/* Inner Concentric Track */}
                  <circle
                    cx="180"
                    cy="180"
                    r="42"
                    fill="none"
                    stroke={rimInnerStroke}
                    strokeWidth="1.5"
                  />
                </g>

                {/* Central Stationary Horological Medallion */}
                <circle
                  cx="180"
                  cy="180"
                  r="34"
                  fill={hubSurface}
                  stroke={goldAccent}
                  strokeWidth="2.5"
                />
                <circle
                  cx="180"
                  cy="180"
                  r="25"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="1"
                />
                <circle cx="180" cy="180" r="8" fill={orbCore} />
                <circle cx="180" cy="180" r="3" fill="#FFFFFF" />
              </svg>
            </div>

            {/* Primary Spin CTA */}
            <button
              type="button"
              data-testid="wheel-spin-btn"
              onClick={handleSpin}
              disabled={!canSpinNow}
              className="chamfer-cta w-full min-h-[52px] px-5 font-display font-extrabold uppercase tracking-wider text-sm sm:text-base flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.985] cursor-pointer disabled:opacity-55 disabled:cursor-default shadow-lg"
              style={{
                backgroundColor: canSpinNow ? orbCore : bgBottom,
                color: canSpinNow ? chrome.ctaInk : muted,
                border: canSpinNow ? 'none' : `1px solid ${surfaceBorder}`,
              }}
            >
              <Sparkles size={17} />
              <span>{ctaLabel}</span>
            </button>

            {/* Opt-In Rewarded Ad Free Bonus Spin (when daily free spin is used) */}
            {canUseAdBonusSpin && (
              <button
                type="button"
                data-testid="wheel-ad-spin-btn"
                onClick={handleAdBonusSpin}
                className="w-full min-h-[44px] px-4 rounded-xl border font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.985] cursor-pointer"
                style={{
                  borderColor: prismGate,
                  backgroundColor: bgBottom,
                  color: prismGate,
                }}
              >
                <Play size={14} fill="currentColor" />
                <span>
                  {noAdsOwned
                    ? `Founder Free Bonus Spin (${adSpinsRemaining} left)`
                    : `Watch Video · Free Bonus Spin (${adSpinsRemaining} left)`}
                </span>
              </button>
            )}

            {/* 5-Spin Rare+ Pity Meter (Clean Hairline Bar) */}
            <div
              className="w-full pt-3 border-t flex flex-col gap-2"
              style={{ borderColor: surfaceBorder }}
            >
              <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                <span style={{ color: spinsUntilPity === 1 ? goldAccent : muted }}>
                  {spinsUntilPity === 1
                    ? 'Next spin guarantees Rare+ reward'
                    : `Guaranteed Rare+ in ${spinsUntilPity} spin${spinsUntilPity === 1 ? '' : 's'}`}
                </span>
                <span className="font-mono-num font-bold" style={{ color: ink }}>
                  {pityFilled}/{LUCKY_WHEEL_PITY_INTERVAL}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: LUCKY_WHEEL_PITY_INTERVAL }).map((_, idx) => {
                  const filled = idx < pityFilled;
                  const isFinalStep = idx === LUCKY_WHEEL_PITY_INTERVAL - 1;
                  return (
                    <div
                      key={idx}
                      className="h-1.5 rounded-full"
                      style={{
                        backgroundColor: filled
                          ? goldAccent
                          : isFinalStep && spinsUntilPity === 1
                            ? sweetSpot
                            : surfaceBorder,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Live Reward Reveal + Prize Vault Odds */}
          <div className="flex flex-col gap-4">
            {/* Reward Outcome Panel */}
            {lastOutcome ? (
              <div
                data-testid="wheel-reward-card"
                className="rounded-2xl border p-4 flex flex-col gap-3"
                style={{
                  backgroundColor: bgBottom,
                  borderColor: lastOutcome.segment.accent,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-extrabold uppercase tracking-wider"
                    style={{ color: lastOutcome.segment.accent }}
                  >
                    {TIER_LABEL[lastOutcome.segment.tier]} Drop
                    {lastOutcome.wasPityGuaranteed ? ' · Rare+ Guarantee' : ''}
                  </span>
                  <span className="font-mono-num text-[11px] font-bold" style={{ color: muted }}>
                    +{lastOutcome.xpAwarded} XP
                  </span>
                </div>

                <div className="flex items-center gap-3.5">
                  {wonSkin ? (
                    <div
                      className="w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0"
                      style={{ backgroundColor: surface, borderColor: surfaceBorder }}
                    >
                      <OrbPreviewGraphic skin={wonSkin} size={46} />
                    </div>
                  ) : (
                    <div
                      className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: surface,
                        borderColor: surfaceBorder,
                        color: lastOutcome.segment.accent,
                      }}
                    >
                      {lastOutcome.segment.kind === 'powerup' ? (
                        <Zap size={22} />
                      ) : lastOutcome.segment.kind === 'jackpot' ? (
                        <Crown size={22} />
                      ) : (
                        <Gem size={22} />
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <h3 className="font-display font-extrabold text-base leading-tight">
                      {wonSkin ? wonSkin.name : lastOutcome.segment.label}
                    </h3>
                    <p className="text-xs mt-0.5 leading-snug" style={{ color: muted }}>
                      {wonSkin
                        ? `${RARITY_META[wonSkin.rarity].label} Orb Skin unlocked in ORBITA Atelier`
                        : lastOutcome.convertedDuplicateToStardust > 0
                          ? `All eligible skins owned · converted to +${lastOutcome.convertedDuplicateToStardust} Stardust`
                          : lastOutcome.segment.subLabel}
                    </p>
                  </div>
                </div>

                {/* Exact Awarded Breakdown */}
                <div
                  className="pt-2.5 border-t flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold tabular-nums"
                  style={{ borderColor: surfaceBorder, color: ink }}
                >
                  {lastOutcome.stardustAwarded > 0 && (
                    <span className="inline-flex items-center gap-1" style={{ color: goldAccent }}>
                      <Gem size={13} />+{lastOutcome.stardustAwarded} Stardust
                    </span>
                  )}
                  {lastOutcome.shieldGranted && (
                    <span className="inline-flex items-center gap-1" style={{ color: prismGate }}>
                      <Shield size={13} />
                      Kinetic Shield Armed
                    </span>
                  )}
                  {lastOutcome.doubleShardsRunsGranted > 0 && (
                    <span className="inline-flex items-center gap-1" style={{ color: sweetSpot }}>
                      <Zap size={13} />+{lastOutcome.doubleShardsRunsGranted} Runs 2× Shards
                    </span>
                  )}
                </div>

                {/* 1-Tap Equip when a Skin is unlocked */}
                {wonSkin && (
                  <button
                    type="button"
                    data-testid="wheel-equip-skin"
                    onClick={() => onEquipSkin(wonSkin.id)}
                    disabled={isWonSkinEquipped}
                    className="chamfer-sm w-full min-h-[42px] font-display font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-65 disabled:cursor-default transition-transform active:scale-95"
                    style={{
                      backgroundColor: isWonSkinEquipped ? surface : orbCore,
                      color: isWonSkinEquipped ? muted : chrome.ctaInk,
                      border: isWonSkinEquipped ? `1px solid ${surfaceBorder}` : 'none',
                    }}
                  >
                    {isWonSkinEquipped ? (
                      <>
                        <Check size={14} />
                        <span>Equipped</span>
                      </>
                    ) : (
                      <span>Equip {wonSkin.name} Now</span>
                    )}
                  </button>
                )}
              </div>
            ) : (
              <div
                className="rounded-2xl border p-4 flex flex-col gap-1.5"
                style={{ backgroundColor: bgBottom, borderColor: surfaceBorder }}
              >
                <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: goldAccent }}>
                  {freeSpinReady ? '1 Free Daily Spin Available' : 'Daily Bonus Spins'}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: muted }}>
                  Spin for <strong style={{ color: ink }}>Stardust</strong> (spendable in Atelier &amp; Gear),{' '}
                  <strong style={{ color: ink }}>Power-Up Bundles</strong>, and{' '}
                  <strong style={{ color: ink }}>Rare &amp; Mythic Skins</strong>. Every 5th spin guarantees a Rare+ drop.
                </p>
              </div>
            )}

            {/* Prize Vault Odds Table (Clean Hairline List) */}
            <div className="flex flex-col">
              <div className="flex items-center justify-between pb-2">
                <h3 className="font-display font-bold text-sm">Prize Vault &amp; Odds</h3>
                <span className="text-[11px] font-semibold tabular-nums" style={{ color: muted }}>
                  {profile.totalSpinsCount} lifetime spin{profile.totalSpinsCount === 1 ? '' : 's'}
                </span>
              </div>

              <div className="divide-y border-t border-b" style={{ borderColor: surfaceBorder }}>
                {LUCKY_WHEEL_SEGMENTS.map((seg) => {
                  const isHighlighted = !isSpinning && lastOutcome?.segment.id === seg.id;
                  return (
                    <div
                      key={seg.id}
                      className="py-2 flex items-center justify-between gap-3"
                      style={{
                        borderColor: surfaceBorder,
                        backgroundColor: isHighlighted
                          ? skin.isDark
                            ? 'rgba(255,255,255,0.04)'
                            : 'rgba(24,24,27,0.03)'
                          : 'transparent',
                      }}
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: seg.accent }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate" style={{ color: ink }}>
                            {seg.label}
                          </p>
                          <p className="text-[11px] truncate" style={{ color: muted }}>
                            {seg.subLabel}
                          </p>
                        </div>
                      </div>
                      <span
                        className="font-mono-num text-xs font-bold shrink-0 tabular-nums"
                        style={{ color: seg.tier === 'jackpot' || seg.tier === 'epic' ? seg.accent : muted }}
                      >
                        {seg.weight}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
