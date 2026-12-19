import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALTITUDE_ATMOSPHERE_STOPS,
  computeAltitudeAtmosphere,
  computeAltitudePace,
} from './altitudeAtmosphere';
import {
  AuraParticleSample,
  evaluateOrbAuraParticle,
  MAX_ORB_AURA_GLINTS,
  MAX_ORB_AURA_SHARDS,
  resolveOrbParticleAuraConfig,
} from './auraParticles';
import {
  CAMPAIGN_MISSIONS,
  CHAPTER_META,
  formatCompactMissionGoal,
  formatCompactTarget,
  formatMissionGoalLabel,
  formatMissionTargetValue,
  getActiveMissionTarget,
  getMissionConditionTags,
} from './missions';
import {
  applyRewardedDailyShardDrop,
  applyRewardedDoubleRunShards,
  applyStorePurchase,
  claimSeasonOdysseyPremiumTier,
  getOdysseyPremiumTierReward,
  getRewardedDropsRemainingToday,
  getRewardedWheelSpinsRemainingToday,
  isSeasonPremiumTierClaimable,
  isStoreProductOwned,
  normalizeMonetizationState,
  recordRewardedWheelSpinUsed,
  restoreStorePurchases,
  STORE_PRODUCTS,
} from './monetization';
import {
  getDailyChallenge,
  getDaysLeftInSeason,
  getDaysLeftInWeek,
  getIsoWeekKey,
  getSeasonKey,
  getSeasonName,
} from './prng';
import {
  resolveDeviceRenderProfile,
  stepAdaptiveDpr,
} from './performanceProfile';
import { getContrastInk } from '../components/uiTheme';
import {
  advanceTutorialStep,
  ALTITUDE_ZONES,
  applyLuckyWheelSpin,
  applyRunToProfile,
  buildLeaderboard,
  calculateDailyStars,
  calculateMissionStars,
  calculateSnapPoints,
  canClaimDailyMasteryBonus,
  canClaimFreeDailySpin,
  canClaimWeeklyGrandCrate,
  claimAtelierWelcomeGrant,
  claimDailyChest,
  claimDailyMasteryBonus,
  claimDailyQuest,
  claimLoginReward,
  claimMasteryTrophy,
  claimMilestoneReward,
  claimSeasonOdysseyTier,
  claimStarChest,
  claimWeeklyContract,
  claimWeeklyGrandCrate,
  completeTutorial,
  CONSTELLATION_STAR_CHESTS,
  DAILY_QUEST_MASTERY_BONUS,
  computeLaunchTrajectoryDots,
  computeRunGrowthInsights,
  computeSnapAccuracyPct,
  computeTangentLaunchVelocity,
  createDefaultProfile,
  createWorldGenerator,
  cycleScreenShakeIntensity,
  cycleSoundProfile,
  formatShareSummary,
  generateNextChunk,
  getAltitudeZone,
  getBundlePricing,
  getCollectionSummary,
  getComboFeedbackTier,
  getDailyBonusSpinsRemaining,
  getDailyQuestRankScale,
  getDailyQuests,
  getDifficultyAtAltitude,
  getEffectiveUpgradeBonuses,
  getHazardPhaseState,
  getNextAltitudeZone,
  getNextUnlockNudge,
  getPilotMasteryBonuses,
  getRankFromXp,
  getScreenShakeMultiplier,
  getSeasonOdysseyProgress,
  getSpinsUntilRarePity,
  getTotalMissionStars,
  getWeeklyContractProgressValue,
  getWeeklyContracts,
  isAngleInSweetSpot,
  isSeasonTierClaimable,
  isStarChestReady,
  LUCKY_WHEEL_BONUS_COST,
  LUCKY_WHEEL_MAX_BONUS_PER_DAY,
  LUCKY_WHEEL_SEGMENTS,
  MASTERY_TROPHIES,
  MILESTONE_REWARDS,
  orbitAngleForLaunchDirection,
  pickLuckyWheelSegment,
  PILOT_RANK_PERKS,
  purchaseUpgrade,
  SCREEN_SHAKE_PRESETS,
  SEASON_ODYSSEY_TIERS,
  TUTORIAL_GRADUATION_SHARDS,
  TUTORIAL_GUIDE_ITEMS,
  TUTORIAL_STEPS,
  unlockAtelierPass,
  unlockOrEquipBackground,
  unlockOrEquipBundle,
  unlockOrEquipSkin,
  unlockOrEquipTrail,
  UPGRADE_CATALOG,
  WEEKLY_GRAND_CRATE,
} from './rules';
import {
  ATELIER_PASS_COST,
  ATELIER_WELCOME_GRANT,
  BACKGROUND_WORLDS,
  COSMETIC_BUNDLES,
  GAME_SKINS,
  getBackgroundWorldById,
  getSkinById,
  resolveActiveTheme,
  TRAIL_STYLES,
} from './skins';

test('catalog ships 35 distinct skins, 20 trails, 17 3D worlds, and 20 campaign missions across 4 chapters', () => {
  assert.equal(GAME_SKINS.length, 35);
  assert.equal(TRAIL_STYLES.length, 20);
  assert.equal(BACKGROUND_WORLDS.length, 17);
  assert.equal(CAMPAIGN_MISSIONS.length, 20);
  assert.equal(MASTERY_TROPHIES.length, 16);
  assert.equal(MILESTONE_REWARDS.length, 12);
  assert.equal(new Set(GAME_SKINS.map((s) => s.id)).size, 35);
  assert.equal(new Set(TRAIL_STYLES.map((t) => t.id)).size, 20);
  assert.equal(new Set(BACKGROUND_WORLDS.map((w) => w.id)).size, 17);

  const viralSkins = GAME_SKINS.filter((s) => s.rarity === 'viral');
  assert.equal(viralSkins.length, 9);
  const viralTrails = TRAIL_STYLES.filter((t) => t.rarity === 'viral');
  assert.equal(viralTrails.length, 6);
  const viralWorlds = BACKGROUND_WORLDS.filter((w) => w.rarity === 'viral');
  assert.equal(viralWorlds.length, 3);
  assert.ok(GAME_SKINS.some((s) => s.isNew), 'New skins are flagged for Atelier highlights');
});

test('daily challenge generation is deterministic per date key', () => {
  const a = getDailyChallenge('2026-12-09');
  const b = getDailyChallenge('2026-12-09');
  const c = getDailyChallenge('2026-12-10');

  assert.equal(a.seed, b.seed);
  assert.equal(a.challengeNumber, b.challengeNumber);
  assert.equal(a.modifierId, b.modifierId);
  assert.notEqual(a.seed, c.seed);
  assert.equal(c.challengeNumber, a.challengeNumber + 1);
});

test('tangent launch velocity aligns with desired upward direction', () => {
  const desiredUp = -Math.PI / 2;
  const orbitAngleCw = orbitAngleForLaunchDirection(desiredUp, 1);
  const velCw = computeTangentLaunchVelocity(orbitAngleCw, 1, 500);
  assert.ok(Math.abs(velCw.vx) < 0.001);
  assert.ok(Math.abs(velCw.vy - -500) < 0.001);

  const orbitAngleCcw = orbitAngleForLaunchDirection(desiredUp, -1);
  const velCcw = computeTangentLaunchVelocity(orbitAngleCcw, -1, 500);
  assert.ok(Math.abs(velCcw.vx) < 0.001);
  assert.ok(Math.abs(velCcw.vy - -500) < 0.001);
});

test('sweet-spot angle detection handles wrap-around boundaries and fair forgiveness', () => {
  assert.equal(isAngleInSweetSpot(0.05, Math.PI * 2 - 0.05, 0.4), true);
  assert.equal(isAngleInSweetSpot(Math.PI, 0, 1.0), false);
  // Forgiveness allows near-edge snap
  assert.equal(isAngleInSweetSpot(0.55, 0, 1.0, 0), false);
  assert.equal(isAngleInSweetSpot(0.55, 0, 1.0, 0.085), true);
});

test('perfect snaps increment combo, ignite fever at 5x+, and reset on normal snaps', () => {
  const snap1 = calculateSnapPoints({ isPerfect: true, combo: 1, anchorType: 'classic' });
  assert.equal(snap1.nextCombo, 2);
  assert.equal(snap1.points, 160);
  assert.equal(snap1.feverActive, false);

  const feverSnap = calculateSnapPoints({ isPerfect: true, combo: 4, anchorType: 'warp' });
  assert.equal(feverSnap.nextCombo, 5);
  assert.equal(feverSnap.feverActive, true);
  assert.equal(feverSnap.points, 788);

  const miss = calculateSnapPoints({ isPerfect: false, combo: 6, anchorType: 'classic' });
  assert.equal(miss.nextCombo, 1);
  assert.equal(miss.points, 25);
});

test('difficulty ramps smoothly and respects upgrade bonuses', () => {
  const early = getDifficultyAtAltitude(20);
  const late = getDifficultyAtAltitude(800);
  const upgraded = getDifficultyAtAltitude(200, {
    upgradeBonuses: getEffectiveUpgradeBonuses({
      tetherReach: 2,
      sweetArc: 3,
      shardMagnet: 1,
      fuseStability: 2,
    }),
  });
  const base200 = getDifficultyAtAltitude(200);

  assert.equal(early.hazardChance, 0);
  assert.ok(late.hazardChance > 0.3);
  assert.ok(upgraded.sweetArcWidth > base200.sweetArcWidth);
  assert.ok(upgraded.collapseDuration > base200.collapseDuration);
});

test('world generator produces deterministic chunks and keeps hazards fair & clear of anchors', () => {
  const daily = getDailyChallenge('2026-12-09');
  const g1 = createWorldGenerator(daily.seed, daily);
  const g2 = createWorldGenerator(daily.seed, daily);

  let prevX = 0;
  let prevY = 0;
  for (let i = 0; i < 30; i++) {
    const c1 = generateNextChunk(g1);
    const c2 = generateNextChunk(g2);
    assert.equal(c1.anchor.x, c2.anchor.x);
    assert.equal(c1.anchor.y, c2.anchor.y);
    assert.equal(c1.anchor.type, c2.anchor.type);
    if (c1.hazard) {
      assert.ok(i >= 3, 'No hazards in first 3 warmup anchors');
      const dPrev = Math.hypot(c1.hazard.x - prevX, c1.hazard.y - prevY);
      const dNext = Math.hypot(c1.hazard.x - c1.anchor.x, c1.hazard.y - c1.anchor.y);
      assert.ok(dPrev >= 90 && dNext >= 90, 'Hazard stays clear of anchor orbit zones');
    }
    prevX = c1.anchor.x;
    prevY = c1.anchor.y;
  }
});

test('hazard phase cycles cleanly through dormant, telegraph, and active', () => {
  const hazard = {
    id: 1,
    x: 0,
    baseX: 0,
    y: -300,
    radius: 14,
    activeRadius: 22,
    cycleTime: 2.5,
    phase: 0,
    driftRange: 0,
    driftSpeed: 1,
    hitFlash: 0,
  };
  assert.equal(getHazardPhaseState(hazard, 0.2).state, 'dormant');
  assert.equal(getHazardPhaseState(hazard, 1.35).state, 'telegraph');
  assert.equal(getHazardPhaseState(hazard, 2.0).state, 'active');
});

