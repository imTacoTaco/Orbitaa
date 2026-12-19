import { hashStringToSeed } from './prng';

export type MissionGoalType = 'altitude' | 'perfects' | 'score' | 'prisms' | 'combo' | 'shards';

export type MissionDifficultyTier = 'Novice' | 'Skilled' | 'Veteran' | 'Master';

export interface CampaignMission {
  index: number; // 0..19
  chapter: 1 | 2 | 3 | 4;
  chapterTitle: string;
  difficultyTier: MissionDifficultyTier;
  estimatedDuration: string;
  name: string;
  subtitle: string;
  /** Clear, plain-English step-by-step instruction telling the player exactly what to do. */
  howToComplete: string;
  /** Short tactical callout explaining what hazards or anchor rules make this mission harder. */
  tacticalNote: string;
  /** Concise in-HUD 1-line objective action cue. */
  hudActionCue: string;
  goalType: MissionGoalType;
  goalTarget: number;
  twoStarTarget: number;
  threeStarTarget: number;
  seed: number;
  speedMultiplier: number;
  sweetSpotScale: number;
  hazardScale: number;
  drifterWeight: number;
  pulseWeight: number;
  warpChance: number;
  prismFrequency: number;
  abyssMultiplier: number;
  fuseScale: number;
  /** Altitude (m) at which hazards can start spawning on this mission. */
  earlyHazardAltitude: number;
  rewardShards: number;
  rewardXp: number;
}

export const CHAPTER_META: Record<
  1 | 2 | 3 | 4,
  { title: string; tier: MissionDifficultyTier; summary: string }
> = {
  1: {
    title: 'Solstice Ascent',
    tier: 'Novice',
    summary: 'Learn clean slingshot rhythms, Prism Gates, and steady altitude climbs.',
  },
  2: {
    title: 'Prism Drift',
    tier: 'Skilled',
    summary: 'Gliding Drifter rings, Pulse reversals, faster orbits, and active hazards.',
  },
  3: {
    title: 'Obsidian Spire',
    tier: 'Veteran',
    summary: 'Tighter golden arcs, faster anchor fuses, surging abyss, and patrolling hazards.',
  },
  4: {
    title: 'Celestial Crucible',
    tier: 'Master',
    summary: 'Endgame marathons at extreme velocity with razor sweet spots and dense hazards.',
  },
};

