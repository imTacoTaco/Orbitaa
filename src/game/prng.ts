export interface DailyChallengeConfig {
  dateKey: string;
  challengeNumber: number;
  title: string;
  modifierId: 'velocity-surge' | 'prism-rush' | 'twin-drifters' | 'golden-precision' | 'gravity-pulse';
  modifierLabel: string;
  modifierDescription: string;
  seed: number;
  bronzeTarget: number;
  silverTarget: number;
  goldTarget: number;
  speedMultiplier: number;
  sweetSpotScale: number;
  drifterWeight: number;
  prismFrequency: number;
}

export function hashStringToSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getChallengeNumber(dateKey: string): number {
  const parts = dateKey.split('-').map(Number);
  const utcDate = Date.UTC(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1);
  const epoch = Date.UTC(2026, 0, 1);
  const diffDays = Math.floor((utcDate - epoch) / 86400000);
  return Math.max(1, diffDays + 1);
}

const DAILY_MODIFIERS: Array<{
  modifierId: DailyChallengeConfig['modifierId'];
  title: string;
  modifierLabel: string;
  modifierDescription: string;
  speedMultiplier: number;
  sweetSpotScale: number;
  drifterWeight: number;
  prismFrequency: number;
}> = [
  {
    modifierId: 'prism-rush',
    title: 'Prism Runway',
    modifierLabel: 'Prism Rush',
    modifierDescription: 'Extra Hyper-Dash prism gates along the climb for massive chain speed.',
    speedMultiplier: 1.05,
    sweetSpotScale: 1.0,
    drifterWeight: 0.25,
    prismFrequency: 0.65,
  },
  {
    modifierId: 'twin-drifters',
    title: 'Sliding Rails',
    modifierLabel: 'Twin Drifters',
    modifierDescription: 'More gliding Jade anchors requiring clean horizontal rhythm.',
    speedMultiplier: 1.02,
    sweetSpotScale: 1.04,
    drifterWeight: 0.52,
    prismFrequency: 0.4,
  },
  {
    modifierId: 'velocity-surge',
    title: 'Solar Whip',
    modifierLabel: 'Velocity Surge',
    modifierDescription: 'Brisker orbits and faster tangential launches with higher score flow.',
    speedMultiplier: 1.14,
    sweetSpotScale: 1.06,
    drifterWeight: 0.3,
    prismFrequency: 0.48,
  },
  {
    modifierId: 'golden-precision',
    title: 'Needle Thread',
    modifierLabel: 'Golden Precision',
    modifierDescription: 'Tighter golden sweet-spot arcs that reward calm, focused snaps.',
    speedMultiplier: 0.98,
    sweetSpotScale: 0.84,
    drifterWeight: 0.3,
    prismFrequency: 0.45,
  },
  {
    modifierId: 'gravity-pulse',
    title: 'Pendulum Sky',
    modifierLabel: 'Gravity Pulse',
    modifierDescription: 'Frequent reversing Saffron pulse anchors that flip your spin mid-swing.',
    speedMultiplier: 1.06,
    sweetSpotScale: 1.0,
    drifterWeight: 0.32,
    prismFrequency: 0.5,
  },
];

export function getDailyChallenge(dateKey: string = getLocalDateKey()): DailyChallengeConfig {
  const challengeNumber = getChallengeNumber(dateKey);
  const seed = hashStringToSeed(`ORBITA_DAILY_${dateKey}`);
  const mod = DAILY_MODIFIERS[challengeNumber % DAILY_MODIFIERS.length];

  return {
    dateKey,
    challengeNumber,
    title: mod.title,
    modifierId: mod.modifierId,
    modifierLabel: mod.modifierLabel,
    modifierDescription: mod.modifierDescription,
    seed,
    bronzeTarget: 650,
    silverTarget: 1500,
    goldTarget: 2800,
    speedMultiplier: mod.speedMultiplier,
    sweetSpotScale: mod.sweetSpotScale,
    drifterWeight: mod.drifterWeight,
    prismFrequency: mod.prismFrequency,
  };
}

export function getPreviousDateKey(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1));
  d.setUTCDate(d.getUTCDate() - 1);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns a deterministic Monday-based ISO week identifier (e.g. "2026-W50").
 */
export function getIsoWeekKey(dateKey: string = getLocalDateKey()): string {
  const parts = dateKey.split('-').map(Number);
  const d = new Date(Date.UTC(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1));
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Returns remaining whole days until next Monday reset (1..7).
 */
export function getDaysLeftInWeek(dateKey: string = getLocalDateKey()): number {
  const parts = dateKey.split('-').map(Number);
  const d = new Date(Date.UTC(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1));
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  return Math.max(1, 8 - dayNum);
}

/**
 * Returns monthly season identifier (e.g. "2026-12").
 */
export function getSeasonKey(dateKey: string = getLocalDateKey()): string {
  const parts = dateKey.split('-');
  const year = parts[0] || '2026';
  const month = (parts[1] || '01').padStart(2, '0');
  return `${year}-${month}`;
}

const SEASON_TITLES = [
  'Frost Astrolabe',
  'Ivory Eclipse',
  'Vernal Drift',
  'Prism Bloom',
  'Amber Zenith',
  'Solstice Crown',
  'Helios Spire',
  'Perseid Forge',
  'Equinox Veil',
  'Obsidian Tide',
  'Nebula Loom',
  'Winter Solstice',
];

export function getSeasonName(seasonKey: string): string {
  const parts = seasonKey.split('-').map(Number);
  const monthIdx = Math.max(0, Math.min(11, (parts[1] || 1) - 1));
  return SEASON_TITLES[monthIdx] ?? 'Solstice Odyssey';
}

export function getDaysLeftInSeason(dateKey: string = getLocalDateKey()): number {
  const parts = dateKey.split('-').map(Number);
  const year = parts[0] || 2026;
  const month = parts[1] || 1;
  const day = parts[2] || 1;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Math.max(1, daysInMonth - day + 1);
}

