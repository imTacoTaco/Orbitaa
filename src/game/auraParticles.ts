import { CosmeticRarity, GameSkin } from './skins';

export type OrbParticleArchetype =
  | 'none'
  | 'solar-embers'
  | 'celestial-filigree'
  | 'mercury-vortex'
  | 'prismatic-refraction'
  | 'pearlescent-effervescence'
  | 'disco-stardust'
  | 'diamond-sparkle'
  | 'sugar-glint'
  | 'telemetry-ping'
  | 'atelier-shimmer';

/** 0 = soft bokeh/bubble, 1 = 4-point jewelry star glint, 2 = diamond crystal facet */
export type AuraGlintShape = 0 | 1 | 2;

export interface OrbParticleAuraConfig {
  enabled: boolean;
  archetype: OrbParticleArchetype;
  rarity: CosmeticRarity;
  shardCount: number;
  glintCount: number;
  glintShape: AuraGlintShape;
  innerRadiusMult: number;
  outerRadiusMult: number;
  orbitSpeed: number;
  riseSpeed: number;
  colors: [string, string, string];
  glintSizeScale: number;
  shardSizeScale: number;
  emissiveBoost: number;
}

export interface AuraParticleSample {
  x: number;
  y: number;
  z: number;
  scale: number;
  opacity: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  colorIndex: 0 | 1 | 2;
}

export const MAX_ORB_AURA_SHARDS = 28;
export const MAX_ORB_AURA_GLINTS = 36;

function resolveArchetype(skin: GameSkin): OrbParticleArchetype {
  if (skin.rarity === 'signature') {
    return 'none';
  }
  if (skin.id === 'disco-orb' || skin.orbShape === 'disco') {
    return 'disco-stardust';
  }
  if (skin.id === 'solar-gold' || skin.auraStyle === 'solarCorona') {
    return 'solar-embers';
  }
  if (skin.id === 'celestial-crown' || skin.auraStyle === 'crownRing') {
    return 'celestial-filigree';
  }
  if (skin.id === 'hypernova-chrome' || skin.auraStyle === 'satellites') {
    return 'mercury-vortex';
  }
  if (skin.auraStyle === 'prismHalo') {
    return 'prismatic-refraction';
  }
  if (skin.auraStyle === 'bubbles') {
    return 'pearlescent-effervescence';
  }
  if (skin.auraStyle === 'diamondHands') {
    return 'diamond-sparkle';
  }
  if (skin.auraStyle === 'sprinkles') {
    return 'sugar-glint';
  }
  if (skin.auraStyle === 'alertPing') {
    return 'telemetry-ping';
  }
  return 'atelier-shimmer';
}

function tierCounts(rarity: CosmeticRarity): { shards: number; glints: number } {
  switch (rarity) {
    case 'mythic':
      return { shards: 24, glints: 34 };
    case 'artisan':
      return { shards: 16, glints: 24 };
    case 'viral':
      return { shards: 14, glints: 22 };
    case 'couture':
      return { shards: 10, glints: 16 };
    case 'signature':
    default:
      return { shards: 0, glints: 0 };
  }
}

function resolvePalette(
  skin: GameSkin,
  archetype: OrbParticleArchetype
): [string, string, string] {
  const core = skin.palette.orbCore;
  const ring = skin.palette.orbRing;
  const trail = skin.palette.trail;

  switch (archetype) {
    case 'solar-embers':
      return ['#F59E0B', '#FDE047', '#EA580C'];
    case 'celestial-filigree':
      return [core, '#F59E0B', ring === '#18181B' ? '#FDE68A' : ring];
    case 'prismatic-refraction':
      return [core, trail, '#38BDF8'];
    case 'pearlescent-effervescence':
      return ['#38BDF8', '#F472B6', '#BAE6FD'];
    case 'disco-stardust':
      return ['#F472B6', '#38BDF8', '#FACC15'];
    case 'diamond-sparkle':
      return ['#22C55E', '#38BDF8', '#FDE047'];
    case 'sugar-glint':
      return ['#F472B6', '#F59E0B', '#38BDF8'];
    case 'telemetry-ping':
      return ['#EF4444', '#38BDF8', '#FACC15'];
    case 'mercury-vortex':
    case 'atelier-shimmer':
    default:
      return [core, trail, ring];
  }
}