const RAW_MISSIONS: Array<Omit<CampaignMission, 'index' | 'seed'>> = [
  // ───────────────────────────────────────────────────────────────────────────
  // Chapter 1: Solstice Ascent (Novice · Longer onboarding & core mastery)
  // ───────────────────────────────────────────────────────────────────────────
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    difficultyTier: 'Novice',
    estimatedDuration: '~45s',
    name: 'First Ascent',
    subtitle: 'Climb to 180m using smooth golden slingshots',
    howToComplete:
      'Release inside the glowing gold arc to sling upward, then hold in mid-air near the next ring to tether. Reach 180m to clear, or push to 340m for 3★.',
    tacticalNote: 'No hazards on this trial — focus on steady catches and reading the dotted launch path.',
    hudActionCue: 'Release on gold arcs & catch rings upward',
    goalType: 'altitude',
    goalTarget: 180,
    twoStarTarget: 260,
    threeStarTarget: 340,
    speedMultiplier: 0.95,
    sweetSpotScale: 1.12,
    hazardScale: 0,
    drifterWeight: 0,
    pulseWeight: 0,
    warpChance: 0.08,
    prismFrequency: 0.45,
    abyssMultiplier: 0.9,
    fuseScale: 1.15,
    earlyHazardAltitude: 9999,
    rewardShards: 65,
    rewardXp: 110,
  },
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    difficultyTier: 'Novice',
    estimatedDuration: '~50s',
    name: 'Golden Cadence',
    subtitle: 'Land 8 Perfect Gold Snaps in a single climb',
    howToComplete:
      'Wait for your orb to enter the glowing gold arc before releasing. Land 8 total Perfect Snaps in one run — missing one resets your combo, not your snap count.',
    tacticalNote: 'First gentle Pulse Hazards wake up after 95m; pass them when dim and dodge when glowing red.',
    hudActionCue: 'Release inside the gold arc for Perfect Snaps',
    goalType: 'perfects',
    goalTarget: 8,
    twoStarTarget: 13,
    threeStarTarget: 18,
    speedMultiplier: 0.98,
    sweetSpotScale: 1.08,
    hazardScale: 0.3,
    drifterWeight: 0.12,
    pulseWeight: 0.08,
    warpChance: 0.1,
    prismFrequency: 0.42,
    abyssMultiplier: 0.94,
    fuseScale: 1.1,
    earlyHazardAltitude: 95,
    rewardShards: 80,
    rewardXp: 130,
  },
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    difficultyTier: 'Novice',
    estimatedDuration: '~55s',
    name: 'Prism Runway',
    subtitle: 'Fly through 4 cyan Prism Gates in one climb',
    howToComplete:
      'Aim your dotted trajectory through the glowing cyan Prism Gates floating between anchors. Each gate triggers an invulnerable Hyper Dash and counts toward your goal.',
    tacticalNote: 'Extra Prism Gates spawn along this corridor — use Hyper Dash to burst safely past hazards.',
    hudActionCue: 'Fly through glowing cyan Prism Gates',
    goalType: 'prisms',
    goalTarget: 4,
    twoStarTarget: 6,
    threeStarTarget: 8,
    speedMultiplier: 1.01,
    sweetSpotScale: 1.05,
    hazardScale: 0.45,
    drifterWeight: 0.16,
    pulseWeight: 0.12,
    warpChance: 0.12,
    prismFrequency: 0.85,
    abyssMultiplier: 0.98,
    fuseScale: 1.05,
    earlyHazardAltitude: 90,
    rewardShards: 95,
    rewardXp: 145,
  },
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    difficultyTier: 'Novice',
    estimatedDuration: '~1m 5s',
    name: 'Solar Momentum',
    subtitle: 'Score 2,400 points in a single run',
    howToComplete:
      'Chain consecutive Perfect Snaps to climb your score multiplier and ignite Solar Fever (1.5× score at 5× combo), and grab floating Shards and Prism Gates along the way.',
    tacticalNote: 'Higher altitude zones multiply every point you earn — staying alive past 280m pays off fast.',
    hudActionCue: 'Chain gold snaps & gates to build score',
    goalType: 'score',
    goalTarget: 2400,
    twoStarTarget: 3600,
    threeStarTarget: 5000,
    speedMultiplier: 1.04,
    sweetSpotScale: 1.02,
    hazardScale: 0.6,
    drifterWeight: 0.2,
    pulseWeight: 0.16,
    warpChance: 0.14,
    prismFrequency: 0.52,
    abyssMultiplier: 1.02,
    fuseScale: 1.02,
    earlyHazardAltitude: 85,
    rewardShards: 110,
    rewardXp: 165,
  },
  {
    chapter: 1,
    chapterTitle: 'Solstice Ascent',
    difficultyTier: 'Novice',
    estimatedDuration: '~1m 15s',
    name: 'Solstice Crest',
    subtitle: 'Reach 360m altitude to conquer Chapter 1',
    howToComplete:
      'Ascend past the Stratosphere (120m) and break deep into the Mesosphere (280m+) to hit 360m. Keep moving upward before the rising abyss catches up.',
    tacticalNote: 'Chapter 1 Finale: Pulse & Drifter anchors mix in regularly with active hazards past 80m.',
    hudActionCue: 'Climb past Mesosphere to reach 360m',
    goalType: 'altitude',
    goalTarget: 360,
    twoStarTarget: 480,
    threeStarTarget: 600,
    speedMultiplier: 1.06,
    sweetSpotScale: 1.0,
    hazardScale: 0.78,
    drifterWeight: 0.24,
    pulseWeight: 0.18,
    warpChance: 0.18,
    prismFrequency: 0.54,
    abyssMultiplier: 1.06,
    fuseScale: 1.0,
    earlyHazardAltitude: 80,
    rewardShards: 150,
    rewardXp: 220,
  },

  // ───────────────────────────────────────────────────────────────────────────
  // Chapter 2: Prism Drift (Skilled · Moving anchors, streaks & real hazards)
  // ───────────────────────────────────────────────────────────────────────────
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    difficultyTier: 'Skilled',
    estimatedDuration: '~1m 15s',
    name: 'Sliding Rails',
    subtitle: 'Climb 440m across gliding Drifter anchors',
    howToComplete:
      'Time your catches on teal Drifter anchors that glide horizontally across the corridor. Lead your launch slightly ahead of their movement to reach 440m.',
    tacticalNote: 'Heavy Drifter density (+52%) with brisker orbit speed — side walls safely bounce your orb inward.',
    hudActionCue: 'Lead your launches onto gliding teal rings',
    goalType: 'altitude',
    goalTarget: 440,
    twoStarTarget: 580,
    threeStarTarget: 720,
    speedMultiplier: 1.1,
    sweetSpotScale: 0.95,
    hazardScale: 0.9,
    drifterWeight: 0.52,
    pulseWeight: 0.2,
    warpChance: 0.16,
    prismFrequency: 0.46,
    abyssMultiplier: 1.1,
    fuseScale: 0.96,
    earlyHazardAltitude: 70,
    rewardShards: 135,
    rewardXp: 210,
  },
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    difficultyTier: 'Skilled',
    estimatedDuration: '~1m 10s',
    name: 'Fever Ignition',
    subtitle: 'Reach a 6× Perfect Combo streak in one run',
    howToComplete:
      'Chain 5 consecutive Perfect Gold Snaps without a single off-arc release to ignite a 6× Combo (Combo Crowns also add +1× instantly). Push to 9× for 3★.',
    tacticalNote: 'Any normal release outside the gold arc resets your combo to 1× — wait calmly for the gold pulse.',
    hudActionCue: 'Chain gold snaps without missing for 6× Combo',
    goalType: 'combo',
    goalTarget: 6,
    twoStarTarget: 7,
    threeStarTarget: 9,
    speedMultiplier: 1.12,
    sweetSpotScale: 0.92,
    hazardScale: 0.95,
    drifterWeight: 0.34,
    pulseWeight: 0.24,
    warpChance: 0.18,
    prismFrequency: 0.48,
    abyssMultiplier: 1.12,
    fuseScale: 0.95,
    earlyHazardAltitude: 65,
    rewardShards: 150,
    rewardXp: 230,
  },
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    difficultyTier: 'Skilled',
    estimatedDuration: '~1m 25s',
    name: 'Hyper Corridor',
    subtitle: 'Thread 6 Prism Gates at elevated speed',
    howToComplete:
      'Steer your slingshots through 6 cyan Prism Gates in a single ascent. Use the Hyper Dash invulnerability window to blast through hazard clusters safely.',
    tacticalNote: 'Orbit speed is +14% faster and hazards appear early at 60m — line up gates from below.',
    hudActionCue: 'Thread cyan Prism Gates for Hyper Dashes',
    goalType: 'prisms',
    goalTarget: 6,
    twoStarTarget: 8,
    threeStarTarget: 11,
    speedMultiplier: 1.14,
    sweetSpotScale: 0.92,
    hazardScale: 1.02,
    drifterWeight: 0.32,
    pulseWeight: 0.22,
    warpChance: 0.24,
    prismFrequency: 0.88,
    abyssMultiplier: 1.15,
    fuseScale: 0.93,
    earlyHazardAltitude: 60,
    rewardShards: 165,
    rewardXp: 250,
  },
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    difficultyTier: 'Skilled',
    estimatedDuration: '~1m 30s',
    name: 'Stardust Harvest',
    subtitle: 'Collect 45 Shards during a single climb',
    howToComplete:
      'Aim through floating gold Shard crystals along the launch corridor and trigger Solar Fever (5× combo) to magnetically pull nearby shards straight to your orb.',
    tacticalNote: 'Run shards only (pickups + Fever magnet pulls). Upgrading Shard Magnet in Gear helps noticeably.',
    hudActionCue: 'Collect floating shards · 5× Fever pulls them in',
    goalType: 'shards',
    goalTarget: 45,
    twoStarTarget: 65,
    threeStarTarget: 90,
    speedMultiplier: 1.16,
    sweetSpotScale: 0.9,
    hazardScale: 1.08,
    drifterWeight: 0.36,
    pulseWeight: 0.26,
    warpChance: 0.22,
    prismFrequency: 0.52,
    abyssMultiplier: 1.18,
    fuseScale: 0.92,
    earlyHazardAltitude: 60,
    rewardShards: 185,
    rewardXp: 270,
  },
  {
    chapter: 2,
    chapterTitle: 'Prism Drift',
    difficultyTier: 'Skilled',
    estimatedDuration: '~1m 45s',
    name: 'Prism Zenith',
    subtitle: 'Score 5,000 points to conquer Chapter 2',
    howToComplete:
      'Combine high-altitude zone multipliers, Warp Anchor launches (+32% speed), and sustained Solar Fever combos to rack up 5,000 points in one flight.',
    tacticalNote: 'Chapter 2 Finale: Faster abyss climb (+22%) and tighter gold arcs punish hesitation.',
    hudActionCue: 'Stay in Solar Fever & Warp rings to score 5,000',
    goalType: 'score',
    goalTarget: 5000,
    twoStarTarget: 7200,
    threeStarTarget: 9800,
    speedMultiplier: 1.18,
    sweetSpotScale: 0.88,
    hazardScale: 1.15,
    drifterWeight: 0.38,
    pulseWeight: 0.28,
    warpChance: 0.28,
    prismFrequency: 0.56,
    abyssMultiplier: 1.22,
    fuseScale: 0.9,
    earlyHazardAltitude: 55,
    rewardShards: 230,
    rewardXp: 340,
  },

  // ───────────────────────────────────────────────────────────────────────────
  // Chapter 3: Obsidian Spire (Veteran · Razor arcs, fast fuses & long climbs)
  // ───────────────────────────────────────────────────────────────────────────
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    difficultyTier: 'Veteran',
    estimatedDuration: '~1m 45s',
    name: 'Needle Arc',
    subtitle: 'Land 18 Perfect Snaps on narrowed golden arcs',
    howToComplete:
      'Nail 18 Perfect Gold Snaps in a single climb while the sweet-spot arc is narrowed to 82% width. Listen for the harmonic tick right as your orb enters the gold zone.',
    tacticalNote: 'Tighter arcs + 1.21× spin velocity — every 6 Perfects forges a free Flow Shield to protect your run.',
    hudActionCue: 'Hit 18 Perfect Snaps on narrowed gold arcs',
    goalType: 'perfects',
    goalTarget: 18,
    twoStarTarget: 26,
    threeStarTarget: 34,
    speedMultiplier: 1.21,
    sweetSpotScale: 0.82,
    hazardScale: 1.24,
    drifterWeight: 0.38,
    pulseWeight: 0.3,
    warpChance: 0.24,
    prismFrequency: 0.5,
    abyssMultiplier: 1.26,
    fuseScale: 0.86,
    earlyHazardAltitude: 50,
    rewardShards: 210,
    rewardXp: 330,
  },
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    difficultyTier: 'Veteran',
    estimatedDuration: '~2m',
    name: 'Velocity Gauntlet',
    subtitle: 'Climb 700m through Thermosphere turbulence',
    howToComplete:
      'Break past the Thermosphere (500m) and reach 700m altitude in a single relentless ascent. Don’t linger on rings — anchor collapse fuses burn 16% faster here.',
    tacticalNote: 'Fast 1.25× orbit speed and surging abyss — use purple Warp anchors to vault past hazard zones.',
    hudActionCue: 'Vault quickly past Thermosphere to 700m',
    goalType: 'altitude',
    goalTarget: 700,
    twoStarTarget: 880,
    threeStarTarget: 1080,
    speedMultiplier: 1.25,
    sweetSpotScale: 0.82,
    hazardScale: 1.32,
    drifterWeight: 0.4,
    pulseWeight: 0.32,
    warpChance: 0.28,
    prismFrequency: 0.52,
    abyssMultiplier: 1.32,
    fuseScale: 0.84,
    earlyHazardAltitude: 45,
    rewardShards: 235,
    rewardXp: 370,
  },
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    difficultyTier: 'Veteran',
    estimatedDuration: '~2m',
    name: 'Gatekeeper',
    subtitle: 'Dash through 9 Prism Gates in one ascent',
    howToComplete:
      'Maintain altitude and thread 9 cyan Prism Gates in a single run. Watch the dotted trajectory curve before releasing so you slice cleanly through each portal.',
    tacticalNote: 'Patrolling red Pulse Hazards flank the corridors between gates — time your launch while hazards are dim.',
    hudActionCue: 'Line up dotted trajectory through 9 Prism Gates',
    goalType: 'prisms',
    goalTarget: 9,
    twoStarTarget: 12,
    threeStarTarget: 15,
    speedMultiplier: 1.26,
    sweetSpotScale: 0.8,
    hazardScale: 1.38,
    drifterWeight: 0.4,
    pulseWeight: 0.32,
    warpChance: 0.3,
    prismFrequency: 0.9,
    abyssMultiplier: 1.34,
    fuseScale: 0.82,
    earlyHazardAltitude: 45,
    rewardShards: 255,
    rewardXp: 400,
  },
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    difficultyTier: 'Veteran',
    estimatedDuration: '~2m 15s',
    name: 'Supercharged',
    subtitle: 'Reach an 8× Combo streak without breaking flow',
    howToComplete:
      'Chain 7 Perfect Gold Snaps in a row (or scoop up Combo Crowns mid-flight) to ignite Supercharged 8× Combo. Hold your nerve up to 11× for 3★ Mastery.',
    tacticalNote: 'Pulse anchors reverse spin direction rapidly — release on the first clean pass rather than waiting.',
    hudActionCue: 'Chain unbroken Perfect Snaps to hit 8× Combo',
    goalType: 'combo',
    goalTarget: 8,
    twoStarTarget: 10,
    threeStarTarget: 11,
    speedMultiplier: 1.28,
    sweetSpotScale: 0.78,
    hazardScale: 1.44,
    drifterWeight: 0.42,
    pulseWeight: 0.36,
    warpChance: 0.3,
    prismFrequency: 0.56,
    abyssMultiplier: 1.38,
    fuseScale: 0.8,
    earlyHazardAltitude: 40,
    rewardShards: 280,
    rewardXp: 430,
  },
  {
    chapter: 3,
    chapterTitle: 'Obsidian Spire',
    difficultyTier: 'Veteran',
    estimatedDuration: '~2m 30s',
    name: 'Spire Apex',
    subtitle: 'Score 9,000 points to conquer Chapter 3',
    howToComplete:
      'Sustain Solar Fever combos through high-multiplier zones (Thermosphere & Exosphere) to cross 9,000 points in one climb. Arming a Bounce Shield before launching is strongly recommended.',
    tacticalNote: 'Chapter 3 Finale: 1.30× speed, 76% gold arc width, and heavy hazards awakening at 40m.',
    hudActionCue: 'Stack zone multipliers & Fever to hit 9,000 pts',
    goalType: 'score',
    goalTarget: 9000,
    twoStarTarget: 12500,
    threeStarTarget: 16500,
    speedMultiplier: 1.3,
    sweetSpotScale: 0.76,
    hazardScale: 1.52,
    drifterWeight: 0.44,
    pulseWeight: 0.36,
    warpChance: 0.32,
    prismFrequency: 0.6,
    abyssMultiplier: 1.42,
    fuseScale: 0.78,
    earlyHazardAltitude: 40,
    rewardShards: 340,
    rewardXp: 520,
  },

  // ───────────────────────────────────────────────────────────────────────────
  // Chapter 4: Celestial Crucible (Master · True endgame marathons)
  // ───────────────────────────────────────────────────────────────────────────
  {
    chapter: 4,
    chapterTitle: 'Celestial Crucible',
    difficultyTier: 'Master',
    estimatedDuration: '~2m 30s',
    name: 'Exosphere Breach',
    subtitle: 'Climb 1,000m into the Exosphere at high velocity',
    howToComplete:
      'Ascend through five atmospheric zones to pass 1,000m in a single flight. Chain Perfects to forge Flow Shields along the way — every save keeps your climb alive.',
    tacticalNote: 'Master Trial: 1.34× orbit speed, 24% shorter anchor fuses, and dense patrolling hazards from 35m.',
    hudActionCue: 'Forge Flow Shields & climb all the way to 1,000m',
    goalType: 'altitude',
    goalTarget: 1000,
    twoStarTarget: 1250,
    threeStarTarget: 1500,
    speedMultiplier: 1.34,
    sweetSpotScale: 0.75,
    hazardScale: 1.6,
    drifterWeight: 0.45,
    pulseWeight: 0.38,
    warpChance: 0.32,
    prismFrequency: 0.56,
    abyssMultiplier: 1.48,
    fuseScale: 0.76,
    earlyHazardAltitude: 35,
    rewardShards: 360,
    rewardXp: 560,
  },
  {
    chapter: 4,
    chapterTitle: 'Celestial Crucible',
    difficultyTier: 'Master',
    estimatedDuration: '~2m 45s',
    name: 'Chronometer',
    subtitle: 'Land 30 Perfect Snaps on razor-thin arcs',
    howToComplete:
      'Execute 30 precision Perfect Gold Snaps in a single high-speed flight. Workshop Golden Arc upgrades and Lv.2+ Precision Optics give crucial breathing room here.',
    tacticalNote: '72% sweet-spot arc width and 1.36× spin velocity — stay locked into the harmonic rhythm.',
    hudActionCue: 'Execute 30 precision gold snaps at high speed',
    goalType: 'perfects',
    goalTarget: 30,
    twoStarTarget: 40,
    threeStarTarget: 52,
    speedMultiplier: 1.36,
    sweetSpotScale: 0.72,
    hazardScale: 1.66,
    drifterWeight: 0.46,
    pulseWeight: 0.38,
    warpChance: 0.3,
    prismFrequency: 0.54,
    abyssMultiplier: 1.52,
    fuseScale: 0.74,
    earlyHazardAltitude: 35,
    rewardShards: 400,
    rewardXp: 620,
  },
  {
    chapter: 4,
    chapterTitle: 'Celestial Crucible',
    difficultyTier: 'Master',
    estimatedDuration: '~2m 45s',
    name: 'Prism Tempest',
    subtitle: 'Slice through 12 Prism Gates in the hazard storm',
    howToComplete:
      'Thread 12 cyan Prism Gates in a single marathon climb. Chain each Hyper Dash directly into high-value anchors to stay ahead of the surging abyss.',
    tacticalNote: 'Intense hazard density (+72%) — never linger on collapsing anchors between gates.',
    hudActionCue: 'Chain Hyper Dashes through 12 Prism Gates',
    goalType: 'prisms',
    goalTarget: 12,
    twoStarTarget: 16,
    threeStarTarget: 20,
    speedMultiplier: 1.38,
    sweetSpotScale: 0.72,
    hazardScale: 1.72,
    drifterWeight: 0.46,
    pulseWeight: 0.4,
    warpChance: 0.34,
    prismFrequency: 0.94,
    abyssMultiplier: 1.55,
    fuseScale: 0.72,
    earlyHazardAltitude: 30,
    rewardShards: 440,
    rewardXp: 680,
  },
  {
    chapter: 4,
    chapterTitle: 'Celestial Crucible',
    difficultyTier: 'Master',
    estimatedDuration: '~3m',
    name: 'Celestial Max',
    subtitle: 'Reach a 10× Combo streak in the Crucible',
    howToComplete:
      'Chain 9 flawless Perfect Gold Snaps in a row (or combine unbroken Perfects with Combo Crowns) to hit 10× Combo. Reach the maximum 12× Celestial cap for 3★.',
    tacticalNote: 'Zero margin for sloppiness: one off-arc snap drops you to 1×. Watch Pulse flips closely.',
    hudActionCue: 'Chain flawless gold snaps & crowns to 10× Combo',
    goalType: 'combo',
    goalTarget: 10,
    twoStarTarget: 11,
    threeStarTarget: 12,
    speedMultiplier: 1.4,
    sweetSpotScale: 0.7,
    hazardScale: 1.8,
    drifterWeight: 0.48,
    pulseWeight: 0.42,
    warpChance: 0.34,
    prismFrequency: 0.6,
    abyssMultiplier: 1.6,
    fuseScale: 0.7,
    earlyHazardAltitude: 30,
    rewardShards: 500,
    rewardXp: 760,
  },
  {
    chapter: 4,
    chapterTitle: 'Celestial Crucible',
    difficultyTier: 'Master',
    estimatedDuration: '~3m 30s',
    name: 'Celestial Crown',
    subtitle: 'Final Trial: Reach 1,450m in the Deep Void',
    howToComplete:
      'Survive all 6 atmospheric zones and break deep into the Overdrive Deep Void (1,150m+) to reach 1,450m. Master every anchor, Flow Shield, and Hyper Dash to claim the Crown.',
    tacticalNote: 'Grand Finale: 1.44× orbit velocity, 68% gold arc, relentless abyss (+65%), and max hazard pressure.',
    hudActionCue: 'Conquer all 6 zones & Deep Void to reach 1,450m',
    goalType: 'altitude',
    goalTarget: 1450,
    twoStarTarget: 1800,
    threeStarTarget: 2200,
    speedMultiplier: 1.44,
    sweetSpotScale: 0.68,
    hazardScale: 1.9,
    drifterWeight: 0.5,
    pulseWeight: 0.44,
    warpChance: 0.36,
    prismFrequency: 0.62,
    abyssMultiplier: 1.65,
    fuseScale: 0.68,
    earlyHazardAltitude: 25,
    rewardShards: 650,
    rewardXp: 1000,
  },
];