test('workshop upgrades deduct shards across 8 Standard + Masterwork tiers and stop at max level', () => {
  let profile = { ...createDefaultProfile(), shards: 10000 };
  const res1 = purchaseUpgrade(profile, 'tetherReach');
  assert.equal(res1.status, 'upgraded');
  assert.equal(res1.profile.upgrades.tetherReach, 1);
  assert.equal(res1.profile.shards, 9940);

  profile = res1.profile;
  for (let i = 0; i < 3; i++) {
    profile = purchaseUpgrade(profile, 'tetherReach').profile;
  }
  assert.equal(profile.upgrades.tetherReach, 4);
  const tetherDef = UPGRADE_CATALOG.find((u) => u.id === 'tetherReach')!;
  assert.equal(tetherDef.effectLabel(4), '+48 reach');

  // Masterwork tiers Lv.5 -> Lv.8
  for (let i = 0; i < 4; i++) {
    const res = purchaseUpgrade(profile, 'tetherReach');
    assert.equal(res.status, 'upgraded');
    profile = res.profile;
  }
  assert.equal(profile.upgrades.tetherReach, 8);
  assert.equal(tetherDef.effectLabel(8), '+76 reach');

  const maxed = purchaseUpgrade(profile, 'tetherReach');
  assert.equal(maxed.status, 'maxed');
});

test('daily chest, skins, custom trails, and 3D worlds unlock cleanly', () => {
  const p0 = { ...createDefaultProfile(), shards: 400 };
  const chest = claimDailyChest(p0, '2026-12-09');
  assert.equal(chest.claimed, true);
  assert.equal(claimDailyChest(chest.profile, '2026-12-09').claimed, false);

  const skinBuy = unlockOrEquipSkin(chest.profile, 'kyoto-matcha');
  assert.equal(skinBuy.status, 'unlocked');
  assert.equal(skinBuy.profile.equippedSkinId, 'kyoto-matcha');

  const trailBuy = unlockOrEquipTrail(skinBuy.profile, 'dotted');
  assert.equal(trailBuy.status, 'unlocked');
  assert.equal(trailBuy.profile.equippedTrailId, 'dotted');

  const worldBuy = unlockOrEquipBackground(trailBuy.profile, 'clouds');
  assert.equal(worldBuy.status, 'unlocked');
  assert.equal(worldBuy.profile.equippedBackgroundId, 'clouds');
});

test('7-day comeback login streak ladder escalates across consecutive days and prevents double-claim', () => {
  const p0 = createDefaultProfile();
  const day1 = claimLoginReward(p0, '2026-12-09');
  assert.equal(day1.claimed, true);
  assert.equal(day1.tier?.day, 1);
  assert.equal(day1.profile.loginStreakDay, 1);
  assert.equal(claimLoginReward(day1.profile, '2026-12-09').claimed, false);

  const day2 = claimLoginReward(day1.profile, '2026-12-10');
  assert.equal(day2.claimed, true);
  assert.equal(day2.tier?.day, 2);
  assert.equal(day2.profile.loginStreakDay, 2);
  assert.equal(day2.profile.perks.shieldReady, true);

  // Skipped day resets cleanly to Day 1
  const reset = claimLoginReward(day2.profile, '2026-12-14');
  assert.equal(reset.claimed, true);
  assert.equal(reset.profile.loginStreakDay, 1);
});

test('progression summary, mastery trophies, recent runs, and next-unlock nudge track accurately', () => {
  const p0 = createDefaultProfile();
  const p1 = applyRunToProfile(
    p0,
    {
      mode: 'endless',
      score: 1450,
      bestScore: 1450,
      isNewBest: true,
      altitude: 340,
      maxCombo: 6,
      perfectSnaps: 8,
      totalSnaps: 10,
      shardsEarned: 50,
      xpEarned: 190,
      prismGatesPassed: 3,
      dailyStars: 0,
      snapHistory: ['perfect', 'prism', 'perfect'],
      endReason: 'abyss',
    },
    '2026-12-09'
  );

  assert.equal(p1.bestAltitude, 340);
  assert.equal(p1.recentRuns.length, 1);
  assert.equal(p1.recentRuns[0].score, 1450);

  const t1 = claimMasteryTrophy(p1, 'trophy-first-flight');
  assert.equal(t1.claimed, true);
  assert.equal(claimMasteryTrophy(t1.profile, 'trophy-first-flight').claimed, false);

  const t2 = claimMasteryTrophy(t1.profile, 'trophy-fever-pilot');
  assert.equal(t2.claimed, true);

  const summary = getCollectionSummary(t2.profile);
  assert.equal(summary.skinsTotal, 35);
  assert.equal(summary.trailsTotal, 20);
  assert.equal(summary.worldsTotal, 17);
  assert.equal(summary.trophiesClaimed, 2);
  assert.ok(summary.overallMasteryPct > 0);

  const nudge = getNextUnlockNudge(t2.profile);
  assert.ok(nudge !== null);
  assert.ok(nudge.cost > 0);
});

test('campaign mission clear unlocks next stage, grants first-clear shards, and updates XP rank', () => {
  const m0 = CAMPAIGN_MISSIONS[0];
  assert.equal(calculateMissionStars(m0, m0.threeStarTarget), 3);

  const p0 = createDefaultProfile();
  const p1 = applyRunToProfile(
    p0,
    {
      mode: 'mission',
      score: 1200,
      bestScore: 1200,
      isNewBest: true,
      altitude: 185,
      maxCombo: 5,
      perfectSnaps: 7,
      totalSnaps: 9,
      shardsEarned: 25,
      xpEarned: 220,
      prismGatesPassed: 2,
      dailyStars: 0,
      missionIndex: 0,
      missionCleared: true,
      missionStars: 3,
      snapHistory: ['perfect', 'prism', 'perfect'],
      endReason: 'victory',
    },
    '2026-12-09'
  );

  assert.equal(p1.highestUnlockedMission, 1);
  assert.equal(p1.missionStars[0], 3);
  assert.ok(getRankFromXp(p1.xp).level >= 2);
  assert.ok(p1.shards >= p0.shards + 25 + m0.rewardShards + 40);
});

test('daily quests accumulate progress across runs, claim once, and unlock Daily Mastery Bonus when all 3 are claimed', () => {
  const dateKey = '2026-12-09';
  const quests = getDailyQuests(dateKey, 1);
  assert.equal(quests.length, 3);
  assert.deepEqual(
    quests.map((q) => q.tier),
    [1, 2, 3]
  );

  let profile = createDefaultProfile();
  // Simulate 4 strong multi-mode runs (2 Blitz + 2 Mission) to complete every possible Tier 1-3 daily contract
  for (let i = 0; i < 4; i++) {
    const mode = i < 2 ? 'blitz' : 'mission';
    profile = applyRunToProfile(
      profile,
      {
        mode,
        score: 5200,
        bestScore: 5200,
        isNewBest: true,
        altitude: 950,
        maxCombo: 9,
        perfectSnaps: 20,
        totalSnaps: 24,
        shardsEarned: 60,
        xpEarned: 60,
        prismGatesPassed: 5,
        dailyStars: 0,
        missionIndex: mode === 'mission' ? 0 : undefined,
        missionCleared: mode === 'mission' ? true : undefined,
        missionStars: mode === 'mission' ? 3 : undefined,
        snapHistory: ['perfect', 'prism'],
        endReason: mode === 'blitz' ? 'timeup' : 'victory',
      },
      dateKey
    );
  }

  assert.equal(canClaimDailyMasteryBonus(profile, dateKey), false);

  const activeQuests = getDailyQuests(dateKey, getRankFromXp(profile.xp).level);
  for (const q of activeQuests) {
    const claimed = claimDailyQuest(profile, q.id, dateKey);
    assert.equal(claimed.claimed, true, `expected quest ${q.id} (${q.metric}) to be claimable`);
    assert.equal(claimDailyQuest(claimed.profile, q.id, dateKey).claimed, false);
    profile = claimed.profile;
  }

  assert.equal(canClaimDailyMasteryBonus(profile, dateKey), true);
  const beforeShards = profile.shards;
  const beforeXp = profile.xp;
  const mastery = claimDailyMasteryBonus(profile, dateKey);
  assert.equal(mastery.claimed, true);
  assert.equal(mastery.profile.shards, beforeShards + DAILY_QUEST_MASTERY_BONUS.shards);
  assert.equal(mastery.profile.xp, beforeXp + DAILY_QUEST_MASTERY_BONUS.xp);
  assert.equal(mastery.profile.perks.shieldReady, true);
  assert.equal(canClaimDailyMasteryBonus(mastery.profile, dateKey), false);
  assert.equal(claimDailyMasteryBonus(mastery.profile, dateKey).claimed, false);

  const blitzLb = buildLeaderboard('blitz', profile, dateKey);
  assert.ok(blitzLb.some((e) => e.isPlayer && e.score === 5200));
});

test('daily run updates streak, stars, leaderboard ranking, milestone rewards, and share text', () => {
  const daily = getDailyChallenge('2026-12-09');
  const stars = calculateDailyStars(daily.silverTarget + 100, daily);
  assert.equal(stars, 2);

  const p0 = createDefaultProfile();
  const summary = {
    mode: 'daily' as const,
    score: 1650,
    bestScore: 1650,
    isNewBest: true,
    altitude: 320,
    maxCombo: 6,
    perfectSnaps: 16,
    totalSnaps: 20,
    shardsEarned: 45,
    xpEarned: 140,
    prismGatesPassed: 2,
    dailyStars: stars,
    challengeNumber: daily.challengeNumber,
    dateKey: '2026-12-09',
    snapHistory: ['perfect', 'perfect', 'prism', 'good'] as Array<'perfect' | 'good' | 'prism'>,
    endReason: 'abyss' as const,
  };

  const p1 = applyRunToProfile(p0, summary, '2026-12-09');
  assert.equal(p1.streakCount, 1);
  assert.equal(p1.dailyBestScores['2026-12-09'].stars, 2);

  const milestone = claimMilestoneReward(p1, 'first-snap-streak');
  assert.equal(milestone.claimed, true);
  assert.equal(milestone.profile.perks.shieldReady, true);

  const lb = buildLeaderboard('daily', p1, '2026-12-09');
  assert.ok(lb.length > 5);
  assert.equal(lb[0].rank, 1);
  assert.ok(lb.some((entry) => entry.isPlayer && entry.score === 1650));

  const share = formatShareSummary(summary);
  assert.ok(share.includes('ORBITA Daily'));
  assert.ok(share.includes('★★☆'));
});