export function resolveOrbParticleAuraConfig(skin: GameSkin): OrbParticleAuraConfig {
  const archetype = resolveArchetype(skin);
  if (archetype === 'none') {
    return {
      enabled: false,
      archetype: 'none',
      rarity: skin.rarity,
      shardCount: 0,
      glintCount: 0,
      glintShape: 1,
      innerRadiusMult: 1.25,
      outerRadiusMult: 1.8,
      orbitSpeed: 0.9,
      riseSpeed: 0,
      colors: [skin.palette.orbCore, skin.palette.trail, skin.palette.orbRing],
      glintSizeScale: 0,
      shardSizeScale: 0,
      emissiveBoost: 0.2,
    };
  }

  const { shards, glints } = tierCounts(skin.rarity);
  const colors = resolvePalette(skin, archetype);
  const isMythic = skin.rarity === 'mythic';
  const isArtisan = skin.rarity === 'artisan';

  let glintShape: AuraGlintShape = 1;
  let innerRadiusMult = 1.28;
  let outerRadiusMult = isMythic ? 2.45 : isArtisan ? 2.18 : 1.96;
  let orbitSpeed = 1.05;
  let riseSpeed = 0.0;
  let glintSizeScale = isMythic ? 1.18 : isArtisan ? 1.02 : 0.9;
  let shardSizeScale = isMythic ? 1.12 : isArtisan ? 0.96 : 0.84;
  let emissiveBoost = isMythic ? 0.68 : isArtisan ? 0.48 : 0.36;

  switch (archetype) {
    case 'solar-embers':
      glintShape = 2;
      innerRadiusMult = 1.18;
      outerRadiusMult = isMythic ? 2.65 : 2.25;
      orbitSpeed = 1.25;
      riseSpeed = 1.35;
      break;
    case 'celestial-filigree':
      glintShape = 1;
      innerRadiusMult = 1.38;
      outerRadiusMult = isMythic ? 2.55 : 2.12;
      orbitSpeed = 0.92;
      riseSpeed = 0.16;
      break;
    case 'mercury-vortex':
      glintShape = 2;
      innerRadiusMult = 1.3;
      outerRadiusMult = isMythic ? 2.45 : 2.08;
      orbitSpeed = 1.48;
      riseSpeed = 0.0;
      break;
    case 'prismatic-refraction':
      glintShape = 2;
      innerRadiusMult = 1.34;
      outerRadiusMult = 2.22;
      orbitSpeed = 0.85;
      riseSpeed = 0.22;
      break;
    case 'pearlescent-effervescence':
      glintShape = 0;
      innerRadiusMult = 1.15;
      outerRadiusMult = 2.35;
      orbitSpeed = 0.55;
      riseSpeed = 1.15;
      glintSizeScale = 1.25;
      shardSizeScale = 0.72;
      break;
    case 'disco-stardust':
      glintShape = 1;
      innerRadiusMult = 1.32;
      outerRadiusMult = 2.38;
      orbitSpeed = 1.15;
      riseSpeed = 0.0;
      glintSizeScale = 1.22;
      break;
    case 'diamond-sparkle':
      glintShape = 2;
      innerRadiusMult = 1.25;
      outerRadiusMult = 2.32;
      orbitSpeed = 1.12;
      riseSpeed = 0.95;
      break;
    case 'sugar-glint':
      glintShape = 1;
      innerRadiusMult = 1.28;
      outerRadiusMult = 2.08;
      orbitSpeed = 0.96;
      riseSpeed = 0.28;
      break;
    case 'telemetry-ping':
      glintShape = 2;
      innerRadiusMult = 1.38;
      outerRadiusMult = 2.02;
      orbitSpeed = 1.65;
      riseSpeed = 0.0;
      break;
    case 'atelier-shimmer':
    default:
      glintShape = 1;
      innerRadiusMult = 1.32;
      outerRadiusMult = 1.92;
      orbitSpeed = 0.72;
      riseSpeed = 0.14;
      glintSizeScale = 0.86;
      shardSizeScale = 0.78;
      break;
  }

  return {
    enabled: true,
    archetype,
    rarity: skin.rarity,
    shardCount: Math.min(MAX_ORB_AURA_SHARDS, shards),
    glintCount: Math.min(MAX_ORB_AURA_GLINTS, glints),
    glintShape,
    innerRadiusMult,
    outerRadiusMult,
    orbitSpeed,
    riseSpeed,
    colors,
    glintSizeScale,
    shardSizeScale,
    emissiveBoost,
  };
}