export const CAMPAIGN_MISSIONS: CampaignMission[] = RAW_MISSIONS.map((m, idx) => ({
  ...m,
  index: idx,
  seed: hashStringToSeed(`ORBITA_MISSION_V2_${idx + 1}_${m.name}`),
}));

export function getMissionByIndex(index: number): CampaignMission {
  const clamped = Math.max(0, Math.min(CAMPAIGN_MISSIONS.length - 1, index));
  return CAMPAIGN_MISSIONS[clamped];
}

export function formatMissionTargetValue(goalType: MissionGoalType, value: number): string {
  switch (goalType) {
    case 'altitude':
      return `${value.toLocaleString()}m`;
    case 'perfects':
      return `${value.toLocaleString()} Snaps`;
    case 'prisms':
      return `${value.toLocaleString()} Gates`;
    case 'combo':
      return `${value}× Combo`;
    case 'shards':
      return `${value.toLocaleString()} Shards`;
    case 'score':
      return `${value.toLocaleString()} pts`;
  }
}

export interface CompactMissionGoal {
  currentText: string;
  targetText: string;
  unit: string;
  shortTag: string;
  activeTarget: number;
  shownValue: number;
}

export function getActiveMissionTarget(mission: CampaignMission, currentValue: number): number {
  if (currentValue >= mission.twoStarTarget) return mission.threeStarTarget;
  if (currentValue >= mission.goalTarget) return mission.twoStarTarget;
  return mission.goalTarget;
}