test('Atelier collections ship 14 curated bundles (including themed & viral sets) with pro-rated pricing and atomic 3-piece unlock & equip', () => {
  assert.equal(COSMETIC_BUNDLES.length, 14);

  const skinIds = new Set(GAME_SKINS.map((s) => s.id));
  const trailIds = new Set(TRAIL_STYLES.map((t) => t.id));
  const worldIds = new Set(BACKGROUND_WORLDS.map((w) => w.id));

  for (const skin of GAME_SKINS) {
    assert.ok(skin.rarity.length > 0);
    assert.ok(skin.editionLabel.length > 0);
    assert.ok(skin.signatureTrait.length > 0);
  }

  for (const bundle of COSMETIC_BUNDLES) {
    assert.ok(skinIds.has(bundle.skinId));
    assert.ok(trailIds.has(bundle.trailId));
    assert.ok(worldIds.has(bundle.worldId));
  }

  const blossom = COSMETIC_BUNDLES.find((b) => b.id === 'kyoto-blossom')!;
  const p0 = createDefaultProfile();
  const fullPricing = getBundlePricing(p0, blossom);
  assert.equal(fullPricing.allOwned, false);
  assert.ok(fullPricing.bundleCost < fullPricing.remainingOriginalCost);

  // Owning one piece pro-rates remaining bundle cost down
  const pWithSkin = {
    ...p0,
    shards: 2000,
    unlockedSkins: [...p0.unlockedSkins, blossom.skinId],
  };
  const partialPricing = getBundlePricing(pWithSkin, blossom);
  assert.equal(partialPricing.ownsSkin, true);
  assert.ok(partialPricing.bundleCost < fullPricing.bundleCost);

  const unlocked = unlockOrEquipBundle(pWithSkin, blossom.id);
  assert.equal(unlocked.status, 'unlocked');
  assert.equal(unlocked.profile.equippedSkinId, blossom.skinId);
  assert.equal(unlocked.profile.equippedTrailId, blossom.trailId);
  assert.equal(unlocked.profile.equippedBackgroundId, blossom.worldId);
  assert.equal(unlocked.profile.shards, 2000 - partialPricing.bundleCost);

  // Re-activating an owned bundle equips cleanly with zero extra charge
  const equipped = unlockOrEquipBundle(unlocked.profile, blossom.id);
  assert.equal(equipped.status, 'equipped');
  assert.equal(equipped.profile.shards, unlocked.profile.shards);

  // Viral 3-piece sets unlock and equip cleanly
  const stonks = COSMETIC_BUNDLES.find((b) => b.id === 'diamond-hands-vip')!;
  const quack = COSMETIC_BUNDLES.find((b) => b.id === 'bath-time-menace')!;
  assert.ok(stonks && quack);

  const richProfile = { ...createDefaultProfile(), shards: 3000 };
  const stonksRes = unlockOrEquipBundle(richProfile, stonks.id);
  assert.equal(stonksRes.status, 'unlocked');
  assert.equal(stonksRes.profile.equippedSkinId, 'stonks-rocket');
  assert.equal(stonksRes.profile.equippedTrailId, 'cash-rain');
  assert.equal(stonksRes.profile.equippedBackgroundId, 'meme-arcade');

  const quackRes = unlockOrEquipBundle(stonksRes.profile, quack.id);
  assert.equal(quackRes.status, 'unlocked');
  assert.equal(quackRes.profile.equippedSkinId, 'rubber-ducky');
  assert.equal(quackRes.profile.equippedTrailId, 'bubble-bath');
  assert.equal(quackRes.profile.equippedBackgroundId, 'snack-galaxy');
});

test('Founder Atelier grant is one-time and Atelier Pass grants +25% permanent run shard yield', () => {
  const p0 = createDefaultProfile();
  const granted = claimAtelierWelcomeGrant(p0);
  assert.equal(granted.claimed, true);
  assert.equal(granted.profile.shards, p0.shards + ATELIER_WELCOME_GRANT);
  assert.equal(claimAtelierWelcomeGrant(granted.profile).claimed, false);

  const rich = { ...granted.profile, shards: ATELIER_PASS_COST + 100 };
  const passRes = unlockAtelierPass(rich);
  assert.equal(passRes.status, 'unlocked');
  assert.equal(passRes.profile.atelierPassActive, true);
  assert.equal(passRes.profile.perks.shieldReady, true);
  assert.ok(passRes.profile.perks.doubleShardsRuns >= 3);
  assert.ok(passRes.profile.unlockedSkins.includes('midnight-ink'));

  const beforeRunShards = passRes.profile.shards;
  const afterRun = applyRunToProfile(
    passRes.profile,
    {
      mode: 'endless',
      score: 900,
      bestScore: 900,
      isNewBest: true,
      altitude: 180,
      maxCombo: 4,
      perfectSnaps: 5,
      totalSnaps: 7,
      shardsEarned: 40,
      xpEarned: 100,
      prismGatesPassed: 1,
      dailyStars: 0,
      snapHistory: ['perfect', 'good'],
      endReason: 'abyss',
    },
    '2026-12-09'
  );
  // 40 base + 10 (+25% Atelier Pass bonus) = +50 shards
  assert.equal(afterRun.shards, beforeRunShards + 50);
});

test('screen shake presets scale multipliers cleanly and cycle through off, low, medium, high', () => {
  const defaultProfile = createDefaultProfile();
  assert.equal(defaultProfile.screenShakeIntensity, 'medium');
  assert.equal(SCREEN_SHAKE_PRESETS.length, 4);

  assert.equal(getScreenShakeMultiplier('off'), 0);
  assert.equal(getScreenShakeMultiplier('low'), 0.45);
  assert.equal(getScreenShakeMultiplier('medium'), 1);
  assert.equal(getScreenShakeMultiplier('high'), 1.65);

  assert.equal(cycleScreenShakeIntensity('off'), 'low');
  assert.equal(cycleScreenShakeIntensity('low'), 'medium');
  assert.equal(cycleScreenShakeIntensity('medium'), 'high');
  assert.equal(cycleScreenShakeIntensity('high'), 'off');
});

test('combo feedback tiers escalate scale, particle density, streaks, confetti, rings, and shake bonus across multipliers', () => {
  const t1 = getComboFeedbackTier(1);
  const t2 = getComboFeedbackTier(2);
  const t3 = getComboFeedbackTier(3);
  const t5 = getComboFeedbackTier(5);
  const t8 = getComboFeedbackTier(8);
  const t11 = getComboFeedbackTier(11);
  const t12 = getComboFeedbackTier(12);

  assert.equal(t1.id, 'base');
  assert.equal(t2.id, 'base');
  assert.equal(t3.id, 'heated');
  assert.equal(t5.id, 'fever');
  assert.equal(t8.id, 'overdrive');
  assert.equal(t11.id, 'godlike');
  assert.equal(t12.id, 'godlike');

  assert.equal(t2.headline, 'PERFECT');
  assert.equal(t3.headline, 'ON FIRE!');
  assert.equal(t5.headline, 'SOLAR FEVER!');
  assert.equal(t8.headline, 'SUPERCHARGED!');
  assert.equal(t11.headline, 'CELESTIAL MAX!');

  const tiers = [t2, t3, t5, t8, t11];
  for (let i = 1; i < tiers.length; i++) {
    const prev = tiers[i - 1];
    const curr = tiers[i];
    assert.ok(curr.scale > prev.scale, `scale should increase at ${curr.id}`);
    assert.ok(curr.particleCount > prev.particleCount, `particleCount should increase at ${curr.id}`);
    assert.ok(curr.sparkStreaks > prev.sparkStreaks, `sparkStreaks should increase at ${curr.id}`);
    assert.ok(curr.confettiCount >= prev.confettiCount, `confettiCount should not decrease at ${curr.id}`);
    assert.ok(curr.ringCount >= prev.ringCount, `ringCount should not decrease at ${curr.id}`);
    assert.ok(curr.shakeBonus > prev.shakeBonus, `shakeBonus should increase at ${curr.id}`);
  }
  assert.ok(t11.confettiCount > 0);
  assert.equal(t11.ringCount, 3);
});

test('ballistic trajectory preview curves under gravity and reflects cleanly off corridor walls', () => {
  const upwardArc = computeLaunchTrajectoryDots({
    x: 0,
    y: 0,
    vx: 160,
    vy: -560,
    steps: 6,
    stepDt: 0.05,
  });
  assert.equal(upwardArc.length, 6);
  // Moves upward (decreasing y) and rightward, while gravity reduces upward delta per step
  assert.ok(upwardArc[0].y < 0);
  const dyFirst = upwardArc[1].y - upwardArc[0].y;
  const dyLast = upwardArc[5].y - upwardArc[4].y;
  assert.ok(dyLast > dyFirst, 'gravity should curve trajectory downward over time');

  const wallBounce = computeLaunchTrajectoryDots({
    x: 185,
    y: 0,
    vx: 500,
    vy: -200,
    steps: 5,
    stepDt: 0.05,
    wallLimit: 196,
  });
  assert.ok(wallBounce.some((d) => d.bounced), 'should detect wall bounce when crossing wallLimit');
  assert.ok(wallBounce[wallBounce.length - 1].x < 196, 'trajectory should rebound inward after bounce');
});

test('snap accuracy percentage handles zero snaps, typical runs, and clamps cleanly', () => {
  assert.equal(computeSnapAccuracyPct(0, 0), 0);
  assert.equal(computeSnapAccuracyPct(7, 10), 70);
  assert.equal(computeSnapAccuracyPct(12, 10), 100);
  assert.equal(computeSnapAccuracyPct(-2, 5), 0);
});

test('daily lucky spin wheel validates weights, 1 free spin/day, 2 bonus spins/day, and midnight reset', () => {
  assert.equal(LUCKY_WHEEL_SEGMENTS.length, 8);
  const weightSum = LUCKY_WHEEL_SEGMENTS.reduce((sum, s) => sum + s.weight, 0);
  assert.equal(weightSum, 100);

  const day1 = '2026-12-09';
  const day2 = '2026-12-10';
  const p0 = { ...createDefaultProfile(), shards: 300 };

  assert.equal(canClaimFreeDailySpin(p0, day1), true);
  assert.equal(getDailyBonusSpinsRemaining(p0, day1), LUCKY_WHEEL_MAX_BONUS_PER_DAY);

  // Free spin consumes no shards and awards stardust
  const freeSpin = applyLuckyWheelSpin(p0, 'stardust-80', day1);
  assert.equal(freeSpin.status, 'ok');
  assert.equal(freeSpin.outcome?.wasFreeSpin, true);
  assert.equal(freeSpin.profile.shards, 380);
  assert.equal(canClaimFreeDailySpin(freeSpin.profile, day1), false);
  assert.equal(canClaimFreeDailySpin(freeSpin.profile, day2), true);

  // Bonus spin #1 deducts 120 and awards power-up bundle
  const bonus1 = applyLuckyWheelSpin(freeSpin.profile, 'power-bundle', day1);
  assert.equal(bonus1.status, 'ok');
  assert.equal(bonus1.outcome?.wasFreeSpin, false);
  assert.equal(bonus1.profile.shards, 380 - LUCKY_WHEEL_BONUS_COST + 60);
  assert.equal(bonus1.profile.perks.shieldReady, true);
  assert.equal(bonus1.profile.perks.doubleShardsRuns, 3);
  assert.equal(getDailyBonusSpinsRemaining(bonus1.profile, day1), 1);

  // Bonus spin #2 reaches daily limit
  const bonus2 = applyLuckyWheelSpin(bonus1.profile, 'stardust-160', day1);
  assert.equal(bonus2.status, 'ok');
  assert.equal(getDailyBonusSpinsRemaining(bonus2.profile, day1), 0);

  // Bonus spin #3 is blocked by daily limit
  const blocked = applyLuckyWheelSpin(bonus2.profile, 'stardust-80', day1);
  assert.equal(blocked.status, 'daily_limit');
  assert.equal(blocked.outcome, null);

  // Insufficient shards blocks bonus spin
  const broke = { ...freeSpin.profile, shards: 50 };
  const brokeSpin = applyLuckyWheelSpin(broke, 'stardust-80', day1);
  assert.equal(brokeSpin.status, 'insufficient_shards');

  // Next day resets both free spin and bonus spin allowance
  assert.equal(canClaimFreeDailySpin(bonus2.profile, day2), true);
  assert.equal(getDailyBonusSpinsRemaining(bonus2.profile, day2), LUCKY_WHEEL_MAX_BONUS_PER_DAY);
});

