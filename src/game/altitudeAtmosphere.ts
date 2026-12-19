/**
 * Pure, decoupled altitude atmosphere & climbing pace calculations.
 * Shifts the 3D sky, horizon fog, lighting tint, and high-altitude starfield
 * smoothly as the player climbs higher, while preserving light/dark world readability.
 */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface AltitudeAtmosphereBasePalette {
  bgTop: string;
  bgBottom: string;
  accentColor: string;
  secondaryColor: string;
}

export interface AltitudeAtmosphereSample {
  topRgb: RgbColor;
  bottomRgb: RgbColor;
  fogRgb: RgbColor;
  accentRgb: RgbColor;
  secondaryRgb: RgbColor;
  rimRgb: RgbColor;
  /** 0..1 progress from 0m to 1150m (Deep Void). */
  altitudeProgress: number;
  /** 0..1 starfield & upper-atmosphere shimmer intensity (emerges above ~180m). */
  starIntensity: number;
  /** 0..1 subtle vertical slipstream wind streak intensity (emerges above ~100m). */
  slipstreamIntensity: number;
  /** Multiplier applied to base fog density (thins slightly at extreme altitude). */
  fogDensityScale: number;
  /** Blend factor from base world palette toward altitude atmosphere stop (0 at 0m). */
  blendStrength: number;
}

export interface AltitudePaceParams {
  /** Overall climbing & map movement pace multiplier (1.00x at 0m -> ~1.44x at 1150m -> up to 1.62x overdrive). */
  mapSpeedMultiplier: number;
  /** Gravity scaling to match faster launch velocities so arcs stay crisp and punchy. */
  gravityScale: number;
  /** Background prop / parallax scroll acceleration multiplier (1.0x -> 2.4x+). */
  parallaxSpeedScale: number;
  /** Subtle dynamic camera FOV widening in degrees (0 deg -> +4.2 deg). */
  fovBonusDeg: number;
  /** Camera vertical tracking damping multiplier so the viewport keeps pace smoothly. */
  cameraFollowMultiplier: number;
}

interface AltitudeStopColors {
  top: RgbColor;
  bottom: RgbColor;
  accent: RgbColor;
  secondary: RgbColor;
}

