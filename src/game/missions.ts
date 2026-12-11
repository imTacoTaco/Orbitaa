import { hashStringToSeed } from './prng';

export type MissionGoalType = 'altitude' | 'perfects' | 'score' | 'prisms';

export interface CampaignMission {
  index: number; // 0..14
  chapter: 1 | 2 | 3;
  chapterTitle: string;
  name: string;
  subtitle: string;
  goalType: MissionGoalType;
  goalTarget: number;
  twoStarTarget: number;
  threeStarTarget: number;
  seed: number;
  speedMultiplier: number;
  sweetSpotScale: number;
  hazardScale: number;
  drifterWeight: number;
  warpChance: number;
  prismFrequency: number;
  rewardShards: number;
  rewardXp: number;
}

const RAW_MISSIONS: Array<Omit<CampaignMission, 'index' | 'seed'>> = [
  // Chapter 1: Solstice Ascent
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    name: 'First Orbit',
    subtitle: 'Climb to 90m using smooth golden snaps',
    goalType: 'altitude',
    goalTarget: 90,
    twoStarTarget: 130,
    threeStarTarget: 175,
    speedMultiplier: 0.94,
    sweetSpotScale: 1.15,
    hazardScale: 0,
    drifterWeight: 0,
    warpChance: 0.08,
    prismFrequency: 0.45,
    rewardShards: 45,
    rewardXp: 80,
  },
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    name: 'Golden Cadence',
    subtitle: 'Land 4 Perfect Snaps in a single climb',
    goalType: 'perfects',
    goalTarget: 4,
    twoStarTarget: 6,
    threeStarTarget: 9,
    speedMultiplier: 0.96,
    sweetSpotScale: 1.1,
    hazardScale: 0.2,
    drifterWeight: 0.1,
    warpChance: 0.1,
    prismFrequency: 0.4,
    rewardShards: 55,
    rewardXp: 95,
  },
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    name: 'Prism Runway',
    subtitle: 'Dash through 2 Prism Gates',
    goalType: 'prisms',
    goalTarget: 2,
    twoStarTarget: 3,
    threeStarTarget: 4,
    speedMultiplier: 1.0,
    sweetSpotScale: 1.05,
    hazardScale: 0.35,
    drifterWeight: 0.14,
    warpChance: 0.12,
    prismFrequency: 0.78,
    rewardShards: 65,
    rewardXp: 110,
  },
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    name: 'Rising Score',
    subtitle: 'Score 900 points in one run',
    goalType: 'score',
    goalTarget: 900,
    twoStarTarget: 1350,
    threeStarTarget: 1900,
    speedMultiplier: 1.02,
    sweetSpotScale: 1.02,
    hazardScale: 0.55,
    drifterWeight: 0.2,
    warpChance: 0.14,
    prismFrequency: 0.5,
    rewardShards: 75,
    rewardXp: 125,
  },
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    name: 'Solstice Crest',
    subtitle: 'Reach 180m to conquer Chapter 1',
    goalType: 'altitude',
    goalTarget: 180,
    twoStarTarget: 230,
    threeStarTarget: 290,
    speedMultiplier: 1.04,
    sweetSpotScale: 1.0,
    hazardScale: 0.75,
    drifterWeight: 0.24,
    warpChance: 0.18,
    prismFrequency: 0.52,
    rewardShards: 110,
    rewardXp: 170,
  },

  // Chapter 2: Prism Drift
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    name: 'Sliding Rails',
    subtitle: 'Climb 200m across gliding Jade anchors',
    goalType: 'altitude',
    goalTarget: 200,
    twoStarTarget: 255,
    threeStarTarget: 320,
    speedMultiplier: 1.05,
    sweetSpotScale: 0.98,
    hazardScale: 0.8,
    drifterWeight: 0.52,
    warpChance: 0.16,
    prismFrequency: 0.45,
    rewardShards: 85,
    rewardXp: 150,
  },
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    name: 'Harmonic Chain',
    subtitle: 'Land 7 Perfect Snaps in one run',
    goalType: 'perfects',
    goalTarget: 7,
    twoStarTarget: 10,
    threeStarTarget: 14,
    speedMultiplier: 1.06,
    sweetSpotScale: 0.94,
    hazardScale: 0.85,
    drifterWeight: 0.34,
    warpChance: 0.18,
    prismFrequency: 0.48,
    rewardShards: 95,
    rewardXp: 165,
  },
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    name: 'Hyper Corridor',
    subtitle: 'Thread 3 Prism Gates at high speed',
    goalType: 'prisms',
    goalTarget: 3,
    twoStarTarget: 4,
    threeStarTarget: 6,
    speedMultiplier: 1.1,
    sweetSpotScale: 0.96,
    hazardScale: 0.9,
    drifterWeight: 0.3,
    warpChance: 0.24,
    prismFrequency: 0.85,
    rewardShards: 105,
    rewardXp: 180,
  },
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    name: 'Solar Surge',
    subtitle: 'Score 1,800 points with Warp Anchors',
    goalType: 'score',
    goalTarget: 1800,
    twoStarTarget: 2500,
    threeStarTarget: 3400,
    speedMultiplier: 1.1,
    sweetSpotScale: 0.94,
    hazardScale: 1.0,
    drifterWeight: 0.32,
    warpChance: 0.32,
    prismFrequency: 0.55,
    rewardShards: 120,
    rewardXp: 200,
  },
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    name: 'Prism Zenith',
    subtitle: 'Reach 280m to clear Chapter 2',
    goalType: 'altitude',
    goalTarget: 280,
    twoStarTarget: 350,
    threeStarTarget: 430,
    speedMultiplier: 1.12,
    sweetSpotScale: 0.92,
    hazardScale: 1.05,
    drifterWeight: 0.38,
    warpChance: 0.26,
    prismFrequency: 0.55,
    rewardShards: 150,
    rewardXp: 240,
  },

  // Chapter 3: Obsidian Spire
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    name: 'Needle Arc',
    subtitle: 'Land 10 Perfect Snaps on tighter arcs',
    goalType: 'perfects',
    goalTarget: 10,
    twoStarTarget: 14,
    threeStarTarget: 18,
    speedMultiplier: 1.12,
    sweetSpotScale: 0.84,
    hazardScale: 1.1,
    drifterWeight: 0.35,
    warpChance: 0.24,
    prismFrequency: 0.5,
    rewardShards: 130,
    rewardXp: 230,
  },
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    name: 'Velocity Gauntlet',
    subtitle: 'Climb 330m through fast orbits',
    goalType: 'altitude',
    goalTarget: 330,
    twoStarTarget: 410,
    threeStarTarget: 500,
    speedMultiplier: 1.18,
    sweetSpotScale: 0.9,
    hazardScale: 1.15,
    drifterWeight: 0.36,
    warpChance: 0.28,
    prismFrequency: 0.52,
    rewardShards: 145,
    rewardXp: 260,
  },
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    name: 'Gatekeeper',
    subtitle: 'Pass 5 Prism Gates in one climb',
    goalType: 'prisms',
    goalTarget: 5,
    twoStarTarget: 6,
    threeStarTarget: 8,
    speedMultiplier: 1.15,
    sweetSpotScale: 0.9,
    hazardScale: 1.15,
    drifterWeight: 0.36,
    warpChance: 0.3,
    prismFrequency: 0.88,
    rewardShards: 160,
    rewardXp: 280,
  },
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    name: 'Fever Master',
    subtitle: 'Score 3,200 points in the Obsidian Spire',
    goalType: 'score',
    goalTarget: 3200,
    twoStarTarget: 4200,
    threeStarTarget: 5500,
    speedMultiplier: 1.18,
    sweetSpotScale: 0.86,
    hazardScale: 1.2,
    drifterWeight: 0.38,
    warpChance: 0.3,
    prismFrequency: 0.58,
    rewardShards: 185,
    rewardXp: 310,
  },
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    name: 'Celestial Crown',
    subtitle: 'Final Trial: Reach 420m to unlock prestige rewards',
    goalType: 'altitude',
    goalTarget: 420,
    twoStarTarget: 520,
    threeStarTarget: 640,
    speedMultiplier: 1.2,
    sweetSpotScale: 0.85,
    hazardScale: 1.25,
    drifterWeight: 0.4,
    warpChance: 0.32,
    prismFrequency: 0.6,
    rewardShards: 300,
    rewardXp: 500,
  },
];

export const CAMPAIGN_MISSIONS: CampaignMission[] = RAW_MISSIONS.map((m, idx) => ({
  ...m,
  index: idx,
  seed: hashStringToSeed(`ORBITA_MISSION_${idx + 1}_${m.name}`),
}));

export function getMissionByIndex(index: number): CampaignMission {
  const clamped = Math.max(0, Math.min(CAMPAIGN_MISSIONS.length - 1, index));
  return CAMPAIGN_MISSIONS[clamped];
}

export function formatMissionGoalLabel(mission: CampaignMission, currentValue?: number): string {
  const unit =
    mission.goalType === 'altitude'
      ? 'm'
      : mission.goalType === 'perfects'
        ? ' Snaps'
        : mission.goalType === 'prisms'
          ? ' Gates'
          : ' pts';
  if (currentValue === undefined) {
    return `${mission.goalTarget.toLocaleString()}${unit}`;
  }
  return `${Math.min(mission.goalTarget, currentValue).toLocaleString()} / ${mission.goalTarget.toLocaleString()}${unit}`;
}