test('daily lucky spin enforces 5-spin Rare+ pity guarantee and rare skin unlock with duplicate stardust fallback', () => {
  const p4 = { ...createDefaultProfile(), totalSpinsCount: 4 };
  assert.equal(getSpinsUntilRarePity(p4), 1);

  for (const r of [0, 0.15, 0.45, 0.75, 0.99]) {
    const pick = pickLuckyWheelSegment(p4, () => r);
    assert.equal(pick.wasPityGuaranteed, true);
    assert.ok(
      pick.segment.tier === 'rare' ||
        pick.segment.tier === 'epic' ||
        pick.segment.tier === 'jackpot',
      `expected Rare+ on pity spin, got ${pick.segment.tier}`
    );
  }

  // Rare skin drop unlocks an unowned Couture/Artisan/Viral skin
  const pStart = createDefaultProfile();
  const skinDrop = applyLuckyWheelSpin(pStart, 'rare-skin', '2026-12-09', () => 0.2);
  assert.equal(skinDrop.status, 'ok');
  assert.ok(skinDrop.outcome?.unlockedSkinId !== null);
  assert.ok(skinDrop.profile.unlockedSkins.includes(skinDrop.outcome!.unlockedSkinId!));
  assert.equal(skinDrop.outcome?.convertedDuplicateToStardust, 0);

  // When all skins are already owned, Rare Skin Drop converts cleanly to +450 Stardust fallback
  const pAllOwned = {
    ...createDefaultProfile(),
    unlockedSkins: GAME_SKINS.map((s) => s.id),
  };
  const fallbackDrop = applyLuckyWheelSpin(pAllOwned, 'rare-skin', '2026-12-09', () => 0.5);
  assert.equal(fallbackDrop.status, 'ok');
  assert.equal(fallbackDrop.outcome?.unlockedSkinId, null);
  assert.equal(fallbackDrop.outcome?.convertedDuplicateToStardust, 450);
  assert.ok(fallbackDrop.profile.shards >= pAllOwned.shards + 450);
});

test('altitude zones and 7-knob difficulty escalate continuously with altitude including overdrive past 1150m', () => {
  assert.equal(ALTITUDE_ZONES.length, 6);
  assert.equal(getAltitudeZone(0).id, 'troposphere');
  assert.equal(getAltitudeZone(120).id, 'stratosphere');
  assert.equal(getAltitudeZone(280).id, 'mesosphere');
  assert.equal(getAltitudeZone(500).id, 'thermosphere');
  assert.equal(getAltitudeZone(800).id, 'exosphere');
  assert.equal(getAltitudeZone(1150).id, 'deep-void');
  assert.equal(getNextAltitudeZone(0)?.id, 'stratosphere');
  assert.equal(getNextAltitudeZone(1400), null);

  const sampleAltitudes = [20, 150, 350, 600, 900, 1200, 1800];
  const diffs = sampleAltitudes.map((alt) => getDifficultyAtAltitude(alt));

  // Opening 20m stays welcoming and hazard-free
  assert.equal(diffs[0].hazardChance, 0);
  assert.equal(diffs[0].zoneScoreMultiplier, 1);

  for (let i = 1; i < diffs.length; i++) {
    const prev = diffs[i - 1];
    const curr = diffs[i];
    assert.ok(curr.angularSpeed > prev.angularSpeed, `angularSpeed should rise at ${sampleAltitudes[i]}m`);
    assert.ok(curr.sweetArcWidth <= prev.sweetArcWidth, `sweetArcWidth should tighten at ${sampleAltitudes[i]}m`);
    assert.ok(curr.collapseDuration <= prev.collapseDuration, `collapseDuration should shorten at ${sampleAltitudes[i]}m`);
    assert.ok(curr.abyssRiseSpeed > prev.abyssRiseSpeed, `abyssRiseSpeed should accelerate at ${sampleAltitudes[i]}m`);
    assert.ok(curr.pulseFlipInterval <= prev.pulseFlipInterval, `pulseFlipInterval should tighten at ${sampleAltitudes[i]}m`);
    assert.ok(curr.drifterSpeedScale >= prev.drifterSpeedScale, `drifterSpeedScale should rise at ${sampleAltitudes[i]}m`);
    assert.ok(curr.zoneScoreMultiplier >= prev.zoneScoreMultiplier, `zoneScoreMultiplier should rise at ${sampleAltitudes[i]}m`);
  }

  // Overdrive past 1150m continues escalating speed, abyss, and hazard pressure
  const at1200 = diffs[5];
  const at1800 = diffs[6];
  assert.ok(at1800.angularSpeed > at1200.angularSpeed);
  assert.ok(at1800.abyssRiseSpeed > at1200.abyssRiseSpeed);
  assert.ok(at1800.hazardChance >= at1200.hazardChance);
  assert.ok(at1800.zoneScoreMultiplier > at1200.zoneScoreMultiplier);
});

test('pilot mastery perks unlock progressively across Lv.2-40 and rank ladder scales to Lv.100', () => {
  assert.equal(PILOT_RANK_PERKS.length, 10);

  const lv1 = getPilotMasteryBonuses(1);
  const lv2 = getPilotMasteryBonuses(2);
  const lv3 = getPilotMasteryBonuses(3);
  const lv5 = getPilotMasteryBonuses(5);
  const lv7 = getPilotMasteryBonuses(7);
  const lv9 = getPilotMasteryBonuses(9);
  const lv12 = getPilotMasteryBonuses(12);
  const lv16 = getPilotMasteryBonuses(16);
  const lv22 = getPilotMasteryBonuses(22);
  const lv30 = getPilotMasteryBonuses(30);
  const lv40 = getPilotMasteryBonuses(40);
  const lv41 = getPilotMasteryBonuses(41);

  assert.equal(lv1.scoreMultiplier, 1);
  assert.equal(lv1.sweetArcBonus, 0);
  assert.equal(lv1.flowShieldGoal, 6);
  assert.equal(lv1.shardYieldMultiplier, 1);
  assert.equal(lv1.startingFreeShield, false);
  assert.equal(lv1.startingShieldsCount, 0);

  assert.ok(lv2.sweetArcBonus > 0);
  assert.equal(lv3.flowShieldGoal, 5);
  assert.equal(lv5.shardYieldMultiplier, 1.15);
  assert.ok(lv7.launchSpeedMultiplier > 1);
  assert.ok(lv7.tetherReachBonus > 0);
  assert.equal(lv9.flowShieldGoal, 4);
  assert.equal(lv12.startingFreeShield, true);
  assert.equal(lv12.startingShieldsCount, 1);
  assert.ok(lv12.scoreMultiplier > lv5.scoreMultiplier);

  // Veteran endgame perks (Lv.16 -> Lv.40)
  assert.equal(lv16.launchSpeedMultiplier, 1.11);
  assert.equal(lv16.tetherReachBonus, 14);
  assert.equal(lv22.shardYieldMultiplier, 1.3);
  assert.equal(lv30.sweetArcBonus, 0.09);
  assert.equal(lv30.tetherReachBonus, 18);
  assert.equal(lv40.startingShieldsCount, 2);
  assert.equal(lv40.unlockedPerks.length, 10);
  assert.equal(lv40.nextPerk, null);
  assert.ok(Math.abs(lv40.scoreMultiplier - 1.78) < 0.0001);
  assert.ok(Math.abs(lv41.scoreMultiplier - 1.8) < 0.0001);

  // Extended rank ladder reaches Lv.100 with Eternal Astrolabe prestige title
  const maxRank = getRankFromXp(2_000_000);
  assert.equal(maxRank.level, 100);
  assert.equal(maxRank.title, 'Eternal Astrolabe');

  // Lv.5 pilot earns +15% shard mastery bonus on run completion
  const lv5Profile = { ...createDefaultProfile(), xp: 2000, shards: 100 };
  assert.ok(getRankFromXp(lv5Profile.xp).level >= 5);
  const after = applyRunToProfile(
    lv5Profile,
    {
      mode: 'endless',
      score: 500,
      bestScore: 500,
      isNewBest: true,
      altitude: 160,
      maxCombo: 3,
      perfectSnaps: 4,
      totalSnaps: 6,
      shardsEarned: 40,
      xpEarned: 60,
      prismGatesPassed: 1,
      dailyStars: 0,
      snapHistory: ['perfect', 'good'],
      endReason: 'abyss',
    },
    '2026-12-11'
  );
  // 40 * 1.15 = 46 shards (no rank-up triggered from +60 XP at 2000 XP)
  assert.equal(after.shards, 146);
});

test('computeRunGrowthInsights tracks rank-up perks, new peak zones, recent average gains, and accuracy growth', () => {
  const prevProfile = {
    ...createDefaultProfile(),
    xp: 140, // Lv.1 with 20 XP needed to hit Lv.2 (threshold 160)
    bestAltitude: 90,
    totalPerfectSnaps: 4,
    totalSnaps: 10, // 40% career accuracy
    recentRuns: [
      {
        id: 'r1',
        mode: 'endless' as const,
        score: 400,
        altitude: 80,
        maxCombo: 2,
        perfectSnaps: 2,
        shardsEarned: 10,
        dateKey: '2026-12-10',
        timestamp: 1700000001000,
      },
      {
        id: 'r2',
        mode: 'endless' as const,
        score: 600,
        altitude: 90,
        maxCombo: 3,
        perfectSnaps: 2,
        shardsEarned: 15,
        dateKey: '2026-12-10',
        timestamp: 1700000002000,
      },
    ],
  };

  const growth = computeRunGrowthInsights(prevProfile, {
    mode: 'endless',
    score: 900, // +80% over 500 recent avg
    bestScore: 900,
    isNewBest: true,
    altitude: 165, // Stratosphere (120m+) — new peak zone +75m over best 90m
    maxCombo: 5,
    perfectSnaps: 7,
    totalSnaps: 10, // 70% accuracy > 40% career avg
    shardsEarned: 32,
    xpEarned: 60, // 140 + 60 = 200 XP -> Lv.2!
    prismGatesPassed: 1,
    dailyStars: 0,
    snapHistory: ['perfect', 'perfect', 'good'],
    endReason: 'abyss',
  });

  assert.equal(growth.leveledUp, true);
  assert.equal(growth.prevRank.level, 1);
  assert.equal(growth.nextRank.level, 2);
  assert.equal(growth.rankBonusShards, 40);
  assert.equal(growth.newlyUnlockedPerks.length, 1);
  assert.equal(growth.newlyUnlockedPerks[0].title, 'Precision Optics');
  assert.equal(growth.zoneReached.id, 'stratosphere');
  assert.equal(growth.isNewPeakZone, true);
  assert.equal(growth.altitudeDeltaVsBest, 75);
  assert.equal(growth.scoreDeltaVsRecentAvgPct, 80);
  assert.equal(growth.accuracyPct, 70);
  assert.equal(growth.accuracyImproved, true);
});

