import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPAIGN_MISSIONS } from './missions';
import { getDailyChallenge } from './prng';
import {
  advanceTutorialStep,
  ALTITUDE_ZONES,
  applyLuckyWheelSpin,
  applyRunToProfile,
  buildLeaderboard,
  calculateDailyStars,
  calculateMissionStars,
  calculateSnapPoints,
  canClaimFreeDailySpin,
  claimAtelierWelcomeGrant,
  claimDailyChest,
  claimDailyQuest,
  claimLoginReward,
  claimMasteryTrophy,
  claimMilestoneReward,
  completeTutorial,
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
  getDailyQuests,
  getDifficultyAtAltitude,
  getEffectiveUpgradeBonuses,
  getHazardPhaseState,
  getNextAltitudeZone,
  getNextUnlockNudge,
  getPilotMasteryBonuses,
  getRankFromXp,
  getScreenShakeMultiplier,
  getSpinsUntilRarePity,
  isAngleInSweetSpot,
  LUCKY_WHEEL_BONUS_COST,
  LUCKY_WHEEL_MAX_BONUS_PER_DAY,
  LUCKY_WHEEL_SEGMENTS,
  MASTERY_TROPHIES,
  orbitAngleForLaunchDirection,
  pickLuckyWheelSegment,
  PILOT_RANK_PERKS,
  purchaseUpgrade,
  SCREEN_SHAKE_PRESETS,
  TUTORIAL_GRADUATION_SHARDS,
  TUTORIAL_GUIDE_ITEMS,
  TUTORIAL_STEPS,
  unlockAtelierPass,
  unlockOrEquipBackground,
  unlockOrEquipBundle,
  unlockOrEquipSkin,
  unlockOrEquipTrail,
} from './rules';
import {
  ATELIER_PASS_COST,
  ATELIER_WELCOME_GRANT,
  BACKGROUND_WORLDS,
  COSMETIC_BUNDLES,
  GAME_SKINS,
  TRAIL_STYLES,
} from './skins';

test('catalog ships 35 distinct skins, 20 trails, 16 3D worlds, and 15 campaign missions', () => {
  assert.equal(GAME_SKINS.length, 35);
  assert.equal(TRAIL_STYLES.length, 20);
  assert.equal(BACKGROUND_WORLDS.length, 16);
  assert.equal(CAMPAIGN_MISSIONS.length, 15);
  assert.equal(MASTERY_TROPHIES.length, 8);
  assert.equal(new Set(GAME_SKINS.map((s) => s.id)).size, 35);
  assert.equal(new Set(TRAIL_STYLES.map((t) => t.id)).size, 20);
  assert.equal(new Set(BACKGROUND_WORLDS.map((w) => w.id)).size, 16);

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

test('workshop upgrades deduct shards, increment levels, and stop at max level', () => {
  let profile = { ...createDefaultProfile(), shards: 1000 };
  const res1 = purchaseUpgrade(profile, 'tetherReach');
  assert.equal(res1.status, 'upgraded');
  assert.equal(res1.profile.upgrades.tetherReach, 1);
  assert.equal(res1.profile.shards, 940);

  profile = res1.profile;
  profile = purchaseUpgrade(profile, 'tetherReach').profile;
  profile = purchaseUpgrade(profile, 'tetherReach').profile;
  profile = purchaseUpgrade(profile, 'tetherReach').profile;
  assert.equal(profile.upgrades.tetherReach, 4);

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
  assert.equal(summary.worldsTotal, 16);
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

test('daily quests accumulate progress and claim rewards once', () => {
  const dateKey = '2026-12-09';
  const quests = getDailyQuests(dateKey);
  assert.equal(quests.length, 3);

  const p0 = createDefaultProfile();
  const p1 = applyRunToProfile(
    p0,
    {
      mode: 'blitz',
      score: 2100,
      bestScore: 2100,
      isNewBest: true,
      altitude: 450,
      maxCombo: 8,
      perfectSnaps: 10,
      totalSnaps: 12,
      shardsEarned: 60,
      xpEarned: 180,
      prismGatesPassed: 5,
      dailyStars: 0,
      snapHistory: ['perfect', 'prism'],
      endReason: 'timeup',
    },
    dateKey
  );

  const claimed = claimDailyQuest(p1, quests[0].id, dateKey);
  assert.equal(claimed.claimed, true);
  assert.equal(claimDailyQuest(claimed.profile, quests[0].id, dateKey).claimed, false);

  const blitzLb = buildLeaderboard('blitz', p1, dateKey);
  assert.ok(blitzLb.some((e) => e.isPlayer && e.score === 2100));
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
    perfectSnaps: 9,
    totalSnaps: 12,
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

test('pilot mastery perks unlock progressively across levels and boost shards from Lv.5+', () => {
  assert.equal(PILOT_RANK_PERKS.length, 6);

  const lv1 = getPilotMasteryBonuses(1);
  const lv2 = getPilotMasteryBonuses(2);
  const lv3 = getPilotMasteryBonuses(3);
  const lv5 = getPilotMasteryBonuses(5);
  const lv7 = getPilotMasteryBonuses(7);
  const lv9 = getPilotMasteryBonuses(9);
  const lv12 = getPilotMasteryBonuses(12);

  assert.equal(lv1.scoreMultiplier, 1);
  assert.equal(lv1.sweetArcBonus, 0);
  assert.equal(lv1.flowShieldGoal, 6);
  assert.equal(lv1.shardYieldMultiplier, 1);
  assert.equal(lv1.startingFreeShield, false);

  assert.ok(lv2.sweetArcBonus > 0);
  assert.equal(lv3.flowShieldGoal, 5);
  assert.equal(lv5.shardYieldMultiplier, 1.15);
  assert.ok(lv7.launchSpeedMultiplier > 1);
  assert.ok(lv7.tetherReachBonus > 0);
  assert.equal(lv9.flowShieldGoal, 4);
  assert.equal(lv12.startingFreeShield, true);
  assert.ok(lv12.scoreMultiplier > lv5.scoreMultiplier);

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




