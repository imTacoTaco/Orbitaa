import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { LeaderboardDrawer } from './components/LeaderboardDrawer';
import { LuckyWheelDrawer } from './components/LuckyWheelDrawer';
import { MissionsDrawer } from './components/MissionsDrawer';
import { ProgressionDrawer } from './components/ProgressionDrawer';
import { RewardedAdOverlay } from './components/RewardedAdOverlay';
import { RewardsDrawer } from './components/RewardsDrawer';
import { ShopDrawer } from './components/ShopDrawer';
import { SkinsDrawer } from './components/SkinsDrawer';
import { GameOverModal, PauseModal, ReviveOfferModal } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { UpgradesDrawer } from './components/UpgradesDrawer';
import { soundEngine } from './game/audio';
import { HudSnapshot, OrbitaEngine } from './game/engine';
import { hapticEngine } from './game/haptics';
import { CAMPAIGN_MISSIONS } from './game/missions';
import {
  applyRewardedDailyShardDrop,
  applyRewardedDoubleRunShards,
  applyStorePurchase,
  claimSeasonOdysseyPremiumTier,
  normalizeMonetizationState,
  recordRewardedWheelSpinUsed,
  restoreStorePurchases,
  RewardedAdPlacementId,
} from './game/monetization';
import { getDailyChallenge, getLocalDateKey } from './game/prng';
import {
  activateFreePerk,
  activateSkinTrial,
  applyLuckyWheelSpin,
  applyRunToProfile,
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
  computeRunGrowthInsights,
  cycleScreenShakeIntensity,
  cycleSoundProfile,
  GameMode,
  getRankFromXp,
  LeaderboardTabMode,
  LuckyWheelSpinOutcome,
  PlayerProfile,
  purchaseUpgrade,
  RunGrowthInsights,
  RunSummary,
  ScreenShakeIntensity,
  SoundProfileId,
  unlockAtelierPass,
  unlockOrEquipBackground,
  unlockOrEquipBundle,
  unlockOrEquipSkin,
  unlockOrEquipTrail,
  UpgradeId,
} from './game/rules';
import {
  BackgroundWorldId,
  CosmeticBundle,
  getBackgroundWorldById,
  getSkinById,
  resolveActiveTheme,
  TrailStyleId,
} from './game/skins';
import { loadPlayerProfile, savePlayerProfile } from './game/storage';
import {
  executeNativeRewardedAd,
  executeRestorePurchases,
  executeStorePurchase,
  hasNativeRewardedAdPlugin,
} from './game/storeBridge';

type ActiveDrawer =
  | 'none'
  | 'skins'
  | 'ranks'
  | 'rewards'
  | 'missions'
  | 'upgrades'
  | 'progression'
  | 'wheel'
  | 'shop';