test('sound profile defaults to Warm Glass (atelier) and cycles cleanly across all 3 curated themes', () => {
  const p0 = createDefaultProfile();
  assert.equal(p0.soundProfile, 'atelier');
  assert.equal(p0.tutorialCompleted, false);

  assert.equal(cycleSoundProfile('atelier'), 'synth');
  assert.equal(cycleSoundProfile('synth'), 'minimal');
  assert.equal(cycleSoundProfile('minimal'), 'atelier');
});

test('interactive Flight School freezes on every step, covers power-ups & full Skills Codex, and grants +50 shards once', () => {
  assert.equal(Object.keys(TUTORIAL_STEPS).length, 6);
  assert.equal(TUTORIAL_GRADUATION_SHARDS, 50);

  // Every lesson step pauses time on entry so newcomers can read calmly
  for (const step of Object.values(TUTORIAL_STEPS)) {
    assert.equal(step.freezeOnEnter, true);
  }

  // Skills Codex covers collectibles, anchors/hazards, and skills/progression
  assert.equal(TUTORIAL_GUIDE_ITEMS.length, 12);
  assert.ok(TUTORIAL_GUIDE_ITEMS.some((i) => i.category === 'collectibles'));
  assert.ok(TUTORIAL_GUIDE_ITEMS.some((i) => i.category === 'anchors'));
  assert.ok(TUTORIAL_GUIDE_ITEMS.some((i) => i.category === 'skills'));

  // Step 1: any launch (regular or perfect) advances to 'tether'
  assert.equal(advanceTutorialStep('launch', 'tether'), 'launch');
  assert.equal(advanceTutorialStep('launch', 'launch'), 'tether');
  assert.equal(advanceTutorialStep('launch', 'perfect_launch'), 'tether');

  // Step 2: catching the next anchor advances to 'perfect'
  assert.equal(advanceTutorialStep('tether', 'launch'), 'tether');
  assert.equal(advanceTutorialStep('tether', 'tether'), 'perfect');

  // Step 3: requires a perfect gold snap to advance to 'powerups'
  assert.equal(advanceTutorialStep('perfect', 'launch'), 'perfect');
  assert.equal(advanceTutorialStep('perfect', 'tether'), 'perfect');
  assert.equal(advanceTutorialStep('perfect', 'perfect_launch'), 'powerups');

  // Step 4: grabbing a power-up, passing a Prism Gate, warp-launching, or clicking Next advances to 'codex'
  assert.equal(advanceTutorialStep('powerups', 'launch'), 'powerups');
  assert.equal(advanceTutorialStep('powerups', 'powerup_collected'), 'codex');
  assert.equal(advanceTutorialStep('powerups', 'prism_passed'), 'codex');
  assert.equal(advanceTutorialStep('powerups', 'warp_launch'), 'codex');
  assert.equal(advanceTutorialStep('powerups', 'manual_next'), 'codex');

  // Step 5: Skills Codex graduates when player finishes reading (manual_next)
  assert.equal(advanceTutorialStep('codex', 'launch'), 'codex');
  assert.equal(advanceTutorialStep('codex', 'manual_next'), 'complete');

  // Step 6: stays complete
  assert.equal(advanceTutorialStep('complete', 'launch'), 'complete');

  // Graduation bonus is idempotent: +50 shards first time, 0 on replays
  const p0 = createDefaultProfile();
  const first = completeTutorial(p0);
  assert.equal(first.awardedShards, 50);
  assert.equal(first.profile.tutorialCompleted, true);
  assert.equal(first.profile.shards, p0.shards + 50);

  const replay = completeTutorial(first.profile);
  assert.equal(replay.awardedShards, 0);
  assert.equal(replay.profile.shards, first.profile.shards);
});

test('orb cosmetics and 3D background worlds remain strictly decoupled via resolveActiveTheme', () => {
  for (const world of BACKGROUND_WORLDS) {
    assert.equal(typeof world.isDark, 'boolean');
    assert.ok(world.theme.bgTop.startsWith('#'));
    assert.ok(world.theme.bgBottom.startsWith('#'));
    assert.ok(world.theme.surface.startsWith('#'));
    assert.ok(world.theme.ink.startsWith('#'));
    assert.ok(world.theme.propPrimary.startsWith('#'));
    assert.ok(world.theme.propSecondary.startsWith('#'));
  }

  const lightWorld = getBackgroundWorldById('atelier');
  const darkWorld = getBackgroundWorldById('nocturne');
  const darkOrb = getSkinById('midnight-ink');
  const lightOrb = GAME_SKINS.find((s) => !s.isDark)!;

  assert.equal(lightWorld.isDark, false);
  assert.equal(darkWorld.isDark, true);
  assert.equal(darkOrb.isDark, true);
  assert.equal(lightOrb.isDark, false);

  // Dark orb inside light world preserves light world sky/background/UI chrome while applying dark orb appearance
  const darkOrbInLightWorld = resolveActiveTheme(darkOrb, lightWorld);
  assert.equal(darkOrbInLightWorld.isDark, false);
  assert.equal(darkOrbInLightWorld.palette.bgTop, lightWorld.theme.bgTop);
  assert.equal(darkOrbInLightWorld.palette.bgBottom, lightWorld.theme.bgBottom);
  assert.equal(darkOrbInLightWorld.palette.surface, lightWorld.theme.surface);
  assert.equal(darkOrbInLightWorld.palette.ink, lightWorld.theme.ink);
  assert.equal(darkOrbInLightWorld.id, darkOrb.id);
  assert.equal(darkOrbInLightWorld.orbShape, darkOrb.orbShape);
  assert.equal(darkOrbInLightWorld.materialFinish, darkOrb.materialFinish);
  assert.equal(darkOrbInLightWorld.auraStyle, darkOrb.auraStyle);
  assert.equal(darkOrbInLightWorld.palette.orbCore, darkOrb.palette.orbCore);
  assert.equal(darkOrbInLightWorld.palette.orbRing, darkOrb.palette.orbRing);
  assert.equal(darkOrbInLightWorld.palette.trail, darkOrb.palette.trail);

  // Light orb inside dark world switches background/UI chrome to dark world while preserving light orb appearance
  const lightOrbInDarkWorld = resolveActiveTheme(lightOrb, darkWorld);
  assert.equal(lightOrbInDarkWorld.isDark, true);
  assert.equal(lightOrbInDarkWorld.palette.bgTop, darkWorld.theme.bgTop);
  assert.equal(lightOrbInDarkWorld.palette.bgBottom, darkWorld.theme.bgBottom);
  assert.equal(lightOrbInDarkWorld.palette.surface, darkWorld.theme.surface);
  assert.equal(lightOrbInDarkWorld.palette.ink, darkWorld.theme.ink);
  assert.equal(lightOrbInDarkWorld.id, lightOrb.id);
  assert.equal(lightOrbInDarkWorld.orbShape, lightOrb.orbShape);
  assert.equal(lightOrbInDarkWorld.palette.orbCore, lightOrb.palette.orbCore);
  assert.equal(lightOrbInDarkWorld.palette.orbRing, lightOrb.palette.orbRing);
});

test('bespoke orb particle auras scale cleanly by tier and evaluate finite 3D kinematics across all archetypes', () => {
  const sample: AuraParticleSample = {
    x: 0,
    y: 0,
    z: 0,
    scale: 0,
    opacity: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    colorIndex: 0,
  };

  for (const skin of GAME_SKINS) {
    const cfg = resolveOrbParticleAuraConfig(skin);
    if (skin.rarity === 'signature') {
      assert.equal(cfg.enabled, false, `signature skin ${skin.id} should stay unadorned`);
      assert.equal(cfg.shardCount, 0);
      assert.equal(cfg.glintCount, 0);
    } else {
      assert.equal(cfg.enabled, true, `high-tier skin ${skin.id} (${skin.rarity}) should enable particle aura`);
      assert.ok(cfg.shardCount > 0 && cfg.shardCount <= MAX_ORB_AURA_SHARDS);
      assert.ok(cfg.glintCount > 0 && cfg.glintCount <= MAX_ORB_AURA_GLINTS);
      assert.equal(cfg.colors.length, 3);
      for (const hex of cfg.colors) {
        assert.ok(hex.startsWith('#'), `color ${hex} on ${skin.id} must be hex`);
      }

      // Evaluate both shard and glint layers across multiple timestamps
      for (const t of [0, 1.25, 4.7]) {
        evaluateOrbAuraParticle(cfg, 0, cfg.glintCount, 0.6, t, 0.5, false, true, sample);
        assert.ok(Number.isFinite(sample.x) && Number.isFinite(sample.y) && Number.isFinite(sample.z));
        assert.ok(sample.scale >= 0 && sample.scale < 5);
        assert.ok(sample.opacity >= 0 && sample.opacity <= 1);
      }
    }
  }

  // Tier fidelity progression: Couture < Artisan < Mythic
  const coutureCfg = resolveOrbParticleAuraConfig(getSkinById('midnight-ink'));
  const artisanCfg = resolveOrbParticleAuraConfig(getSkinById('aurora-borealis'));
  const mythicSolar = resolveOrbParticleAuraConfig(getSkinById('solar-gold'));
  const mythicCrown = resolveOrbParticleAuraConfig(getSkinById('celestial-crown'));
  const mythicChrome = resolveOrbParticleAuraConfig(getSkinById('hypernova-chrome'));
  const bubbleDucky = resolveOrbParticleAuraConfig(getSkinById('rubber-ducky'));

  assert.ok(coutureCfg.glintCount < artisanCfg.glintCount);
  assert.ok(artisanCfg.glintCount < mythicSolar.glintCount);
  assert.equal(mythicSolar.archetype, 'solar-embers');
  assert.equal(mythicCrown.archetype, 'celestial-filigree');
  assert.equal(mythicChrome.archetype, 'mercury-vortex');
  assert.equal(artisanCfg.archetype, 'prismatic-refraction');
  assert.equal(bubbleDucky.archetype, 'pearlescent-effervescence');
  assert.equal(bubbleDucky.glintShape, 0);

  // Confirm particles move smoothly over time (non-static)
  const sA: AuraParticleSample = { ...sample };
  const sB: AuraParticleSample = { ...sample };
  evaluateOrbAuraParticle(mythicSolar, 3, mythicSolar.glintCount, 0.6, 0.4, 0, false, true, sA);
  evaluateOrbAuraParticle(mythicSolar, 3, mythicSolar.glintCount, 0.6, 1.4, 0, false, true, sB);
  const deltaDist = Math.hypot(sB.x - sA.x, sB.y - sA.y, sB.z - sA.z);
  assert.ok(deltaDist > 0.1, 'solar-embers particle should animate smoothly over time');
});

