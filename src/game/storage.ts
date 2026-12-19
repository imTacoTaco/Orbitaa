import { CAMPAIGN_MISSIONS } from './missions';
import { normalizeMonetizationState } from './monetization';
import {
  createDefaultProfile,
  normalizeDailyQuestDayState,
  normalizeSeasonOdysseyState,
  normalizeWeeklyProgressState,
  PlayerProfile,
  UpgradeLevels,
} from './rules';
import {
  BACKGROUND_WORLDS,
  BackgroundWorldId,
  GAME_SKINS,
  TRAIL_STYLES,
  TrailStyleId,
} from './skins';

const STORAGE_KEY = 'orbita_player_profile_v1';

export function loadPlayerProfile(): PlayerProfile {
  const defaults = createDefaultProfile();
  if (typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const validSkinIds = new Set(GAME_SKINS.map((s) => s.id));
    const validTrailIds = new Set(TRAIL_STYLES.map((t) => t.id));
    const validBgIds = new Set(BACKGROUND_WORLDS.map((b) => b.id));

    const unlockedSkins = Array.isArray(parsed.unlockedSkins)
      ? Array.from(
          new Set(['solstice', ...parsed.unlockedSkins.filter((id) => validSkinIds.has(id))])
        )
      : defaults.unlockedSkins;

    const equippedSkinId =
      typeof parsed.equippedSkinId === 'string' && unlockedSkins.includes(parsed.equippedSkinId)
        ? parsed.equippedSkinId
        : 'solstice';

    const unlockedTrails: TrailStyleId[] = Array.isArray(parsed.unlockedTrails)
      ? (Array.from(
          new Set([
            'ribbon',
            ...parsed.unlockedTrails.filter((id): id is TrailStyleId =>
              validTrailIds.has(id as TrailStyleId)
            ),
          ])
        ) as TrailStyleId[])
      : defaults.unlockedTrails;

    const equippedTrailId: TrailStyleId =
      typeof parsed.equippedTrailId === 'string' &&
      unlockedTrails.includes(parsed.equippedTrailId as TrailStyleId)
        ? (parsed.equippedTrailId as TrailStyleId)
        : 'ribbon';

    const unlockedBackgrounds: BackgroundWorldId[] = Array.isArray(parsed.unlockedBackgrounds)
      ? (Array.from(
          new Set([
            'nocturne',
            'atelier',
            ...parsed.unlockedBackgrounds.filter((id): id is BackgroundWorldId =>
              validBgIds.has(id as BackgroundWorldId)
            ),
          ])
        ) as BackgroundWorldId[])
      : defaults.unlockedBackgrounds;

    let equippedBackgroundId: BackgroundWorldId =
      typeof parsed.equippedBackgroundId === 'string' &&
      unlockedBackgrounds.includes(parsed.equippedBackgroundId as BackgroundWorldId)
        ? (parsed.equippedBackgroundId as BackgroundWorldId)
        : 'nocturne';

    // One-time seamless migration so returning players on the legacy beige default
    // immediately experience the redesigned Nocturne Observatory palette (Atelier stays unlocked).
    const THEME_MIGRATION_KEY = 'orbita_palette_v2_nocturne';
    try {
      if (!window.localStorage.getItem(THEME_MIGRATION_KEY)) {
        if (equippedBackgroundId === 'atelier') {
          equippedBackgroundId = 'nocturne';
        }
        window.localStorage.setItem(THEME_MIGRATION_KEY, '1');
      }
    } catch {
      // Ignore storage access errors
    }

    const rawUpgrades = (parsed.upgrades ?? {}) as Partial<UpgradeLevels>;
    const upgrades: UpgradeLevels = {
      tetherReach: Math.max(0, Math.min(8, Math.round(Number(rawUpgrades.tetherReach) || 0))),
      sweetArc: Math.max(0, Math.min(8, Math.round(Number(rawUpgrades.sweetArc) || 0))),
      shardMagnet: Math.max(0, Math.min(8, Math.round(Number(rawUpgrades.shardMagnet) || 0))),
      fuseStability: Math.max(0, Math.min(8, Math.round(Number(rawUpgrades.fuseStability) || 0))),
    };

    const safeNonNeg = (val: unknown, fallback = 0) =>
      typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.round(val)) : fallback;

    return {
      ...defaults,
      ...parsed,
      handle:
        typeof parsed.handle === 'string' && parsed.handle.trim().length > 0
          ? parsed.handle.trim().slice(0, 18)
          : defaults.handle,
      shards: safeNonNeg(parsed.shards, defaults.shards),
      xp: safeNonNeg(parsed.xp, 0),
      bestEndlessScore: safeNonNeg(parsed.bestEndlessScore, 0),
      bestEndlessCombo: safeNonNeg(parsed.bestEndlessCombo, 0),
      bestBlitzScore: safeNonNeg(parsed.bestBlitzScore, 0),
      bestBlitzCombo: safeNonNeg(parsed.bestBlitzCombo, 0),
      bestAltitude: safeNonNeg(parsed.bestAltitude, 0),
      totalAltitudeClimbed: safeNonNeg(parsed.totalAltitudeClimbed, 0),
      totalSnaps: safeNonNeg(parsed.totalSnaps, 0),
      totalPrismGates: safeNonNeg(parsed.totalPrismGates, 0),
      totalShardsEarned: safeNonNeg(parsed.totalShardsEarned, defaults.totalShardsEarned),
      longestStreak: safeNonNeg(parsed.longestStreak, 0),
      unlockedSkins,
      equippedSkinId,
      unlockedTrails,
      equippedTrailId,
      unlockedBackgrounds,
      equippedBackgroundId,
      upgrades,
      highestUnlockedMission:
        typeof parsed.highestUnlockedMission === 'number' &&
        Number.isFinite(parsed.highestUnlockedMission)
          ? Math.max(0, Math.min(CAMPAIGN_MISSIONS.length - 1, Math.round(parsed.highestUnlockedMission)))
          : 0,
      missionStars:
        parsed.missionStars && typeof parsed.missionStars === 'object' ? parsed.missionStars : {},
      claimedStarChests: Array.isArray(parsed.claimedStarChests)
        ? parsed.claimedStarChests.filter((x): x is string => typeof x === 'string')
        : [],
      muted: Boolean(parsed.muted),
      hapticsEnabled: parsed.hapticsEnabled !== false,
      screenShakeIntensity:
        parsed.screenShakeIntensity === 'off' ||
        parsed.screenShakeIntensity === 'low' ||
        parsed.screenShakeIntensity === 'medium' ||
        parsed.screenShakeIntensity === 'high'
          ? parsed.screenShakeIntensity
          : 'medium',
      soundProfile:
        parsed.soundProfile === 'atelier' ||
        parsed.soundProfile === 'synth' ||
        parsed.soundProfile === 'minimal'
          ? parsed.soundProfile
          : 'atelier',
      tutorialCompleted:
        typeof parsed.tutorialCompleted === 'boolean'
          ? parsed.tutorialCompleted
          : safeNonNeg(parsed.totalRunsPlayed, 0) > 0,
      streakCount: safeNonNeg(parsed.streakCount, 0),
      completedDailyDates: Array.isArray(parsed.completedDailyDates)
        ? parsed.completedDailyDates
        : [],
      dailyBestScores:
        parsed.dailyBestScores && typeof parsed.dailyBestScores === 'object'
          ? parsed.dailyBestScores
          : {},
      dailyQuestProgress:
        parsed.dailyQuestProgress && typeof parsed.dailyQuestProgress === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.dailyQuestProgress).map(([dateKey, dayVal]) => [
                dateKey,
                normalizeDailyQuestDayState(dayVal),
              ])
            )
          : {},
      weeklyProgress:
        parsed.weeklyProgress && typeof parsed.weeklyProgress === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.weeklyProgress).map(([weekKey, weekVal]) => [
                weekKey,
                normalizeWeeklyProgressState(weekVal),
              ])
            )
          : {},
      seasonOdyssey:
        parsed.seasonOdyssey && typeof parsed.seasonOdyssey === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.seasonOdyssey).map(([seasonKey, seasonVal]) => [
                seasonKey,
                normalizeSeasonOdysseyState(seasonVal),
              ])
            )
          : {},
      loginStreakDay: Math.max(0, Math.min(7, safeNonNeg(parsed.loginStreakDay, 0))),
      totalLoginDays: safeNonNeg(parsed.totalLoginDays, safeNonNeg(parsed.loginStreakDay, 0)),
      lastLoginClaimDate:
        typeof parsed.lastLoginClaimDate === 'string' ? parsed.lastLoginClaimDate : null,
      claimedMilestones: Array.isArray(parsed.claimedMilestones) ? parsed.claimedMilestones : [],
      claimedTrophies: Array.isArray(parsed.claimedTrophies) ? parsed.claimedTrophies : [],
      recentRuns: Array.isArray(parsed.recentRuns) ? parsed.recentRuns.slice(0, 10) : [],
      totalPerfectSnaps: safeNonNeg(parsed.totalPerfectSnaps, 0),
      totalRunsPlayed: safeNonNeg(parsed.totalRunsPlayed, 0),
      perks: {
        shieldReady: Boolean(parsed.perks?.shieldReady),
        doubleShardsRuns: safeNonNeg(parsed.perks?.doubleShardsRuns, 0),
        trialSkinId:
          typeof parsed.perks?.trialSkinId === 'string' && validSkinIds.has(parsed.perks.trialSkinId)
            ? parsed.perks.trialSkinId
            : null,
      },
      adFreePassActive: normalizeMonetizationState(parsed.monetization).noAdsOwned,
      atelierPassActive: Boolean(parsed.atelierPassActive),
      claimedAtelierGrant: Boolean(parsed.claimedAtelierGrant),
      monetization: normalizeMonetizationState(parsed.monetization),
      lastDailySpinDate:
        typeof parsed.lastDailySpinDate === 'string' ? parsed.lastDailySpinDate : null,
      dailyBonusSpinsDate:
        typeof parsed.dailyBonusSpinsDate === 'string' ? parsed.dailyBonusSpinsDate : null,
      dailyBonusSpinsUsed: Math.max(0, Math.min(2, safeNonNeg(parsed.dailyBonusSpinsUsed, 0))),
      totalSpinsCount: safeNonNeg(parsed.totalSpinsCount, 0),
    };
  } catch {
    return defaults;
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