export function formatCompactTarget(goalType: MissionGoalType, value: number): string {
  switch (goalType) {
    case 'altitude':
      return `${value.toLocaleString()}m`;
    case 'combo':
      return `${value}×`;
    default:
      return value.toLocaleString();
  }
}

export function formatCompactMissionGoal(
  goalType: MissionGoalType,
  currentValue: number,
  activeTarget: number
): CompactMissionGoal {
  const shownValue = Math.min(activeTarget, Math.max(0, currentValue));
  const unit = goalType === 'altitude' ? 'm' : goalType === 'combo' ? '×' : '';
  const shortTagMap: Record<MissionGoalType, string> = {
    altitude: 'ALT',
    perfects: 'GOLD',
    prisms: 'GATES',
    combo: 'COMBO',
    shards: 'SHARDS',
    score: 'PTS',
  };
  return {
    currentText: shownValue.toLocaleString(),
    targetText: formatCompactTarget(goalType, activeTarget),
    unit,
    shortTag: shortTagMap[goalType],
    activeTarget,
    shownValue,
  };
}

export function formatMissionGoalLabel(mission: CampaignMission, currentValue?: number): string {
  if (currentValue === undefined) {
    return formatMissionTargetValue(mission.goalType, mission.goalTarget);
  }
  const activeTarget = getActiveMissionTarget(mission, currentValue);
  const shownValue = Math.min(activeTarget, currentValue);
  return `${shownValue.toLocaleString()} / ${formatMissionTargetValue(mission.goalType, activeTarget)}`;
}