test('20-mission 4-chapter campaign escalates duration, difficulty physics, and provides clear instructions on every stage', () => {
  assert.equal(CAMPAIGN_MISSIONS.length, 20);
  assert.equal(Object.keys(CHAPTER_META).length, 4);
  assert.equal(new Set(CAMPAIGN_MISSIONS.map((m) => m.seed)).size, 20);

  for (const m of CAMPAIGN_MISSIONS) {
    assert.ok(m.howToComplete.length >= 25, `Mission ${m.index + 1} needs a clear howToComplete instruction`);
    assert.ok(m.tacticalNote.length >= 15, `Mission ${m.index + 1} needs a tacticalNote`);
    assert.ok(m.hudActionCue.length >= 10, `Mission ${m.index + 1} needs a concise hudActionCue`);
    assert.ok(m.estimatedDuration.length >= 3);
    assert.ok(m.goalTarget < m.twoStarTarget && m.twoStarTarget < m.threeStarTarget);
    assert.ok(getMissionConditionTags(m).length >= 2);
  }

  // Average chapter difficulty strictly escalates from Chapter 1 -> Chapter 4
  const avgByChapter = (chapter: 1 | 2 | 3 | 4, picker: (m: (typeof CAMPAIGN_MISSIONS)[number]) => number) => {
    const list = CAMPAIGN_MISSIONS.filter((m) => m.chapter === chapter);
    assert.equal(list.length, 5);
    return list.reduce((sum, m) => sum + picker(m), 0) / list.length;
  };

  for (const ch of [1, 2, 3] as const) {
    const next = (ch + 1) as 2 | 3 | 4;
    assert.ok(avgByChapter(next, (m) => m.speedMultiplier) > avgByChapter(ch, (m) => m.speedMultiplier));
    assert.ok(avgByChapter(next, (m) => m.hazardScale) > avgByChapter(ch, (m) => m.hazardScale));
    assert.ok(avgByChapter(next, (m) => m.abyssMultiplier) > avgByChapter(ch, (m) => m.abyssMultiplier));
    assert.ok(avgByChapter(next, (m) => m.sweetSpotScale) < avgByChapter(ch, (m) => m.sweetSpotScale));
    assert.ok(avgByChapter(next, (m) => m.fuseScale) < avgByChapter(ch, (m) => m.fuseScale));
  }

  // Physics difficulty at identical altitude (120m) is measurably harder in Chapter 4 than Chapter 1
  const ch1Diff = getDifficultyAtAltitude(120, { mission: CAMPAIGN_MISSIONS[0] });
  const ch4Diff = getDifficultyAtAltitude(120, { mission: CAMPAIGN_MISSIONS[19] });
  assert.ok(ch4Diff.angularSpeed > ch1Diff.angularSpeed * 1.25);
  assert.ok(ch4Diff.sweetArcWidth < ch1Diff.sweetArcWidth * 0.75);
  assert.ok(ch4Diff.abyssRiseSpeed > ch1Diff.abyssRiseSpeed * 1.3);
  assert.ok(ch4Diff.collapseDuration < ch1Diff.collapseDuration * 0.8);
  assert.ok(ch4Diff.hazardChance > ch1Diff.hazardChance);

  // Supports combo & shards mission goals and progressive star target labels
  const comboMission = CAMPAIGN_MISSIONS.find((m) => m.goalType === 'combo')!;
  const shardsMission = CAMPAIGN_MISSIONS.find((m) => m.goalType === 'shards')!;
  assert.ok(comboMission && shardsMission);
  assert.equal(calculateMissionStars(comboMission, comboMission.goalTarget), 1);
  assert.equal(calculateMissionStars(comboMission, comboMission.twoStarTarget), 2);
  assert.equal(calculateMissionStars(comboMission, comboMission.threeStarTarget), 3);
  assert.equal(calculateMissionStars(shardsMission, shardsMission.goalTarget - 1), 0);
  assert.equal(calculateMissionStars(shardsMission, shardsMission.threeStarTarget), 3);

  const labelBefore = formatMissionGoalLabel(comboMission, 2);
  const labelMid = formatMissionGoalLabel(comboMission, comboMission.goalTarget);
  const labelHigh = formatMissionGoalLabel(comboMission, comboMission.twoStarTarget);
  assert.ok(labelBefore.includes(formatMissionTargetValue('combo', comboMission.goalTarget)));
  assert.ok(labelMid.includes(formatMissionTargetValue('combo', comboMission.twoStarTarget)));
  assert.ok(labelHigh.includes(formatMissionTargetValue('combo', comboMission.threeStarTarget)));
});

test('3-tier daily contracts scale targets and rewards with pilot rank and include clear instructions', () => {
  assert.equal(getDailyQuestRankScale(1).targetMultiplier, 1);
  assert.equal(getDailyQuestRankScale(5).targetMultiplier, 1.25);
  assert.equal(getDailyQuestRankScale(9).targetMultiplier, 1.5);
  assert.ok(getDailyQuestRankScale(9).rewardMultiplier > getDailyQuestRankScale(1).rewardMultiplier);

  const dateKey = '2026-12-11';
  const lv1 = getDailyQuests(dateKey, 1);
  const lv5 = getDailyQuests(dateKey, 5);
  const lv9 = getDailyQuests(dateKey, 9);

  assert.equal(lv1.length, 3);
  assert.deepEqual(
    lv1.map((q) => q.tier),
    [1, 2, 3]
  );
  assert.equal(new Set(lv1.map((q) => q.metric)).size, 3);

  for (let i = 0; i < 3; i++) {
    assert.ok(lv1[i].instruction.length >= 25, `Quest tier ${lv1[i].tier} needs clear instruction`);
    assert.ok(lv5[i].target >= lv1[i].target);
    assert.ok(lv9[i].target >= lv5[i].target);
    assert.ok(lv9[i].rewardShards > lv1[i].rewardShards);
    assert.ok(lv9[i].rewardXp > lv1[i].rewardXp);
  }
  assert.ok(lv1[2].rewardShards > lv1[0].rewardShards);
  assert.ok(lv1[2].rewardXp > lv1[0].rewardXp);

  for (const m of MILESTONE_REWARDS) {
    assert.ok(m.howTo.length >= 20, `Milestone ${m.id} needs clear howTo instruction`);
  }
});

test('Weekly Flight Operations enforce multi-day calendar attendance and unlock Weekly Grand Crate after all 4 contracts', () => {
  // Monday 2026-12-07 through Sunday 2026-12-13 share one ISO week key
  const weekDates = [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
    '2026-12-13',
  ];
  const weekKey = getIsoWeekKey(weekDates[0]);
  for (const d of weekDates) {
    assert.equal(getIsoWeekKey(d), weekKey);
  }
  assert.notEqual(getIsoWeekKey('2026-12-14'), weekKey);
  assert.equal(getDaysLeftInWeek('2026-12-07'), 7);
  assert.equal(getDaysLeftInWeek('2026-12-13'), 1);

  const contracts = getWeeklyContracts(weekDates[0], 1);
  assert.equal(contracts.length, 4);
  assert.deepEqual(
    contracts.map((c) => c.slot),
    [1, 2, 3, 4]
  );

  // Slot 3 is always a multi-day Attendance contract that CANNOT be finished on a single calendar day
  const attendanceContract = contracts[2];
  assert.ok(
    attendanceContract.metric === 'activeDays' || attendanceContract.metric === 'dailyChallenges',
    `expected multi-day attendance metric on slot 3, got ${attendanceContract.metric}`
  );
  assert.ok(attendanceContract.target >= 3, 'multi-day contract must require at least 3 separate days');

  let profile = createDefaultProfile();
  // Flying 10 strong Daily runs on the SAME calendar day only advances attendance to 1 day
  for (let i = 0; i < 10; i++) {
    profile = applyRunToProfile(
      profile,
      {
        mode: 'daily',
        score: 8500,
        bestScore: 8500,
        isNewBest: true,
        altitude: 1400,
        maxCombo: 12,
        perfectSnaps: 35,
        totalSnaps: 40,
        shardsEarned: 150,
        xpEarned: 60,
        prismGatesPassed: 10,
        dailyStars: 3,
        dateKey: weekDates[0],
        snapHistory: ['perfect', 'prism'],
        endReason: 'abyss',
      },
      weekDates[0]
    );
  }
  assert.equal(getWeeklyContractProgressValue(profile, attendanceContract, weekDates[0]), 1);
  assert.equal(claimWeeklyContract(profile, attendanceContract.id, weekDates[0]).claimed, false);

  // Now fly across 5 more separate days within the same ISO week (2 mission clears + 1 daily per day)
  for (let dayIdx = 1; dayIdx <= 5; dayIdx++) {
    const dk = weekDates[dayIdx];
    for (let m = 0; m < 2; m++) {
      profile = applyRunToProfile(
        profile,
        {
          mode: 'mission',
          score: 9000,
          bestScore: 9000,
          isNewBest: true,
          altitude: 1500,
          maxCombo: 12,
          perfectSnaps: 45,
          totalSnaps: 50,
          shardsEarned: 220,
          xpEarned: 40,
          prismGatesPassed: 12,
          dailyStars: 0,
          missionIndex: 0,
          missionCleared: true,
          missionStars: 3,
          snapHistory: ['perfect', 'prism'],
          endReason: 'victory',
        },
        dk
      );
    }
    profile = applyRunToProfile(
      profile,
      {
        mode: 'daily',
        score: 5000,
        bestScore: 5000,
        isNewBest: true,
        altitude: 800,
        maxCombo: 8,
        perfectSnaps: 20,
        totalSnaps: 25,
        shardsEarned: 90,
        xpEarned: 20,
        prismGatesPassed: 6,
        dailyStars: 3,
        dateKey: dk,
        snapHistory: ['perfect'],
        endReason: 'abyss',
      },
      dk
    );
  }

  const refDate = weekDates[5];
  assert.equal(canClaimWeeklyGrandCrate(profile, refDate), false);

  const activeContracts = getWeeklyContracts(refDate, getRankFromXp(profile.xp).level);
  for (const contract of activeContracts) {
    const res = claimWeeklyContract(profile, contract.id, refDate);
    assert.equal(res.claimed, true, `expected weekly contract ${contract.id} (${contract.metric}) to be claimable`);
    assert.equal(claimWeeklyContract(res.profile, contract.id, refDate).claimed, false);
    profile = res.profile;
  }

  assert.equal(canClaimWeeklyGrandCrate(profile, refDate), true);
  const beforeShards = profile.shards;
  const crate = claimWeeklyGrandCrate(profile, refDate);
  assert.equal(crate.claimed, true);
  assert.ok(crate.profile.shards >= beforeShards + WEEKLY_GRAND_CRATE.shards);
  assert.equal(crate.profile.perks.shieldReady, true);
  assert.ok(crate.profile.perks.doubleShardsRuns >= WEEKLY_GRAND_CRATE.doubleShardsRuns);
  assert.equal(canClaimWeeklyGrandCrate(crate.profile, refDate), false);
  assert.equal(claimWeeklyGrandCrate(crate.profile, refDate).claimed, false);
});

