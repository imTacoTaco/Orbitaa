import { computeAltitudePace } from './altitudeAtmosphere';
import { CAMPAIGN_MISSIONS, CampaignMission } from './missions';
import {
  createMulberry32,
  DailyChallengeConfig,
  getDailyChallenge,
  getIsoWeekKey,
  getLocalDateKey,
  getPreviousDateKey,
  getSeasonKey,
  hashStringToSeed,
} from './prng';
import {
  ATELIER_PASS_COST,
  ATELIER_WELCOME_GRANT,
  BACKGROUND_WORLDS,
  BackgroundWorldId,
  COSMETIC_BUNDLES,
  CosmeticBundle,
  GAME_SKINS,
  getBackgroundWorldById,
  getBundleById,
  getSkinById,
  getTrailStyleById,
  TRAIL_STYLES,
  TrailStyleId,
} from './skins';

export const WORLD_WIDTH = 440;
export const WORLD_HALF_WIDTH = WORLD_WIDTH / 2;
export const ORB_RADIUS = 13;
export const TETHER_RANGE = 188;
export const BASE_LAUNCH_SPEED = 540;
export const PERFECT_SPEED_MULTIPLIER = 1.15;
export const WARP_SPEED_MULTIPLIER = 1.32;
export const HYPER_DASH_SPEED = 780;
export const MAX_ORB_SPEED = 1040;
export const NEAR_MISS_BONUS = 45;
export const SWEET_SPOT_FORGIVENESS_RAD = 0.085;
export const MAX_COMBO = 12;
export const FEVER_COMBO_THRESHOLD = 5;
export const BLITZ_DURATION_SECONDS = 60;

import type { MonetizationProfileState } from './monetization';

export type GameMode = 'endless' | 'daily' | 'mission' | 'blitz';
export type GamePhase = 'title' | 'playing' | 'paused' | 'revive' | 'gameover';
export type AnchorType = 'start' | 'classic' | 'pulse' | 'drifter' | 'warp';
export type ScreenShakeIntensity = 'off' | 'low' | 'medium' | 'high';

export interface ScreenShakePreset {
  id: ScreenShakeIntensity;
  label: string;
  shortLabel: string;
  multiplier: number;
}

export const SCREEN_SHAKE_PRESETS: ScreenShakePreset[] = [
  { id: 'off', label: 'Off', shortLabel: 'Off', multiplier: 0 },
  { id: 'low', label: 'Low', shortLabel: 'Low', multiplier: 0.45 },
  { id: 'medium', label: 'Medium', shortLabel: 'Med', multiplier: 1.0 },
  { id: 'high', label: 'High', shortLabel: 'Max', multiplier: 1.65 },
];

export function getScreenShakeMultiplier(intensity: ScreenShakeIntensity): number {
  return SCREEN_SHAKE_PRESETS.find((p) => p.id === intensity)?.multiplier ?? 1.0;
}

export function cycleScreenShakeIntensity(current: ScreenShakeIntensity): ScreenShakeIntensity {
  const order: ScreenShakeIntensity[] = ['off', 'low', 'medium', 'high'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}

export type SoundProfileId = 'atelier' | 'synth' | 'minimal';

export function cycleSoundProfile(current: SoundProfileId): SoundProfileId {
  const order: SoundProfileId[] = ['atelier', 'synth', 'minimal'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}

export type TutorialStepId =
  | 'launch'
  | 'tether'
  | 'perfect'
  | 'powerups'
  | 'codex'
  | 'complete';

export type TutorialEvent =
  | 'launch'
  | 'perfect_launch'
  | 'tether'
  | 'powerup_collected'
  | 'prism_passed'
  | 'warp_launch'
  | 'manual_next';

export interface TutorialStepInfo {
  id: TutorialStepId;
  stepNumber: number;
  totalSteps: number;
  title: string;
  instruction: string;
  proTip: string;
  controlHint: string;
  actionLabel: string;
  freezeOnEnter: boolean;
}

export type TutorialGuideCategory = 'collectibles' | 'anchors' | 'skills';

export interface TutorialGuideItem {
  id: string;
  category: TutorialGuideCategory;
  name: string;
  badge: string;
  accent: string;
  summary: string;
  howToUse: string;
}

export const TUTORIAL_GRADUATION_SHARDS = 50;

export const TUTORIAL_STEPS: Record<TutorialStepId, TutorialStepInfo> = {
  launch: {
    id: 'launch',
    stepNumber: 1,
    totalSteps: 5,
    title: 'Launch on the Gold Arc',
    instruction:
      'Time is frozen while you read. Unfreeze, wait for your orb to swing into the glowing gold arc, then tap or press Space to sling upward.',
    proTip: 'Follow the dotted trajectory line—releasing on the gold arc boosts speed and starts a Combo.',
    controlHint: 'Tap / Space to Launch',
    actionLabel: 'Got It · Unfreeze & Try',
    freezeOnEnter: true,
  },
  tether: {
    id: 'tether',
    stepNumber: 2,
    totalSteps: 5,
    title: 'Catch the Next Anchor',
    instruction:
      'We froze you mid-air so you can read calmly! After resuming, press & hold anywhere (or hold Space) near the blue ring ahead to lock your tether.',
    proTip: 'Pressing slightly early still locks cleanly thanks to a forgiving catch buffer—and side walls safely rebound your orb.',
    controlHint: 'Hold to Lock On',
    actionLabel: 'Resume & Catch Ring',
    freezeOnEnter: true,
  },
  perfect: {
    id: 'perfect',
    stepNumber: 3,
    totalSteps: 5,
    title: 'Chain a Perfect Gold Snap',
    instruction:
      'Release right inside the glowing gold arc to hit a Perfect Snap. Chaining Perfects climbs your multiplier up to 12× and powers up Solar Fever & Flow Shields.',
    proTip: 'Watch the gold arc pulse and listen for the subtle tick right as your orb enters the sweet spot.',
    controlHint: 'Release on Gold Arc',
    actionLabel: 'Unfreeze & Snap Gold',
    freezeOnEnter: true,
  },
  powerups: {
    id: 'powerups',
    stepNumber: 4,
    totalSteps: 5,
    title: 'Grab Power-Ups, Gates & Warp Rings',
    instruction:
      'Ahead in the sky are live pickups: fly through the cyan Prism Gate for an invulnerable Hyper Dash, snatch a Shield or Combo Crown, or launch off a purple Warp Anchor!',
    proTip: 'Shards buy permanent Gear upgrades; Crowns grant +1× Combo instantly; Shields absorb falls and hazard hits.',
    controlHint: 'Collect Any Boost Ahead',
    actionLabel: 'Unfreeze & Test Boosts',
    freezeOnEnter: true,
  },
  codex: {
    id: 'codex',
    stepNumber: 5,
    totalSteps: 5,
    title: 'All Skills, Pickups & Features',
    instruction:
      'Time is frozen—browse every collectible, special anchor, hazard, skill passive, and upgrade you can master in ORBITA.',
    proTip: 'You can always reopen Flight School anytime from the ? button on the Title screen or Pause menu.',
    controlHint: 'Read All 3 Tabs',
    actionLabel: 'Graduate (+50 Shards)',
    freezeOnEnter: true,
  },
  complete: {
    id: 'complete',
    stepNumber: 5,
    totalSteps: 5,
    title: 'Flight School Complete!',
    instruction:
      'You are certified for orbital flight! Climb through 6 Atmospheric Zones (up to 2.2× score), level up Pilot Rank perks, and upgrade your Workshop Gear.',
    proTip: 'Tip: Check the Daily Spin Wheel and Quests on the Title screen for free Shields, 2× Shards, and Shards.',
    controlHint: 'Ready for Liftoff',
    actionLabel: 'Start Real Flight',
    freezeOnEnter: true,
  },
};

export const TUTORIAL_GUIDE_ITEMS: TutorialGuideItem[] = [
  // Tab 1: Collectibles & Sky Boosts
  {
    id: 'stardust-shards',
    category: 'collectibles',
    name: 'Stardust Shards',
    badge: '+30 pts · Currency',
    accent: '#F59E0B',
    summary: 'Golden floating crystals scattered along optimal launch arcs.',
    howToUse: 'Spend Shards in Gear for permanent upgrades or Atelier for skins, trails, and 3D worlds.',
  },
  {
    id: 'prism-gate',
    category: 'collectibles',
    name: 'Prism Gate',
    badge: 'Invulnerable Dash',
    accent: '#0EA5E9',
    summary: 'Cyan energy portals suspended between anchors.',
    howToUse: 'Fly through to ignite a 0.72s rocket Hyper Dash (+120 × Combo pts) that smashes safely past hazards.',
  },
  {
    id: 'bounce-shield',
    category: 'collectibles',
    name: 'Bounce Shield',
    badge: 'Hold Up to 2',
    accent: '#0284C7',
    summary: 'Rare sky shield pickups, Flow Shield rewards, or pre-run perks.',
    howToUse: 'Automatically absorbs abyss falls or active hazard hits and blasts you safely back upward.',
  },
  {
    id: 'combo-crown',
    category: 'collectibles',
    name: 'Combo Crown',
    badge: '+1× Combo · +180 pts',
    accent: '#D97706',
    summary: 'Golden crown pickups appearing along high-skill trajectories.',
    howToUse: 'Instantly boosts your live multiplier by +1× (up to 12×) without waiting for an anchor.',
  },
  // Tab 2: Special Anchors & Hazards
  {
    id: 'anchor-warp',
    category: 'anchors',
    name: 'Warp Anchor',
    badge: '+32% Speed · Invuln',
    accent: '#8B5CF6',
    summary: 'Violet supercharged anchors that appear higher in the sky.',
    howToUse: 'Launches 32% faster with brief mid-air invulnerability and bonus WARP combo points.',
  },
  {
    id: 'anchor-pulse',
    category: 'anchors',
    name: 'Pulse Anchor',
    badge: 'Reverses Spin',
    accent: '#EC4899',
    summary: 'Rhythmic anchors that periodically flip your orbit direction.',
    howToUse: 'Listen for the harmonic pulse cue and time your release before the reversal surprises you.',
  },
  {
    id: 'anchor-drifter',
    category: 'anchors',
    name: 'Drifter Anchor',
    badge: 'Moving Target',
    accent: '#14B8A6',
    summary: 'Floating anchors that glide smoothly left and right across the corridor.',
    howToUse: 'Lead your launch slightly ahead of its drift—and watch the collapse timer ring at high altitude.',
  },
  {
    id: 'pulse-hazard',
    category: 'anchors',
    name: 'Pulse Hazard',
    badge: '+45 Near-Miss',
    accent: '#EF4444',
    summary: 'Spike orbs that cycle Dormant → Telegraph → Active red glow.',
    howToUse: 'Safe to pass while dormant; dodge when glowing red—skimming close awards a +45 Close Call bonus.',
  },
  // Tab 3: Skills, Passives & Upgrades
  {
    id: 'solar-fever',
    category: 'skills',
    name: 'Solar Fever (5×+ Combo)',
    badge: '1.5× Score + Magnet',
    accent: '#F97316',
    summary: 'Ignites automatically when you chain 5 or more Perfect Gold Snaps.',
    howToUse: 'Grants 1.5× score on every snap and activates a wide magnetic pull that vacuums nearby shards.',
  },
  {
    id: 'flow-shield',
    category: 'skills',
    name: 'Flow Shield Mastery',
    badge: 'Free Shield Streak',
    accent: '#06B6D4',
    summary: 'Built-in skill passive that rewards consistent Perfect timing.',
    howToUse: 'Chain 6 Perfect Snaps (drops to 5 at Lv.3 and 4 at Lv.9) to forge a free Bounce Shield mid-run.',
  },
  {
    id: 'workshop-gear',
    category: 'skills',
    name: 'Workshop Gear & Pre-Run Perks',
    badge: '4 Upgrades + Perks',
    accent: '#6366F1',
    summary: 'Permanent upgrades: Tether Reach, Sweet Arc, Shard Magnet, Fuse Stability.',
    howToUse: 'Open Gear on Title to upgrade with Shards, and activate free Shields or 2× Shard runs from Spin & Quests.',
  },
  {
    id: 'zones-ranks',
    category: 'skills',
    name: '6 Altitude Zones & Pilot Ranks',
    badge: 'Up to 2.2× Score',
    accent: '#10B981',
    summary: 'Troposphere → Stratosphere → Mesosphere → Thermosphere → Exosphere → Deep Void.',
    howToUse: 'Higher zones escalate speed and score multipliers; earning XP unlocks permanent Pilot Rank perks up to Lv.12.',
  },
];

export function advanceTutorialStep(
  current: TutorialStepId,
  event: TutorialEvent
): TutorialStepId {
  if (current === 'launch') {
    return event === 'launch' || event === 'perfect_launch' ? 'tether' : 'launch';
  }
  if (current === 'tether') {
    return event === 'tether' ? 'perfect' : 'tether';
  }
  if (current === 'perfect') {
    return event === 'perfect_launch' ? 'powerups' : 'perfect';
  }
  if (current === 'powerups') {
    return event === 'powerup_collected' ||
      event === 'prism_passed' ||
      event === 'warp_launch' ||
      event === 'manual_next'
      ? 'codex'
      : 'powerups';
  }
  if (current === 'codex') {
    return event === 'manual_next' ? 'complete' : 'codex';
  }
  return 'complete';
}

export type ComboFeedbackTierId = 'base' | 'heated' | 'fever' | 'overdrive' | 'godlike';

export interface ComboFeedbackTier {
  id: ComboFeedbackTierId;
  headline: string;
  scale: number;
  particleCount: number;
  sparkStreaks: number;
  confettiCount: number;
  ringCount: number;
  shakeBonus: number;
  gradientStart: string;
  gradientEnd: string;
  glowColor: string;
}

export function getComboFeedbackTier(combo: number): ComboFeedbackTier {
  if (combo >= 11) {
    return {
      id: 'godlike',
      headline: 'CELESTIAL MAX!',
      scale: 1.62,
      particleCount: 44,
      sparkStreaks: 24,
      confettiCount: 22,
      ringCount: 3,
      shakeBonus: 0.3,
      gradientStart: '#FFF7AE',
      gradientEnd: '#EC4899',
      glowColor: '#F472B6',
    };
  }
  if (combo >= 8) {
    return {
      id: 'overdrive',
      headline: 'SUPERCHARGED!',
      scale: 1.46,
      particleCount: 34,
      sparkStreaks: 18,
      confettiCount: 16,
      ringCount: 3,
      shakeBonus: 0.22,
      gradientStart: '#38BDF8',
      gradientEnd: '#C084FC',
      glowColor: '#A855F7',
    };
  }
  if (combo >= 5) {
    return {
      id: 'fever',
      headline: 'SOLAR FEVER!',
      scale: 1.32,
      particleCount: 28,
      sparkStreaks: 14,
      confettiCount: 12,
      ringCount: 2,
      shakeBonus: 0.14,
      gradientStart: '#FEF08A',
      gradientEnd: '#F97316',
      glowColor: '#F59E0B',
    };
  }
  if (combo >= 3) {
    return {
      id: 'heated',
      headline: 'ON FIRE!',
      scale: 1.18,
      particleCount: 22,
      sparkStreaks: 8,
      confettiCount: 6,
      ringCount: 2,
      shakeBonus: 0.07,
      gradientStart: '#FDE047',
      gradientEnd: '#FB7185',
      glowColor: '#F97316',
    };
  }
  return {
    id: 'base',
    headline: 'PERFECT',
    scale: 1.02,
    particleCount: 16,
    sparkStreaks: 0,
    confettiCount: 0,
    ringCount: 1,
    shakeBonus: 0,
    gradientStart: '#FDE68A',
    gradientEnd: '#F59E0B',
    glowColor: '#F59E0B',
  };
}

export interface TrajectoryDot {
  x: number;
  y: number;
  bounced: boolean;
}

/**
 * Projects a short gravity-curved ballistic preview path (including side-wall reflection)
 * so players can aim slingshots cleanly into anchors, prism gates, and shard clusters.
 */
export function computeLaunchTrajectoryDots(params: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity?: number;
  steps?: number;
  stepDt?: number;
  wallLimit?: number;
}): TrajectoryDot[] {
  const gravity = params.gravity ?? 390;
  const steps = Math.max(1, params.steps ?? 7);
  const stepDt = params.stepDt ?? 0.042;
  const wallLimit = params.wallLimit ?? WORLD_HALF_WIDTH - ORB_RADIUS - 4;

  const dots: TrajectoryDot[] = [];
  let px = params.x;
  let py = params.y;
  let vx = params.vx;
  let vy = params.vy;

  for (let i = 0; i < steps; i++) {
    vy += gravity * stepDt;
    px += vx * stepDt;
    py += vy * stepDt;
    let bounced = false;
    if (px < -wallLimit) {
      px = -wallLimit + (-wallLimit - px) * 0.92;
      vx = Math.abs(vx) * 0.92;
      bounced = true;
    } else if (px > wallLimit) {
      px = wallLimit - (px - wallLimit) * 0.92;
      vx = -Math.abs(vx) * 0.92;
      bounced = true;
    }
    dots.push({ x: px, y: py, bounced });
  }
  return dots;
}

export function computeSnapAccuracyPct(perfectSnaps: number, totalSnaps: number): number {
  if (totalSnaps <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((perfectSnaps / totalSnaps) * 100)));
}

export interface AnchorNode {
  id: number;
  type: AnchorType;
  x: number;
  baseX: number;
  y: number;
  radius: number;
  orbitRadius: number;
  sweetAngle: number;
  sweetArcWidth: number;
  angularSpeed: number;
  spinDir: 1 | -1;
  driftRange: number;
  driftSpeed: number;
  driftPhase: number;
  collapseDuration: number;
  collapseRemaining: number;
  visited: boolean;
  expired: boolean;
  pulseTimer: number;
  hitFlash: number;
}

export interface ShardPickup {
  id: number;
  x: number;
  y: number;
  value: number;
  collected: boolean;
  isShield: boolean;
  isCrown?: boolean;
  bobPhase: number;
}

export interface PrismGate {
  id: number;
  x: number;
  y: number;
  width: number;
  passed: boolean;
  flash: number;
}

export interface HazardOrb {
  id: number;
  x: number;
  baseX: number;
  y: number;
  radius: number;
  activeRadius: number;
  cycleTime: number;
  phase: number;
  driftRange: number;
  driftSpeed: number;
  hitFlash: number;
}

export interface AltitudeZone {
  index: number;
  id: string;
  name: string;
  minAltitude: number;
  scoreMultiplier: number;
  accent: string;
  tagline: string;
}