export function getMissionConditionTags(mission: CampaignMission): string[] {
  const tags: string[] = [];
  if (mission.speedMultiplier >= 1.25) {
    tags.push(`${mission.speedMultiplier.toFixed(2)}× Orbit Speed`);
  } else if (mission.speedMultiplier > 1.05) {
    tags.push(`${mission.speedMultiplier.toFixed(2)}× Speed`);
  } else {
    tags.push('Calm Orbits');
  }

  if (mission.sweetSpotScale <= 0.75) {
    tags.push('Razor Gold Arc');
  } else if (mission.sweetSpotScale <= 0.9) {
    tags.push('Tight Gold Arc');
  } else if (mission.sweetSpotScale >= 1.08) {
    tags.push('Wide Gold Arc');
  }

  if (mission.hazardScale === 0) {
    tags.push('Hazard-Free');
  } else if (mission.hazardScale >= 1.5) {
    tags.push('Extreme Hazards');
  } else if (mission.hazardScale >= 1.0) {
    tags.push('Heavy Hazards');
  } else {
    tags.push('Light Hazards');
  }

  if (mission.abyssMultiplier >= 1.35) {
    tags.push('Surging Abyss');
  } else if (mission.abyssMultiplier >= 1.15) {
    tags.push('Fast Abyss');
  }

  if (mission.fuseScale <= 0.8) {
    tags.push('Short Fuses');
  }

  return tags;
}