test('30-tier Monthly Star Odyssey Pass escalates across multi-week targets, earns points from play, and claims cleanly', () => {
  assert.equal(SEASON_ODYSSEY_TIERS.length, 30);
  assert.equal(getSeasonKey('2026-12-11'), '2026-12');
  assert.ok(getSeasonName('2026-12-11').length >= 5);
  assert.equal(getDaysLeftInSeason('2026-12-11'), 21);

  for (let i = 1; i < SEASON_ODYSSEY_TIERS.length; i++) {
    assert.ok(
      SEASON_ODYSSEY_TIERS[i].requiredPoints > SEASON_ODYSSEY_TIERS[i - 1].requiredPoints,
      'requiredPoints must strictly increase across tiers 1..30'
    );
  }
  assert.ok(SEASON_ODYSSEY_TIERS[29].requiredPoints >= 15000, 'Tier 30 requires multi-week Odyssey commitment');
  assert.equal(SEASON_ODYSSEY_TIERS[29].rewardPerk, 'both');

  const dateKey = '2026-12-11';
  let profile = createDefaultProfile();
  assert.equal(getSeasonOdysseyProgress(profile, dateKey).points, 0);
  assert.equal(isSeasonTierClaimable(profile, 1, dateKey), false);

  // Flying runs and checking in accrues Odyssey points automatically
  profile = claimLoginReward(profile, dateKey).profile;
  assert.equal(profile.totalLoginDays, 1);
  assert.ok(getSeasonOdysseyProgress(profile, dateKey).points >= 90);

  profile = applyRunToProfile(
    profile,
    {
      mode: 'endless',
      score: 3600,
      bestScore: 3600,
      isNewBest: true,
      altitude: 620,
      maxCombo: 9,
      perfectSnaps: 22,
      totalSnaps: 26,
      shardsEarned: 95,
      xpEarned: 180,
      prismGatesPassed: 5,
      dailyStars: 0,
      snapHistory: ['perfect', 'prism'],
      endReason: 'abyss',
    },
    dateKey
  );

  const progress = getSeasonOdysseyProgress(profile, dateKey);
  assert.ok(progress.points >= SEASON_ODYSSEY_TIERS[0].requiredPoints);
  assert.equal(isSeasonTierClaimable(profile, 1, dateKey), true);

  const shardsBefore = profile.shards;
  const t1Claim = claimSeasonOdysseyTier(profile, 1, dateKey);
  assert.equal(t1Claim.claimed, true);
  assert.ok(t1Claim.profile.shards >= shardsBefore + SEASON_ODYSSEY_TIERS[0].rewardShards);
  assert.equal(claimSeasonOdysseyTier(t1Claim.profile, 1, dateKey).claimed, false);
});

test('Constellation Star Vaults (15/30/45/60 stars) and Veteran Mastery Trophies track long-term milestones', () => {
  assert.deepEqual(
    CONSTELLATION_STAR_CHESTS.map((c) => c.starsRequired),
    [15, 30, 45, 60]
  );

  let profile = createDefaultProfile();
  assert.equal(getTotalMissionStars(profile), 0);
  assert.equal(isStarChestReady(profile, CONSTELLATION_STAR_CHESTS[0]), false);

  // Award 3 stars on 5 missions = 15 stars -> unlocks Solstice Vault
  const missionStars: Record<number, 1 | 2 | 3> = { 0: 3, 1: 3, 2: 3, 3: 3, 4: 3 };
  profile = {
    ...profile,
    missionStars,
    totalAltitudeClimbed: 26000,
    longestStreak: 14,
  };
  assert.equal(getTotalMissionStars(profile), 15);
  assert.equal(isStarChestReady(profile, CONSTELLATION_STAR_CHESTS[0]), true);
  assert.equal(isStarChestReady(profile, CONSTELLATION_STAR_CHESTS[1]), false);

  const vaultClaim = claimStarChest(profile, 'stars-15', '2026-12-11');
  assert.equal(vaultClaim.claimed, true);
  assert.equal(vaultClaim.profile.perks.shieldReady, true);
  assert.ok(getSeasonOdysseyProgress(vaultClaim.profile, '2026-12-11').points >= 280);
  assert.equal(claimStarChest(vaultClaim.profile, 'stars-15', '2026-12-11').claimed, false);

  // Veteran lifetime altitude & streak trophies unlock cleanly
  const altTrophy = claimMasteryTrophy(vaultClaim.profile, 'trophy-total-climb-25k');
  assert.equal(altTrophy.claimed, true);
  const streakTrophy = claimMasteryTrophy(altTrophy.profile, 'trophy-streak-14');
  assert.equal(streakTrophy.claimed, true);
  assert.equal(claimMasteryTrophy(streakTrophy.profile, 'trophy-streak-14').claimed, false);
});

test('altitude atmosphere smoothly shifts sky/fog/stars across zones while preserving light/dark contrast and climbing pace escalates', () => {
  assert.equal(ALTITUDE_ATMOSPHERE_STOPS.length, 6);

  const lightBase = {
    bgTop: '#EFE9DF',
    bgBottom: '#FAF7F2',
    accentColor: '#F59E0B',
    secondaryColor: '#06B6D4',
  };
  const darkBase = {
    bgTop: '#0B1120',
    bgBottom: '#131C31',
    accentColor: '#38BDF8',
    secondaryColor: '#6366F1',
  };

  // At 0m, blendStrength is 0 so the player's chosen world palette is 100% preserved
  const at0 = computeAltitudeAtmosphere(0, lightBase, false);
  const at120 = computeAltitudeAtmosphere(120, lightBase, false);
  const at350 = computeAltitudeAtmosphere(350, lightBase, false);
  const at850 = computeAltitudeAtmosphere(850, lightBase, false);
  const at1200 = computeAltitudeAtmosphere(1200, lightBase, false);

  assert.equal(at0.blendStrength, 0);
  assert.equal(at0.starIntensity, 0);
  assert.equal(at0.slipstreamIntensity, 0);

  // Colors shift measurably across every zone climb
  const rgbDiff = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) =>
    Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  assert.ok(rgbDiff(at0.topRgb, at120.topRgb) > 0.04, 'Stratosphere should visibly shift sky color');
  assert.ok(rgbDiff(at120.topRgb, at350.topRgb) > 0.08, 'Mesosphere golden hour should shift visibly');
  assert.ok(rgbDiff(at350.topRgb, at850.topRgb) > 0.08, 'Exosphere aurora dusk should shift visibly');

  // Starlight & slipstream emerge smoothly with altitude
  assert.ok(at350.slipstreamIntensity > at0.slipstreamIntensity);
  assert.ok(at850.starIntensity > at350.starIntensity);
  assert.equal(at1200.starIntensity, 1);

  // Light world stays luminous (>0.72 avg luminance) while dark world stays deep (<0.30 avg luminance)
  const luminance = (c: { r: number; g: number; b: number }) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  for (const alt of [0, 120, 280, 500, 800, 1150, 1600]) {
    const lightSample = computeAltitudeAtmosphere(alt, lightBase, false);
    const darkSample = computeAltitudeAtmosphere(alt, darkBase, true);
    assert.ok(
      luminance(lightSample.bottomRgb) > 0.75,
      `light world should remain readable for dark HUD ink at ${alt}m`
    );
    assert.ok(
      luminance(darkSample.topRgb) < 0.28,
      `dark world should remain deep for light HUD ink at ${alt}m`
    );
  }

  // Climbing pace, gravity scaling, parallax acceleration, FOV widening & difficulty mapSpeedMultiplier all escalate monotonically
  const pace0 = computeAltitudePace(0);
  const pace280 = computeAltitudePace(280);
  const pace600 = computeAltitudePace(600);
  const pace1150 = computeAltitudePace(1150);
  const pace1800 = computeAltitudePace(1800);

  assert.equal(pace0.mapSpeedMultiplier, 1);
  assert.equal(pace0.parallaxSpeedScale, 1);
  assert.equal(pace0.fovBonusDeg, 0);

  const paces = [pace0, pace280, pace600, pace1150, pace1800];
  for (let i = 1; i < paces.length; i++) {
    assert.ok(paces[i].mapSpeedMultiplier > paces[i - 1].mapSpeedMultiplier);
    assert.ok(paces[i].gravityScale > paces[i - 1].gravityScale);
    assert.ok(paces[i].parallaxSpeedScale > paces[i - 1].parallaxSpeedScale);
    assert.ok(paces[i].fovBonusDeg > paces[i - 1].fovBonusDeg);
    assert.ok(paces[i].cameraFollowMultiplier > paces[i - 1].cameraFollowMultiplier);
  }

  const diff0 = getDifficultyAtAltitude(0);
  const diff800 = getDifficultyAtAltitude(800);
  assert.equal(diff0.mapSpeedMultiplier, 1);
  assert.ok(diff800.mapSpeedMultiplier > 1.3);
  assert.ok(diff800.gravityScale > 1.35);
});

test('Compact live HUD goal formatter produces zero-prose numeric fractions and advances cleanly across 1★/2★/3★ targets', () => {
  const comboMission = CAMPAIGN_MISSIONS.find((m) => m.goalType === 'combo');
  assert.ok(comboMission, 'expected a combo campaign mission');

  const t1 = getActiveMissionTarget(comboMission, 2);
  assert.equal(t1, comboMission.goalTarget);
  const c1 = formatCompactMissionGoal('combo', 2, t1);
  assert.equal(c1.currentText, '2');
  assert.equal(c1.targetText, `${comboMission.goalTarget}×`);
  assert.equal(c1.unit, '×');

  const t2 = getActiveMissionTarget(comboMission, comboMission.goalTarget);
  assert.equal(t2, comboMission.twoStarTarget);

  const t3 = getActiveMissionTarget(comboMission, comboMission.twoStarTarget);
  assert.equal(t3, comboMission.threeStarTarget);

  const altGoal = formatCompactMissionGoal('altitude', 180, 360);
  assert.equal(altGoal.currentText, '180');
  assert.equal(altGoal.targetText, '360m');
  assert.equal(formatCompactTarget('prisms', 8), '8');
  assert.equal(formatCompactMissionGoal('perfects', 12, 10).shownValue, 10);
});