export const ALTITUDE_ZONES: AltitudeZone[] = [
  {
    index: 0,
    id: 'troposphere',
    name: 'Troposphere',
    minAltitude: 0,
    scoreMultiplier: 1.0,
    accent: '#0EA5E9',
    tagline: 'Calm warm-up · Steady orbits',
  },
  {
    index: 1,
    id: 'stratosphere',
    name: 'Stratosphere',
    minAltitude: 120,
    scoreMultiplier: 1.2,
    accent: '#10B981',
    tagline: 'Hazards awaken · Pulse & drifter anchors',
  },
  {
    index: 2,
    id: 'mesosphere',
    name: 'Mesosphere',
    minAltitude: 280,
    scoreMultiplier: 1.4,
    accent: '#F59E0B',
    tagline: 'Faster spins · Patrolling hazards',
  },
  {
    index: 3,
    id: 'thermosphere',
    name: 'Thermosphere',
    minAltitude: 500,
    scoreMultiplier: 1.65,
    accent: '#F97316',
    tagline: 'Tight golden arcs · Surging abyss',
  },
  {
    index: 4,
    id: 'exosphere',
    name: 'Exosphere',
    minAltitude: 800,
    scoreMultiplier: 1.9,
    accent: '#EC4899',
    tagline: 'Rapid pulse flips · High hazard density',
  },
  {
    index: 5,
    id: 'deep-void',
    name: 'Deep Void',
    minAltitude: 1150,
    scoreMultiplier: 2.2,
    accent: '#A855F7',
    tagline: 'Overdrive velocity · Endless escalation',
  },
];

export function getAltitudeZone(altitude: number): AltitudeZone {
  const safeAlt = Math.max(0, altitude);
  for (let i = ALTITUDE_ZONES.length - 1; i >= 0; i--) {
    if (safeAlt >= ALTITUDE_ZONES[i].minAltitude) {
      return ALTITUDE_ZONES[i];
    }
  }
  return ALTITUDE_ZONES[0];
}

export function getNextAltitudeZone(altitude: number): AltitudeZone | null {
  const current = getAltitudeZone(altitude);
  return ALTITUDE_ZONES[current.index + 1] ?? null;
}

export interface DifficultyParams {
  anchorSpacingMin: number;
  anchorSpacingMax: number;
  angularSpeed: number;
  sweetArcWidth: number;
  collapseDuration: number;
  hazardChance: number;
  pulseChance: number;
  drifterChance: number;
  warpChance: number;
  abyssRiseSpeed: number;
  pulseFlipInterval: number;
  drifterSpeedScale: number;
  hazardCycleTime: number;
  hazardDriftChance: number;
  zoneIndex: number;
  zoneScoreMultiplier: number;
  mapSpeedMultiplier: number;
  gravityScale: number;
}

export type UpgradeId = 'tetherReach' | 'sweetArc' | 'shardMagnet' | 'fuseStability';

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  costs: number[];
  effectLabel: (level: number) => string;
}

function computePiecewiseUpgradeBonus(
  level: number,
  standardPerLevel: number,
  masterworkPerLevel: number
): number {
  const safe = Math.max(0, Math.min(8, Math.floor(level)));
  const standard = Math.min(4, safe);
  const masterwork = Math.max(0, safe - 4);
  return standard * standardPerLevel + masterwork * masterworkPerLevel;
}

export const UPGRADE_CATALOG: UpgradeDefinition[] = [
  {
    id: 'tetherReach',
    name: 'Tether Reach',
    description: 'Extends lock-on distance for easier mid-air catches (Lv.5–8 Masterwork).',
    maxLevel: 8,
    costs: [60, 140, 260, 420, 720, 1150, 1750, 2500],
    effectLabel: (lvl) => `+${computePiecewiseUpgradeBonus(lvl, 12, 7)} reach`,
  },
  {
    id: 'sweetArc',
    name: 'Golden Arc',
    description: 'Widens the golden sweet-spot window for deeper combos (Lv.5–8 Masterwork).',
    maxLevel: 8,
    costs: [80, 170, 300, 480, 800, 1250, 1900, 2700],
    effectLabel: (lvl) => `+${computePiecewiseUpgradeBonus(lvl, 8, 4)}% arc`,
  },
  {
    id: 'shardMagnet',
    name: 'Shard Magnet',
    description: 'Pulls nearby shards and crowns from farther away (Lv.5–8 Masterwork).',
    maxLevel: 8,
    costs: [70, 150, 280, 440, 740, 1180, 1800, 2550],
    effectLabel: (lvl) => `+${computePiecewiseUpgradeBonus(lvl, 14, 9)} pull`,
  },
  {
    id: 'fuseStability',
    name: 'Fuse Stability',
    description: 'Slows anchor collapse so you have calmer aiming time (Lv.5–8 Masterwork).',
    maxLevel: 8,
    costs: [75, 160, 290, 460, 760, 1200, 1850, 2600],
    effectLabel: (lvl) =>
      `+${computePiecewiseUpgradeBonus(lvl, 0.35, 0.2).toFixed(2)}s fuse`,
  },
];

export type UpgradeLevels = Record<UpgradeId, number>;

export interface EffectiveUpgradeBonuses {
  tetherRange: number;
  sweetArcMultiplier: number;
  pickupRadiusBonus: number;
  collapseBonusSeconds: number;
}

export function getEffectiveUpgradeBonuses(upgrades: UpgradeLevels): EffectiveUpgradeBonuses {
  return {
    tetherRange: TETHER_RANGE + computePiecewiseUpgradeBonus(upgrades.tetherReach || 0, 12, 7),
    sweetArcMultiplier: 1 + computePiecewiseUpgradeBonus(upgrades.sweetArc || 0, 0.08, 0.04),
    pickupRadiusBonus: computePiecewiseUpgradeBonus(upgrades.shardMagnet || 0, 14, 9),
    collapseBonusSeconds: computePiecewiseUpgradeBonus(upgrades.fuseStability || 0, 0.35, 0.2),
  };
}

export type DailyQuestMetric =
  | 'perfectSnaps'
  | 'prismGates'
  | 'shardsCollected'
  | 'altitudeTotal'
  | 'blitzRuns'
  | 'runsCompleted'
  | 'bestRunAltitude'
  | 'bestRunCombo'
  | 'bestRunScore'
  | 'missionsClearedToday';

export type DailyQuestTier = 1 | 2 | 3;

export interface DailyQuest {
  id: string;
  tier: DailyQuestTier;
  tierLabel: 'Standard' | 'Hard' | 'Elite';
  title: string;
  /** Clear plain-English instruction explaining exactly how to progress this quest. */
  instruction: string;
  recommendedMode: GameMode | 'any';
  metric: DailyQuestMetric;
  target: number;
  rewardShards: number;
  rewardXp: number;
}

export interface DailyQuestDayState {
  perfectSnaps: number;
  prismGates: number;
  shardsCollected: number;
  altitudeTotal: number;
  blitzRuns: number;
  runsCompleted: number;
  bestRunAltitude: number;
  bestRunCombo: number;
  bestRunScore: number;
  missionsClearedToday: number;
  claimedIds: string[];
  masteryBonusClaimed: boolean;
}

export const DAILY_QUEST_MASTERY_BONUS = {
  shards: 180,
  xp: 200,
};

export function createEmptyDailyQuestState(): DailyQuestDayState {
  return {
    perfectSnaps: 0,
    prismGates: 0,
    shardsCollected: 0,
    altitudeTotal: 0,
    blitzRuns: 0,
    runsCompleted: 0,
    bestRunAltitude: 0,
    bestRunCombo: 0,
    bestRunScore: 0,
    missionsClearedToday: 0,
    claimedIds: [],
    masteryBonusClaimed: false,
  };
}

export function normalizeDailyQuestDayState(
  raw?: Partial<DailyQuestDayState> | null
): DailyQuestDayState {
  const base = createEmptyDailyQuestState();
  if (!raw || typeof raw !== 'object') return base;
  const num = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
  return {
    perfectSnaps: num(raw.perfectSnaps),
    prismGates: num(raw.prismGates),
    shardsCollected: num(raw.shardsCollected),
    altitudeTotal: num(raw.altitudeTotal),
    blitzRuns: num(raw.blitzRuns),
    runsCompleted: num(raw.runsCompleted),
    bestRunAltitude: num(raw.bestRunAltitude),
    bestRunCombo: num(raw.bestRunCombo),
    bestRunScore: num(raw.bestRunScore),
    missionsClearedToday: num(raw.missionsClearedToday),
    claimedIds: Array.isArray(raw.claimedIds)
      ? raw.claimedIds.filter((x): x is string => typeof x === 'string')
      : [],
    masteryBonusClaimed: Boolean(raw.masteryBonusClaimed),
  };
}

interface QuestTemplate {
  id: string;
  tier: DailyQuestTier;
  tierLabel: 'Standard' | 'Hard' | 'Elite';
  metric: DailyQuestMetric;
  baseTarget: number;
  maxTarget?: number;
  roundStep: number;
  recommendedMode: GameMode | 'any';
  makeTitle: (target: number) => string;
  instruction: string;
  baseShards: number;
  baseXp: number;
}

const QUEST_TEMPLATES: QuestTemplate[] = [
  // Tier 1: Standard (approachable multi-run warmup, still longer than 1 quick run)
  {
    id: 'q-t1-perfects',
    tier: 1,
    tierLabel: 'Standard',
    metric: 'perfectSnaps',
    baseTarget: 12,
    roundStep: 2,
    recommendedMode: 'any',
    makeTitle: (t) => `Land ${t} Perfect Gold Snaps`,
    instruction:
      'Release while your orb passes inside the glowing gold arc across any mode (progress stacks across runs).',
    baseShards: 85,
    baseXp: 115,
  },
  {
    id: 'q-t1-altitude',
    tier: 1,
    tierLabel: 'Standard',
    metric: 'altitudeTotal',
    baseTarget: 650,
    roundStep: 50,
    recommendedMode: 'endless',
    makeTitle: (t) => `Climb ${t.toLocaleString()}m total altitude`,
    instruction:
      'Ascend upward in Endless, Missions, Daily, or Blitz — every meter climbed today adds to your total.',
    baseShards: 90,
    baseXp: 120,
  },
  {
    id: 'q-t1-shards',
    tier: 1,
    tierLabel: 'Standard',
    metric: 'shardsCollected',
    baseTarget: 75,
    roundStep: 5,
    recommendedMode: 'any',
    makeTitle: (t) => `Collect ${t} Shards in runs`,
    instruction:
      'Fly through floating gold Shard crystals and trigger 5× Solar Fever to pull nearby shards magnetically.',
    baseShards: 80,
    baseXp: 110,
  },
  {
    id: 'q-t1-runs',
    tier: 1,
    tierLabel: 'Standard',
    metric: 'runsCompleted',
    baseTarget: 3,
    maxTarget: 5,
    roundStep: 1,
    recommendedMode: 'any',
    makeTitle: (t) => `Complete ${t} flights today`,
    instruction:
      'Finish full flights in Endless, Campaign Missions, 60s Blitz, or today’s Daily Challenge.',
    baseShards: 85,
    baseXp: 115,
  },

  // Tier 2: Hard (demands skill or dedicated multi-run effort)
  {
    id: 'q-t2-prisms',
    tier: 2,
    tierLabel: 'Hard',
    metric: 'prismGates',
    baseTarget: 7,
    roundStep: 1,
    recommendedMode: 'blitz',
    makeTitle: (t) => `Dash through ${t} Prism Gates`,
    instruction:
      'Line up your dotted trajectory through cyan Prism Gates between anchors — 60s Blitz & Missions spawn them frequently.',
    baseShards: 125,
    baseXp: 165,
  },
  {
    id: 'q-t2-single-alt',
    tier: 2,
    tierLabel: 'Hard',
    metric: 'bestRunAltitude',
    baseTarget: 380,
    roundStep: 20,
    recommendedMode: 'endless',
    makeTitle: (t) => `Reach ${t.toLocaleString()}m in a single climb`,
    instruction:
      'Survive past the Stratosphere and Mesosphere in one uninterrupted flight. Arming a Bounce Shield helps.',
    baseShards: 135,
    baseXp: 175,
  },
  {
    id: 'q-t2-blitz',
    tier: 2,
    tierLabel: 'Hard',
    metric: 'blitzRuns',
    baseTarget: 2,
    maxTarget: 3,
    roundStep: 1,
    recommendedMode: 'blitz',
    makeTitle: (t) => `Finish ${t} Blitz 60s Sprints`,
    instruction:
      'Switch to Blitz 60s mode and fly full 60-second time attacks (abyss falls rebound you for -3s instead of ending).',
    baseShards: 130,
    baseXp: 170,
  },
  {
    id: 'q-t2-single-score',
    tier: 2,
    tierLabel: 'Hard',
    metric: 'bestRunScore',
    baseTarget: 3200,
    roundStep: 200,
    recommendedMode: 'endless',
    makeTitle: (t) => `Score ${t.toLocaleString()}+ in one flight`,
    instruction:
      'Chain Perfect Gold Snaps to ignite 5× Solar Fever (1.5× score) and climb into higher altitude score zones.',
    baseShards: 140,
    baseXp: 185,
  },

  // Tier 3: Elite (long session / mastery challenge with high rewards)
  {
    id: 'q-t3-perfects',
    tier: 3,
    tierLabel: 'Elite',
    metric: 'perfectSnaps',
    baseTarget: 32,
    roundStep: 4,
    recommendedMode: 'any',
    makeTitle: (t) => `Land ${t} Perfect Gold Snaps today`,
    instruction:
      'Sustained precision contract: release cleanly inside the gold arc 32+ times across your flights today.',
    baseShards: 190,
    baseXp: 240,
  },
  {
    id: 'q-t3-combo',
    tier: 3,
    tierLabel: 'Elite',
    metric: 'bestRunCombo',
    baseTarget: 6,
    maxTarget: 10,
    roundStep: 1,
    recommendedMode: 'endless',
    makeTitle: (t) => `Chain a ${t}× Combo in a single run`,
    instruction:
      'Hit consecutive Perfect Gold Snaps without a single normal release (golden Combo Crowns also add +1× instantly).',
    baseShards: 200,
    baseXp: 260,
  },
  {
    id: 'q-t3-altitude',
    tier: 3,
    tierLabel: 'Elite',
    metric: 'altitudeTotal',
    baseTarget: 1600,
    roundStep: 100,
    recommendedMode: 'endless',
    makeTitle: (t) => `Climb ${t.toLocaleString()}m total altitude`,
    instruction:
      'Endurance contract: stack altitude across multiple deep runs in Endless, Missions, Blitz, or Daily.',
    baseShards: 195,
    baseXp: 250,
  },
  {
    id: 'q-t3-missions',
    tier: 3,
    tierLabel: 'Elite',
    metric: 'missionsClearedToday',
    baseTarget: 2,
    maxTarget: 3,
    roundStep: 1,
    recommendedMode: 'mission',
    makeTitle: (t) => `Clear ${t} Campaign Missions today`,
    instruction:
      'Open Constellation Missions and earn at least 1★ on unlocked stages (replays of earlier missions also count).',
    baseShards: 210,
    baseXp: 270,
  },
];

export function getDailyQuestRankScale(pilotLevel: number): {
  targetMultiplier: number;
  rewardMultiplier: number;
  bracketLabel: string;
} {
  const lvl = Math.max(1, Math.floor(pilotLevel));
  if (lvl >= 8) {
    return { targetMultiplier: 1.5, rewardMultiplier: 1.55, bracketLabel: 'Master Contracts (Lv.8+)' };
  }
  if (lvl >= 4) {
    return { targetMultiplier: 1.25, rewardMultiplier: 1.25, bracketLabel: 'Veteran Contracts (Lv.4+)' };
  }
  return { targetMultiplier: 1.0, rewardMultiplier: 1.0, bracketLabel: 'Standard Contracts' };
}

function scaleQuestTarget(tpl: QuestTemplate, mult: number): number {
  const raw = tpl.baseTarget * mult;
  const rounded = Math.max(tpl.baseTarget, Math.round(raw / tpl.roundStep) * tpl.roundStep);
  return tpl.maxTarget !== undefined ? Math.min(tpl.maxTarget, rounded) : rounded;
}