export default function App() {
  const engineRef = useRef<OrbitaEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const profileRef = useRef<PlayerProfile>(profile);
  profileRef.current = profile;
  const [drawer, setDrawer] = useState<ActiveDrawer>('none');
  const [selectedMode, setSelectedMode] = useState<GameMode>('endless');
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardTabMode>('endless');
  const [previewSkinId, setPreviewSkinId] = useState<string | null>(null);
  const [previewTrailId, setPreviewTrailId] = useState<TrailStyleId | null>(null);
  const [previewBackgroundId, setPreviewBackgroundId] = useState<BackgroundWorldId | null>(null);
  const [lastSummary, setLastSummary] = useState<RunSummary | null>(null);
  const [lastGrowth, setLastGrowth] = useState<RunGrowthInsights | null>(null);
  const [tutorialBonusAwarded, setTutorialBonusAwarded] = useState(false);
  const [lastMode, setLastMode] = useState<GameMode>('endless');
  const [activeMissionIndex, setActiveMissionIndex] = useState<number>(0);
  const [shopInitialTab, setShopInitialTab] = useState<'featured' | 'shards'>('featured');
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [restoringPurchases, setRestoringPurchases] = useState(false);
  const [shopStatusMessage, setShopStatusMessage] = useState<string | null>(null);
  const [doubleShardsClaimedThisRun, setDoubleShardsClaimedThisRun] = useState(false);
  const [pendingRewardedAd, setPendingRewardedAd] = useState<{
    placementId: RewardedAdPlacementId;
    onRewarded: () => void;
  } | null>(null);

  const daily = useMemo(() => getDailyChallenge(getLocalDateKey()), []);

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'title',
    mode: 'endless',
    score: 0,
    combo: 1,
    feverActive: false,
    altitude: 0,
    shardsRun: 0,
    shieldCount: 0,
    hyperDash: false,
    dailyStars: 0,
    isFirstOrbit: false,
    doubleShardsActive: false,
    flowShieldProgress: 0,
    flowShieldGoal: 6,
    zoneIndex: 0,
    zoneName: 'Troposphere',
    zoneAccent: '#0EA5E9',
    zoneScoreMultiplier: 1,
    mapSpeedMultiplier: 1,
    nextZoneName: 'Stratosphere',
    nextZoneAltitude: 120,
    nextZoneProgressPct: 0,
    tutorialStep: null,
    tutorialFrozen: false,
  });

  // Sync audio/haptics settings & persist profile whenever it changes
  useEffect(() => {
    soundEngine.setMuted(profile.muted);
    soundEngine.setProfile(profile.soundProfile);
    hapticEngine.setEnabled(profile.hapticsEnabled);
    savePlayerProfile(profile);
  }, [profile]);

  // Mirror phase to document.body.dataset.state for deterministic accessibility & automation
  useEffect(() => {
    document.body.dataset.state = hud.phase;
  }, [hud.phase]);

  // Effective orb, 3D trail & 3D background world (supports live preview in ORBITA Atelier & 1-run free trial)
  // World strictly owns background & UI light/dark theme; changing Orbs never changes the background.
  const effectiveSkinId =
    previewSkinId ?? profile.perks.trialSkinId ?? profile.equippedSkinId;
  const activeOrbSkin = useMemo(() => getSkinById(effectiveSkinId), [effectiveSkinId]);
  const effectiveTrailId: TrailStyleId =
    previewTrailId ?? profile.equippedTrailId;
  const effectiveBackgroundId: BackgroundWorldId =
    previewBackgroundId ?? profile.equippedBackgroundId;
  const activeWorld = useMemo(
    () => getBackgroundWorldById(effectiveBackgroundId),
    [effectiveBackgroundId]
  );
  const activeSkin = useMemo(
    () => resolveActiveTheme(activeOrbSkin, activeWorld),
    [activeOrbSkin, activeWorld]
  );

  // Keep body background color aligned strictly with the active Background World
  useEffect(() => {
    document.body.style.backgroundColor = activeWorld.theme.bgBottom;
  }, [activeWorld]);

  const blurActiveElement = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const startRun = useCallback(
    (
      mode: GameMode,
      options?: {
        silent?: boolean;
        missionIndex?: number;
        isTutorial?: boolean;
        startAltitude?: number;
      }
    ) => {
      const silent = options?.silent ?? false;
      const isTutorial = options?.isTutorial ?? false;
      const resolvedMissionIndex =
        mode === 'mission' && !isTutorial
          ? options?.missionIndex ??
            Math.min(profile.highestUnlockedMission, CAMPAIGN_MISSIONS.length - 1)
          : undefined;

      blurActiveElement();
      setDrawer('none');
      setPreviewSkinId(null);
      setPreviewTrailId(null);
      setPreviewBackgroundId(null);
      setLastSummary(null);
      setLastGrowth(null);
      setTutorialBonusAwarded(false);
      setDoubleShardsClaimedThisRun(false);
      setPendingRewardedAd(null);
      setLastMode(mode);
      if (resolvedMissionIndex !== undefined) {
        setActiveMissionIndex(resolvedMissionIndex);
      }
      document.body.dataset.state = 'playing';

      const bestScore =
        mode === 'daily'
          ? profile.dailyBestScores[daily.dateKey]?.score ?? 0
          : mode === 'blitz'
            ? profile.bestBlitzScore
            : profile.bestEndlessScore;

      const skinToUse = profile.perks.trialSkinId ?? profile.equippedSkinId;
      const pilotLevel = getRankFromXp(profile.xp).level;
      if (!silent) {
        soundEngine.playUiTap();
        hapticEngine.trigger('tap');
      }

      engineRef.current?.startRun({
        mode,
        skinId: skinToUse,
        trailId: profile.equippedTrailId,
        backgroundWorldId: profile.equippedBackgroundId,
        bestScore,
        bestAltitude: profile.bestAltitude,
        startWithShield: isTutorial ? false : profile.perks.shieldReady,
        doubleShards: isTutorial ? false : profile.perks.doubleShardsRuns > 0,
        upgrades: profile.upgrades,
        pilotLevel,
        missionIndex: resolvedMissionIndex,
        isTutorial,
        startAltitude: options?.startAltitude,
      });
    },
    [profile, daily.dateKey]
  );

  const startTutorial = useCallback(
    (options?: { silent?: boolean }) => {
      startRun('endless', { silent: options?.silent, isTutorial: true });
    },
    [startRun]
  );

  const handleTutorialComplete = useCallback(() => {
    const prev = profileRef.current;
    const res = completeTutorial(prev);
    profileRef.current = res.profile;
    setProfile(res.profile);
    if (res.awardedShards > 0) {
      setTutorialBonusAwarded(true);
    }
  }, []);

  const handleSkipTutorial = useCallback(() => {
    setProfile((prev) => (prev.tutorialCompleted ? prev : { ...prev, tutorialCompleted: true }));
    startRun('endless');
  }, [startRun]);

  // Support ?autostart=1 (& optional &mode=endless|daily|blitz|mission) and ?tutorial=1
  const autostartedRef = useRef(false);
  useEffect(() => {
    if (autostartedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('tutorial') === '1') {
      autostartedRef.current = true;
      window.requestAnimationFrame(() => {
        startTutorial({ silent: true });
      });
      return;
    }
    if (params.get('autostart') === '1') {
      autostartedRef.current = true;
      const modeParam = params.get('mode');
      const mode: GameMode =
        modeParam === 'daily' || modeParam === 'blitz' || modeParam === 'mission'
          ? modeParam
          : 'endless';
      const rawStartAlt = Number(params.get('startAlt') ?? '0');
      const startAltitude =
        Number.isFinite(rawStartAlt) && rawStartAlt > 0 ? Math.min(2400, Math.floor(rawStartAlt)) : 0;
      const rawMissionIdx = Number(params.get('mission') ?? '0');
      const missionIndex =
        Number.isFinite(rawMissionIdx) && rawMissionIdx >= 0
          ? Math.min(CAMPAIGN_MISSIONS.length - 1, Math.floor(rawMissionIdx))
          : 0;
      window.requestAnimationFrame(() => {
        startRun(mode, {
          silent: true,
          missionIndex: mode === 'mission' ? missionIndex : undefined,
          startAltitude: startAltitude > 0 ? startAltitude : undefined,
        });
      });
    }
  }, [startRun, startTutorial]);

  const handleRunComplete = useCallback((summary: RunSummary) => {
    const prevProfile = profileRef.current;
    const growth = computeRunGrowthInsights(prevProfile, summary);
    const nextProfile = applyRunToProfile(prevProfile, summary, getLocalDateKey());
    profileRef.current = nextProfile;
    setLastSummary(summary);
    setLastGrowth(growth);
    setProfile(nextProfile);
  }, []);

  const handlePause = useCallback(() => {
    soundEngine.playUiTap();
    engineRef.current?.setPaused(true);
  }, []);

  const handleResume = useCallback(() => {
    blurActiveElement();
    soundEngine.playUiTap();
    engineRef.current?.setPaused(false);
  }, []);

  const handleExitToTitle = useCallback(() => {
    setDrawer('none');
    setLastSummary(null);
    setLastGrowth(null);
    soundEngine.playUiTap();
    engineRef.current?.enterTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    setProfile((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleSelectSoundProfile = useCallback((next: SoundProfileId) => {
    soundEngine.setProfile(next);
    setProfile((prev) => {
      if (!prev.muted) {
        soundEngine.playProfilePreview();
      }
      return { ...prev, soundProfile: next };
    });
    hapticEngine.trigger('tap');
  }, []);

  const handleCycleSoundProfile = useCallback(() => {
    setProfile((prev) => {
      const next = cycleSoundProfile(prev.soundProfile);
      soundEngine.setProfile(next);
      if (!prev.muted) {
        soundEngine.playProfilePreview();
      }
      return { ...prev, soundProfile: next };
    });
    hapticEngine.trigger('tap');
  }, []);

  const handleToggleHaptics = useCallback(() => {
    setProfile((prev) => {
      const next = !prev.hapticsEnabled;
      if (next) hapticEngine.trigger('tap');
      return { ...prev, hapticsEnabled: next };
    });
  }, []);

  const handleSelectScreenShake = useCallback((intensity: ScreenShakeIntensity) => {
    soundEngine.playUiTap();
    if (intensity !== 'off') hapticEngine.trigger('tap');
    engineRef.current?.setScreenShakeIntensity(intensity, true);
    setProfile((prev) => ({ ...prev, screenShakeIntensity: intensity }));
  }, []);

  const handleCycleScreenShake = useCallback(() => {
    soundEngine.playUiTap();
    setProfile((prev) => {
      const next = cycleScreenShakeIntensity(prev.screenShakeIntensity);
      if (next !== 'off') hapticEngine.trigger('tap');
      engineRef.current?.setScreenShakeIntensity(next, true);
      return { ...prev, screenShakeIntensity: next };
    });
  }, []);

  const handleSelectOrUnlockSkin = useCallback((skinId: string) => {
    setProfile((prev) => {
      const result = unlockOrEquipSkin(prev, skinId);
      if (result.status === 'unlocked') {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      } else if (result.status === 'equipped') {
        soundEngine.playUiTap();
        hapticEngine.trigger('tap');
      }
      return result.profile;
    });
  }, []);

  const handleSelectOrUnlockTrail = useCallback((trailId: TrailStyleId) => {
    setProfile((prev) => {
      const result = unlockOrEquipTrail(prev, trailId);
      if (result.status === 'unlocked') {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      } else if (result.status === 'equipped') {
        soundEngine.playUiTap();
        hapticEngine.trigger('tap');
      }
      return result.profile;
    });
  }, []);

  const handleSelectOrUnlockBackground = useCallback((bgId: BackgroundWorldId) => {
    setProfile((prev) => {
      const result = unlockOrEquipBackground(prev, bgId);
      if (result.status === 'unlocked') {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      } else if (result.status === 'equipped') {
        soundEngine.playUiTap();
        hapticEngine.trigger('tap');
      }
      return result.profile;
    });
  }, []);

  const handleActivateTrial = useCallback((skinId: string) => {
    soundEngine.playRewardChime();
    hapticEngine.trigger('reward');
    setProfile((prev) => activateSkinTrial(prev, skinId));
  }, []);

  const handleSelectOrUnlockBundle = useCallback((bundleId: string) => {
    setProfile((prev) => {
      const result = unlockOrEquipBundle(prev, bundleId);
      if (result.status === 'unlocked') {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      } else if (result.status === 'equipped') {
        soundEngine.playUiTap();
        hapticEngine.trigger('tap');
      }
      return result.profile;
    });
  }, []);

  const handlePreviewBundle = useCallback((bundle: CosmeticBundle | null) => {
    if (!bundle) {
      setPreviewSkinId(null);
      setPreviewTrailId(null);
      setPreviewBackgroundId(null);
      return;
    }
    soundEngine.playUiTap();
    setPreviewSkinId(bundle.skinId);
    setPreviewTrailId(bundle.trailId);
    setPreviewBackgroundId(bundle.worldId);
  }, []);

  const handleClaimAtelierGrant = useCallback(() => {
    setProfile((prev) => {
      const res = claimAtelierWelcomeGrant(prev);
      if (res.claimed) {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      }
      return res.profile;
    });
  }, []);

  const handleUnlockAtelierPass = useCallback(() => {
    setProfile((prev) => {
      const res = unlockAtelierPass(prev);
      if (res.status === 'unlocked') {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      }
      return res.profile;
    });
  }, []);

  const handleUpgrade = useCallback((upgradeId: UpgradeId) => {
    setProfile((prev) => {
      const result = purchaseUpgrade(prev, upgradeId);
      if (result.status === 'upgraded') {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      }
      return result.profile;
    });
  }, []);

  const handleClaimDailyChest = useCallback(() => {
    setProfile((prev) => {
      const res = claimDailyChest(prev, daily.dateKey);
      if (res.claimed) {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      }
      return res.profile;
    });
  }, [daily.dateKey]);

  const handleClaimLoginReward = useCallback(() => {
    setProfile((prev) => {
      const res = claimLoginReward(prev, daily.dateKey);
      if (res.claimed) {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      }
      return res.profile;
    });
  }, [daily.dateKey]);

  const handleClaimTrophy = useCallback((trophyId: string) => {
    setProfile((prev) => {
      const res = claimMasteryTrophy(prev, trophyId);
      if (res.claimed) {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      }
      return res.profile;
    });
  }, []);

  const handleClaimDailyQuest = useCallback(
    (questId: string) => {
      setProfile((prev) => {
        const res = claimDailyQuest(prev, questId, daily.dateKey);
        if (res.claimed) {
          soundEngine.playRewardChime();
          hapticEngine.trigger('reward');
        }
        return res.profile;
      });
    },
    [daily.dateKey]
  );

  const handleClaimDailyMasteryBonus = useCallback(() => {
    setProfile((prev) => {
      const res = claimDailyMasteryBonus(prev, daily.dateKey);
      if (res.claimed) {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      }
      return res.profile;
    });
  }, [daily.dateKey]);

  const handleClaimWeeklyContract = useCallback(
    (contractId: string) => {
      setProfile((prev) => {
        const res = claimWeeklyContract(prev, contractId, daily.dateKey);
        if (res.claimed) {
          soundEngine.playRewardChime();
          hapticEngine.trigger('reward');
        }
        return res.profile;
      });
    },
    [daily.dateKey]
  );

  const handleClaimWeeklyGrandCrate = useCallback(() => {
    setProfile((prev) => {
      const res = claimWeeklyGrandCrate(prev, daily.dateKey);
      if (res.claimed) {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      }
      return res.profile;
    });
  }, [daily.dateKey]);

  const handleClaimSeasonTier = useCallback(
    (tierNumber: number) => {
      setProfile((prev) => {
        const res = claimSeasonOdysseyTier(prev, tierNumber, daily.dateKey);
        if (res.claimed) {
          soundEngine.playRewardChime();
          hapticEngine.trigger('reward');
        }
        return res.profile;
      });
    },
    [daily.dateKey]
  );

  const handleClaimSeasonPremiumTier = useCallback(
    (tierNumber: number) => {
      setProfile((prev) => {
        const res = claimSeasonOdysseyPremiumTier(prev, tierNumber, daily.dateKey);
        if (res.claimed) {
          soundEngine.playRewardChime();
          hapticEngine.trigger('reward');
        }
        return res.profile;
      });
    },
    [daily.dateKey]
  );

  const openShop = useCallback((initialTab: 'featured' | 'shards' = 'featured') => {
    soundEngine.playUiTap();
    setShopStatusMessage(null);
    setShopInitialTab(initialTab);
    setDrawer('shop');
  }, []);

  const triggerRewardedPlacement = useCallback(
    async (placementId: RewardedAdPlacementId, onRewarded: () => void) => {
      const mon = normalizeMonetizationState(profileRef.current.monetization);
      if (mon.noAdsOwned) {
        onRewarded();
        return;
      }
      if (hasNativeRewardedAdPlugin()) {
        const res = await executeNativeRewardedAd(placementId);
        if (res.rewarded) {
          onRewarded();
        }
        return;
      }
      setPendingRewardedAd({ placementId, onRewarded });
    },
    []
  );

  const handlePurchaseProduct = useCallback(
    async (productId: string) => {
      if (busyProductId) return;
      setBusyProductId(productId);
      setShopStatusMessage(null);
      try {
        const res = await executeStorePurchase(productId);
        if (!res.success) {
          if (!res.cancelled && res.errorMessage) {
            setShopStatusMessage(res.errorMessage);
          }
          return;
        }
        const outcome = applyStorePurchase(
          profileRef.current,
          productId,
          daily.dateKey,
          res.platform
        );
        if (outcome.purchased) {
          profileRef.current = outcome.profile;
          setProfile(outcome.profile);
          soundEngine.playRewardChime();
          hapticEngine.trigger('reward');
          const shardNote =
            outcome.shardsGranted > 0
              ? ` (+${outcome.shardsGranted.toLocaleString()} Shards${
                  outcome.rebateShards > 0
                    ? `, incl. +${outcome.rebateShards.toLocaleString()} duplicate rebate`
                    : ''
                })`
              : '';
          setShopStatusMessage(`Unlocked ${outcome.productTitle}${shardNote}`);
        } else if (outcome.alreadyOwned) {
          setShopStatusMessage(`${outcome.productTitle} is already active on this device.`);
        }
      } finally {
        setBusyProductId(null);
      }
    },
    [busyProductId, daily.dateKey]
  );

  const handleRestorePurchases = useCallback(async () => {
    if (restoringPurchases) return;
    setRestoringPurchases(true);
    setShopStatusMessage(null);
    try {
      const res = await executeRestorePurchases();
      if (!res.success) {
        setShopStatusMessage(res.errorMessage ?? 'Unable to restore purchases right now.');
        return;
      }
      const restored = restoreStorePurchases(
        profileRef.current,
        daily.dateKey,
        res.nativeProductIds
      );
      profileRef.current = restored.profile;
      setProfile(restored.profile);
      if (restored.restoredCount > 0) {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
        setShopStatusMessage(
          `Restored ${restored.restoredCount} pack${restored.restoredCount > 1 ? 's' : ''}: ${restored.restoredTitles.join(', ')}.`
        );
      } else {
        setShopStatusMessage('All eligible purchases are already synced on this device.');
      }
    } finally {
      setRestoringPurchases(false);
    }
  }, [daily.dateKey, restoringPurchases]);

  const handleClaimRewardedShardDrop = useCallback(() => {
    void triggerRewardedPlacement('daily_shard_drop', () => {
      const res = applyRewardedDailyShardDrop(profileRef.current, daily.dateKey);
      if (res.claimed) {
        profileRef.current = res.profile;
        setProfile(res.profile);
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
        setShopStatusMessage(`Claimed +${res.shardsAwarded} Star Shards from Supply Drop.`);
      }
    });
  }, [daily.dateKey, triggerRewardedPlacement]);

  const handleDoubleRunShards = useCallback(() => {
    if (!lastSummary || doubleShardsClaimedThisRun) return;
    const runShards = lastSummary.shardsEarned;
    void triggerRewardedPlacement('double_run_shards', () => {
      const res = applyRewardedDoubleRunShards(profileRef.current, runShards, daily.dateKey);
      profileRef.current = res.profile;
      setProfile(res.profile);
      setDoubleShardsClaimedThisRun(true);
      soundEngine.playRewardChime();
      hapticEngine.trigger('reward');
    });
  }, [daily.dateKey, doubleShardsClaimedThisRun, lastSummary, triggerRewardedPlacement]);

  const handleAcceptRevive = useCallback(() => {
    void triggerRewardedPlacement('revive_run', () => {
      soundEngine.playRewardChime();
      hapticEngine.trigger('reward');
      engineRef.current?.reviveCurrentRun();
    });
  }, [triggerRewardedPlacement]);

  const handleDeclineRevive = useCallback(() => {
    soundEngine.playUiTap();
    engineRef.current?.declineRevive();
  }, []);

  const handleClaimStarChest = useCallback(
    (chestId: string) => {
      setProfile((prev) => {
        const res = claimStarChest(prev, chestId, daily.dateKey);
        if (res.claimed) {
          soundEngine.playRewardChime();
          hapticEngine.trigger('reward');
        }
        return res.profile;
      });
    },
    [daily.dateKey]
  );

  const handleClaimMilestone = useCallback((milestoneId: string) => {
    setProfile((prev) => {
      const res = claimMilestoneReward(prev, milestoneId);
      if (res.claimed) {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
      }
      return res.profile;
    });
  }, []);

  const handleActivateFreePerk = useCallback((perk: 'shield' | 'doubleShards') => {
    soundEngine.playRewardChime();
    hapticEngine.trigger('reward');
    setProfile((prev) => activateFreePerk(prev, perk));
  }, []);

  const handleUpdateHandle = useCallback((nextHandle: string) => {
    soundEngine.playUiTap();
    setProfile((prev) => ({ ...prev, handle: nextHandle }));
  }, []);

  const handleCommitLuckyWheelSpin = useCallback(
    (segmentId: string, adSponsored = false): LuckyWheelSpinOutcome | null => {
      const res = applyLuckyWheelSpin(profileRef.current, segmentId, daily.dateKey, undefined, {
        adSponsored,
      });
      if (res.status !== 'ok' || !res.outcome) {
        return null;
      }
      const finalProfile = adSponsored
        ? recordRewardedWheelSpinUsed(res.profile, daily.dateKey)
        : res.profile;
      profileRef.current = finalProfile;
      setProfile(finalProfile);
      return res.outcome;
    },
    [daily.dateKey]
  );

  const handleRequestAdBonusSpin = useCallback(
    (onGranted: () => void) => {
      void triggerRewardedPlacement('wheel_bonus_spin', onGranted);
    },
    [triggerRewardedPlacement]
  );

  const handlePlayMission = useCallback(
    (missionIndex: number) => {
      setSelectedMode('mission');
      startRun('mission', { missionIndex });
    },
    [startRun]
  );

  // Global keyboard controls (Space/Enter start, Space/W/ArrowUp tether, P/Esc pause, R restart, M mute)
  useEffect(() => {
    const isTypingInInput = (target: EventTarget | null) =>
      target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingInInput(e.target)) return;

      const key = e.key.toLowerCase();

      if (key === 'm') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (key === 'v') {
        e.preventDefault();
        handleCycleScreenShake();
        return;
      }

      if (key === 'escape') {
        e.preventDefault();
        if (pendingRewardedAd) {
          setPendingRewardedAd(null);
        } else if (drawer !== 'none') {
          setDrawer('none');
          setPreviewSkinId(null);
          setPreviewTrailId(null);
          setPreviewBackgroundId(null);
        } else if (hud.phase === 'revive') {
          handleDeclineRevive();
        } else if (hud.phase === 'playing') {
          handlePause();
        } else if (hud.phase === 'paused') {
          handleResume();
        }
        return;
      }

      if (drawer !== 'none' || pendingRewardedAd) return;

      if (hud.phase === 'title') {
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          if (selectedMode === 'endless' && !profile.tutorialCompleted) {
            startTutorial();
          } else {
            startRun(selectedMode);
          }
        }
        return;
      }

      if (hud.phase === 'gameover') {
        if (e.code === 'Space' || e.key === 'Enter' || key === 'r') {
          e.preventDefault();
          startRun(lastMode, {
            missionIndex: lastMode === 'mission' ? activeMissionIndex : undefined,
          });
        }
        return;
      }

      if (hud.phase === 'paused') {
        if (key === 'p' || e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          handleResume();
        } else if (key === 'r') {
          e.preventDefault();
          startRun(lastMode, {
            missionIndex: lastMode === 'mission' ? activeMissionIndex : undefined,
          });
        }
        return;
      }

      if (hud.phase === 'playing') {
        if (key === 'p') {
          e.preventDefault();
          handlePause();
          return;
        }
        if (key === 'r') {
          e.preventDefault();
          if (hud.tutorialStep !== null) {
            startTutorial();
          } else {
            startRun(lastMode, {
              missionIndex: lastMode === 'mission' ? activeMissionIndex : undefined,
            });
          }
          return;
        }
        if (e.code === 'Space' || e.key === 'ArrowUp' || key === 'w' || e.key === 'Enter') {
          e.preventDefault();
          if (hud.tutorialStep !== null && hud.tutorialFrozen) {
            if (!e.repeat) {
              if (hud.tutorialStep === 'codex') {
                engineRef.current?.advanceTutorialManual();
              } else if (hud.tutorialStep === 'complete') {
                startRun('endless');
              } else {
                engineRef.current?.setTutorialFrozen(false);
              }
            }
            return;
          }
          if (!e.repeat && e.key !== 'Enter') {
            engineRef.current?.handleInputDown();
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isTypingInInput(e.target)) return;
      const key = e.key.toLowerCase();
      if (hud.phase === 'playing' && (e.code === 'Space' || e.key === 'ArrowUp' || key === 'w')) {
        e.preventDefault();
        engineRef.current?.handleInputUp();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    drawer,
    pendingRewardedAd,
    hud.phase,
    hud.tutorialStep,
    hud.tutorialFrozen,
    lastMode,
    selectedMode,
    activeMissionIndex,
    profile.tutorialCompleted,
    handlePause,
    handleResume,
    handleDeclineRevive,
    handleToggleMute,
    handleCycleScreenShake,
    startRun,
    startTutorial,
  ]);

  const hasNextMission =
    lastSummary?.mode === 'mission' &&
    lastSummary.missionCleared === true &&
    (lastSummary.missionIndex ?? 0) + 1 < CAMPAIGN_MISSIONS.length;

  return (
    <main className="relative w-full h-full overflow-hidden select-none">
      {/* Live Three.js PBR WebGL 3D Playfield & Title Showcase */}
      <GameCanvas
        engineRef={engineRef}
        activeSkinId={effectiveSkinId}
        activeTrailId={effectiveTrailId}
        activeBackgroundId={effectiveBackgroundId}
        screenShakeIntensity={profile.screenShakeIntensity}
        modalOpen={drawer !== 'none' || Boolean(pendingRewardedAd)}
        studioOpen={drawer === 'skins'}
        onHudChange={setHud}
        onRunComplete={handleRunComplete}
        onTutorialComplete={handleTutorialComplete}
      />

      {/* Title Overlay (hidden during split-stage ORBITA Atelier so the 3D showcase breathes unobstructed) */}
      {hud.phase === 'title' && drawer !== 'skins' && (
        <TitleOverlay
          profile={profile}
          skin={activeSkin}
          daily={daily}
          selectedMode={selectedMode}
          onSelectMode={(mode) => {
            soundEngine.playUiTap();
            setSelectedMode(mode);
          }}
          onStartSelectedMode={() => {
            if (selectedMode === 'endless' && !profile.tutorialCompleted) {
              startTutorial();
            } else {
              startRun(selectedMode);
            }
          }}
          onOpenMissions={() => {
            soundEngine.playUiTap();
            setDrawer('missions');
          }}
          onOpenUpgrades={() => {
            soundEngine.playUiTap();
            setDrawer('upgrades');
          }}
          onOpenProgress={() => {
            soundEngine.playUiTap();
            setDrawer('progression');
          }}
          onOpenSkins={() => {
            soundEngine.playUiTap();
            setDrawer('skins');
          }}
          onOpenRanks={() => {
            soundEngine.playUiTap();
            setLeaderboardTab(
              selectedMode === 'daily' || selectedMode === 'blitz' ? selectedMode : 'endless'
            );
            setDrawer('ranks');
          }}
          onOpenRewards={() => {
            soundEngine.playUiTap();
            setDrawer('rewards');
          }}
          onOpenWheel={() => {
            soundEngine.playUiTap();
            setDrawer('wheel');
          }}
          onOpenShop={() => openShop('featured')}
          onToggleMute={handleToggleMute}
          onToggleHaptics={handleToggleHaptics}
          onCycleScreenShake={handleCycleScreenShake}
          onCycleSoundProfile={handleCycleSoundProfile}
          onStartTutorial={() => startTutorial()}
        />
      )}

      {/* Minimalist Playing HUD */}
      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          skin={activeSkin}
          muted={profile.muted}
          screenShakeIntensity={profile.screenShakeIntensity}
          tutorialBonusAwarded={tutorialBonusAwarded}
          onToggleMute={handleToggleMute}
          onCycleScreenShake={handleCycleScreenShake}
          onPause={handlePause}
          onRestart={() =>
            hud.tutorialStep !== null
              ? startTutorial()
              : startRun(lastMode, {
                  missionIndex: lastMode === 'mission' ? activeMissionIndex : undefined,
                })
          }
          onSkipTutorial={handleSkipTutorial}
          onFinishTutorial={() => startRun('endless')}
          onSetTutorialFrozen={(frozen) => engineRef.current?.setTutorialFrozen(frozen)}
          onAdvanceTutorialManual={() => engineRef.current?.advanceTutorialManual()}
          onOpenTutorialCodex={() => engineRef.current?.openTutorialCodex()}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <PauseModal
          skin={activeSkin}
          muted={profile.muted}
          hapticsEnabled={profile.hapticsEnabled}
          screenShakeIntensity={profile.screenShakeIntensity}
          soundProfile={profile.soundProfile}
          onResume={handleResume}
          onRestart={() =>
            hud.tutorialStep !== null
              ? startTutorial()
              : startRun(lastMode, {
                  missionIndex: lastMode === 'mission' ? activeMissionIndex : undefined,
                })
          }
          onStartTutorial={() => startTutorial()}
          onExitToTitle={handleExitToTitle}
          onToggleMute={handleToggleMute}
          onToggleHaptics={handleToggleHaptics}
          onSelectScreenShake={handleSelectScreenShake}
          onSelectSoundProfile={handleSelectSoundProfile}
        />
      )}

      {/* Second-Chance Revive Modal (1× per run on meaningful climb) */}
      {hud.phase === 'revive' && (
        <ReviveOfferModal
          skin={activeSkin}
          score={hud.score}
          altitude={hud.altitude}
          noAdsOwned={normalizeMonetizationState(profile.monetization).noAdsOwned}
          paused={Boolean(pendingRewardedAd)}
          onAcceptRevive={handleAcceptRevive}
          onDeclineRevive={handleDeclineRevive}
        />
      )}

      {/* Game Over / Mission Victory / Blitz Complete Modal */}
      {hud.phase === 'gameover' && lastSummary && drawer === 'none' && (
        <GameOverModal
          summary={lastSummary}
          growth={lastGrowth}
          profile={profile}
          skin={activeSkin}
          hasNextMission={hasNextMission}
          doubleShardsClaimedThisRun={doubleShardsClaimedThisRun}
          onDoubleRunShards={handleDoubleRunShards}
          onPlayAgain={() =>
            startRun(lastMode, {
              missionIndex: lastMode === 'mission' ? activeMissionIndex : undefined,
            })
          }
          onNextMission={
            hasNextMission
              ? () => startRun('mission', { missionIndex: (lastSummary.missionIndex ?? 0) + 1 })
              : undefined
          }
          onActivateFreeShield={() => handleActivateFreePerk('shield')}
          onOpenShop={() => openShop('featured')}
          onOpenSkins={() => {
            soundEngine.playUiTap();
            setDrawer('skins');
          }}
          onOpenUpgrades={() => {
            soundEngine.playUiTap();
            setDrawer('upgrades');
          }}
          onOpenProgress={() => {
            soundEngine.playUiTap();
            setDrawer('progression');
          }}
          onOpenRanks={() => {
            soundEngine.playUiTap();
            setLeaderboardTab(
              lastSummary.mode === 'daily' || lastSummary.mode === 'blitz'
                ? lastSummary.mode
                : 'endless'
            );
            setDrawer('ranks');
          }}
          onExitToTitle={handleExitToTitle}
        />
      )}

      {/* Career Progression, 7-Day Comeback Streak & Trophies Drawer */}
      {drawer === 'progression' && (
        <ProgressionDrawer
          profile={profile}
          skin={activeSkin}
          onClaimLoginReward={handleClaimLoginReward}
          onClaimTrophy={handleClaimTrophy}
          onJumpToStyle={() => {
            soundEngine.playUiTap();
            setDrawer('skins');
          }}
          onJumpToUpgrades={() => {
            soundEngine.playUiTap();
            setDrawer('upgrades');
          }}
          onJumpToMissions={() => {
            soundEngine.playUiTap();
            setDrawer('missions');
          }}
          onClose={() => setDrawer('none')}
        />
      )}

      {/* Campaign Missions Drawer */}
      {drawer === 'missions' && (
        <MissionsDrawer
          profile={profile}
          skin={activeSkin}
          onPlayMission={handlePlayMission}
          onClaimStarChest={handleClaimStarChest}
          onClose={() => setDrawer('none')}
        />
      )}

      {/* Workshop Upgrades & Pilot Rank Drawer */}
      {drawer === 'upgrades' && (
        <UpgradesDrawer
          profile={profile}
          skin={activeSkin}
          onUpgrade={handleUpgrade}
          onClose={() => setDrawer('none')}
        />
      )}

      {/* ORBITA Atelier Split-Stage Luxury Boutique (Sets, Orbs, Trails, 3D Worlds, Pass) */}
      {drawer === 'skins' && (
        <SkinsDrawer
          profile={profile}
          activeSkin={activeSkin}
          previewSkinId={previewSkinId}
          previewTrailId={previewTrailId}
          previewBackgroundId={previewBackgroundId}
          onPreviewSkin={setPreviewSkinId}
          onPreviewTrail={setPreviewTrailId}
          onPreviewBackground={setPreviewBackgroundId}
          onPreviewBundle={handlePreviewBundle}
          onSelectOrUnlock={handleSelectOrUnlockSkin}
          onActivateTrial={handleActivateTrial}
          onSelectOrUnlockTrail={handleSelectOrUnlockTrail}
          onSelectOrUnlockBackground={handleSelectOrUnlockBackground}
          onSelectOrUnlockBundle={handleSelectOrUnlockBundle}
          onClaimAtelierGrant={handleClaimAtelierGrant}
          onUnlockAtelierPass={handleUnlockAtelierPass}
          onOpenShop={() => {
            setPreviewSkinId(null);
            setPreviewTrailId(null);
            setPreviewBackgroundId(null);
            openShop('featured');
          }}
          onClose={() => {
            setPreviewSkinId(null);
            setPreviewTrailId(null);
            setPreviewBackgroundId(null);
            setDrawer('none');
          }}
        />
      )}

      {/* Leaderboards Drawer */}
      {drawer === 'ranks' && (
        <LeaderboardDrawer
          profile={profile}
          skin={activeSkin}
          daily={daily}
          initialTab={leaderboardTab}
          onUpdateHandle={handleUpdateHandle}
          onClose={() => setDrawer('none')}
        />
      )}

      {/* Daily Quests, Weekly Operations & Monthly Odyssey Drawer */}
      {drawer === 'rewards' && (
        <RewardsDrawer
          profile={profile}
          skin={activeSkin}
          daily={daily}
          onClaimDailyChest={handleClaimDailyChest}
          onClaimLoginReward={handleClaimLoginReward}
          onClaimDailyQuest={handleClaimDailyQuest}
          onClaimDailyMasteryBonus={handleClaimDailyMasteryBonus}
          onClaimWeeklyContract={handleClaimWeeklyContract}
          onClaimWeeklyGrandCrate={handleClaimWeeklyGrandCrate}
          onClaimSeasonTier={handleClaimSeasonTier}
          onClaimSeasonPremiumTier={handleClaimSeasonPremiumTier}
          onOpenShopForOdyssey={() => openShop('featured')}
          onClaimMilestone={handleClaimMilestone}
          onActivateFreePerk={handleActivateFreePerk}
          onOpenWheel={() => {
            soundEngine.playUiTap();
            setDrawer('wheel');
          }}
          onOpenMissions={() => {
            soundEngine.playUiTap();
            setDrawer('missions');
          }}
          onPlayMode={(mode) => {
            setSelectedMode(mode);
            startRun(mode);
          }}
          onPlayDaily={() => startRun('daily')}
          onClose={() => setDrawer('none')}
        />
      )}

      {/* Daily Lucky Spin Wheel Drawer */}
      {drawer === 'wheel' && (
        <LuckyWheelDrawer
          profile={profile}
          skin={activeSkin}
          dateKey={daily.dateKey}
          onCommitSpin={handleCommitLuckyWheelSpin}
          onRequestAdBonusSpin={handleRequestAdBonusSpin}
          onEquipSkin={handleSelectOrUnlockSkin}
          onClose={() => setDrawer('none')}
        />
      )}

      {/* ORBITA Storefront Drawer (App Store / Google Play Ready) */}
      {drawer === 'shop' && (
        <ShopDrawer
          profile={profile}
          skin={activeSkin}
          dateKey={daily.dateKey}
          initialTab={shopInitialTab}
          busyProductId={busyProductId}
          restoring={restoringPurchases}
          statusMessage={shopStatusMessage}
          onPurchaseProduct={(id) => {
            void handlePurchaseProduct(id);
          }}
          onClaimRewardedShardDrop={handleClaimRewardedShardDrop}
          onRestorePurchases={() => {
            void handleRestorePurchases();
          }}
          onOpenAtelier={() => {
            soundEngine.playUiTap();
            setDrawer('skins');
          }}
          onOpenOdyssey={() => {
            soundEngine.playUiTap();
            setDrawer('rewards');
          }}
          onClose={() => setDrawer('none')}
        />
      )}

      {/* Web Sandbox Rewarded Video Preview Overlay (Replaced by AdMob on Native iOS/Android) */}
      {pendingRewardedAd && (
        <RewardedAdOverlay
          placementId={pendingRewardedAd.placementId}
          skin={activeSkin}
          onComplete={() => {
            const cb = pendingRewardedAd.onRewarded;
            setPendingRewardedAd(null);
            cb();
          }}
          onCancel={() => {
            soundEngine.playUiTap();
            setPendingRewardedAd(null);
          }}
        />
      )}
    </main>
  );
}