test('Store catalog SKUs are unique and applyStorePurchase handles non-consumable idempotency, rebates, consumables, and Restore Purchases', () => {
  const ids = new Set(STORE_PRODUCTS.map((p) => p.id));
  const skus = new Set(STORE_PRODUCTS.map((p) => p.sku));
  assert.equal(ids.size, STORE_PRODUCTS.length, 'product IDs must be unique');
  assert.equal(skus.size, STORE_PRODUCTS.length, 'native App Store/Play SKUs must be unique');
  for (const product of STORE_PRODUCTS) {
    assert.ok(product.priceUsd > 0, `expected positive USD price for ${product.id}`);
    assert.ok(product.sku.startsWith('com.orbita.game.'), `expected namespaced SKU for ${product.id}`);
  }

  const day = '2026-12-12';
  const base = createDefaultProfile();
  assert.equal(base.adFreePassActive, false);
  assert.equal(normalizeMonetizationState(base.monetization).noAdsOwned, false);

  // Buying Founder Pack unlocks No-Ads, Atelier Pass, Midnight Ink skin, +1200 Shards & perks
  const founderRes = applyStorePurchase(base, 'founder_no_ads', day, 'ios');
  assert.equal(founderRes.purchased, true);
  assert.equal(founderRes.alreadyOwned, false);
  assert.equal(founderRes.shardsGranted, 1200);
  assert.equal(founderRes.profile.adFreePassActive, true);
  assert.equal(founderRes.profile.atelierPassActive, true);
  assert.equal(founderRes.profile.monetization.noAdsOwned, true);
  assert.ok(founderRes.profile.unlockedSkins.includes('midnight-ink'));
  assert.equal(founderRes.profile.monetization.purchaseHistory[0]?.platform, 'ios');
  assert.equal(isStoreProductOwned(founderRes.profile, 'founder_no_ads', day), true);

  // Re-purchasing non-consumable is strictly idempotent
  const duplicateRes = applyStorePurchase(founderRes.profile, 'founder_no_ads', day, 'ios');
  assert.equal(duplicateRes.purchased, false);
  assert.equal(duplicateRes.alreadyOwned, true);
  assert.equal(duplicateRes.profile.shards, founderRes.profile.shards);

  // Buying Starter Vault when Solar Gold is already owned grants the +350 Shard rebate
  const preOwnedSkinProfile = {
    ...founderRes.profile,
    unlockedSkins: [...founderRes.profile.unlockedSkins, 'solar-gold'],
  };
  const starterRes = applyStorePurchase(preOwnedSkinProfile, 'starter_vault', day, 'android');
  assert.equal(starterRes.purchased, true);
  assert.equal(starterRes.rebateShards, 350);
  assert.equal(starterRes.shardsGranted, 1350);

  // Consumable Shard Packs are repeatable and never mark as owned
  const pouch1 = applyStorePurchase(starterRes.profile, 'shards_pouch', day, 'web_preview');
  const pouch2 = applyStorePurchase(pouch1.profile, 'shards_pouch', day, 'web_preview');
  assert.equal(pouch1.purchased, true);
  assert.equal(pouch2.purchased, true);
  assert.equal(pouch2.profile.shards, starterRes.profile.shards + 3600);
  assert.equal(isStoreProductOwned(pouch2.profile, 'shards_pouch', day), false);

  // Restore Purchases re-hydrates native entitlements cleanly on a fresh profile
  const freshDevice = createDefaultProfile();
  const restored = restoreStorePurchases(freshDevice, day, [
    'founder_no_ads',
    'collector_sovereign_set',
    'odyssey_premium',
  ]);
  assert.equal(restored.restoredCount, 3);
  assert.equal(restored.profile.adFreePassActive, true);
  assert.equal(restored.profile.atelierPassActive, true);
  assert.ok(restored.profile.unlockedSkins.includes('celestial-crown'));
  assert.ok(restored.profile.unlockedTrails.includes('stardust'));
  assert.ok(restored.profile.unlockedBackgrounds.includes('nebula'));
  assert.equal(isStoreProductOwned(restored.profile, 'odyssey_premium', day), true);
  assert.ok(restored.profile.monetization.lastRestoreAt !== null);
});

test('Opt-in rewarded ads enforce daily caps, midnight reset, 2x run shards, and zero-cost ad-sponsored bonus spins', () => {
  const day1 = '2026-12-12';
  const day2 = '2026-12-13';
  let p = createDefaultProfile();

  assert.equal(getRewardedDropsRemainingToday(p, day1), 3);
  for (let i = 0; i < 3; i++) {
    const drop = applyRewardedDailyShardDrop(p, day1);
    assert.equal(drop.claimed, true);
    assert.equal(drop.shardsAwarded, 120);
    p = drop.profile;
  }
  assert.equal(getRewardedDropsRemainingToday(p, day1), 0);
  const blockedDrop = applyRewardedDailyShardDrop(p, day1);
  assert.equal(blockedDrop.claimed, false);
  assert.equal(blockedDrop.shardsAwarded, 0);

  // Resets cleanly on the next calendar day
  assert.equal(getRewardedDropsRemainingToday(p, day2), 3);

  // Double Run Shards guarantees at least +25 Shards and doubles larger hauls
  const smallDouble = applyRewardedDoubleRunShards(p, 12, day1);
  assert.equal(smallDouble.bonusShards, 25);
  const bigDouble = applyRewardedDoubleRunShards(smallDouble.profile, 145, day1);
  assert.equal(bigDouble.bonusShards, 145);

  // Ad-sponsored Lucky Wheel bonus spin works even with 0 Shards and decrements rewarded wheel allowance
  const broke = { ...createDefaultProfile(), shards: 0 };
  const freeSpin = applyLuckyWheelSpin(broke, 'stardust-80', day1);
  assert.equal(freeSpin.status, 'ok');
  const brokeAfterFree = { ...freeSpin.profile, shards: 0 };
  const normalBlocked = applyLuckyWheelSpin(brokeAfterFree, 'stardust-160', day1);
  assert.equal(normalBlocked.status, 'insufficient_shards');

  const adSpin = applyLuckyWheelSpin(brokeAfterFree, 'stardust-160', day1, undefined, {
    adSponsored: true,
  });
  assert.equal(adSpin.status, 'ok');
  assert.equal(adSpin.profile.shards, 160);
  const tracked = recordRewardedWheelSpinUsed(adSpin.profile, day1);
  assert.equal(getRewardedWheelSpinsRemainingToday(tracked, day1), 1);
  assert.equal(getRewardedWheelSpinsRemainingToday(tracked, day2), 2);
});

test('Star Odyssey Premium Track unlocks parallel 30-tier rewards and supports retroactive claims', () => {
  const day = '2026-12-12';
  const p0 = createDefaultProfile();

  // Before unlocking Premium Track, tier 1 premium reward is not claimable
  assert.equal(isSeasonPremiumTierClaimable(p0, 1, day), false);
  const blockedClaim = claimSeasonOdysseyPremiumTier(p0, 1, day);
  assert.equal(blockedClaim.claimed, false);

  // Purchasing Star Odyssey Premium Track grants +400 Odyssey Points head-start, +500 Shards & unlocks Premium Track
  const bought = applyStorePurchase(p0, 'odyssey_premium', day, 'web_preview');
  assert.equal(bought.purchased, true);
  assert.equal(isStoreProductOwned(bought.profile, 'odyssey_premium', day), true);
  assert.equal(isSeasonPremiumTierClaimable(bought.profile, 1, day), true);

  const tier1Reward = getOdysseyPremiumTierReward(1);
  assert.ok(tier1Reward && tier1Reward.shards > 0 && tier1Reward.xp > 0);

  const claim1 = claimSeasonOdysseyPremiumTier(bought.profile, 1, day);
  assert.equal(claim1.claimed, true);
  assert.equal(claim1.shardsAwarded, tier1Reward.shards);
  assert.equal(claim1.xpAwarded, tier1Reward.xp);
  assert.equal(claim1.profile.shards, bought.profile.shards + tier1Reward.shards);

  // Cannot claim the same premium tier twice
  const claim1Again = claimSeasonOdysseyPremiumTier(claim1.profile, 1, day);
  assert.equal(claim1Again.claimed, false);
});

test('device render profile scales safely for iPhone mobile touch GPUs, desktop GPUs, and software WebGL', () => {
  const iphone = resolveDeviceRenderProfile({
    isSoftwareGl: false,
    isMobileTouch: true,
    devicePixelRatio: 3,
  });
  assert.equal(iphone.maxWebGlDpr, 1.5);
  assert.equal(iphone.initialWebGlDpr, 1.5);
  assert.equal(iphone.overlayDpr, 1.25);
  assert.equal(iphone.enableShadows, false);
  assert.equal(iphone.enableRectAreaLights, false);
  assert.equal(iphone.adaptiveDprEnabled, true);

  const desktop = resolveDeviceRenderProfile({
    isSoftwareGl: false,
    isMobileTouch: false,
    devicePixelRatio: 2,
  });
  assert.equal(desktop.maxWebGlDpr, 2);
  assert.equal(desktop.enableShadows, true);
  assert.equal(desktop.enableRectAreaLights, true);

  const sw = resolveDeviceRenderProfile({
    isSoftwareGl: true,
    isMobileTouch: false,
    devicePixelRatio: 2,
  });
  assert.equal(sw.maxWebGlDpr, 1);
  assert.equal(sw.enableShadows, false);
  assert.equal(sw.adaptiveDprEnabled, false);

  // Adaptive DPR steps down under heavy frame time and recovers smoothly with headroom
  const steppedDown = stepAdaptiveDpr(1.5, 26, 1.0, 1.5);
  assert.equal(steppedDown, 1.35);
  const clampedMin = stepAdaptiveDpr(1.05, 30, 1.0, 1.5);
  assert.equal(clampedMin, 1.0);
  const recovered = stepAdaptiveDpr(1.2, 11, 1.0, 1.5);
  assert.equal(recovered, 1.3);
  const steady = stepAdaptiveDpr(1.35, 16.6, 1.0, 1.5);
  assert.equal(steady, 1.35);
});

test('Obsidian Celestia Nocturne Observatory is the default flagship world and contrast ink stays readable', () => {
  const profile = createDefaultProfile();
  assert.equal(profile.equippedBackgroundId, 'nocturne');
  assert.ok(profile.unlockedBackgrounds.includes('nocturne'));
  assert.ok(profile.unlockedBackgrounds.includes('atelier'));

  const nocturne = getBackgroundWorldById('nocturne');
  assert.equal(nocturne.isDark, true);
  assert.equal(nocturne.cost, 0);

  // Bright gold/mint accents get deep obsidian ink; deep dark accents get crisp white ink
  assert.equal(getContrastInk('#FFCA3A'), '#07111B');
  assert.equal(getContrastInk('#2EE6B8'), '#07111B');
  assert.equal(getContrastInk('#07111B'), '#FFFFFF');
  assert.equal(getContrastInk('#1E3A8A'), '#FFFFFF');
});