export function getDailyQuests(
  dateKey: string = getLocalDateKey(),
  pilotLevel = 1
): DailyQuest[] {
  const rng = createMulberry32(hashStringToSeed(`ORBITA_QUESTS_V2_${dateKey}`));
  const { targetMultiplier, rewardMultiplier } = getDailyQuestRankScale(pilotLevel);

  const pickFromTier = (tier: DailyQuestTier, excludeMetrics: Set<DailyQuestMetric>): DailyQuest => {
    const candidates = QUEST_TEMPLATES.filter((q) => q.tier === tier);
    const nonDup = candidates.filter((q) => !excludeMetrics.has(q.metric));
    const pool = nonDup.length > 0 ? nonDup : candidates;
    const chosen = pool[Math.floor(rng() * pool.length)];
    excludeMetrics.add(chosen.metric);

    const target = scaleQuestTarget(chosen, targetMultiplier);
    const rewardShards = Math.round((chosen.baseShards * rewardMultiplier) / 5) * 5;
    const rewardXp = Math.round((chosen.baseXp * rewardMultiplier) / 5) * 5;

    return {
      id: chosen.id,
      tier: chosen.tier,
      tierLabel: chosen.tierLabel,
      title: chosen.makeTitle(target),
      instruction: chosen.instruction,
      recommendedMode: chosen.recommendedMode,
      metric: chosen.metric,
      target,
      rewardShards,
      rewardXp,
    };
  };

  const usedMetrics = new Set<DailyQuestMetric>();
  return [
    pickFromTier(1, usedMetrics),
    pickFromTier(2, usedMetrics),
    pickFromTier(3, usedMetrics),
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// Weekly Flight Operations (Multi-Day Contracts · Resets Every Monday)
// ─────────────────────────────────────────────────────────────────────────────

export type WeeklyContractMetric =
  | 'altitudeTotal'
  | 'perfectSnaps'
  | 'prismGates'
  | 'shardsCollected'
  | 'activeDays'
  | 'dailyChallenges'
  | 'missionsCleared'
  | 'runsCompleted';

export interface WeeklyContract {
  id: string;
  slot: 1 | 2 | 3 | 4;
  categoryLabel: 'Endurance' | 'Precision' | 'Attendance' | 'Campaign';
  title: string;
  instruction: string;
  recommendedMode: GameMode | 'any';
  metric: WeeklyContractMetric;
  target: number;
  rewardShards: number;
  rewardXp: number;
  rewardSeasonPoints: number;
}

export interface WeeklyProgressState {
  altitudeTotal: number;
  perfectSnaps: number;
  prismGates: number;
  shardsCollected: number;
  runsCompleted: number;
  missionsCleared: number;
  activeDates: string[];
  dailyChallengeDates: string[];
  claimedIds: string[];
  grandCrateClaimed: boolean;
}

export const WEEKLY_GRAND_CRATE = {
  shards: 650,
  xp: 750,
  seasonPoints: 600,
  doubleShardsRuns: 3,
};

export function createEmptyWeeklyProgressState(): WeeklyProgressState {
  return {
    altitudeTotal: 0,
    perfectSnaps: 0,
    prismGates: 0,
    shardsCollected: 0,
    runsCompleted: 0,
    missionsCleared: 0,
    activeDates: [],
    dailyChallengeDates: [],
    claimedIds: [],
    grandCrateClaimed: false,
  };
}

export function normalizeWeeklyProgressState(
  raw?: Partial<WeeklyProgressState> | null
): WeeklyProgressState {
  const base = createEmptyWeeklyProgressState();
  if (!raw || typeof raw !== 'object') return base;
  const num = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
  const strArr = (v: unknown) =>
    Array.isArray(v) ? Array.from(new Set(v.filter((x): x is string => typeof x === 'string'))) : [];
  return {
    altitudeTotal: num(raw.altitudeTotal),
    perfectSnaps: num(raw.perfectSnaps),
    prismGates: num(raw.prismGates),
    shardsCollected: num(raw.shardsCollected),
    runsCompleted: num(raw.runsCompleted),
    missionsCleared: num(raw.missionsCleared),
    activeDates: strArr(raw.activeDates),
    dailyChallengeDates: strArr(raw.dailyChallengeDates),
    claimedIds: strArr(raw.claimedIds),
    grandCrateClaimed: Boolean(raw.grandCrateClaimed),
  };
}

interface WeeklyTemplate {
  id: string;
  slot: 1 | 2 | 3 | 4;
  categoryLabel: WeeklyContract['categoryLabel'];
  metric: WeeklyContractMetric;
  baseTarget: number;
  maxTarget?: number;
  roundStep: number;
  recommendedMode: GameMode | 'any';
  makeTitle: (target: number) => string;
  instruction: string;
  baseShards: number;
  baseXp: number;
  seasonPoints: number;
}

const WEEKLY_TEMPLATES: WeeklyTemplate[] = [
  // Slot 1: Multi-session Endurance
  {
    id: 'wk-altitude',
    slot: 1,
    categoryLabel: 'Endurance',
    metric: 'altitudeTotal',
    baseTarget: 4500,
    roundStep: 250,
    recommendedMode: 'endless',
    makeTitle: (t) => `Ascend ${t.toLocaleString()}m this week`,
    instruction:
      'Every meter climbed across Endless, Missions, Daily, and 60s Blitz stacks all week until Monday reset.',
    baseShards: 280,
    baseXp: 340,
    seasonPoints: 320,
  },
  {
    id: 'wk-shards',
    slot: 1,
    categoryLabel: 'Endurance',
    metric: 'shardsCollected',
    baseTarget: 450,
    roundStep: 25,
    recommendedMode: 'any',
    makeTitle: (t) => `Harvest ${t.toLocaleString()} Shards in flights`,
    instruction:
      'Collect Shard crystals during flights all week — 5× Solar Fever & Shard Magnet upgrades speed this up.',
    baseShards: 260,
    baseXp: 320,
    seasonPoints: 320,
  },
  // Slot 2: Precision Mastery
  {
    id: 'wk-perfects',
    slot: 2,
    categoryLabel: 'Precision',
    metric: 'perfectSnaps',
    baseTarget: 120,
    roundStep: 10,
    recommendedMode: 'any',
    makeTitle: (t) => `Land ${t} Perfect Gold Snaps`,
    instruction:
      'Release cleanly inside the glowing golden sweet-spot arc across multiple sessions this week.',
    baseShards: 300,
    baseXp: 360,
    seasonPoints: 340,
  },
  {
    id: 'wk-prisms',
    slot: 2,
    categoryLabel: 'Precision',
    metric: 'prismGates',
    baseTarget: 35,
    roundStep: 5,
    recommendedMode: 'blitz',
    makeTitle: (t) => `Hyper-Dash ${t} Prism Gates`,
    instruction:
      'Line up your trajectory through cyan Prism Gates across Blitz 60s, Endless, and Mission climbs.',
    baseShards: 290,
    baseXp: 350,
    seasonPoints: 340,
  },
  // Slot 3: Multi-Day Calendar Attendance (cannot be completed in 1 day!)
  {
    id: 'wk-active-days',
    slot: 3,
    categoryLabel: 'Attendance',
    metric: 'activeDays',
    baseTarget: 4,
    maxTarget: 5,
    roundStep: 1,
    recommendedMode: 'any',
    makeTitle: (t) => `Fly on ${t} separate days this week`,
    instruction:
      'Complete at least one flight on different calendar days between Monday and Sunday (multi-day contract).',
    baseShards: 340,
    baseXp: 400,
    seasonPoints: 380,
  },
  {
    id: 'wk-daily-challenges',
    slot: 3,
    categoryLabel: 'Attendance',
    metric: 'dailyChallenges',
    baseTarget: 3,
    maxTarget: 4,
    roundStep: 1,
    recommendedMode: 'daily',
    makeTitle: (t) => `Finish ${t} Daily Challenges this week`,
    instruction:
      'Complete the seeded Daily Challenge on separate days this week to prove consistent skill across modifiers.',
    baseShards: 360,
    baseXp: 420,
    seasonPoints: 400,
  },
  // Slot 4: Campaign & Volume Push
  {
    id: 'wk-missions',
    slot: 4,
    categoryLabel: 'Campaign',
    metric: 'missionsCleared',
    baseTarget: 6,
    maxTarget: 10,
    roundStep: 1,
    recommendedMode: 'mission',
    makeTitle: (t) => `Clear ${t} Campaign Missions this week`,
    instruction:
      'Earn at least 1★ on Constellation Missions — pushing new chapters or chasing 3★ replays both count.',
    baseShards: 330,
    baseXp: 390,
    seasonPoints: 360,
  },
  {
    id: 'wk-runs',
    slot: 4,
    categoryLabel: 'Campaign',
    metric: 'runsCompleted',
    baseTarget: 18,
    maxTarget: 28,
    roundStep: 2,
    recommendedMode: 'any',
    makeTitle: (t) => `Complete ${t} total flights this week`,
    instruction:
      'Log full runs across Endless, Missions, 60s Blitz, or Daily Challenges throughout the week.',
    baseShards: 310,
    baseXp: 370,
    seasonPoints: 350,
  },
];

export function getWeeklyContracts(
  dateKey: string = getLocalDateKey(),
  pilotLevel = 1
): WeeklyContract[] {
  const weekKey = getIsoWeekKey(dateKey);
  const rng = createMulberry32(hashStringToSeed(`ORBITA_WEEKLY_V1_${weekKey}`));
  const { targetMultiplier, rewardMultiplier } = getDailyQuestRankScale(pilotLevel);

  const pickSlot = (slot: 1 | 2 | 3 | 4): WeeklyContract => {
    const pool = WEEKLY_TEMPLATES.filter((t) => t.slot === slot);
    const chosen = pool[Math.floor(rng() * pool.length)];
    const raw = chosen.baseTarget * targetMultiplier;
    const rounded = Math.max(
      chosen.baseTarget,
      Math.round(raw / chosen.roundStep) * chosen.roundStep
    );
    const target =
      chosen.maxTarget !== undefined ? Math.min(chosen.maxTarget, rounded) : rounded;
    const rewardShards = Math.round((chosen.baseShards * rewardMultiplier) / 5) * 5;
    const rewardXp = Math.round((chosen.baseXp * rewardMultiplier) / 5) * 5;

    return {
      id: chosen.id,
      slot: chosen.slot,
      categoryLabel: chosen.categoryLabel,
      title: chosen.makeTitle(target),
      instruction: chosen.instruction,
      recommendedMode: chosen.recommendedMode,
      metric: chosen.metric,
      target,
      rewardShards,
      rewardXp,
      rewardSeasonPoints: chosen.seasonPoints,
    };
  };

  return [pickSlot(1), pickSlot(2), pickSlot(3), pickSlot(4)];
}

// ─────────────────────────────────────────────────────────────────────────────
// 30-Tier Monthly Star Odyssey Pass (Long-Term Multi-Week Reward Track)
// ─────────────────────────────────────────────────────────────────────────────

export interface SeasonOdysseyTier {
  tier: number; // 1..30
  requiredPoints: number;
  isMilestone: boolean;
  label: string;
  rewardShards: number;
  rewardXp: number;
  rewardPerk?: 'shield' | 'doubleShards' | 'both';
}

export interface SeasonOdysseyState {
  points: number;
  claimedTiers: number[];
  premiumUnlocked: boolean;
  claimedPremiumTiers: number[];
}

export const SEASON_ODYSSEY_TIERS: SeasonOdysseyTier[] = Array.from({ length: 30 }, (_, idx) => {
  const tier = idx + 1;
  // Escalating cumulative Odyssey Points curve: ~150 at Tier 1 -> ~18,600 at Tier 30
  // Designed for 2-4 weeks of regular play + Daily & Weekly operations.
  const requiredPoints = Math.round(tier * 130 + tier * tier * 16.3) ;
  const roundedReq = Math.round(requiredPoints / 10) * 10;
  const isMilestone = tier % 5 === 0;
  const rewardShards =
    tier === 30
      ? 1200
      : isMilestone
        ? 180 + tier * 24
        : 75 + tier * 10;
  const rewardXp =
    tier === 30
      ? 1000
      : isMilestone
        ? 140 + tier * 18
        : 60 + tier * 8;
  const rewardPerk: SeasonOdysseyTier['rewardPerk'] =
    tier === 30
      ? 'both'
      : tier === 10 || tier === 20
        ? 'doubleShards'
        : tier === 5 || tier === 15 || tier === 25
          ? 'shield'
          : undefined;
  const label =
    tier === 30
      ? 'Grand Odyssey Finale'
      : isMilestone
        ? `Milestone Cache ${tier / 5}`
        : `Odyssey Tier ${tier}`;

  return {
    tier,
    requiredPoints: roundedReq,
    isMilestone,
    label,
    rewardShards,
    rewardXp,
    rewardPerk,
  };
});

export function createEmptySeasonOdysseyState(): SeasonOdysseyState {
  return { points: 0, claimedTiers: [], premiumUnlocked: false, claimedPremiumTiers: [] };
}

export function normalizeSeasonOdysseyState(
  raw?: Partial<SeasonOdysseyState> | null
): SeasonOdysseyState {
  if (!raw || typeof raw !== 'object') return createEmptySeasonOdysseyState();
  const points =
    typeof raw.points === 'number' && Number.isFinite(raw.points)
      ? Math.max(0, Math.round(raw.points))
      : 0;
  const claimedTiers = Array.isArray(raw.claimedTiers)
    ? Array.from(
        new Set(
          raw.claimedTiers
            .map((n) => Math.round(Number(n)))
            .filter((n) => Number.isFinite(n) && n >= 1 && n <= SEASON_ODYSSEY_TIERS.length)
        )
      ).sort((a, b) => a - b)
    : [];
  const claimedPremiumTiers = Array.isArray(raw.claimedPremiumTiers)
    ? Array.from(
        new Set(
          raw.claimedPremiumTiers
            .map((n) => Math.round(Number(n)))
            .filter((n) => Number.isFinite(n) && n >= 1 && n <= SEASON_ODYSSEY_TIERS.length)
        )
      ).sort((a, b) => a - b)
    : [];
  return {
    points,
    claimedTiers,
    premiumUnlocked: Boolean(raw.premiumUnlocked),
    claimedPremiumTiers,
  };
}

export function getSeasonOdysseyProgress(
  profile: PlayerProfile,
  dateKey: string = getLocalDateKey()
): {
  seasonKey: string;
  points: number;
  currentTier: number;
  maxTier: number;
  nextTier: SeasonOdysseyTier | null;
  progressPctToNext: number;
  claimedTiers: number[];
  premiumUnlocked: boolean;
  claimedPremiumTiers: number[];
  premiumClaimableCount: number;
  claimableCount: number;
} {
  const seasonKey = getSeasonKey(dateKey);
  const state = normalizeSeasonOdysseyState(profile.seasonOdyssey[seasonKey]);
  let currentTier = 0;
  for (const t of SEASON_ODYSSEY_TIERS) {
    if (state.points >= t.requiredPoints) {
      currentTier = t.tier;
    } else {
      break;
    }
  }
  const nextTier = SEASON_ODYSSEY_TIERS[currentTier] ?? null;
  const prevThreshold = currentTier > 0 ? SEASON_ODYSSEY_TIERS[currentTier - 1].requiredPoints : 0;
  const progressPctToNext = nextTier
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((state.points - prevThreshold) / Math.max(1, nextTier.requiredPoints - prevThreshold)) *
              100
          )
        )
      )
    : 100;

  const freeClaimable = SEASON_ODYSSEY_TIERS.filter(
    (t) => state.points >= t.requiredPoints && !state.claimedTiers.includes(t.tier)
  ).length;
  const premiumClaimableCount = state.premiumUnlocked
    ? SEASON_ODYSSEY_TIERS.filter(
        (t) => state.points >= t.requiredPoints && !state.claimedPremiumTiers.includes(t.tier)
      ).length
    : 0;

  return {
    seasonKey,
    points: state.points,
    currentTier,
    maxTier: SEASON_ODYSSEY_TIERS.length,
    nextTier,
    progressPctToNext,
    claimedTiers: state.claimedTiers,
    premiumUnlocked: state.premiumUnlocked,
    claimedPremiumTiers: state.claimedPremiumTiers,
    premiumClaimableCount,
    claimableCount: freeClaimable + premiumClaimableCount,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Constellation Star Chests (Campaign 3★ Mastery Rewards: 15★ / 30★ / 45★ / 60★)
// ─────────────────────────────────────────────────────────────────────────────

export interface ConstellationStarChest {
  id: string;
  starsRequired: number;
  title: string;
  rewardShards: number;
  rewardXp: number;
  rewardPerk: 'shield' | 'doubleShards' | 'both';
}

export const CONSTELLATION_STAR_CHESTS: ConstellationStarChest[] = [
  {
    id: 'stars-15',
    starsRequired: 15,
    title: 'Solstice Vault',
    rewardShards: 260,
    rewardXp: 240,
    rewardPerk: 'shield',
  },
  {
    id: 'stars-30',
    starsRequired: 30,
    title: 'Prism Treasury',
    rewardShards: 520,
    rewardXp: 460,
    rewardPerk: 'doubleShards',
  },
  {
    id: 'stars-45',
    starsRequired: 45,
    title: 'Obsidian Reliquary',
    rewardShards: 880,
    rewardXp: 780,
    rewardPerk: 'both',
  },
  {
    id: 'stars-60',
    starsRequired: 60,
    title: 'Celestial Crown Chest',
    rewardShards: 1500,
    rewardXp: 1400,
    rewardPerk: 'both',
  },
];

export function getTotalMissionStars(profile: PlayerProfile): number {
  return Object.values(profile.missionStars).reduce((acc, s) => acc + s, 0);
}

export interface RankInfo {
  level: number;
  title: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPct: number;
}

const RANK_TITLES = [
  'Spark',
  'Drifter',
  'Orbiter',
  'Prism Runner',
  'Solar Pilot',
  'Zenith Ace',
  'Nebula Vanguard',
  'Chronos Weaver',
  'Obsidian Warden',
  'Celestial Legend',
  'Astral Sovereign',
  'Eternal Astrolabe',
];

export function getRankFromXp(totalXp: number): RankInfo {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let needed = 160;

  while (remaining >= needed && level < 100) {
    remaining -= needed;
    level += 1;
    // Keep Lv.1-12 smooth; gradually steepen veteran levels Lv.13-100 for multi-month ascent
    needed = Math.round(160 + (level - 1) * 65 + Math.max(0, level - 12) * 35);
  }

  const titleIndex = Math.min(RANK_TITLES.length - 1, Math.floor((level - 1) / 4));
  return {
    level,
    title: RANK_TITLES[titleIndex],
    xpIntoLevel: remaining,
    xpForNextLevel: needed,
    progressPct: Math.min(100, Math.round((remaining / needed) * 100)),
  };
}

export interface PilotRankPerk {
  id: string;
  unlockLevel: number;
  title: string;
  summary: string;
}

export const PILOT_RANK_PERKS: PilotRankPerk[] = [
  {
    id: 'precision-optics',
    unlockLevel: 2,
    title: 'Precision Optics',
    summary: '+5% wider golden sweet-spot arc',
  },
  {
    id: 'flow-mastery-1',
    unlockLevel: 3,
    title: 'Flow Shield I',
    summary: 'Earn a free Bounce Shield every 5 Perfect Snaps',
  },
  {
    id: 'stardust-alchemist',
    unlockLevel: 5,
    title: 'Stardust Mastery I',
    summary: '+15% bonus Stardust from every run',
  },
  {
    id: 'kinetic-capacitor',
    unlockLevel: 7,
    title: 'Kinetic Capacitor',
    summary: '+7% slingshot launch velocity & +10 tether reach',
  },
  {
    id: 'flow-mastery-2',
    unlockLevel: 9,
    title: 'Flow Shield II',
    summary: 'Earn a free Bounce Shield every 4 Perfect Snaps',
  },
  {
    id: 'aegis-core',
    unlockLevel: 12,
    title: 'Aegis Core',
    summary: 'Start every climb with 1 free Kinetic Shield',
  },
  {
    id: 'solar-resonance',
    unlockLevel: 16,
    title: 'Solar Resonance',
    summary: '+11% total launch velocity & +14 tether reach',
  },
  {
    id: 'stardust-alchemist-2',
    unlockLevel: 22,
    title: 'Stardust Mastery II',
    summary: '+30% total bonus Stardust from every run',
  },
  {
    id: 'grandmaster-optics',
    unlockLevel: 30,
    title: 'Grandmaster Optics',
    summary: '+9% total golden sweet-spot arc & +18 tether reach',
  },
  {
    id: 'celestial-sovereign',
    unlockLevel: 40,
    title: 'Celestial Sovereign',
    summary: 'Start climbs with 2 Kinetic Shields & up to +80% Score Mastery',
  },
];

export interface PilotMasteryBonuses {
  level: number;
  scoreMultiplier: number;
  sweetArcBonus: number;
  flowShieldGoal: number;
  shardYieldMultiplier: number;
  launchSpeedMultiplier: number;
  tetherReachBonus: number;
  startingFreeShield: boolean;
  startingShieldsCount: number;
  unlockedPerks: PilotRankPerk[];
  nextPerk: PilotRankPerk | null;
}

export function getPilotMasteryBonuses(level: number): PilotMasteryBonuses {
  const safeLevel = Math.max(1, Math.floor(level));
  const unlockedPerks = PILOT_RANK_PERKS.filter((p) => safeLevel >= p.unlockLevel);
  const nextPerk = PILOT_RANK_PERKS.find((p) => safeLevel < p.unlockLevel) ?? null;
  const scoreCap = safeLevel >= 40 ? 0.8 : 0.6;

  return {
    level: safeLevel,
    // +2% permanent score mastery per level above Lv.1 (capped at +60%, raised to +80% at Lv.40)
    scoreMultiplier: 1 + Math.min(scoreCap, (safeLevel - 1) * 0.02),
    sweetArcBonus: safeLevel >= 30 ? 0.09 : safeLevel >= 2 ? 0.05 : 0,
    flowShieldGoal: safeLevel >= 9 ? 4 : safeLevel >= 3 ? 5 : 6,
    shardYieldMultiplier: safeLevel >= 22 ? 1.3 : safeLevel >= 5 ? 1.15 : 1,
    launchSpeedMultiplier: safeLevel >= 16 ? 1.11 : safeLevel >= 7 ? 1.07 : 1,
    tetherReachBonus: safeLevel >= 30 ? 18 : safeLevel >= 16 ? 14 : safeLevel >= 7 ? 10 : 0,
    startingFreeShield: safeLevel >= 12,
    startingShieldsCount: safeLevel >= 40 ? 2 : safeLevel >= 12 ? 1 : 0,
    unlockedPerks,
    nextPerk,
  };
}

export interface RunGrowthInsights {
  prevRank: RankInfo;
  nextRank: RankInfo;
  leveledUp: boolean;
  levelsGained: number;
  rankBonusShards: number;
  newlyUnlockedPerks: PilotRankPerk[];
  zoneReached: AltitudeZone;
  isNewPeakZone: boolean;
  isNewPeakAltitude: boolean;
  altitudeDeltaVsBest: number;
  scoreDeltaVsRecentAvgPct: number | null;
  accuracyPct: number;
  careerAccuracyPct: number;
  accuracyImproved: boolean;
}

export function computeRunGrowthInsights(
  prevProfile: PlayerProfile,
  summary: RunSummary
): RunGrowthInsights {
  const prevRank = getRankFromXp(prevProfile.xp);
  const nextRank = getRankFromXp(prevProfile.xp + summary.xpEarned);
  const levelsGained = Math.max(0, nextRank.level - prevRank.level);
  const leveledUp = levelsGained > 0;
  const rankBonusShards = levelsGained * 40;

  const newlyUnlockedPerks = PILOT_RANK_PERKS.filter(
    (p) => p.unlockLevel > prevRank.level && p.unlockLevel <= nextRank.level
  );

  const prevBestZone = getAltitudeZone(prevProfile.bestAltitude);
  const zoneReached = getAltitudeZone(summary.altitude);
  const isNewPeakZone = zoneReached.index > prevBestZone.index;
  const isNewPeakAltitude = summary.altitude > prevProfile.bestAltitude && summary.altitude > 0;
  const altitudeDeltaVsBest = summary.altitude - prevProfile.bestAltitude;

  const comparableRuns = prevProfile.recentRuns
    .filter((r) => r.mode === summary.mode)
    .slice(0, 5);
  let scoreDeltaVsRecentAvgPct: number | null = null;
  if (comparableRuns.length > 0) {
    const avg =
      comparableRuns.reduce((sum, r) => sum + r.score, 0) / comparableRuns.length;
    if (avg > 0) {
      scoreDeltaVsRecentAvgPct = Math.round(((summary.score - avg) / avg) * 100);
    }
  }

  const accuracyPct = computeSnapAccuracyPct(summary.perfectSnaps, summary.totalSnaps);
  const careerAccuracyPct = computeSnapAccuracyPct(
    prevProfile.totalPerfectSnaps,
    prevProfile.totalSnaps
  );
  const accuracyImproved =
    summary.totalSnaps >= 3 && prevProfile.totalSnaps >= 3 && accuracyPct > careerAccuracyPct;

  return {
    prevRank,
    nextRank,
    leveledUp,
    levelsGained,
    rankBonusShards,
    newlyUnlockedPerks,
    zoneReached,
    isNewPeakZone,
    isNewPeakAltitude,
    altitudeDeltaVsBest,
    scoreDeltaVsRecentAvgPct,
    accuracyPct,
    careerAccuracyPct,
    accuracyImproved,
  };
}

export interface RunSummary {
  mode: GameMode;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  altitude: number;
  maxCombo: number;
  perfectSnaps: number;
  totalSnaps: number;
  shardsEarned: number;
  xpEarned: number;
  prismGatesPassed: number;
  dailyStars: 0 | 1 | 2 | 3;
  challengeNumber?: number;
  dateKey?: string;
  missionIndex?: number;
  missionCleared?: boolean;
  missionStars?: 0 | 1 | 2 | 3;
  missionGoalLabel?: string;
  missionMetric?: number;
  snapHistory: Array<'perfect' | 'good' | 'prism'>;
  endReason: 'abyss' | 'hazard' | 'timeup' | 'victory';
}

export interface ActivePerks {
  shieldReady: boolean;
  doubleShardsRuns: number;
  trialSkinId: string | null;
}

export interface LeaderboardEntry {
  id: string;
  handle: string;
  score: number;
  maxCombo: number;
  skinId: string;
  isPlayer: boolean;
  rank: number;
}

export interface MilestoneReward {
  id: string;
  title: string;
  description: string;
  howTo: string;
  target: number;
  metric:
    | 'perfectSnaps'
    | 'runsPlayed'
    | 'bestScore'
    | 'dailyCompleted'
    | 'missionsCleared'
    | 'bestAltitude'
    | 'totalAltitude';
  rewardShards: number;
  rewardPerk?: 'shield' | 'doubleShards';
}

export const MILESTONE_REWARDS: MilestoneReward[] = [
  {
    id: 'first-snap-streak',
    title: 'Golden Touch',
    description: 'Land 15 total Perfect Snaps',
    howTo: 'Release inside the glowing gold arc across any game mode.',
    target: 15,
    metric: 'perfectSnaps',
    rewardShards: 90,
    rewardPerk: 'shield',
  },
  {
    id: 'daily-pioneer',
    title: 'Daily Challenger',
    description: 'Finish 2 Daily Challenge runs',
    howTo: 'Select the Daily tab on the Title screen and complete today’s seeded flight.',
    target: 2,
    metric: 'dailyCompleted',
    rewardShards: 140,
    rewardPerk: 'shield',
  },
  {
    id: 'arcade-regular',
    title: 'Rhythm Runner',
    description: 'Complete 8 runs in any mode',
    howTo: 'Play Endless, Missions, 60s Blitz, or Daily flights to build flight rhythm.',
    target: 8,
    metric: 'runsPlayed',
    rewardShards: 120,
    rewardPerk: 'doubleShards',
  },
  {
    id: 'climber-1000',
    title: 'Skyward Spark',
    description: 'Score 2,500+ in a single Endless run',
    howTo: 'Chain Perfect Snaps into 5× Solar Fever while ascending through higher score zones.',
    target: 2500,
    metric: 'bestScore',
    rewardShards: 180,
    rewardPerk: 'doubleShards',
  },
  {
    id: 'mission-chapter-1',
    title: 'Solstice Conqueror',
    description: 'Clear 5 Campaign Missions (Chapter 1)',
    howTo: 'Complete Missions 1–5 in Constellation Missions with at least 1★ each.',
    target: 5,
    metric: 'missionsCleared',
    rewardShards: 220,
    rewardPerk: 'shield',
  },
  {
    id: 'altitude-veteran',
    title: 'Thermosphere Veteran',
    description: 'Reach 600m altitude in a single climb',
    howTo: 'Break through Troposphere, Stratosphere, and Mesosphere into the Thermosphere.',
    target: 600,
    metric: 'bestAltitude',
    rewardShards: 280,
    rewardPerk: 'shield',
  },
  {
    id: 'mission-chapter-2',
    title: 'Spire Challenger',
    description: 'Clear 12 Campaign Missions',
    howTo: 'Conquer Chapters 1 & 2 and push deep into Obsidian Spire trials.',
    target: 12,
    metric: 'missionsCleared',
    rewardShards: 360,
    rewardPerk: 'doubleShards',
  },
  {
    id: 'daily-week-devoted',
    title: 'Weekly Ritualist',
    description: 'Complete 7 separate Daily Challenges',
    howTo: 'Return on 7 different calendar days and finish each day’s seeded Daily Challenge.',
    target: 7,
    metric: 'dailyCompleted',
    rewardShards: 420,
    rewardPerk: 'shield',
  },
  {
    id: 'career-50-runs',
    title: 'Seasoned Aviator',
    description: 'Complete 50 career flights across any mode',
    howTo: 'Play Endless, 60s Blitz, Campaign Missions, and Daily flights over multiple sessions.',
    target: 50,
    metric: 'runsPlayed',
    rewardShards: 450,
    rewardPerk: 'doubleShards',
  },
  {
    id: 'snaps-250-career',
    title: 'Golden Virtuoso',
    description: 'Land 250 lifetime Perfect Gold Snaps',
    howTo: 'Keep building clean gold-arc precision across all modes over your career.',
    target: 250,
    metric: 'perfectSnaps',
    rewardShards: 520,
    rewardPerk: 'shield',
  },
  {
    id: 'altitude-10k-total',
    title: 'Stratosphere Voyager',
    description: 'Climb 10,000m cumulative lifetime altitude',
    howTo: 'Every meter climbed in any flight mode adds permanently toward your 10,000m expedition.',
    target: 10000,
    metric: 'totalAltitude',
    rewardShards: 620,
    rewardPerk: 'doubleShards',
  },
  {
    id: 'mission-master',
    title: 'Celestial Crownbearer',
    description: 'Clear all 20 Campaign Missions',
    howTo: 'Master every chapter from Solstice Ascent through the Celestial Crucible finale.',
    target: 20,
    metric: 'missionsCleared',
    rewardShards: 750,
    rewardPerk: 'doubleShards',
  },
];

export interface LoginStreakTier {
  day: number;
  label: string;
  shards: number;
  xp: number;
  perk?: 'shield' | 'doubleShards';
}

export const LOGIN_STREAK_REWARDS: LoginStreakTier[] = [
  { day: 1, label: 'Day 1', shards: 60, xp: 40 },
  { day: 2, label: 'Day 2', shards: 90, xp: 60, perk: 'shield' },
  { day: 3, label: 'Day 3', shards: 120, xp: 80 },
  { day: 4, label: 'Day 4', shards: 140, xp: 90, perk: 'doubleShards' },
  { day: 5, label: 'Day 5', shards: 180, xp: 110 },
  { day: 6, label: 'Day 6', shards: 220, xp: 130, perk: 'shield' },
  { day: 7, label: 'Day 7', shards: 400, xp: 240, perk: 'doubleShards' },
];

export interface MasteryTrophy {
  id: string;
  title: string;
  description: string;
  target: number;
  metric:
    | 'totalRunsPlayed'
    | 'bestAltitude'
    | 'bestEndlessCombo'
    | 'totalPerfectSnaps'
    | 'totalPrismGates'
    | 'missionsCleared'
    | 'cosmeticsOwned'
    | 'upgradesBought'
    | 'totalAltitudeClimbed'
    | 'longestStreak'
    | 'missionStarsTotal';
  rewardShards: number;
  rewardXp: number;
}

export const MASTERY_TROPHIES: MasteryTrophy[] = [
  {
    id: 'trophy-first-flight',
    title: 'First Liftoff',
    description: 'Complete your very first orbital climb',
    target: 1,
    metric: 'totalRunsPlayed',
    rewardShards: 50,
    rewardXp: 60,
  },
  {
    id: 'trophy-fever-pilot',
    title: 'Solar Ignition',
    description: 'Reach a 5x Perfect Combo (Solar Fever)',
    target: 5,
    metric: 'bestEndlessCombo',
    rewardShards: 120,
    rewardXp: 120,
  },
  {
    id: 'trophy-sky-climber',
    title: 'Stratosphere',
    description: 'Reach 300m altitude in a single climb',
    target: 300,
    metric: 'bestAltitude',
    rewardShards: 140,
    rewardXp: 140,
  },
  {
    id: 'trophy-prism-runner',
    title: 'Lightbender',
    description: 'Dash through 10 total Prism Gates',
    target: 10,
    metric: 'totalPrismGates',
    rewardShards: 130,
    rewardXp: 130,
  },
  {
    id: 'trophy-snap-virtuoso',
    title: 'Golden Metronome',
    description: 'Land 25 total Perfect Snaps',
    target: 25,
    metric: 'totalPerfectSnaps',
    rewardShards: 160,
    rewardXp: 150,
  },
  {
    id: 'trophy-constellation',
    title: 'Star Navigator',
    description: 'Clear 8 Campaign Missions',
    target: 8,
    metric: 'missionsCleared',
    rewardShards: 220,
    rewardXp: 200,
  },
  {
    id: 'trophy-curator',
    title: 'Atelier Curator',
    description: 'Own 6 total Skins, Trails, or Worlds',
    target: 6,
    metric: 'cosmeticsOwned',
    rewardShards: 180,
    rewardXp: 160,
  },
  {
    id: 'trophy-engineer',
    title: 'Master Workshop',
    description: 'Install 6 total Workshop upgrade tiers',
    target: 6,
    metric: 'upgradesBought',
    rewardShards: 200,
    rewardXp: 180,
  },
  // Long-Term Veteran & Legend Trophies (Multi-Week / Multi-Month Mastery)
  {
    id: 'trophy-altitude-1000',
    title: 'Exosphere Ascendant',
    description: 'Reach 1,000m altitude in a single uninterrupted climb',
    target: 1000,
    metric: 'bestAltitude',
    rewardShards: 420,
    rewardXp: 460,
  },
  {
    id: 'trophy-total-climb-25k',
    title: 'Orbital Marathon',
    description: 'Climb 25,000m cumulative lifetime altitude',
    target: 25000,
    metric: 'totalAltitudeClimbed',
    rewardShards: 520,
    rewardXp: 600,
  },
  {
    id: 'trophy-snaps-500',
    title: 'Chronometer Saint',
    description: 'Land 500 lifetime Perfect Gold Snaps',
    target: 500,
    metric: 'totalPerfectSnaps',
    rewardShards: 560,
    rewardXp: 650,
  },
  {
    id: 'trophy-gates-150',
    title: 'Hyper-Prism Virtuoso',
    description: 'Dash through 150 lifetime Prism Gates',
    target: 150,
    metric: 'totalPrismGates',
    rewardShards: 480,
    rewardXp: 560,
  },
  {
    id: 'trophy-streak-14',
    title: 'Devoted Navigator',
    description: 'Maintain a 14-day Daily Challenge streak',
    target: 14,
    metric: 'longestStreak',
    rewardShards: 680,
    rewardXp: 780,
  },
  {
    id: 'trophy-campaign-60stars',
    title: 'Constellation Sovereign',
    description: 'Earn all 60★ Mastery across all 20 Campaign Missions',
    target: 60,
    metric: 'missionStarsTotal',
    rewardShards: 950,
    rewardXp: 1050,
  },
  {
    id: 'trophy-collector-35',
    title: 'Grand Atelier Patron',
    description: 'Own 35 total Skins, Trails, or 3D Worlds',
    target: 35,
    metric: 'cosmeticsOwned',
    rewardShards: 780,
    rewardXp: 820,
  },
  {
    id: 'trophy-workshop-24',
    title: 'Masterwork Architect',
    description: 'Install 24 total Workshop & Masterwork upgrade tiers',
    target: 24,
    metric: 'upgradesBought',
    rewardShards: 720,
    rewardXp: 760,
  },
];

export interface RecentRunRecord {
  id: string;
  mode: GameMode;
  score: number;
  altitude: number;
  maxCombo: number;
  perfectSnaps: number;
  shardsEarned: number;
  dateKey: string;
  timestamp: number;
}

export interface PlayerProfile {
  handle: string;
  shards: number;
  xp: number;
  bestEndlessScore: number;
  bestEndlessCombo: number;
  bestBlitzScore: number;
  bestBlitzCombo: number;
  bestAltitude: number;
  totalAltitudeClimbed: number;
  totalSnaps: number;
  totalPrismGates: number;
  totalShardsEarned: number;
  longestStreak: number;
  unlockedSkins: string[];
  equippedSkinId: string;
  unlockedTrails: TrailStyleId[];
  equippedTrailId: TrailStyleId;
  unlockedBackgrounds: BackgroundWorldId[];
  equippedBackgroundId: BackgroundWorldId;
  upgrades: UpgradeLevels;
  highestUnlockedMission: number;
  missionStars: Record<number, 1 | 2 | 3>;
  claimedStarChests: string[];
  muted: boolean;
  hapticsEnabled: boolean;
  screenShakeIntensity: ScreenShakeIntensity;
  soundProfile: SoundProfileId;
  tutorialCompleted: boolean;
  streakCount: number;
  lastDailyPlayedDate: string | null;
  completedDailyDates: string[];
  dailyBestScores: Record<string, { score: number; maxCombo: number; stars: 0 | 1 | 2 | 3 }>;
  dailyQuestProgress: Record<string, DailyQuestDayState>;
  weeklyProgress: Record<string, WeeklyProgressState>;
  seasonOdyssey: Record<string, SeasonOdysseyState>;
  lastChestClaimDate: string | null;
  loginStreakDay: number;
  totalLoginDays: number;
  lastLoginClaimDate: string | null;
  claimedMilestones: string[];
  claimedTrophies: string[];
  recentRuns: RecentRunRecord[];
  totalPerfectSnaps: number;
  totalRunsPlayed: number;
  perks: ActivePerks;
  adFreePassActive: boolean;
  atelierPassActive: boolean;
  claimedAtelierGrant: boolean;
  monetization: MonetizationProfileState;
  lastDailySpinDate: string | null;
  dailyBonusSpinsDate: string | null;
  dailyBonusSpinsUsed: number;
  totalSpinsCount: number;
}

export function createDefaultProfile(): PlayerProfile {
  return {
    handle: 'Player',
    shards: 160,
    xp: 0,
    bestEndlessScore: 0,
    bestEndlessCombo: 0,
    bestBlitzScore: 0,
    bestBlitzCombo: 0,
    bestAltitude: 0,
    totalAltitudeClimbed: 0,
    totalSnaps: 0,
    totalPrismGates: 0,
    totalShardsEarned: 160,
    longestStreak: 0,
    unlockedSkins: ['solstice'],
    equippedSkinId: 'solstice',
    unlockedTrails: ['ribbon'],
    equippedTrailId: 'ribbon',
    unlockedBackgrounds: ['nocturne', 'atelier'],
    equippedBackgroundId: 'nocturne',
    upgrades: {
      tetherReach: 0,
      sweetArc: 0,
      shardMagnet: 0,
      fuseStability: 0,
    },
    highestUnlockedMission: 0,
    missionStars: {},
    claimedStarChests: [],
    muted: false,
    hapticsEnabled: true,
    screenShakeIntensity: 'medium',
    soundProfile: 'atelier',
    tutorialCompleted: false,
    streakCount: 0,
    lastDailyPlayedDate: null,
    completedDailyDates: [],
    dailyBestScores: {},
    dailyQuestProgress: {},
    weeklyProgress: {},
    seasonOdyssey: {},
    lastChestClaimDate: null,
    loginStreakDay: 0,
    totalLoginDays: 0,
    lastLoginClaimDate: null,
    claimedMilestones: [],
    claimedTrophies: [],
    recentRuns: [],
    totalPerfectSnaps: 0,
    totalRunsPlayed: 0,
    perks: {
      shieldReady: false,
      doubleShardsRuns: 0,
      trialSkinId: null,
    },
    adFreePassActive: false,
    atelierPassActive: false,
    claimedAtelierGrant: false,
    monetization: {
      noAdsOwned: false,
      purchasedProductIds: [],
      purchaseHistory: [],
      rewardedAdsDate: null,
      rewardedShardDropsUsed: 0,
      rewardedWheelSpinsUsed: 0,
      totalAdsWatched: 0,
      lastRestoreAt: null,
    },
    lastDailySpinDate: null,
    dailyBonusSpinsDate: null,
    dailyBonusSpinsUsed: 0,
    totalSpinsCount: 0,
  };
}

export function completeTutorial(
  profile: PlayerProfile
): { profile: PlayerProfile; awardedShards: number } {
  if (profile.tutorialCompleted) {
    return { profile, awardedShards: 0 };
  }
  return {
    awardedShards: TUTORIAL_GRADUATION_SHARDS,
    profile: {
      ...profile,
      tutorialCompleted: true,
      shards: profile.shards + TUTORIAL_GRADUATION_SHARDS,
      totalShardsEarned: profile.totalShardsEarned + TUTORIAL_GRADUATION_SHARDS,
    },
  };
}

export function normalizeAngle(angle: number): number {
  const twoPi = Math.PI * 2;
  let a = angle % twoPi;
  if (a < 0) a += twoPi;
  return a;
}

export function shortestAngleDelta(a: number, b: number): number {
  const twoPi = Math.PI * 2;
  let diff = ((b - a + Math.PI) % twoPi) - Math.PI;
  if (diff < -Math.PI) diff += twoPi;
  return diff;
}

export function computeTangentLaunchVelocity(
  orbitAngle: number,
  spinDir: 1 | -1,
  speed: number
): { vx: number; vy: number } {
  const tx = -Math.sin(orbitAngle) * spinDir;
  const ty = Math.cos(orbitAngle) * spinDir;
  return {
    vx: tx * speed,
    vy: ty * speed,
  };
}

export function orbitAngleForLaunchDirection(
  desiredLaunchAngle: number,
  spinDir: 1 | -1
): number {
  return normalizeAngle(desiredLaunchAngle - spinDir * (Math.PI / 2));
}

export function isAngleInSweetSpot(
  orbitAngle: number,
  sweetAngle: number,
  sweetArcWidth: number,
  forgivenessRad = 0
): boolean {
  const delta = Math.abs(shortestAngleDelta(orbitAngle, sweetAngle));
  return delta <= sweetArcWidth / 2 + forgivenessRad;
}

export function isFeverActive(combo: number): boolean {
  return combo >= FEVER_COMBO_THRESHOLD;
}

export function calculateSnapPoints(params: {
  isPerfect: boolean;
  combo: number;
  anchorType: AnchorType;
}): { points: number; nextCombo: number; feverActive: boolean } {
  const nextCombo = params.isPerfect ? Math.min(MAX_COMBO, params.combo + 1) : 1;
  const typeBonus =
    params.anchorType === 'warp'
      ? 45
      : params.anchorType === 'pulse'
        ? 35
        : params.anchorType === 'drifter'
          ? 30
          : 20;
  const base = params.isPerfect ? 60 + typeBonus : 25;
  const feverActive = isFeverActive(nextCombo);
  const feverMult = params.isPerfect && feverActive ? 1.5 : 1;
  const points = Math.round(base * (params.isPerfect ? nextCombo : 1) * feverMult);
  return { points, nextCombo, feverActive };
}

export function calculateDailyStars(
  score: number,
  daily: Pick<DailyChallengeConfig, 'bronzeTarget' | 'silverTarget' | 'goldTarget'>
): 0 | 1 | 2 | 3 {
  if (score >= daily.goldTarget) return 3;
  if (score >= daily.silverTarget) return 2;
  if (score >= daily.bronzeTarget) return 1;
  return 0;
}

export function calculateMissionStars(
  mission: CampaignMission,
  metricValue: number
): 0 | 1 | 2 | 3 {
  if (metricValue >= mission.threeStarTarget) return 3;
  if (metricValue >= mission.twoStarTarget) return 2;
  if (metricValue >= mission.goalTarget) return 1;
  return 0;
}

export function getDifficultyAtAltitude(
  altitude: number,
  options?: {
    daily?: DailyChallengeConfig;
    mission?: CampaignMission;
    mode?: GameMode;
    upgradeBonuses?: EffectiveUpgradeBonuses;
    pilotLevel?: number;
  }
): DifficultyParams {
  const safeAlt = Math.max(0, altitude);
  const zone = getAltitudeZone(safeAlt);
  // Core progression curve 0..1 across 0..1150m, plus continuous Overdrive scaling above 1150m
  const t = Math.min(1, safeAlt / 1150);
  const overdrive = safeAlt > 1150 ? Math.min(1.2, (safeAlt - 1150) / 1400) : 0;

  const daily = options?.daily;
  const mission = options?.mission;
  const isBlitz = options?.mode === 'blitz';
  const bonuses = options?.upgradeBonuses;
  const pilotBonuses = getPilotMasteryBonuses(options?.pilotLevel ?? 1);

  const speedMult = mission
    ? mission.speedMultiplier
    : daily
      ? daily.speedMultiplier
      : isBlitz
        ? 1.12
        : 1;

  const sweetScale =
    (mission ? mission.sweetSpotScale : daily ? daily.sweetSpotScale : isBlitz ? 1.06 : 1) *
    (bonuses ? bonuses.sweetArcMultiplier : 1) *
    (1 + pilotBonuses.sweetArcBonus);

  const hazardMult = mission ? mission.hazardScale : isBlitz ? 0.65 : 1;
  const hazardStartAlt = mission ? mission.earlyHazardAltitude : 95;
  const baseHazard =
    safeAlt < hazardStartAlt
      ? 0
      : Math.min(0.72, 0.18 + t * 0.44 + overdrive * 0.14);

  const missionFuseScale = mission ? mission.fuseScale : 1;
  const missionAbyssMult = mission ? mission.abyssMultiplier : 1;
  const missionHazardPace = mission && mission.hazardScale > 1 ? 1 + (mission.hazardScale - 1) * 0.22 : 1;

  const pace = computeAltitudePace(safeAlt);

  return {
    anchorSpacingMin: 156 + t * 34 + overdrive * 12,
    anchorSpacingMax: 194 + t * 44 + overdrive * 16,
    angularSpeed: (2.5 + t * 1.95 + overdrive * 0.85) * speedMult,
    sweetArcWidth: Math.min(
      1.68,
      Math.max(0.46, (1.18 - t * 0.52 - overdrive * 0.12) * sweetScale)
    ),
    collapseDuration:
      Math.max(1.05, (2.82 - t * 1.32 - overdrive * 0.28) * missionFuseScale) +
      (bonuses ? bonuses.collapseBonusSeconds : 0),
    hazardChance: Math.min(0.78, baseHazard * hazardMult),
    pulseChance:
      safeAlt < (mission ? Math.min(50, Math.max(25, mission.earlyHazardAltitude)) : 50)
        ? 0
        : mission
          ? Math.min(0.48, mission.pulseWeight + t * 0.12)
          : daily?.modifierId === 'gravity-pulse'
            ? 0.44
            : Math.min(0.36, 0.13 + t * 0.21 + overdrive * 0.04),
    drifterChance:
      safeAlt < (mission ? Math.min(65, Math.max(25, mission.earlyHazardAltitude)) : 65)
        ? 0
        : mission
          ? mission.drifterWeight
          : daily
            ? daily.drifterWeight
            : Math.min(0.38, 0.15 + t * 0.22 + overdrive * 0.04),
    warpChance:
      safeAlt < 40
        ? mission?.warpChance ?? 0.08
        : mission
          ? mission.warpChance
          : isBlitz
            ? 0.22
            : Math.min(0.22, 0.08 + t * 0.13),
    // 4 additional high-altitude pressure knobs (also escalated in late Campaign Missions):
    abyssRiseSpeed: (26 + t * 104 + overdrive * 44) * missionAbyssMult,
    pulseFlipInterval: Math.max(0.58, (1.32 - t * 0.52 - overdrive * 0.14) / Math.max(0.95, speedMult)),
    drifterSpeedScale: (1 + t * 0.72 + overdrive * 0.28) * Math.max(0.95, speedMult),
    hazardCycleTime: Math.max(1.38, (2.75 - t * 0.98 - overdrive * 0.24) / missionHazardPace),
    hazardDriftChance: Math.min(
      0.92,
      (0.34 + t * 0.48 + overdrive * 0.1) * (mission && mission.hazardScale > 1 ? 1.12 : 1)
    ),
    zoneIndex: zone.index,
    zoneScoreMultiplier:
      zone.scoreMultiplier + (overdrive > 0 ? Math.round(overdrive * 6) * 0.1 : 0),
    mapSpeedMultiplier: pace.mapSpeedMultiplier,
    gravityScale: pace.gravityScale,
  };
}

export function getHazardPhaseState(
  hazard: HazardOrb,
  elapsedTime: number
): { state: 'dormant' | 'telegraph' | 'active'; radius: number; intensity: number } {
  const cycle = ((elapsedTime + hazard.phase) % hazard.cycleTime) / hazard.cycleTime;
  if (cycle < 0.45) {
    return { state: 'dormant', radius: hazard.radius * 0.72, intensity: 0.2 };
  }
  if (cycle < 0.68) {
    const p = (cycle - 0.45) / 0.23;
    return {
      state: 'telegraph',
      radius: hazard.radius * (0.72 + p * 0.25),
      intensity: 0.45 + p * 0.55,
    };
  }
  const p = (cycle - 0.68) / 0.32;
  const ease = Math.sin(p * Math.PI);
  return {
    state: 'active',
    radius: hazard.radius + (hazard.activeRadius - hazard.radius) * Math.max(0.55, ease),
    intensity: 1,
  };
}

export interface WorldGeneratorState {
  rng: () => number;
  nextId: number;
  highestY: number;
  lastAnchorX: number;
  anchorCount: number;
  mode: GameMode;
  daily?: DailyChallengeConfig;
  mission?: CampaignMission;
  upgradeBonuses?: EffectiveUpgradeBonuses;
  pilotLevel?: number;
}

export function createWorldGenerator(
  seed: number,
  daily?: DailyChallengeConfig,
  mission?: CampaignMission,
  mode: GameMode = daily ? 'daily' : mission ? 'mission' : 'endless',
  upgradeBonuses?: EffectiveUpgradeBonuses,
  pilotLevel = 1
): WorldGeneratorState {
  return {
    rng: createMulberry32(seed),
    nextId: 1,
    highestY: 0,
    lastAnchorX: 0,
    anchorCount: 0,
    mode,
    daily,
    mission,
    upgradeBonuses,
    pilotLevel,
  };
}

export function createStartAnchor(sweetArcMultiplier = 1): AnchorNode {
  const spinDir: 1 | -1 = 1;
  return {
    id: 0,
    type: 'start',
    x: 0,
    baseX: 0,
    y: 0,
    radius: 17,
    orbitRadius: 64,
    sweetAngle: orbitAngleForLaunchDirection(-Math.PI / 2, spinDir),
    sweetArcWidth: Math.min(1.75, 1.35 * sweetArcMultiplier),
    angularSpeed: 2.35,
    spinDir,
    driftRange: 0,
    driftSpeed: 0,
    driftPhase: 0,
    collapseDuration: 0,
    collapseRemaining: 0,
    visited: true,
    expired: false,
    pulseTimer: 0,
    hitFlash: 0,
  };
}

export function generateNextChunk(
  gen: WorldGeneratorState
): {
  anchor: AnchorNode;
  shards: ShardPickup[];
  prismGate: PrismGate | null;
  hazard: HazardOrb | null;
} {
  gen.anchorCount += 1;
  const altitude = Math.max(0, Math.round(-gen.highestY / 10));
  const diff = getDifficultyAtAltitude(altitude, {
    daily: gen.daily,
    mission: gen.mission,
    mode: gen.mode,
    upgradeBonuses: gen.upgradeBonuses,
    pilotLevel: gen.pilotLevel,
  });

  const spacing =
    diff.anchorSpacingMin + gen.rng() * (diff.anchorSpacingMax - diff.anchorSpacingMin);
  const nextY = gen.highestY - spacing;

  const preferredSign = gen.lastAnchorX >= 0 ? -1 : 1;
  const lateralMag = 48 + gen.rng() * 88;
  const rawX =
    gen.anchorCount === 1
      ? 24 * (gen.rng() > 0.5 ? 1 : -1)
      : preferredSign * lateralMag;
  const nextX = Math.max(-135, Math.min(135, rawX));

  let type: AnchorType = 'classic';
  const roll = gen.rng();
  if (roll < diff.warpChance && gen.anchorCount >= 2) {
    type = 'warp';
  } else if (roll < diff.warpChance + diff.drifterChance) {
    type = 'drifter';
  } else if (roll < diff.warpChance + diff.drifterChance + diff.pulseChance) {
    type = 'pulse';
  }

  const spinDir: 1 | -1 = gen.anchorCount % 2 === 0 ? -1 : 1;
  const targetDirX = -nextX * 0.45;
  const targetDirY = -180;
  const desiredLaunchAngle = Math.atan2(targetDirY, targetDirX);

  const anchor: AnchorNode = {
    id: gen.nextId++,
    type,
    x: nextX,
    baseX: nextX,
    y: nextY,
    radius: type === 'pulse' || type === 'warp' ? 16 : 15,
    orbitRadius: type === 'pulse' ? 62 : 58 + gen.rng() * 8,
    sweetAngle: orbitAngleForLaunchDirection(desiredLaunchAngle, spinDir),
    sweetArcWidth: diff.sweetArcWidth,
    angularSpeed: diff.angularSpeed * (type === 'pulse' ? 1.05 : type === 'warp' ? 1.08 : 1),
    spinDir,
    driftRange:
      type === 'drifter'
        ? Math.min(92, (46 + gen.rng() * 34) * (0.9 + diff.drifterSpeedScale * 0.14))
        : 0,
    driftSpeed: type === 'drifter' ? (1.3 + gen.rng() * 0.65) * diff.drifterSpeedScale : 0,
    driftPhase: gen.rng() * Math.PI * 2,
    collapseDuration: diff.collapseDuration,
    collapseRemaining: diff.collapseDuration,
    visited: false,
    expired: false,
    pulseTimer: 0,
    hitFlash: 0,
  };

  const shards: ShardPickup[] = [];
  const midX = (gen.lastAnchorX + nextX) / 2;
  const midY = (gen.highestY + nextY) / 2;

  const spawnShield = gen.anchorCount > 0 && gen.anchorCount % 14 === 0;
  const spawnCrown = !spawnShield && gen.anchorCount >= 4 && gen.anchorCount % 7 === 0;

  if (spawnShield) {
    shards.push({
      id: gen.nextId++,
      x: Math.max(-155, Math.min(155, midX)),
      y: midY,
      value: 5,
      collected: false,
      isShield: true,
      bobPhase: gen.rng() * Math.PI * 2,
    });
  } else if (spawnCrown) {
    shards.push({
      id: gen.nextId++,
      x: Math.max(-160, Math.min(160, midX + (gen.rng() > 0.5 ? 42 : -42))),
      y: midY - 8,
      value: 8,
      collected: false,
      isShield: false,
      isCrown: true,
      bobPhase: gen.rng() * Math.PI * 2,
    });
  } else if (gen.rng() < 0.8) {
    const safeShardY = gen.anchorCount === 1 ? Math.min(midY, -106) : midY;
    const altitudeShardBonus = diff.zoneIndex >= 4 ? 2 : diff.zoneIndex >= 2 ? 1 : 0;
    shards.push({
      id: gen.nextId++,
      x: Math.max(-165, Math.min(165, midX + (gen.rng() - 0.5) * 34)),
      y: safeShardY,
      value: 3 + altitudeShardBonus,
      collected: false,
      isShield: false,
      bobPhase: gen.rng() * Math.PI * 2,
    });
  }

  const prismFreq = gen.mission
    ? gen.mission.prismFrequency
    : gen.daily
      ? gen.daily.prismFrequency
      : gen.mode === 'blitz'
        ? 0.65
        : 0.34;
  let prismGate: PrismGate | null = null;
  if (gen.anchorCount >= 2 && gen.anchorCount % 3 === 0 && gen.rng() < prismFreq + 0.35) {
    prismGate = {
      id: gen.nextId++,
      x: Math.max(-120, Math.min(120, midX)),
      y: midY - 12,
      width: 80,
      passed: false,
      flash: 0,
    };
  }

  let hazard: HazardOrb | null = null;
  if (gen.rng() < diff.hazardChance && !prismGate && gen.anchorCount >= 4) {
    // Always place hazards away from the direct launch line & at least 90px clear of anchor orbits
    const hazardSide = midX >= 0 ? -1 : 1;
    const hx = Math.max(-168, Math.min(168, hazardSide * (92 + gen.rng() * 68)));
    const hy = midY + (gen.rng() - 0.5) * 24;
    const distPrev = Math.hypot(hx - gen.lastAnchorX, hy - gen.highestY);
    const distNext = Math.hypot(hx - nextX, hy - nextY);
    if (distPrev >= 92 && distNext >= 92) {
      hazard = {
        id: gen.nextId++,
        x: hx,
        baseX: hx,
        y: hy,
        radius: 14,
        activeRadius: 22 + Math.min(4, diff.zoneIndex),
        cycleTime: Math.max(1.45, diff.hazardCycleTime + (gen.rng() - 0.35) * 0.5),
        phase: gen.rng() * 2.5,
        driftRange: gen.rng() < diff.hazardDriftChance ? 22 + diff.zoneIndex * 4 : 0,
        driftSpeed: (1.15 + gen.rng() * 0.55) * diff.drifterSpeedScale,
        hitFlash: 0,
      };
    }
  }

  gen.highestY = nextY;
  gen.lastAnchorX = nextX;

  return { anchor, shards, prismGate, hazard };
}

export function canClaimDailyChest(profile: PlayerProfile, todayKey: string = getLocalDateKey()): boolean {
  return profile.lastChestClaimDate !== todayKey;
}

export function claimDailyChest(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): { profile: PlayerProfile; rewardShards: number; claimed: boolean } {
  if (!canClaimDailyChest(profile, todayKey)) {
    return { profile, rewardShards: 0, claimed: false };
  }
  const streakBonus = Math.min(120, profile.streakCount * 15);
  const rewardShards = 60 + streakBonus;
  return {
    claimed: true,
    rewardShards,
    profile: {
      ...profile,
      shards: profile.shards + rewardShards,
      xp: profile.xp + 40,
      lastChestClaimDate: todayKey,
    },
  };
}

export function getDailyQuestProgressValue(
  profile: PlayerProfile,
  quest: DailyQuest,
  todayKey: string = getLocalDateKey()
): number {
  const day = normalizeDailyQuestDayState(profile.dailyQuestProgress[todayKey]);
  return Math.min(quest.target, day[quest.metric] ?? 0);
}

export function isDailyQuestReady(
  profile: PlayerProfile,
  quest: DailyQuest,
  todayKey: string = getLocalDateKey()
): boolean {
  const day = normalizeDailyQuestDayState(profile.dailyQuestProgress[todayKey]);
  if (day.claimedIds.includes(quest.id)) return false;
  return (day[quest.metric] ?? 0) >= quest.target;
}

function withAddedSeasonPoints(
  profile: PlayerProfile,
  pointsToAdd: number,
  dateKey: string
): Record<string, SeasonOdysseyState> {
  if (pointsToAdd <= 0) return profile.seasonOdyssey;
  const seasonKey = getSeasonKey(dateKey);
  const prev = normalizeSeasonOdysseyState(profile.seasonOdyssey[seasonKey]);
  return {
    ...profile.seasonOdyssey,
    [seasonKey]: {
      ...prev,
      points: prev.points + Math.round(pointsToAdd),
    },
  };
}

export function claimDailyQuest(
  profile: PlayerProfile,
  questId: string,
  todayKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean } {
  const pilotLevel = getRankFromXp(profile.xp).level;
  const quests = getDailyQuests(todayKey, pilotLevel);
  const quest = quests.find((q) => q.id === questId);
  if (!quest || !isDailyQuestReady(profile, quest, todayKey)) {
    return { profile, claimed: false };
  }
  const day = normalizeDailyQuestDayState(profile.dailyQuestProgress[todayKey]);
  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + quest.rewardXp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;
  const gained = quest.rewardShards + rankBonusShards;

  return {
    claimed: true,
    profile: {
      ...profile,
      shards: profile.shards + gained,
      totalShardsEarned: profile.totalShardsEarned + gained,
      xp: nextXp,
      seasonOdyssey: withAddedSeasonPoints(profile, 120, todayKey),
      dailyQuestProgress: {
        ...profile.dailyQuestProgress,
        [todayKey]: {
          ...day,
          claimedIds: [...day.claimedIds, quest.id],
        },
      },
    },
  };
}

export function canClaimDailyMasteryBonus(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): boolean {
  const day = normalizeDailyQuestDayState(profile.dailyQuestProgress[todayKey]);
  if (day.masteryBonusClaimed) return false;
  const pilotLevel = getRankFromXp(profile.xp).level;
  const quests = getDailyQuests(todayKey, pilotLevel);
  return quests.every((q) => day.claimedIds.includes(q.id));
}

export function claimDailyMasteryBonus(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean } {
  if (!canClaimDailyMasteryBonus(profile, todayKey)) {
    return { profile, claimed: false };
  }
  const day = normalizeDailyQuestDayState(profile.dailyQuestProgress[todayKey]);
  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + DAILY_QUEST_MASTERY_BONUS.xp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;
  const gained = DAILY_QUEST_MASTERY_BONUS.shards + rankBonusShards;

  return {
    claimed: true,
    profile: {
      ...profile,
      shards: profile.shards + gained,
      totalShardsEarned: profile.totalShardsEarned + gained,
      xp: nextXp,
      seasonOdyssey: withAddedSeasonPoints(profile, 220, todayKey),
      perks: {
        ...profile.perks,
        shieldReady: true,
      },
      dailyQuestProgress: {
        ...profile.dailyQuestProgress,
        [todayKey]: {
          ...day,
          masteryBonusClaimed: true,
        },
      },
    },
  };
}

export function getWeeklyContractProgressValue(
  profile: PlayerProfile,
  contract: WeeklyContract,
  todayKey: string = getLocalDateKey()
): number {
  const weekKey = getIsoWeekKey(todayKey);
  const week = normalizeWeeklyProgressState(profile.weeklyProgress[weekKey]);
  let raw = 0;
  switch (contract.metric) {
    case 'activeDays':
      raw = week.activeDates.length;
      break;
    case 'dailyChallenges':
      raw = week.dailyChallengeDates.length;
      break;
    default:
      raw = week[contract.metric] ?? 0;
      break;
  }
  return Math.min(contract.target, raw);
}

export function isWeeklyContractReady(
  profile: PlayerProfile,
  contract: WeeklyContract,
  todayKey: string = getLocalDateKey()
): boolean {
  const weekKey = getIsoWeekKey(todayKey);
  const week = normalizeWeeklyProgressState(profile.weeklyProgress[weekKey]);
  if (week.claimedIds.includes(contract.id)) return false;
  return getWeeklyContractProgressValue(profile, contract, todayKey) >= contract.target;
}

export function claimWeeklyContract(
  profile: PlayerProfile,
  contractId: string,
  todayKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean } {
  const pilotLevel = getRankFromXp(profile.xp).level;
  const contracts = getWeeklyContracts(todayKey, pilotLevel);
  const contract = contracts.find((c) => c.id === contractId);
  if (!contract || !isWeeklyContractReady(profile, contract, todayKey)) {
    return { profile, claimed: false };
  }
  const weekKey = getIsoWeekKey(todayKey);
  const week = normalizeWeeklyProgressState(profile.weeklyProgress[weekKey]);
  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + contract.rewardXp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;
  const gained = contract.rewardShards + rankBonusShards;

  return {
    claimed: true,
    profile: {
      ...profile,
      shards: profile.shards + gained,
      totalShardsEarned: profile.totalShardsEarned + gained,
      xp: nextXp,
      seasonOdyssey: withAddedSeasonPoints(profile, contract.rewardSeasonPoints, todayKey),
      weeklyProgress: {
        ...profile.weeklyProgress,
        [weekKey]: {
          ...week,
          claimedIds: [...week.claimedIds, contract.id],
        },
      },
    },
  };
}

export function canClaimWeeklyGrandCrate(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): boolean {
  const weekKey = getIsoWeekKey(todayKey);
  const week = normalizeWeeklyProgressState(profile.weeklyProgress[weekKey]);
  if (week.grandCrateClaimed) return false;
  const pilotLevel = getRankFromXp(profile.xp).level;
  const contracts = getWeeklyContracts(todayKey, pilotLevel);
  return contracts.every((c) => week.claimedIds.includes(c.id));
}

export function claimWeeklyGrandCrate(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean } {
  if (!canClaimWeeklyGrandCrate(profile, todayKey)) {
    return { profile, claimed: false };
  }
  const weekKey = getIsoWeekKey(todayKey);
  const week = normalizeWeeklyProgressState(profile.weeklyProgress[weekKey]);
  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + WEEKLY_GRAND_CRATE.xp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;
  const gained = WEEKLY_GRAND_CRATE.shards + rankBonusShards;

  return {
    claimed: true,
    profile: {
      ...profile,
      shards: profile.shards + gained,
      totalShardsEarned: profile.totalShardsEarned + gained,
      xp: nextXp,
      seasonOdyssey: withAddedSeasonPoints(profile, WEEKLY_GRAND_CRATE.seasonPoints, todayKey),
      perks: {
        ...profile.perks,
        shieldReady: true,
        doubleShardsRuns: Math.min(9, profile.perks.doubleShardsRuns + WEEKLY_GRAND_CRATE.doubleShardsRuns),
      },
      weeklyProgress: {
        ...profile.weeklyProgress,
        [weekKey]: {
          ...week,
          grandCrateClaimed: true,
        },
      },
    },
  };
}

export function isSeasonTierClaimable(
  profile: PlayerProfile,
  tierNumber: number,
  todayKey: string = getLocalDateKey()
): boolean {
  const tierDef = SEASON_ODYSSEY_TIERS.find((t) => t.tier === tierNumber);
  if (!tierDef) return false;
  const seasonKey = getSeasonKey(todayKey);
  const state = normalizeSeasonOdysseyState(profile.seasonOdyssey[seasonKey]);
  if (state.claimedTiers.includes(tierNumber)) return false;
  return state.points >= tierDef.requiredPoints;
}

export function claimSeasonOdysseyTier(
  profile: PlayerProfile,
  tierNumber: number,
  todayKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean } {
  const tierDef = SEASON_ODYSSEY_TIERS.find((t) => t.tier === tierNumber);
  if (!tierDef || !isSeasonTierClaimable(profile, tierNumber, todayKey)) {
    return { profile, claimed: false };
  }
  const seasonKey = getSeasonKey(todayKey);
  const state = normalizeSeasonOdysseyState(profile.seasonOdyssey[seasonKey]);
  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + tierDef.rewardXp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;
  const gained = tierDef.rewardShards + rankBonusShards;

  const nextPerks: ActivePerks = { ...profile.perks };
  if (tierDef.rewardPerk === 'shield' || tierDef.rewardPerk === 'both') {
    nextPerks.shieldReady = true;
  }
  if (tierDef.rewardPerk === 'doubleShards' || tierDef.rewardPerk === 'both') {
    nextPerks.doubleShardsRuns = Math.min(9, nextPerks.doubleShardsRuns + 3);
  }

  return {
    claimed: true,
    profile: {
      ...profile,
      shards: profile.shards + gained,
      totalShardsEarned: profile.totalShardsEarned + gained,
      xp: nextXp,
      perks: nextPerks,
      seasonOdyssey: {
        ...profile.seasonOdyssey,
        [seasonKey]: {
          ...state,
          claimedTiers: [...state.claimedTiers, tierNumber].sort((a, b) => a - b),
        },
      },
    },
  };
}

export function isStarChestReady(
  profile: PlayerProfile,
  chest: ConstellationStarChest
): boolean {
  if (profile.claimedStarChests.includes(chest.id)) return false;
  return getTotalMissionStars(profile) >= chest.starsRequired;
}

export function claimStarChest(
  profile: PlayerProfile,
  chestId: string,
  todayKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean } {
  const chest = CONSTELLATION_STAR_CHESTS.find((c) => c.id === chestId);
  if (!chest || !isStarChestReady(profile, chest)) {
    return { profile, claimed: false };
  }
  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + chest.rewardXp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;
  const gained = chest.rewardShards + rankBonusShards;

  const nextPerks: ActivePerks = { ...profile.perks };
  if (chest.rewardPerk === 'shield' || chest.rewardPerk === 'both') {
    nextPerks.shieldReady = true;
  }
  if (chest.rewardPerk === 'doubleShards' || chest.rewardPerk === 'both') {
    nextPerks.doubleShardsRuns = Math.min(9, nextPerks.doubleShardsRuns + 3);
  }

  return {
    claimed: true,
    profile: {
      ...profile,
      shards: profile.shards + gained,
      totalShardsEarned: profile.totalShardsEarned + gained,
      xp: nextXp,
      perks: nextPerks,
      claimedStarChests: [...profile.claimedStarChests, chest.id],
      seasonOdyssey: withAddedSeasonPoints(profile, 280, todayKey),
    },
  };
}

export function isMilestoneReady(profile: PlayerProfile, milestone: MilestoneReward): boolean {
  if (profile.claimedMilestones.includes(milestone.id)) return false;
  return getMilestoneProgress(profile, milestone) >= milestone.target;
}

export function getMilestoneProgress(profile: PlayerProfile, milestone: MilestoneReward): number {
  switch (milestone.metric) {
    case 'perfectSnaps':
      return Math.min(milestone.target, profile.totalPerfectSnaps);
    case 'runsPlayed':
      return Math.min(milestone.target, profile.totalRunsPlayed);
    case 'bestScore':
      return Math.min(milestone.target, profile.bestEndlessScore);
    case 'dailyCompleted':
      return Math.min(milestone.target, profile.completedDailyDates.length);
    case 'missionsCleared':
      return Math.min(milestone.target, Object.keys(profile.missionStars).length);
    case 'bestAltitude':
      return Math.min(milestone.target, profile.bestAltitude);
    case 'totalAltitude':
      return Math.min(milestone.target, profile.totalAltitudeClimbed);
  }
}

export function claimMilestoneReward(
  profile: PlayerProfile,
  milestoneId: string
): { profile: PlayerProfile; claimed: boolean } {
  const milestone = MILESTONE_REWARDS.find((m) => m.id === milestoneId);
  if (!milestone || !isMilestoneReady(profile, milestone)) {
    return { profile, claimed: false };
  }
  const nextPerks: ActivePerks = { ...profile.perks };
  if (milestone.rewardPerk === 'shield') {
    nextPerks.shieldReady = true;
  } else if (milestone.rewardPerk === 'doubleShards') {
    nextPerks.doubleShardsRuns += 3;
  }

  return {
    claimed: true,
    profile: {
      ...profile,
      shards: profile.shards + milestone.rewardShards,
      xp: profile.xp + 90,
      claimedMilestones: [...profile.claimedMilestones, milestone.id],
      perks: nextPerks,
    },
  };
}

export function purchaseUpgrade(
  profile: PlayerProfile,
  upgradeId: UpgradeId
): { profile: PlayerProfile; status: 'upgraded' | 'maxed' | 'insufficient_shards' | 'not_found' } {
  const def = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
  if (!def) return { profile, status: 'not_found' };

  const currentLevel = profile.upgrades[upgradeId] ?? 0;
  if (currentLevel >= def.maxLevel) {
    return { profile, status: 'maxed' };
  }

  const cost = def.costs[currentLevel];
  if (profile.shards < cost) {
    return { profile, status: 'insufficient_shards' };
  }

  return {
    status: 'upgraded',
    profile: {
      ...profile,
      shards: profile.shards - cost,
      upgrades: {
        ...profile.upgrades,
        [upgradeId]: currentLevel + 1,
      },
    },
  };
}

export function unlockOrEquipSkin(
  profile: PlayerProfile,
  skinId: string
): { profile: PlayerProfile; status: 'equipped' | 'unlocked' | 'insufficient_shards' | 'not_found' } {
  const skin = GAME_SKINS.find((s) => s.id === skinId);
  if (!skin) return { profile, status: 'not_found' };

  const alreadyUnlocked = profile.unlockedSkins.includes(skinId);
  if (alreadyUnlocked) {
    return {
      status: 'equipped',
      profile: {
        ...profile,
        equippedSkinId: skinId,
        perks: { ...profile.perks, trialSkinId: null },
      },
    };
  }

  const hasDailyGold = Object.values(profile.dailyBestScores).some((d) => d.stars === 3);
  const campaignCleared = Object.keys(profile.missionStars).length >= CAMPAIGN_MISSIONS.length;
  const pilotLevel = getRankFromXp(profile.xp).level;
  const qualifiesFree =
    (skin.streakRequirement !== undefined && profile.streakCount >= skin.streakRequirement) ||
    (skin.dailyGoldRequirement === true && hasDailyGold) ||
    (skin.campaignCompleteRequirement === true && campaignCleared) ||
    (skin.rankRequirement !== undefined && pilotLevel >= skin.rankRequirement);

  if (qualifiesFree) {
    return {
      status: 'unlocked',
      profile: {
        ...profile,
        unlockedSkins: [...profile.unlockedSkins, skinId],
        equippedSkinId: skinId,
        perks: { ...profile.perks, trialSkinId: null },
      },
    };
  }

  if (profile.shards < skin.cost) {
    return { profile, status: 'insufficient_shards' };
  }

  return {
    status: 'unlocked',
    profile: {
      ...profile,
      shards: profile.shards - skin.cost,
      unlockedSkins: [...profile.unlockedSkins, skinId],
      equippedSkinId: skinId,
      perks: { ...profile.perks, trialSkinId: null },
    },
  };
}

export function unlockOrEquipTrail(
  profile: PlayerProfile,
  trailId: TrailStyleId
): { profile: PlayerProfile; status: 'equipped' | 'unlocked' | 'insufficient_shards' | 'not_found' } {
  const trail = TRAIL_STYLES.find((t) => t.id === trailId);
  if (!trail) return { profile, status: 'not_found' };

  if (profile.unlockedTrails.includes(trailId)) {
    return {
      status: 'equipped',
      profile: {
        ...profile,
        equippedTrailId: trailId,
      },
    };
  }

  if (profile.shards < trail.cost) {
    return { profile, status: 'insufficient_shards' };
  }

  return {
    status: 'unlocked',
    profile: {
      ...profile,
      shards: profile.shards - trail.cost,
      unlockedTrails: [...profile.unlockedTrails, trailId],
      equippedTrailId: trailId,
    },
  };
}

export function unlockOrEquipBackground(
  profile: PlayerProfile,
  bgId: BackgroundWorldId
): { profile: PlayerProfile; status: 'equipped' | 'unlocked' | 'insufficient_shards' | 'not_found' } {
  const bg = BACKGROUND_WORLDS.find((b) => b.id === bgId);
  if (!bg) return { profile, status: 'not_found' };

  if (profile.unlockedBackgrounds.includes(bgId)) {
    return {
      status: 'equipped',
      profile: {
        ...profile,
        equippedBackgroundId: bgId,
      },
    };
  }

  if (profile.shards < bg.cost) {
    return { profile, status: 'insufficient_shards' };
  }

  return {
    status: 'unlocked',
    profile: {
      ...profile,
      shards: profile.shards - bg.cost,
      unlockedBackgrounds: [...profile.unlockedBackgrounds, bgId],
      equippedBackgroundId: bgId,
    },
  };
}

export interface BundlePricing {
  originalCost: number;
  remainingOriginalCost: number;
  bundleCost: number;
  savings: number;
  savingsPct: number;
  ownedCount: number;
  totalCount: 3;
  allOwned: boolean;
  ownsSkin: boolean;
  ownsTrail: boolean;
  ownsWorld: boolean;
}

export function getBundlePricing(
  profile: PlayerProfile,
  bundle: CosmeticBundle
): BundlePricing {
  const skin = getSkinById(bundle.skinId);
  const trail = getTrailStyleById(bundle.trailId);
  const world = getBackgroundWorldById(bundle.worldId);

  const ownsSkin = profile.unlockedSkins.includes(bundle.skinId);
  const ownsTrail = profile.unlockedTrails.includes(bundle.trailId);
  const ownsWorld = profile.unlockedBackgrounds.includes(bundle.worldId);

  const ownedCount = (ownsSkin ? 1 : 0) + (ownsTrail ? 1 : 0) + (ownsWorld ? 1 : 0);
  const originalCost = skin.cost + trail.cost + world.cost;
  const remainingOriginalCost =
    (ownsSkin ? 0 : skin.cost) + (ownsTrail ? 0 : trail.cost) + (ownsWorld ? 0 : world.cost);

  if (ownedCount === 3 || remainingOriginalCost === 0) {
    return {
      originalCost,
      remainingOriginalCost: 0,
      bundleCost: 0,
      savings: 0,
      savingsPct: Math.round(bundle.discountRate * 100),
      ownedCount: 3,
      totalCount: 3,
      allOwned: true,
      ownsSkin,
      ownsTrail,
      ownsWorld,
    };
  }

  const bundleCost = Math.max(
    10,
    Math.round((remainingOriginalCost * (1 - bundle.discountRate)) / 10) * 10
  );
  const savings = Math.max(0, remainingOriginalCost - bundleCost);

  return {
    originalCost,
    remainingOriginalCost,
    bundleCost,
    savings,
    savingsPct: Math.round(bundle.discountRate * 100),
    ownedCount,
    totalCount: 3,
    allOwned: false,
    ownsSkin,
    ownsTrail,
    ownsWorld,
  };
}

export function unlockOrEquipBundle(
  profile: PlayerProfile,
  bundleId: string
): {
  profile: PlayerProfile;
  status: 'equipped' | 'unlocked' | 'insufficient_shards' | 'not_found';
} {
  const bundle = getBundleById(bundleId) ?? COSMETIC_BUNDLES.find((b) => b.id === bundleId);
  if (!bundle) return { profile, status: 'not_found' };

  const pricing = getBundlePricing(profile, bundle);
  if (pricing.allOwned) {
    return {
      status: 'equipped',
      profile: {
        ...profile,
        equippedSkinId: bundle.skinId,
        equippedTrailId: bundle.trailId,
        equippedBackgroundId: bundle.worldId,
        perks: { ...profile.perks, trialSkinId: null },
      },
    };
  }

  if (profile.shards < pricing.bundleCost) {
    return { profile, status: 'insufficient_shards' };
  }

  const unlockedSkins = pricing.ownsSkin
    ? profile.unlockedSkins
    : [...profile.unlockedSkins, bundle.skinId];
  const unlockedTrails = pricing.ownsTrail
    ? profile.unlockedTrails
    : [...profile.unlockedTrails, bundle.trailId];
  const unlockedBackgrounds = pricing.ownsWorld
    ? profile.unlockedBackgrounds
    : [...profile.unlockedBackgrounds, bundle.worldId];

  return {
    status: 'unlocked',
    profile: {
      ...profile,
      shards: profile.shards - pricing.bundleCost,
      unlockedSkins,
      equippedSkinId: bundle.skinId,
      unlockedTrails,
      equippedTrailId: bundle.trailId,
      unlockedBackgrounds,
      equippedBackgroundId: bundle.worldId,
      perks: { ...profile.perks, trialSkinId: null },
    },
  };
}

export function claimAtelierWelcomeGrant(
  profile: PlayerProfile
): { profile: PlayerProfile; claimed: boolean; shardsGranted: number } {
  if (profile.claimedAtelierGrant) {
    return { profile, claimed: false, shardsGranted: 0 };
  }
  return {
    claimed: true,
    shardsGranted: ATELIER_WELCOME_GRANT,
    profile: {
      ...profile,
      shards: profile.shards + ATELIER_WELCOME_GRANT,
      totalShardsEarned: profile.totalShardsEarned + ATELIER_WELCOME_GRANT,
      claimedAtelierGrant: true,
    },
  };
}

export function unlockAtelierPass(
  profile: PlayerProfile
): {
  profile: PlayerProfile;
  status: 'unlocked' | 'already_active' | 'insufficient_shards';
} {
  if (profile.atelierPassActive) {
    return { profile, status: 'already_active' };
  }
  if (profile.shards < ATELIER_PASS_COST) {
    return { profile, status: 'insufficient_shards' };
  }

  const alreadyOwnsMidnight = profile.unlockedSkins.includes('midnight-ink');
  const nextSkins = alreadyOwnsMidnight
    ? profile.unlockedSkins
    : [...profile.unlockedSkins, 'midnight-ink'];
  const rebate = alreadyOwnsMidnight ? 200 : 0;

  return {
    status: 'unlocked',
    profile: {
      ...profile,
      shards: profile.shards - ATELIER_PASS_COST + rebate,
      totalShardsEarned: profile.totalShardsEarned + rebate,
      atelierPassActive: true,
      unlockedSkins: nextSkins,
      perks: {
        ...profile.perks,
        shieldReady: true,
        doubleShardsRuns: Math.min(9, profile.perks.doubleShardsRuns + 3),
      },
    },
  };
}

export function canClaimLoginReward(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): boolean {
  return profile.lastLoginClaimDate !== todayKey;
}

export function getNextLoginStreakDay(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): number {
  if (!profile.lastLoginClaimDate) return 1;
  if (profile.lastLoginClaimDate === todayKey) {
    return Math.max(1, Math.min(7, profile.loginStreakDay));
  }
  const yesterday = getPreviousDateKey(todayKey);
  if (profile.lastLoginClaimDate === yesterday) {
    return profile.loginStreakDay >= 7 ? 1 : profile.loginStreakDay + 1;
  }
  return 1;
}

export function claimLoginReward(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean; tier: LoginStreakTier | null } {
  if (!canClaimLoginReward(profile, todayKey)) {
    return { profile, claimed: false, tier: null };
  }
  const nextDay = getNextLoginStreakDay(profile, todayKey);
  const tier = LOGIN_STREAK_REWARDS[nextDay - 1] ?? LOGIN_STREAK_REWARDS[0];

  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + tier.xp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;

  const nextPerks: ActivePerks = { ...profile.perks };
  if (tier.perk === 'shield') {
    nextPerks.shieldReady = true;
  } else if (tier.perk === 'doubleShards') {
    nextPerks.doubleShardsRuns = Math.min(9, nextPerks.doubleShardsRuns + 3);
  }

  const gainedShards = tier.shards + rankBonusShards;
  return {
    claimed: true,
    tier,
    profile: {
      ...profile,
      shards: profile.shards + gainedShards,
      totalShardsEarned: profile.totalShardsEarned + gainedShards,
      xp: nextXp,
      loginStreakDay: nextDay,
      totalLoginDays: (profile.totalLoginDays || 0) + 1,
      lastLoginClaimDate: todayKey,
      seasonOdyssey: withAddedSeasonPoints(profile, 90, todayKey),
      perks: nextPerks,
    },
  };
}

export function getTrophyProgress(profile: PlayerProfile, trophy: MasteryTrophy): number {
  switch (trophy.metric) {
    case 'totalRunsPlayed':
      return Math.min(trophy.target, profile.totalRunsPlayed);
    case 'bestAltitude':
      return Math.min(trophy.target, profile.bestAltitude);
    case 'bestEndlessCombo':
      return Math.min(
        trophy.target,
        Math.max(profile.bestEndlessCombo, profile.bestBlitzCombo)
      );
    case 'totalPerfectSnaps':
      return Math.min(trophy.target, profile.totalPerfectSnaps);
    case 'totalPrismGates':
      return Math.min(trophy.target, profile.totalPrismGates);
    case 'missionsCleared':
      return Math.min(trophy.target, Object.keys(profile.missionStars).length);
    case 'cosmeticsOwned': {
      const totalOwned =
        profile.unlockedSkins.length +
        profile.unlockedTrails.length +
        profile.unlockedBackgrounds.length;
      return Math.min(trophy.target, totalOwned);
    }
    case 'upgradesBought': {
      const totalTiers =
        (profile.upgrades.tetherReach || 0) +
        (profile.upgrades.sweetArc || 0) +
        (profile.upgrades.shardMagnet || 0) +
        (profile.upgrades.fuseStability || 0);
      return Math.min(trophy.target, totalTiers);
    }
    case 'totalAltitudeClimbed':
      return Math.min(trophy.target, profile.totalAltitudeClimbed);
    case 'longestStreak':
      return Math.min(trophy.target, Math.max(profile.longestStreak, profile.streakCount));
    case 'missionStarsTotal':
      return Math.min(trophy.target, getTotalMissionStars(profile));
  }
}

export function isTrophyReady(profile: PlayerProfile, trophy: MasteryTrophy): boolean {
  if (profile.claimedTrophies.includes(trophy.id)) return false;
  return getTrophyProgress(profile, trophy) >= trophy.target;
}

export function claimMasteryTrophy(
  profile: PlayerProfile,
  trophyId: string
): { profile: PlayerProfile; claimed: boolean } {
  const trophy = MASTERY_TROPHIES.find((t) => t.id === trophyId);
  if (!trophy || !isTrophyReady(profile, trophy)) {
    return { profile, claimed: false };
  }
  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + trophy.rewardXp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;
  const gained = trophy.rewardShards + rankBonusShards;

  return {
    claimed: true,
    profile: {
      ...profile,
      shards: profile.shards + gained,
      totalShardsEarned: profile.totalShardsEarned + gained,
      xp: nextXp,
      claimedTrophies: [...profile.claimedTrophies, trophy.id],
    },
  };
}

export interface CollectionSummary {
  skinsOwned: number;
  skinsTotal: number;
  trailsOwned: number;
  trailsTotal: number;
  worldsOwned: number;
  worldsTotal: number;
  missionsCleared: number;
  missionsTotal: number;
  missionStars: number;
  missionStarsTotal: number;
  upgradeTiers: number;
  upgradeTiersTotal: number;
  trophiesClaimed: number;
  trophiesTotal: number;
  overallMasteryPct: number;
}

export function getCollectionSummary(profile: PlayerProfile): CollectionSummary {
  const skinsOwned = profile.unlockedSkins.length;
  const skinsTotal = GAME_SKINS.length;
  const trailsOwned = profile.unlockedTrails.length;
  const trailsTotal = TRAIL_STYLES.length;
  const worldsOwned = profile.unlockedBackgrounds.length;
  const worldsTotal = BACKGROUND_WORLDS.length;
  const missionsCleared = Object.keys(profile.missionStars).length;
  const missionsTotal = CAMPAIGN_MISSIONS.length;
  const missionStars = Object.values(profile.missionStars).reduce((acc, v) => acc + v, 0);
  const missionStarsTotal = missionsTotal * 3;
  const upgradeTiers =
    (profile.upgrades.tetherReach || 0) +
    (profile.upgrades.sweetArc || 0) +
    (profile.upgrades.shardMagnet || 0) +
    (profile.upgrades.fuseStability || 0);
  const upgradeTiersTotal = UPGRADE_CATALOG.reduce((acc, u) => acc + u.maxLevel, 0);
  const trophiesClaimed = profile.claimedTrophies.length;
  const trophiesTotal = MASTERY_TROPHIES.length;

  const earned =
    skinsOwned + trailsOwned + worldsOwned + missionsCleared + upgradeTiers + trophiesClaimed;
  const total =
    skinsTotal + trailsTotal + worldsTotal + missionsTotal + upgradeTiersTotal + trophiesTotal;

  return {
    skinsOwned,
    skinsTotal,
    trailsOwned,
    trailsTotal,
    worldsOwned,
    worldsTotal,
    missionsCleared,
    missionsTotal,
    missionStars,
    missionStarsTotal,
    upgradeTiers,
    upgradeTiersTotal,
    trophiesClaimed,
    trophiesTotal,
    overallMasteryPct: Math.min(100, Math.round((earned / Math.max(1, total)) * 100)),
  };
}

export interface NextUnlockNudge {
  title: string;
  category: 'Theme' | 'Trail' | 'World' | 'Upgrade';
  cost: number;
  shardsNeeded: number;
  progressPct: number;
}

export function getNextUnlockNudge(profile: PlayerProfile): NextUnlockNudge | null {
  const candidates: Array<{ title: string; category: NextUnlockNudge['category']; cost: number }> = [];

  for (const skin of GAME_SKINS) {
    if (!profile.unlockedSkins.includes(skin.id) && skin.cost > 0) {
      candidates.push({ title: skin.name, category: 'Theme', cost: skin.cost });
    }
  }
  for (const trail of TRAIL_STYLES) {
    if (!profile.unlockedTrails.includes(trail.id) && trail.cost > 0) {
      candidates.push({ title: trail.name, category: 'Trail', cost: trail.cost });
    }
  }
  for (const bg of BACKGROUND_WORLDS) {
    if (!profile.unlockedBackgrounds.includes(bg.id) && bg.cost > 0) {
      candidates.push({ title: bg.name, category: 'World', cost: bg.cost });
    }
  }
  for (const up of UPGRADE_CATALOG) {
    const lvl = profile.upgrades[up.id] ?? 0;
    if (lvl < up.maxLevel) {
      candidates.push({ title: `${up.name} Lv.${lvl + 1}`, category: 'Upgrade', cost: up.costs[lvl] });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.cost - b.cost);
  const next = candidates[0];
  const shardsNeeded = Math.max(0, next.cost - profile.shards);
  const progressPct = Math.min(100, Math.round((profile.shards / Math.max(1, next.cost)) * 100));
  return {
    title: next.title,
    category: next.category,
    cost: next.cost,
    shardsNeeded,
    progressPct,
  };
}

export function activateSkinTrial(profile: PlayerProfile, skinId: string): PlayerProfile {
  const skin = GAME_SKINS.find((s) => s.id === skinId);
  if (!skin || profile.unlockedSkins.includes(skinId)) return profile;
  return {
    ...profile,
    perks: {
      ...profile.perks,
      trialSkinId: skinId,
    },
  };
}

export function activateFreePerk(
  profile: PlayerProfile,
  perk: 'shield' | 'doubleShards'
): PlayerProfile {
  if (perk === 'shield') {
    return {
      ...profile,
      perks: {
        ...profile.perks,
        shieldReady: true,
      },
    };
  }
  return {
    ...profile,
    perks: {
      ...profile.perks,
      doubleShardsRuns: Math.min(9, profile.perks.doubleShardsRuns + 2),
    },
  };
}

export function applyRunToProfile(
  profile: PlayerProfile,
  summary: RunSummary,
  todayKey: string = getLocalDateKey()
): PlayerProfile {
  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + summary.xpEarned;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;

  let extraMissionShards = 0;
  let highestUnlockedMission = profile.highestUnlockedMission;
  const missionStars = { ...profile.missionStars };

  if (
    summary.mode === 'mission' &&
    summary.missionIndex !== undefined &&
    summary.missionCleared &&
    summary.missionStars
  ) {
    const prevStars: number = missionStars[summary.missionIndex] ?? 0;
    if (prevStars === 0) {
      const m = CAMPAIGN_MISSIONS[summary.missionIndex];
      if (m) extraMissionShards = m.rewardShards;
    }
    missionStars[summary.missionIndex] = Math.max(prevStars, summary.missionStars) as 1 | 2 | 3;
    highestUnlockedMission = Math.min(
      CAMPAIGN_MISSIONS.length - 1,
      Math.max(highestUnlockedMission, summary.missionIndex + 1)
    );
  }

  const pilotBonuses = getPilotMasteryBonuses(prevRank);
  const pilotShardBonus =
    pilotBonuses.shardYieldMultiplier > 1
      ? Math.round(summary.shardsEarned * (pilotBonuses.shardYieldMultiplier - 1))
      : 0;
  const passShardBonus = profile.atelierPassActive
    ? Math.round(summary.shardsEarned * 0.25)
    : 0;
  const totalGainedShards =
    summary.shardsEarned + pilotShardBonus + passShardBonus + extraMissionShards + rankBonusShards;
  const nextShards = profile.shards + totalGainedShards;
  const nextRuns = profile.totalRunsPlayed + 1;
  const nextPerfect = profile.totalPerfectSnaps + summary.perfectSnaps;
  const nextTotalSnaps = profile.totalSnaps + summary.totalSnaps;
  const nextPrismGates = profile.totalPrismGates + summary.prismGatesPassed;
  const nextBestAltitude = Math.max(profile.bestAltitude, summary.altitude);
  const nextTotalAltitude = profile.totalAltitudeClimbed + summary.altitude;

  const nextPerks: ActivePerks = {
    shieldReady: false,
    doubleShardsRuns: Math.max(0, profile.perks.doubleShardsRuns - 1),
    trialSkinId: null,
  };

  let bestEndlessScore = profile.bestEndlessScore;
  let bestEndlessCombo = profile.bestEndlessCombo;
  let bestBlitzScore = profile.bestBlitzScore;
  let bestBlitzCombo = profile.bestBlitzCombo;
  let streakCount = profile.streakCount;
  let lastDailyPlayedDate = profile.lastDailyPlayedDate;
  const completedDailyDates = [...profile.completedDailyDates];
  const dailyBestScores = { ...profile.dailyBestScores };

  if (summary.mode === 'endless') {
    if (summary.score > bestEndlessScore) bestEndlessScore = summary.score;
    if (summary.maxCombo > bestEndlessCombo) bestEndlessCombo = summary.maxCombo;
  } else if (summary.mode === 'blitz') {
    if (summary.score > bestBlitzScore) bestBlitzScore = summary.score;
    if (summary.maxCombo > bestBlitzCombo) bestBlitzCombo = summary.maxCombo;
  } else if (summary.mode === 'daily') {
    const key = summary.dateKey || todayKey;
    const prev = dailyBestScores[key];
    if (!prev || summary.score > prev.score) {
      dailyBestScores[key] = {
        score: summary.score,
        maxCombo: Math.max(prev?.maxCombo ?? 0, summary.maxCombo),
        stars: Math.max(prev?.stars ?? 0, summary.dailyStars) as 0 | 1 | 2 | 3,
      };
    }
    if (!completedDailyDates.includes(key)) {
      completedDailyDates.push(key);
    }
    if (lastDailyPlayedDate !== key) {
      const yesterday = getPreviousDateKey(key);
      streakCount = lastDailyPlayedDate === yesterday ? streakCount + 1 : 1;
      lastDailyPlayedDate = key;
    }
  }

  const longestStreak = Math.max(profile.longestStreak, streakCount);

  // Update Daily Quests cumulative & peak-run progress for today
  const prevDayQuests = normalizeDailyQuestDayState(profile.dailyQuestProgress[todayKey]);
  const updatedDayQuests: DailyQuestDayState = {
    ...prevDayQuests,
    perfectSnaps: prevDayQuests.perfectSnaps + summary.perfectSnaps,
    prismGates: prevDayQuests.prismGates + summary.prismGatesPassed,
    shardsCollected: prevDayQuests.shardsCollected + summary.shardsEarned,
    altitudeTotal: prevDayQuests.altitudeTotal + summary.altitude,
    blitzRuns: prevDayQuests.blitzRuns + (summary.mode === 'blitz' ? 1 : 0),
    runsCompleted: prevDayQuests.runsCompleted + 1,
    bestRunAltitude: Math.max(prevDayQuests.bestRunAltitude, summary.altitude),
    bestRunCombo: Math.max(prevDayQuests.bestRunCombo, summary.maxCombo),
    bestRunScore: Math.max(prevDayQuests.bestRunScore, summary.score),
    missionsClearedToday:
      prevDayQuests.missionsClearedToday +
      (summary.mode === 'mission' && summary.missionCleared ? 1 : 0),
  };

  // Update Weekly Operations progress (persists Mon-Sun across multi-day sessions)
  const weekKey = getIsoWeekKey(todayKey);
  const prevWeek = normalizeWeeklyProgressState(profile.weeklyProgress[weekKey]);
  const updatedActiveDates = prevWeek.activeDates.includes(todayKey)
    ? prevWeek.activeDates
    : [...prevWeek.activeDates, todayKey];
  const updatedDailyDates =
    summary.mode === 'daily' && !prevWeek.dailyChallengeDates.includes(todayKey)
      ? [...prevWeek.dailyChallengeDates, todayKey]
      : prevWeek.dailyChallengeDates;
  const updatedWeek: WeeklyProgressState = {
    ...prevWeek,
    altitudeTotal: prevWeek.altitudeTotal + summary.altitude,
    perfectSnaps: prevWeek.perfectSnaps + summary.perfectSnaps,
    prismGates: prevWeek.prismGates + summary.prismGatesPassed,
    shardsCollected: prevWeek.shardsCollected + summary.shardsEarned,
    runsCompleted: prevWeek.runsCompleted + 1,
    missionsCleared:
      prevWeek.missionsCleared + (summary.mode === 'mission' && summary.missionCleared ? 1 : 0),
    activeDates: updatedActiveDates,
    dailyChallengeDates: updatedDailyDates,
  };

  // Earn Monthly Star Odyssey points from every flight
  const runOdysseyPoints = Math.max(
    15,
    Math.round(summary.xpEarned * 0.65) + Math.min(80, Math.round(summary.altitude / 15))
  );
  const updatedSeasonOdyssey = withAddedSeasonPoints(profile, runOdysseyPoints, todayKey);

  const newRunRecord: RecentRunRecord = {
    id: `run-${Date.now()}-${nextRuns}`,
    mode: summary.mode,
    score: summary.score,
    altitude: summary.altitude,
    maxCombo: summary.maxCombo,
    perfectSnaps: summary.perfectSnaps,
    shardsEarned: totalGainedShards,
    dateKey: todayKey,
    timestamp: Date.now(),
  };

  return {
    ...profile,
    shards: nextShards,
    totalShardsEarned: profile.totalShardsEarned + totalGainedShards,
    xp: nextXp,
    bestEndlessScore,
    bestEndlessCombo,
    bestBlitzScore,
    bestBlitzCombo,
    bestAltitude: nextBestAltitude,
    totalAltitudeClimbed: nextTotalAltitude,
    totalSnaps: nextTotalSnaps,
    totalPrismGates: nextPrismGates,
    longestStreak,
    highestUnlockedMission,
    missionStars,
    totalRunsPlayed: nextRuns,
    totalPerfectSnaps: nextPerfect,
    streakCount,
    lastDailyPlayedDate,
    completedDailyDates,
    dailyBestScores,
    dailyQuestProgress: {
      ...profile.dailyQuestProgress,
      [todayKey]: updatedDayQuests,
    },
    weeklyProgress: {
      ...profile.weeklyProgress,
      [weekKey]: updatedWeek,
    },
    seasonOdyssey: updatedSeasonOdyssey,
    recentRuns: [newRunRecord, ...profile.recentRuns].slice(0, 10),
    perks: nextPerks,
  };
}

const RIVAL_HANDLES = [
  'SoraK',
  'Milo.arc',
  'Nadia_V',
  'Kento',
  'ZoePrism',
  'Riku88',
  'Lina.S',
  'TobyDrift',
  'AyaMoon',
  'Eliot',
  'Cleo9',
  'Hana_O',
];

export type LeaderboardTabMode = 'endless' | 'daily' | 'blitz';

export function buildLeaderboard(
  mode: LeaderboardTabMode,
  profile: PlayerProfile,
  dateKey: string = getLocalDateKey()
): LeaderboardEntry[] {
  const seedKey =
    mode === 'daily'
      ? `LB_DAILY_${dateKey}`
      : mode === 'blitz'
        ? 'LB_BLITZ_60S_S1'
        : 'LB_ENDLESS_SEASON_1';
  const rng = createMulberry32(hashStringToSeed(seedKey));
  const skinIds = GAME_SKINS.map((s) => s.id);

  const entries: Omit<LeaderboardEntry, 'rank'>[] = RIVAL_HANDLES.map((handle, idx) => {
    const tierBase =
      mode === 'daily'
        ? 320 + idx * 245
        : mode === 'blitz'
          ? 520 + idx * 310
          : 420 + idx * 360;
    const jitter = Math.round((rng() - 0.5) * 140);
    const score = Math.max(180, tierBase + jitter);
    const maxCombo = Math.min(
      MAX_COMBO,
      Math.max(2, Math.round(score / 420) + Math.floor(rng() * 3))
    );
    const skinId = skinIds[Math.floor(rng() * skinIds.length)];
    return {
      id: `rival-${mode}-${idx}`,
      handle,
      score,
      maxCombo,
      skinId,
      isPlayer: false,
    };
  });

  const playerScore =
    mode === 'daily'
      ? profile.dailyBestScores[dateKey]?.score ?? 0
      : mode === 'blitz'
        ? profile.bestBlitzScore
        : profile.bestEndlessScore;
  const playerCombo =
    mode === 'daily'
      ? profile.dailyBestScores[dateKey]?.maxCombo ?? 0
      : mode === 'blitz'
        ? profile.bestBlitzCombo
        : profile.bestEndlessCombo;

  entries.push({
    id: 'player-self',
    handle: profile.handle.trim() || 'Player',
    score: playerScore,
    maxCombo: playerCombo,
    skinId: profile.equippedSkinId,
    isPlayer: true,
  });

  entries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.maxCombo !== a.maxCombo) return b.maxCombo - a.maxCombo;
    return a.isPlayer ? -1 : 1;
  });

  return entries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