interface AltitudeAtmosphereStop {
  altitude: number;
  blendStrength: number;
  light: AltitudeStopColors;
  dark: AltitudeStopColors;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return { r: 0.95, g: 0.94, b: 0.92 };
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

function lerpRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  const c = Math.max(0, Math.min(1, t));
  return {
    r: a.r + (b.r - a.r) * c,
    g: a.g + (b.g - a.g) * c,
    b: a.b + (b.b - a.b) * c,
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 6 curated atmospheric elevation stops aligned to ORBITA's 6 Altitude Zones.
 * Light-world stops remain luminous and gallery-refined so dark HUD ink stays razor-sharp;
 * dark-world stops deepen from obsidian into sapphire, amber-dusk, nebula rose, and astral indigo.
 */
export const ALTITUDE_ATMOSPHERE_STOPS: AltitudeAtmosphereStop[] = [
  {
    // 0m · Troposphere: 100% authentic chosen Background World palette
    altitude: 0,
    blendStrength: 0,
    light: {
      top: hexToRgb('#EFE9DF'),
      bottom: hexToRgb('#FAF7F2'),
      accent: hexToRgb('#0EA5E9'),
      secondary: hexToRgb('#38BDF8'),
    },
    dark: {
      top: hexToRgb('#07111B'),
      bottom: hexToRgb('#0F2230'),
      accent: hexToRgb('#2EE6B8'),
      secondary: hexToRgb('#FF5E3A'),
    },
  },
  {
    // 120m · Stratosphere: Glacial Aurora Emerald-Teal
    altitude: 120,
    blendStrength: 0.58,
    light: {
      top: hexToRgb('#CDE3F7'),
      bottom: hexToRgb('#EFF6FD'),
      accent: hexToRgb('#0EA5E9'),
      secondary: hexToRgb('#10B981'),
    },
    dark: {
      top: hexToRgb('#061E24'),
      bottom: hexToRgb('#0E3940'),
      accent: hexToRgb('#2EE6B8'),
      secondary: hexToRgb('#38BDF8'),
    },
  },
  {
    // 280m · Mesosphere: Molten Ember & Champagne Alpenglow
    altitude: 280,
    blendStrength: 0.74,
    light: {
      top: hexToRgb('#F6D8B4'),
      bottom: hexToRgb('#FCF2E2'),
      accent: hexToRgb('#F59E0B'),
      secondary: hexToRgb('#FB7185'),
    },
    dark: {
      top: hexToRgb('#22131E'),
      bottom: hexToRgb('#3D1F25'),
      accent: hexToRgb('#FFCA3A'),
      secondary: hexToRgb('#FF5E3A'),
    },
  },
  {
    // 500m · Thermosphere: Crimson Solar Horizon
    altitude: 500,
    blendStrength: 0.84,
    light: {
      top: hexToRgb('#F0C4D4'),
      bottom: hexToRgb('#FBE8E3'),
      accent: hexToRgb('#F97316'),
      secondary: hexToRgb('#EC4899'),
    },
    dark: {
      top: hexToRgb('#2B0E1D'),
      bottom: hexToRgb('#4D1A2B'),
      accent: hexToRgb('#FF5E3A'),
      secondary: hexToRgb('#FFCA3A'),
    },
  },
  {
    // 800m · Exosphere: Royal Cobalt & Electric Jade Aurora
    altitude: 800,
    blendStrength: 0.9,
    light: {
      top: hexToRgb('#D4CCF5'),
      bottom: hexToRgb('#EFE8FB'),
      accent: hexToRgb('#EC4899'),
      secondary: hexToRgb('#6366F1'),
    },
    dark: {
      top: hexToRgb('#0A1536'),
      bottom: hexToRgb('#172C56'),
      accent: hexToRgb('#2EE6B8'),
      secondary: hexToRgb('#818CF8'),
    },
  },
  {
    // 1150m+ · Deep Void: Celestial Obsidian & Molten Gold Zenith
    altitude: 1150,
    blendStrength: 0.95,
    light: {
      top: hexToRgb('#C3BBEE'),
      bottom: hexToRgb('#E2DDF8'),
      accent: hexToRgb('#A855F7'),
      secondary: hexToRgb('#F59E0B'),
    },
    dark: {
      top: hexToRgb('#070616'),
      bottom: hexToRgb('#1A1036'),
      accent: hexToRgb('#FFCA3A'),
      secondary: hexToRgb('#C084FC'),
    },
  },
];

/**
 * Computes continuous altitude-driven sky, fog, lighting accent, starfield, and
 * slipstream atmosphere values for any altitude >= 0m.
 */
export function computeAltitudeAtmosphere(
  altitude: number,
  basePalette: AltitudeAtmosphereBasePalette,
  isDark: boolean
): AltitudeAtmosphereSample {
  const safeAlt = Math.max(0, altitude);
  const stops = ALTITUDE_ATMOSPHERE_STOPS;

  let low = stops[0];
  let high = stops[stops.length - 1];
  let localT = 0;

  if (safeAlt >= stops[stops.length - 1].altitude) {
    low = stops[stops.length - 1];
    high = stops[stops.length - 1];
    localT = 1;
  } else {
    for (let i = 0; i < stops.length - 1; i++) {
      if (safeAlt >= stops[i].altitude && safeAlt <= stops[i + 1].altitude) {
        low = stops[i];
        high = stops[i + 1];
        localT = smoothstep(low.altitude, high.altitude, safeAlt);
        break;
      }
    }
  }

  const lowSet = isDark ? low.dark : low.light;
  const highSet = isDark ? high.dark : high.light;

  const targetTop = lerpRgb(lowSet.top, highSet.top, localT);
  const targetBottom = lerpRgb(lowSet.bottom, highSet.bottom, localT);
  const targetAccent = lerpRgb(lowSet.accent, highSet.accent, localT);
  const targetSecondary = lerpRgb(lowSet.secondary, highSet.secondary, localT);

  const blendStrength = low.blendStrength + (high.blendStrength - low.blendStrength) * localT;

  const baseTop = hexToRgb(basePalette.bgTop);
  const baseBottom = hexToRgb(basePalette.bgBottom);
  const baseAccent = hexToRgb(basePalette.accentColor);
  const baseSecondary = hexToRgb(basePalette.secondaryColor);

  const topRgb = lerpRgb(baseTop, targetTop, blendStrength);
  const bottomRgb = lerpRgb(baseBottom, targetBottom, blendStrength);
  const accentRgb = lerpRgb(baseAccent, targetAccent, blendStrength * 0.9);
  const secondaryRgb = lerpRgb(baseSecondary, targetSecondary, blendStrength * 0.85);
  const fogRgb = lerpRgb(bottomRgb, topRgb, 0.45);
  const rimRgb = lerpRgb(baseAccent, targetAccent, Math.min(1, blendStrength * 0.95));

  const altitudeProgress = Math.min(1, safeAlt / 1150);
  // Subtle celestial stars fade in from Stratosphere/Mesosphere upward
  const starIntensity = smoothstep(140, 880, safeAlt);
  // Delicate vertical airflow/slipstream lines emerge smoothly as speed builds
  const slipstreamIntensity = smoothstep(80, 720, safeAlt);
  // Atmosphere opens up slightly as you climb toward space
  const fogDensityScale = 1 - altitudeProgress * 0.24;

  return {
    topRgb,
    bottomRgb,
    fogRgb,
    accentRgb,
    secondaryRgb,
    rimRgb,
    altitudeProgress,
    starIntensity,
    slipstreamIntensity,
    fogDensityScale,
    blendStrength,
  };
}

/**
 * Computes continuous altitude-based climbing & map movement pace escalation.
 * Higher altitudes feel genuinely faster, crisper, and more exhilarating while
 * staying fair and readable.
 */
export function computeAltitudePace(altitude: number): AltitudePaceParams {
  const safeAlt = Math.max(0, altitude);
  const t = Math.min(1, safeAlt / 1150);
  const overdrive = safeAlt > 1150 ? Math.min(1.25, (safeAlt - 1150) / 1400) : 0;

  // Smooth curve: 1.00x at 0m -> ~1.06x at 120m -> ~1.13x at 280m -> ~1.22x at 500m -> ~1.33x at 800m -> 1.44x at 1150m -> up to 1.62x in Overdrive
  const mapSpeedMultiplier = Number((1 + t * 0.44 + overdrive * 0.144).toFixed(3));
  // Gravity scales slightly super-linearly with speed so arcs tighten rather than floating out of bounds
  const gravityScale = Number(Math.pow(mapSpeedMultiplier, 1.32).toFixed(3));
  // Background architecture, motes, and atmospheric wash rush past noticeably faster as you ascend
  const parallaxSpeedScale = Number((1 + t * 1.35 + overdrive * 0.55).toFixed(3));
  // Subtle wide-angle speed sensation (0 deg -> +3.8 deg at Deep Void, up to +4.8 deg in Overdrive)
  const fovBonusDeg = Number((t * 3.8 + overdrive * 0.8).toFixed(2));
  // Camera vertical follow tightens proportionally to keep fast launches centered
  const cameraFollowMultiplier = Number((1 + t * 0.55 + overdrive * 0.2).toFixed(3));

  return {
    mapSpeedMultiplier,
    gravityScale,
    parallaxSpeedScale,
    fovBonusDeg,
    cameraFollowMultiplier,
  };
}
