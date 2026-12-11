import { CAMPAIGN_MISSIONS, CampaignMission } from './missions';
import {
  createMulberry32,
  DailyChallengeConfig,
  getDailyChallenge,
  getLocalDateKey,
  getPreviousDateKey,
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

export type GameMode = 'endless' | 'daily' | 'mission' | 'blitz';
export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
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

export const UPGRADE_CATALOG: UpgradeDefinition[] = [
  {
    id: 'tetherReach',
    name: 'Tether Reach',
    description: 'Extends lock-on distance for easier mid-air catches.',
    maxLevel: 4,
    costs: [60, 140, 260, 420],
    effectLabel: (lvl) => `+${lvl * 12} reach`,
  },
  {
    id: 'sweetArc',
    name: 'Golden Arc',
    description: 'Widens the golden sweet-spot window for bigger combos.',
    maxLevel: 4,
    costs: [80, 170, 300, 480],
    effectLabel: (lvl) => `+${lvl * 8}% arc`,
  },
  {
    id: 'shardMagnet',
    name: 'Shard Magnet',
    description: 'Pulls nearby shards and crowns from farther away.',
    maxLevel: 4,
    costs: [70, 150, 280, 440],
    effectLabel: (lvl) => `+${lvl * 14} pull`,
  },
  {
    id: 'fuseStability',
    name: 'Fuse Stability',
    description: 'Slows anchor collapse so you have calmer aiming time.',
    maxLevel: 4,
    costs: [75, 160, 290, 460],
    effectLabel: (lvl) => `+${(lvl * 0.35).toFixed(2)}s fuse`,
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
    tetherRange: TETHER_RANGE + (upgrades.tetherReach || 0) * 12,
    sweetArcMultiplier: 1 + (upgrades.sweetArc || 0) * 0.08,
    pickupRadiusBonus: (upgrades.shardMagnet || 0) * 14,
    collapseBonusSeconds: (upgrades.fuseStability || 0) * 0.35,
  };
}

export interface DailyQuest {
  id: string;
  title: string;
  metric: 'perfectSnaps' | 'prismGates' | 'shardsCollected' | 'altitudeTotal' | 'blitzRuns';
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
  claimedIds: string[];
}

export function createEmptyDailyQuestState(): DailyQuestDayState {
  return {
    perfectSnaps: 0,
    prismGates: 0,
    shardsCollected: 0,
    altitudeTotal: 0,
    blitzRuns: 0,
    claimedIds: [],
  };
}

const QUEST_POOL: DailyQuest[] = [
  {
    id: 'q-perfect-6',
    title: 'Land 6 Perfect Snaps today',
    metric: 'perfectSnaps',
    target: 6,
    rewardShards: 70,
    rewardXp: 100,
  },
  {
    id: 'q-prism-3',
    title: 'Dash through 3 Prism Gates',
    metric: 'prismGates',
    target: 3,
    rewardShards: 75,
    rewardXp: 110,
  },
  {
    id: 'q-shards-35',
    title: 'Collect 35 Shards in runs',
    metric: 'shardsCollected',
    target: 35,
    rewardShards: 65,
    rewardXp: 95,
  },
  {
    id: 'q-altitude-400',
    title: 'Climb 400m total altitude',
    metric: 'altitudeTotal',
    target: 400,
    rewardShards: 80,
    rewardXp: 120,
  },
  {
    id: 'q-blitz-1',
    title: 'Complete a 60s Blitz Sprint',
    metric: 'blitzRuns',
    target: 1,
    rewardShards: 85,
    rewardXp: 130,
  },
];

export function getDailyQuests(dateKey: string = getLocalDateKey()): DailyQuest[] {
  const rng = createMulberry32(hashStringToSeed(`ORBITA_QUESTS_${dateKey}`));
  const pool = [...QUEST_POOL];
  const chosen: DailyQuest[] = [];
  while (chosen.length < 3 && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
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
  'Celestial Legend',
];

export function getRankFromXp(totalXp: number): RankInfo {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let needed = 160;

  while (remaining >= needed && level < 50) {
    remaining -= needed;
    level += 1;
    needed = Math.round(160 + (level - 1) * 65);
  }

  const titleIndex = Math.min(RANK_TITLES.length - 1, Math.floor((level - 1) / 3));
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
    title: 'Stardust Mastery',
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
  unlockedPerks: PilotRankPerk[];
  nextPerk: PilotRankPerk | null;
}

export function getPilotMasteryBonuses(level: number): PilotMasteryBonuses {
  const safeLevel = Math.max(1, Math.floor(level));
  const unlockedPerks = PILOT_RANK_PERKS.filter((p) => safeLevel >= p.unlockLevel);
  const nextPerk = PILOT_RANK_PERKS.find((p) => safeLevel < p.unlockLevel) ?? null;

  return {
    level: safeLevel,
    // +2% permanent score mastery per level above Lv.1 (capped at +60%)
    scoreMultiplier: 1 + Math.min(0.6, (safeLevel - 1) * 0.02),
    sweetArcBonus: safeLevel >= 2 ? 0.05 : 0,
    flowShieldGoal: safeLevel >= 9 ? 4 : safeLevel >= 3 ? 5 : 6,
    shardYieldMultiplier: safeLevel >= 5 ? 1.15 : 1,
    launchSpeedMultiplier: safeLevel >= 7 ? 1.07 : 1,
    tetherReachBonus: safeLevel >= 7 ? 10 : 0,
    startingFreeShield: safeLevel >= 12,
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
  target: number;
  metric: 'perfectSnaps' | 'runsPlayed' | 'bestScore' | 'dailyCompleted' | 'missionsCleared';
  rewardShards: number;
  rewardPerk?: 'shield' | 'doubleShards';
}

export const MILESTONE_REWARDS: MilestoneReward[] = [
  {
    id: 'first-snap-streak',
    title: 'Golden Touch',
    description: 'Land 8 total Perfect Snaps',
    target: 8,
    metric: 'perfectSnaps',
    rewardShards: 80,
    rewardPerk: 'shield',
  },
  {
    id: 'climber-1000',
    title: 'Skyward Spark',
    description: 'Score 1,000+ in a single Endless run',
    target: 1000,
    metric: 'bestScore',
    rewardShards: 120,
    rewardPerk: 'doubleShards',
  },
  {
    id: 'mission-chapter-1',
    title: 'Chapter 1 Pioneer',
    description: 'Clear 5 Campaign Missions',
    target: 5,
    metric: 'missionsCleared',
    rewardShards: 180,
    rewardPerk: 'shield',
  },
  {
    id: 'daily-pioneer',
    title: 'Daily Challenger',
    description: 'Finish a Daily Challenge run',
    target: 1,
    metric: 'dailyCompleted',
    rewardShards: 140,
    rewardPerk: 'shield',
  },
  {
    id: 'arcade-regular',
    title: 'Rhythm Runner',
    description: 'Complete 5 runs in any mode',
    target: 5,
    metric: 'runsPlayed',
    rewardShards: 100,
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
    | 'upgradesBought';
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
  lastChestClaimDate: string | null;
  loginStreakDay: number;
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
    unlockedBackgrounds: ['atelier'],
    equippedBackgroundId: 'atelier',
    upgrades: {
      tetherReach: 0,
      sweetArc: 0,
      shardMagnet: 0,
      fuseStability: 0,
    },
    highestUnlockedMission: 0,
    missionStars: {},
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
    lastChestClaimDate: null,
    loginStreakDay: 0,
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
    adFreePassActive: true,
    atelierPassActive: false,
    claimedAtelierGrant: false,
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
  // Opening ~95m stays hazard-free for approachable onboarding, then escalates decisively
  const baseHazard = safeAlt < 95 ? 0 : Math.min(0.68, 0.16 + t * 0.42 + overdrive * 0.14);

  return {
    anchorSpacingMin: 156 + t * 34 + overdrive * 12,
    anchorSpacingMax: 194 + t * 44 + overdrive * 16,
    angularSpeed: (2.5 + t * 1.95 + overdrive * 0.85) * speedMult,
    sweetArcWidth: Math.min(
      1.68,
      Math.max(0.5, (1.18 - t * 0.52 - overdrive * 0.12) * sweetScale)
    ),
    collapseDuration:
      Math.max(1.22, 2.82 - t * 1.32 - overdrive * 0.28) +
      (bonuses ? bonuses.collapseBonusSeconds : 0),
    hazardChance: Math.min(0.72, baseHazard * hazardMult),
    pulseChance:
      safeAlt < 50
        ? 0
        : daily?.modifierId === 'gravity-pulse'
          ? 0.44
          : Math.min(0.36, 0.13 + t * 0.21 + overdrive * 0.04),
    drifterChance:
      safeAlt < 65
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
    // 4 additional high-altitude pressure knobs:
    abyssRiseSpeed: 24 + t * 86 + overdrive * 36,
    pulseFlipInterval: Math.max(0.68, 1.32 - t * 0.52 - overdrive * 0.14),
    drifterSpeedScale: 1 + t * 0.72 + overdrive * 0.28,
    hazardCycleTime: Math.max(1.55, 2.75 - t * 0.98 - overdrive * 0.24),
    hazardDriftChance: Math.min(0.88, 0.34 + t * 0.48 + overdrive * 0.1),
    zoneIndex: zone.index,
    zoneScoreMultiplier:
      zone.scoreMultiplier + (overdrive > 0 ? Math.round(overdrive * 6) * 0.1 : 0),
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
  const day = profile.dailyQuestProgress[todayKey] ?? createEmptyDailyQuestState();
  return Math.min(quest.target, day[quest.metric] ?? 0);
}

export function isDailyQuestReady(
  profile: PlayerProfile,
  quest: DailyQuest,
  todayKey: string = getLocalDateKey()
): boolean {
  const day = profile.dailyQuestProgress[todayKey] ?? createEmptyDailyQuestState();
  if (day.claimedIds.includes(quest.id)) return false;
  return (day[quest.metric] ?? 0) >= quest.target;
}

export function claimDailyQuest(
  profile: PlayerProfile,
  questId: string,
  todayKey: string = getLocalDateKey()
): { profile: PlayerProfile; claimed: boolean } {
  const quests = getDailyQuests(todayKey);
  const quest = quests.find((q) => q.id === questId);
  if (!quest || !isDailyQuestReady(profile, quest, todayKey)) {
    return { profile, claimed: false };
  }
  const day = profile.dailyQuestProgress[todayKey] ?? createEmptyDailyQuestState();
  const prevRank = getRankFromXp(profile.xp).level;
  const nextXp = profile.xp + quest.rewardXp;
  const nextRank = getRankFromXp(nextXp).level;
  const rankBonusShards = Math.max(0, nextRank - prevRank) * 40;

  return {
    claimed: true,
    profile: {
      ...profile,
      shards: profile.shards + quest.rewardShards + rankBonusShards,
      xp: nextXp,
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
      lastLoginClaimDate: todayKey,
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

  // Update Daily Quests cumulative progress for today
  const prevDayQuests = profile.dailyQuestProgress[todayKey] ?? createEmptyDailyQuestState();
  const updatedDayQuests: DailyQuestDayState = {
    ...prevDayQuests,
    perfectSnaps: prevDayQuests.perfectSnaps + summary.perfectSnaps,
    prismGates: prevDayQuests.prismGates + summary.prismGatesPassed,
    shardsCollected: prevDayQuests.shardsCollected + summary.shardsEarned,
    altitudeTotal: prevDayQuests.altitudeTotal + summary.altitude,
    blitzRuns: prevDayQuests.blitzRuns + (summary.mode === 'blitz' ? 1 : 0),
  };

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
  rng: () => number = Math.random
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

  if (!isFreeSpin) {
    if (bonusUsedToday >= LUCKY_WHEEL_MAX_BONUS_PER_DAY) {
      return { profile, status: 'daily_limit', outcome: null };
    }
    if (profile.shards < LUCKY_WHEEL_BONUS_COST) {
      return { profile, status: 'insufficient_shards', outcome: null };
    }
  }

  const wasPityGuaranteed = (profile.totalSpinsCount + 1) % LUCKY_WHEEL_PITY_INTERVAL === 0;
  const spinCost = isFreeSpin ? 0 : LUCKY_WHEEL_BONUS_COST;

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