export function formatShareSummary(summary: RunSummary): string {
  const header =
    summary.mode === 'daily'
      ? `ORBITA Daily #${summary.challengeNumber ?? getDailyChallenge().challengeNumber}`
      : summary.mode === 'blitz'
        ? 'ORBITA 60s Blitz'
        : summary.mode === 'mission'
          ? `ORBITA Mission ${(summary.missionIndex ?? 0) + 1}`
          : 'ORBITA Endless';

  const stars =
    summary.mode === 'daily'
      ? summary.dailyStars
      : summary.mode === 'mission'
        ? summary.missionStars ?? 0
        : 0;
  const starText =
    summary.mode === 'daily' || summary.mode === 'mission'
      ? ` ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
      : '';

  const tiles = summary.snapHistory
    .slice(0, 12)
    .map((s) => (s === 'prism' ? '◆' : s === 'perfect' ? '●' : '○'))
    .join('');

  return `${header}${starText}\nScore: ${summary.score.toLocaleString()} · Best Combo: ${summary.maxCombo}x · Altitude: ${summary.altitude}m${tiles ? `\n${tiles}` : ''}`;
}

export type LuckyWheelRewardTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'jackpot';
export type LuckyWheelRewardKind = 'stardust' | 'powerup' | 'skin' | 'jackpot';

export interface LuckyWheelSegment {
  id: string;
  label: string;
  shortLabel: string;
  subLabel: string;
  tier: LuckyWheelRewardTier;
  kind: LuckyWheelRewardKind;
  weight: number;
  accent: string;
  stardust: number;
  xp: number;
  grantShield: boolean;
  doubleShardsRuns: number;
  skinRarities?: Array<'couture' | 'artisan' | 'mythic' | 'viral'>;
  fallbackStardust?: number;
}

export interface LuckyWheelSpinOutcome {
  segment: LuckyWheelSegment;
  segmentIndex: number;
  wasFreeSpin: boolean;
  wasPityGuaranteed: boolean;
  stardustAwarded: number;
  xpAwarded: number;
  rankBonusShards: number;
  unlockedSkinId: string | null;
  convertedDuplicateToStardust: number;
  shieldGranted: boolean;
  doubleShardsRunsGranted: number;
}

export const LUCKY_WHEEL_BONUS_COST = 120;
export const LUCKY_WHEEL_MAX_BONUS_PER_DAY = 2;
export const LUCKY_WHEEL_PITY_INTERVAL = 5;

export const LUCKY_WHEEL_SEGMENTS: LuckyWheelSegment[] = [
  {
    id: 'stardust-80',
    label: '80 Stardust',
    shortLabel: '80 ★',
    subLabel: '+80 Stardust · +25 XP',
    tier: 'common',
    kind: 'stardust',
    weight: 22,
    accent: '#D97706',
    stardust: 80,
    xp: 25,
    grantShield: false,
    doubleShardsRuns: 0,
  },
  {
    id: 'power-shield',
    label: 'Shield Surge',
    shortLabel: 'SHIELD',
    subLabel: 'Kinetic Shield · +40 Stardust',
    tier: 'uncommon',
    kind: 'powerup',
    weight: 16,
    accent: '#0891B2',
    stardust: 40,
    xp: 35,
    grantShield: true,
    doubleShardsRuns: 0,
  },
  {
    id: 'stardust-160',
    label: '160 Stardust',
    shortLabel: '160 ★',
    subLabel: '+160 Stardust · +45 XP',
    tier: 'uncommon',
    kind: 'stardust',
    weight: 18,
    accent: '#EA580C',
    stardust: 160,
    xp: 45,
    grantShield: false,
    doubleShardsRuns: 0,
  },
  {
    id: 'power-bundle',
    label: 'Turbo Bundle',
    shortLabel: 'TURBO',
    subLabel: 'Shield · 3x 2x Shards · +60 ★',
    tier: 'rare',
    kind: 'powerup',
    weight: 13,
    accent: '#DB2777',
    stardust: 60,
    xp: 60,
    grantShield: true,
    doubleShardsRuns: 3,
  },
  {
    id: 'stardust-300',
    label: '300 Stardust',
    shortLabel: '300 ★',
    subLabel: '+300 Stardust · +80 XP',
    tier: 'rare',
    kind: 'stardust',
    weight: 11,
    accent: '#7C3AED',
    stardust: 300,
    xp: 80,
    grantShield: false,
    doubleShardsRuns: 0,
  },
  {
    id: 'rare-skin',
    label: 'Rare Skin Drop',
    shortLabel: 'RARE SKIN',
    subLabel: 'Unowned Couture, Artisan or Viral Skin',
    tier: 'epic',
    kind: 'skin',
    weight: 9,
    accent: '#CA8A04',
    stardust: 0,
    xp: 90,
    grantShield: false,
    doubleShardsRuns: 0,
    skinRarities: ['couture', 'artisan', 'viral'],
    fallbackStardust: 450,
  },
  {
    id: 'power-overdrive',
    label: 'Hyper Pack',
    shortLabel: 'HYPER',
    subLabel: 'Shield · 4x 2x Shards · +100 ★',
    tier: 'epic',
    kind: 'powerup',
    weight: 7,
    accent: '#059669',
    stardust: 100,
    xp: 110,
    grantShield: true,
    doubleShardsRuns: 4,
  },
  {
    id: 'celestial-jackpot',
    label: 'Celestial Jackpot',
    shortLabel: 'JACKPOT',
    subLabel: 'Mythic/Artisan Skin + 200 ★ + Shield',
    tier: 'jackpot',
    kind: 'jackpot',
    weight: 4,
    accent: '#E11D48',
    stardust: 200,
    xp: 160,
    grantShield: true,
    doubleShardsRuns: 2,
    skinRarities: ['mythic', 'artisan'],
    fallbackStardust: 650,
  },
];

export function canClaimFreeDailySpin(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): boolean {
  return profile.lastDailySpinDate !== todayKey;
}

export function getDailyBonusSpinsUsedToday(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): number {
  if (profile.dailyBonusSpinsDate !== todayKey) return 0;
  return Math.max(0, Math.min(LUCKY_WHEEL_MAX_BONUS_PER_DAY, profile.dailyBonusSpinsUsed));
}

export function getDailyBonusSpinsRemaining(
  profile: PlayerProfile,
  todayKey: string = getLocalDateKey()
): number {
  return Math.max(0, LUCKY_WHEEL_MAX_BONUS_PER_DAY - getDailyBonusSpinsUsedToday(profile, todayKey));
}

export function getSpinsUntilRarePity(profile: PlayerProfile): number {
  const mod = profile.totalSpinsCount % LUCKY_WHEEL_PITY_INTERVAL;
  return LUCKY_WHEEL_PITY_INTERVAL - mod;
}

export function pickLuckyWheelSegment(
  profile: PlayerProfile,
  rng: () => number = Math.random
): { segment: LuckyWheelSegment; index: number; wasPityGuaranteed: boolean } {
  const isPitySpin = (profile.totalSpinsCount + 1) % LUCKY_WHEEL_PITY_INTERVAL === 0;
  const eligible = LUCKY_WHEEL_SEGMENTS.map((segment, index) => ({ segment, index })).filter(
    ({ segment }) =>
      !isPitySpin ||
      segment.tier === 'rare' ||
      segment.tier === 'epic' ||
      segment.tier === 'jackpot'
  );

  const totalWeight = eligible.reduce((sum, item) => sum + item.segment.weight, 0);
  const rawRoll = Math.max(0, Math.min(0.999999, rng())) * totalWeight;

  let cursor = 0;
  for (const item of eligible) {
    cursor += item.segment.weight;
    if (rawRoll < cursor) {
      return {
        segment: item.segment,
        index: item.index,
        wasPityGuaranteed: isPitySpin,
      };
    }
  }

  const last = eligible[eligible.length - 1];
  return {
    segment: last.segment,
    index: last.index,
    wasPityGuaranteed: isPitySpin,
  };
}

export function applyLuckyWheelSpin(
  profile: PlayerProfile,
  segmentId: string,
  todayKey: string = getLocalDateKey(),
  rng: () => number = Math.random,
  options?: { adSponsored?: boolean }
): {
  profile: PlayerProfile;
  status: 'ok' | 'daily_limit' | 'insufficient_shards';
  outcome: LuckyWheelSpinOutcome | null;
} {
  const segmentIndex = LUCKY_WHEEL_SEGMENTS.findIndex((s) => s.id === segmentId);
  const segment = segmentIndex >= 0 ? LUCKY_WHEEL_SEGMENTS[segmentIndex] : LUCKY_WHEEL_SEGMENTS[0];
  const resolvedIndex = segmentIndex >= 0 ? segmentIndex : 0;

  const isFreeSpin = canClaimFreeDailySpin(profile, todayKey);
  const bonusUsedToday = getDailyBonusSpinsUsedToday(profile, todayKey);
  const adSponsored = Boolean(options?.adSponsored);

  if (!isFreeSpin) {
    if (bonusUsedToday >= LUCKY_WHEEL_MAX_BONUS_PER_DAY) {
      return { profile, status: 'daily_limit', outcome: null };
    }
    if (!adSponsored && profile.shards < LUCKY_WHEEL_BONUS_COST) {
      return { profile, status: 'insufficient_shards', outcome: null };
    }
  }

  const wasPityGuaranteed = (profile.totalSpinsCount + 1) % LUCKY_WHEEL_PITY_INTERVAL === 0;
  const spinCost = isFreeSpin || adSponsored ? 0 : LUCKY_WHEEL_BONUS_COST;

  let unlockedSkinId: string | null = null;
  let convertedDuplicateToStardust = 0;
  let nextUnlockedSkins = profile.unlockedSkins;

  if (segment.skinRarities && segment.skinRarities.length > 0) {
    const ownedSet = new Set(profile.unlockedSkins);
    let candidateSkins = GAME_SKINS.filter(
      (skin) =>
        segment.skinRarities!.includes(skin.rarity as 'couture' | 'artisan' | 'mythic' | 'viral') &&
        !ownedSet.has(skin.id)
    );
    // If all skins in the primary rarity tier are owned, check any remaining unowned non-signature skin
    if (candidateSkins.length === 0) {
      candidateSkins = GAME_SKINS.filter(
        (skin) => skin.rarity !== 'signature' && !ownedSet.has(skin.id)
      );
    }
    if (candidateSkins.length > 0) {
      const pickIdx = Math.min(
        candidateSkins.length - 1,
        Math.floor(Math.max(0, Math.min(0.999999, rng())) * candidateSkins.length)
      );
      unlockedSkinId = candidateSkins[pickIdx].id;
      nextUnlockedSkins = [...profile.unlockedSkins, unlockedSkinId];
    } else {
      convertedDuplicateToStardust = segment.fallbackStardust ?? 450;
    }
  }

  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + segment.xp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;

  const stardustAwarded = segment.stardust + convertedDuplicateToStardust + rankBonusShards;

  const nextPerks: ActivePerks = {
    ...profile.perks,
    shieldReady: profile.perks.shieldReady || segment.grantShield,
    doubleShardsRuns: Math.min(12, profile.perks.doubleShardsRuns + segment.doubleShardsRuns),
  };

  const nextProfile: PlayerProfile = {
    ...profile,
    shards: Math.max(0, profile.shards - spinCost + stardustAwarded),
    totalShardsEarned: profile.totalShardsEarned + stardustAwarded,
    xp: nextXp,
    unlockedSkins: nextUnlockedSkins,
    perks: nextPerks,
    lastDailySpinDate: isFreeSpin ? todayKey : profile.lastDailySpinDate,
    dailyBonusSpinsDate: isFreeSpin ? profile.dailyBonusSpinsDate : todayKey,
    dailyBonusSpinsUsed: isFreeSpin ? bonusUsedToday : bonusUsedToday + 1,
    totalSpinsCount: profile.totalSpinsCount + 1,
  };

  return {
    status: 'ok',
    profile: nextProfile,
    outcome: {
      segment,
      segmentIndex: resolvedIndex,
      wasFreeSpin: isFreeSpin,
      wasPityGuaranteed,
      stardustAwarded,
      xpAwarded: segment.xp,
      rankBonusShards,
      unlockedSkinId,
      convertedDuplicateToStardust,
      shieldGranted: segment.grantShield,
      doubleShardsRunsGranted: segment.doubleShardsRuns,
    },
  };
}