/** Deterministic pseudo-random helper in [0, 1) with zero allocations. */
function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Evaluates a single aura particle's local 3D offset, scale, opacity, and Euler spin.
 * Writes directly into `out` to guarantee zero GC allocations inside the render loop.
 */
export function evaluateOrbAuraParticle(
  config: OrbParticleAuraConfig,
  index: number,
  total: number,
  orbRadius: number,
  elapsedTime: number,
  speedNorm: number,
  feverActive: boolean,
  isGlintLayer: boolean,
  out: AuraParticleSample
): void {
  if (!config.enabled || total <= 0) {
    out.x = 0;
    out.y = 0;
    out.z = 0;
    out.scale = 0;
    out.opacity = 0;
    out.rotX = 0;
    out.rotY = 0;
    out.rotZ = 0;
    out.colorIndex = 0;
    return;
  }

  const seed = index * 1.73 + (isGlintLayer ? 71.3 : 13.7);
  const h1 = hash01(seed);
  const h2 = hash01(seed + 19.1);
  const h3 = hash01(seed + 41.7);
  const frac = index / Math.max(1, total);

  const feverBoost = feverActive ? 1.24 : 1.0;
  const speedBoost = 1 + Math.min(0.65, speedNorm * 0.45);
  const rInner = orbRadius * config.innerRadiusMult;
  const rOuter = orbRadius * config.outerRadiusMult;
  const rSpan = rOuter - rInner;

  let x = 0;
  let y = 0;
  let z = 0;
  let opacity = 0.85;
  let scale = 1.0;

  switch (config.archetype) {
    case 'solar-embers': {
      // Rising helical thermal convection embers + warm crown flecks
      const cycle = (elapsedTime * (0.48 + h1 * 0.36) * config.riseSpeed + h2) % 1;
      const lifeEnv = Math.sin(cycle * Math.PI);
      const swirlAngle = frac * Math.PI * 2 + elapsedTime * config.orbitSpeed * (0.8 + h3 * 0.6) + cycle * 2.4;
      const rad = rInner * 0.88 + (0.28 + h1 * 0.72) * rSpan * (0.55 + cycle * 0.65);
      x = Math.cos(swirlAngle) * rad;
      y = -orbRadius * 0.45 + cycle * orbRadius * 2.85 + Math.sin(swirlAngle * 2) * orbRadius * 0.14;
      z = Math.sin(swirlAngle) * rad * 0.58;
      scale = (0.45 + lifeEnv * 0.82) * (0.75 + h3 * 0.5);
      opacity = Math.min(1, lifeEnv * 1.15);
      break;
    }

    case 'celestial-filigree': {
      // Counter-rotating dual inclined Keplerian filigree ellipses with crisp twinkling nodes
      const band = index % 2;
      const dir = band === 0 ? 1 : -1;
      const tiltX = band === 0 ? 0.92 : -0.84;
      const tiltY = band === 0 ? 0.34 : -0.46;
      const angle = frac * Math.PI * 2 + elapsedTime * config.orbitSpeed * dir * speedBoost * (band === 0 ? 1 : 0.78);
      const rad = rInner + (band === 0 ? 0.22 : 0.74) * rSpan + Math.sin(elapsedTime * 1.9 + h2 * 6.28) * orbRadius * 0.08;
      const px = Math.cos(angle) * rad;
      const py = Math.sin(angle) * rad;
      // Rotate into inclined orbital plane
      const cy = py * Math.cos(tiltX);
      const cz = py * Math.sin(tiltX);
      x = px * Math.cos(tiltY) + cz * Math.sin(tiltY);
      y = cy + Math.sin(elapsedTime * 1.4 + seed) * orbRadius * 0.08;
      z = -px * Math.sin(tiltY) + cz * Math.cos(tiltY);
      const twinkle = 0.55 + 0.45 * Math.sin(elapsedTime * (3.2 + h1 * 2.4) + h2 * 6.28);
      scale = (0.58 + twinkle * 0.52) * (band === 0 ? 1.05 : 0.84);
      opacity = 0.48 + twinkle * 0.52;
      break;
    }

    case 'mercury-vortex': {
      // Triple-ribbon precision orbital stream with crisp liquid-chrome acceleration
      const ribbon = index % 3;
      const inclination = (ribbon - 1) * 0.62;
      const angle = frac * Math.PI * 2 + elapsedTime * config.orbitSpeed * speedBoost * (0.9 + ribbon * 0.14);
      const rad = rInner + (0.18 + h1 * 0.78) * rSpan;
      const px = Math.cos(angle) * rad;
      const py = Math.sin(angle) * rad;
      x = px;
      y = py * Math.cos(inclination);
      z = py * Math.sin(inclination) + Math.cos(angle * 2) * orbRadius * 0.14;
      const shimmer = 0.62 + 0.38 * Math.sin(elapsedTime * 4.2 + seed);
      scale = (0.55 + shimmer * 0.5) * (0.72 + h3 * 0.48);
      opacity = 0.55 + shimmer * 0.45;
      break;
    }

    case 'prismatic-refraction': {
      // Hexagonal crystal lattice orbit with crisp faceted breathing
      const vertexIdx = index % 6;
      const nextIdx = (vertexIdx + 1) % 6;
      const edgeT = (elapsedTime * config.orbitSpeed * 0.32 + h1) % 1;
      const a0 = (vertexIdx * Math.PI) / 3 + elapsedTime * 0.28;
      const a1 = (nextIdx * Math.PI) / 3 + elapsedTime * 0.28;
      const rad = rInner + (0.28 + h2 * 0.68) * rSpan;
      const lx = Math.cos(a0) * (1 - edgeT) + Math.cos(a1) * edgeT;
      const ly = Math.sin(a0) * (1 - edgeT) + Math.sin(a1) * edgeT;
      const tilt = (index % 2 === 0 ? 0.52 : -0.44);
      x = lx * rad;
      y = ly * rad * Math.cos(tilt) + Math.sin(elapsedTime * 1.8 + h3 * 6.28) * orbRadius * 0.12;
      z = ly * rad * Math.sin(tilt);
      const refract = 0.5 + 0.5 * Math.sin(elapsedTime * 3.6 + h1 * 6.28);
      scale = (0.55 + refract * 0.58) * (0.76 + h3 * 0.4);
      opacity = 0.5 + refract * 0.5;
      break;
    }

    case 'pearlescent-effervescence': {
      // Buoyant rising soap / boba micro-bubbles swaying softly then popping at apex
      const cycle = (elapsedTime * (0.38 + h1 * 0.28) * config.riseSpeed + h2) % 1;
      const popFade = cycle < 0.84 ? Math.min(1, cycle / 0.16) : Math.max(0, (1 - cycle) / 0.16);
      const sway = Math.sin(elapsedTime * (1.8 + h3 * 1.4) + h2 * 6.28) * orbRadius * 0.34;
      const baseAngle = frac * Math.PI * 2;
      const spreadR = rInner * 0.72 + h1 * rSpan * 0.7;
      x = Math.cos(baseAngle) * spreadR + sway;
      y = -orbRadius * 0.55 + cycle * orbRadius * 2.75;
      z = Math.sin(baseAngle) * spreadR * 0.55;
      scale = (0.45 + cycle * 0.65) * popFade * (0.75 + h3 * 0.45);
      opacity = popFade * 0.92;
      break;
    }

    case 'disco-stardust': {
      // Spherical studio mirror-ball constellation bursting with rhythmic specular glints
      const phi = Math.acos(1 - 2 * ((index + 0.5) / Math.max(1, total)));
      const theta = index * 2.39996 + elapsedTime * config.orbitSpeed * 0.85;
      const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * (4.4 + h1 * 2.2) + h2 * 6.28);
      const rad = rInner + (0.25 + h3 * 0.72) * rSpan + pulse * orbRadius * 0.16;
      x = Math.sin(phi) * Math.cos(theta) * rad;
      y = Math.cos(phi) * rad;
      z = Math.sin(phi) * Math.sin(theta) * rad * 0.65;
      scale = 0.32 + Math.pow(pulse, 1.8) * 1.05;
      opacity = 0.35 + Math.pow(pulse, 1.4) * 0.65;
      break;
    }

    case 'diamond-sparkle': {
      // Crisp ascending emerald-diamond chart glints
      const cycle = (elapsedTime * (0.46 + h1 * 0.3) + h2) % 1;
      const env = Math.sin(cycle * Math.PI);
      const angle = frac * Math.PI * 2 + elapsedTime * config.orbitSpeed * 0.7;
      const rad = rInner + (0.2 + h3 * 0.72) * rSpan;
      x = Math.cos(angle) * rad * 0.92;
      y = -orbRadius * 0.55 + cycle * orbRadius * 2.55;
      z = Math.sin(angle) * rad * 0.48;
      scale = (0.42 + env * 0.78) * (0.8 + h1 * 0.38);
      opacity = Math.min(1, env * 1.15);
      break;
    }

    case 'sugar-glint': {
      // Gentle whimsical zero-G tumbling pastel micro-crystals
      const angle = frac * Math.PI * 2 + elapsedTime * config.orbitSpeed * (index % 2 === 0 ? 1 : -0.82);
      const rad = rInner + (0.18 + h1 * 0.78) * rSpan;
      x = Math.cos(angle) * rad;
      y = Math.sin(angle) * rad * 0.82 + Math.sin(elapsedTime * 2.2 + h2 * 6.28) * orbRadius * 0.22;
      z = Math.sin(angle * 2) * orbRadius * 0.45;
      const twinkle = 0.6 + 0.4 * Math.sin(elapsedTime * 3.4 + seed);
      scale = (0.52 + twinkle * 0.52) * (0.78 + h3 * 0.4);
      opacity = 0.58 + twinkle * 0.42;
      break;
    }

    case 'telemetry-ping': {
      // Crisp radar sweep pips pulsing in tight orbital arcs
      const angle = frac * Math.PI * 2 + elapsedTime * config.orbitSpeed;
      const rad = rInner + (index % 2 === 0 ? 0.16 : 0.68) * rSpan;
      const ping = Math.pow(0.5 + 0.5 * Math.sin(elapsedTime * 5.2 - frac * Math.PI * 2), 2.2);
      x = Math.cos(angle) * rad;
      y = Math.sin(angle) * rad * 0.88;
      z = Math.cos(angle) * orbRadius * 0.32;
      scale = 0.42 + ping * 0.78;
      opacity = 0.38 + ping * 0.62;
      break;
    }

    case 'atelier-shimmer':
    default: {
      // Restrained champagne gallery micro-glints for minimalist Couture orbs
      const angle = frac * Math.PI * 2 + elapsedTime * config.orbitSpeed * (index % 2 === 0 ? 1 : -0.7);
      const rad = rInner + (0.2 + h1 * 0.75) * rSpan;
      x = Math.cos(angle) * rad;
      y = Math.sin(angle) * rad * 0.78 + Math.sin(elapsedTime * 1.5 + h2 * 6.28) * orbRadius * 0.16;
      z = Math.sin(angle) * rad * 0.42;
      const glow = 0.45 + 0.55 * Math.sin(elapsedTime * (2.4 + h3 * 1.6) + h2 * 6.28);
      scale = (0.45 + glow * 0.52) * (0.76 + h1 * 0.36);
      opacity = 0.42 + glow * 0.54;
      break;
    }
  }

  out.x = x;
  out.y = y;
  out.z = z;
  out.scale = scale * (isGlintLayer ? config.glintSizeScale : config.shardSizeScale) * feverBoost;
  out.opacity = Math.max(0, Math.min(1, opacity * (feverActive ? 1.15 : 1)));
  out.rotX = elapsedTime * (1.2 + h1 * 1.4) + h2 * 6.28;
  out.rotY = elapsedTime * (1.5 + h2 * 1.3) + h3 * 6.28;
  out.rotZ = elapsedTime * (0.9 + h3 * 1.1) + h1 * 6.28;
  out.colorIndex = (index % 3) as 0 | 1 | 2;
}
