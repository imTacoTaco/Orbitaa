import { soundEngine } from './audio';
import { hapticEngine } from './haptics';
import {
  CampaignMission,
  formatCompactTarget,
  formatMissionGoalLabel,
  formatMissionTargetValue,
  getActiveMissionTarget,
  getMissionByIndex,
  MissionDifficultyTier,
  MissionGoalType,
} from './missions';
import { DailyChallengeConfig, getDailyChallenge, getLocalDateKey } from './prng';
import {
  advanceTutorialStep,
  AnchorNode,
  BASE_LAUNCH_SPEED,
  BLITZ_DURATION_SECONDS,
  calculateDailyStars,
  calculateMissionStars,
  calculateSnapPoints,
  computeLaunchTrajectoryDots,
  computeTangentLaunchVelocity,
  createStartAnchor,
  createWorldGenerator,
  EffectiveUpgradeBonuses,
  GameMode,
  GamePhase,
  generateNextChunk,
  getAltitudeZone,
  getComboFeedbackTier,
  getDifficultyAtAltitude,
  getEffectiveUpgradeBonuses,
  getHazardPhaseState,
  getNextAltitudeZone,
  getPilotMasteryBonuses,
  getScreenShakeMultiplier,
  HazardOrb,
  HYPER_DASH_SPEED,
  isAngleInSweetSpot,
  isFeverActive,
  MAX_COMBO,
  MAX_ORB_SPEED,
  NEAR_MISS_BONUS,
  normalizeAngle,
  ORB_RADIUS,
  PERFECT_SPEED_MULTIPLIER,
  PilotMasteryBonuses,
  PrismGate,
  RunSummary,
  ScreenShakeIntensity,
  ShardPickup,
  SWEET_SPOT_FORGIVENESS_RAD,
  TUTORIAL_STEPS,
  TutorialEvent,
  TutorialStepId,
  UpgradeLevels,
  WARP_SPEED_MULTIPLIER,
  WORLD_HALF_WIDTH,
  WorldGeneratorState,
} from './rules';
import { computeAltitudePace } from './altitudeAtmosphere';
import {
  BackgroundWorld,
  BackgroundWorldId,
  GameSkin,
  getBackgroundWorldById,
  getSkinById,
  resolveActiveTheme,
  TrailStyleId,
} from './skins';
import {
  OrbitaThreeRenderer,
  ParticleKind,
  RenderParticle,
  RenderShockRing,
  RenderTrailPoint,
} from './threeScene';

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  combo: number;
  feverActive: boolean;
  altitude: number;
  shardsRun: number;
  shieldCount: number;
  hyperDash: boolean;
  dailyStars: 0 | 1 | 2 | 3;
  dailyTargets?: { bronze: number; silver: number; gold: number; number: number };
  blitzTimeLeft?: number;
  missionInfo?: {
    index: number;
    chapter: 1 | 2 | 3 | 4;
    difficultyTier: MissionDifficultyTier;
    estimatedDuration: string;
    name: string;
    goalType: MissionGoalType;
    activeTarget: number;
    goalLabel: string;
    hudActionCue: string;
    howToComplete: string;
    tacticalNote: string;
    currentValue: number;
    oneStarLabel: string;
    twoStarLabel: string;
    threeStarLabel: string;
    oneStarCompact: string;
    twoStarCompact: string;
    threeStarCompact: string;
    oneStarPctPos: number;
    twoStarPctPos: number;
    progressPct: number;
    masteryPct: number;
    stars: 0 | 1 | 2 | 3;
    cleared: boolean;
  };
  isFirstOrbit: boolean;
  doubleShardsActive: boolean;
  flowShieldProgress: number;
  flowShieldGoal: number;
  zoneIndex: number;
  zoneName: string;
  zoneAccent: string;
  zoneScoreMultiplier: number;
  mapSpeedMultiplier: number;
  nextZoneName: string | null;
  nextZoneAltitude: number | null;
  nextZoneProgressPct: number;
  tutorialStep: TutorialStepId | null;
  tutorialFrozen: boolean;
}

interface Particle extends RenderParticle {
  vz: number;
  vrot: number;
  gravity: number;
  drag: number;
}

interface ShockRing extends RenderShockRing {
  lineWidth: number;
}

interface FloatingPopup {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kicker: string;
  text: string;
  subtext: string;
  color: string;
  gradientStart: string;
  gradientEnd: string;
  glowColor: string;
  scale: number;
  tiltRad: number;
  isComboCallout: boolean;
  life: number;
  maxLife: number;
}

export interface StartRunOptions {
  mode: GameMode;
  skinId: string;
  trailId: TrailStyleId;
  backgroundWorldId: BackgroundWorldId;
  bestScore: number;
  bestAltitude: number;
  startWithShield: boolean;
  doubleShards: boolean;
  upgrades: UpgradeLevels;
  pilotLevel?: number;
  missionIndex?: number;
  isTutorial?: boolean;
  startAltitude?: number;
}

export interface EngineCallbacks {
  onHudChange: (snapshot: HudSnapshot) => void;
  onRunComplete: (summary: RunSummary) => void;
  onTutorialComplete?: () => void;
}

const MAX_PARTICLES = 260;
const MAX_RINGS = 34;
const MAX_POPUPS = 22;
const TRAIL_LENGTH = 30;
const CATCH_BUFFER_SECONDS = 0.14;
const HIGH_COMBO_BURST_PALETTE = ['#FDE047', '#F97316', '#EC4899', '#38BDF8', '#A855F7', '#34D399'];

function pointToSegmentDistSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 0.0001) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

export class OrbitaEngine {
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private threeRenderer: OrbitaThreeRenderer;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private running = false;

  // Viewport geometry
  private viewWidth = 1280;
  private viewHeight = 800;
  private dpr = 1;
  private modalOpen = false;
  private studioOpen = false;
  private needsStaticRedraw = true;
  private overlayWasDrawn = true;

  // Game state
  private phase: GamePhase = 'title';
  private mode: GameMode = 'endless';
  private dailyConfig: DailyChallengeConfig = getDailyChallenge();
  private activeMission: CampaignMission | null = null;
  private orbSkin: GameSkin = getSkinById('solstice');
  private world: BackgroundWorld = getBackgroundWorldById('atelier');
  private skin: GameSkin = resolveActiveTheme(this.orbSkin, this.world);
  private trailStyle: TrailStyleId = 'ribbon';
  private backgroundWorldId: BackgroundWorldId = 'atelier';
  private upgradeBonuses: EffectiveUpgradeBonuses = getEffectiveUpgradeBonuses({
    tetherReach: 0,
    sweetArc: 0,
    shardMagnet: 0,
    fuseStability: 0,
  });
  private pilotLevel = 1;
  private pilotBonuses: PilotMasteryBonuses = getPilotMasteryBonuses(1);
  private currentZoneIndex = 0;
  private bestScoreBeforeRun = 0;
  private bestAltitudeBeforeRun = 0;
  private crossedBestAltitude = false;
  private doubleShards = false;
  private blitzTimeRemaining = BLITZ_DURATION_SECONDS;
  private missionGoalBannerShown = false;
  private missionTwoStarBannerShown = false;

  // World entities
  private gen: WorldGeneratorState | null = null;
  private anchors: AnchorNode[] = [];
  private shards: ShardPickup[] = [];
  private prismGates: PrismGate[] = [];
  private hazards: HazardOrb[] = [];
  private nearMissedHazardIds = new Set<number>();

  // Orb physics state
  private orbX = 0;
  private orbY = 0;
  private orbVx = 0;
  private orbVy = 0;
  private orbScaleX = 1;
  private orbScaleY = 1;
  private tetheredAnchor: AnchorNode | null = null;
  private orbitAngle = -Math.PI / 2;
  private tetherFlex = 0;
  private lastReleasedAnchorId = -1;
  private releaseGraceTimer = 0;
  private catchBufferTimer = 0;
  private hyperDashTimer = 0;
  private invulnTimer = 0;
  private shieldCount = 0;
  private hasLaunchedOnce = false;

  // Camera & abyss
  private cameraY = -120;
  private minOrbY = 0;
  private altitudeOffset = 0;
  private abyssY = 260;

  // Run scoring & stats
  private score = 0;
  private combo = 1;
  private maxCombo = 1;
  private perfectSnaps = 0;
  private flowShieldCounter = 0;
  private totalSnaps = 0;
  private shardsRun = 0;
  private prismGatesPassed = 0;
  private snapHistory: Array<'perfect' | 'good' | 'prism'> = [];
  private isTutorial = false;
  private tutorialStep: TutorialStepId | null = null;
  private tutorialFrozen = false;
  private tutorialFreezeDelay = 0;
  private tutorialCompletedNotified = false;

  // Juice, hitstop, shake & run-end beat
  private hitstopTimer = 0;
  private trauma = 0;
  private screenShakeIntensity: ScreenShakeIntensity = 'medium';
  private popupTiltFlip = 1;
  private endPendingTimer = 0;
  private endReason: 'abyss' | 'hazard' | 'timeup' | 'victory' = 'abyss';
  private reviveUsedThisRun = false;
  private pendingReviveOffer = false;
  private cursorParallaxX = 0;
  private cursorParallaxY = 0;
  private pulseBorderAlpha = 0;

  // Input state
  private inputHeld = false;
  private startTapBuffered = false;
  private wasInSweetSpot = false;

  // Zero-GC Pools
  private particles: Particle[] = [];
  private particleCursor = 0;
  private rings: ShockRing[] = [];
  private ringCursor = 0;
  private popups: FloatingPopup[] = [];
  private popupCursor = 0;
  private trail: RenderTrailPoint[] = [];
  private trailPool: RenderTrailPoint[] = [];

  private lastHudKey = '';

  constructor(
    webglCanvas: HTMLCanvasElement,
    overlayCanvas: HTMLCanvasElement,
    callbacks: EngineCallbacks
  ) {
    this.overlayCanvas = overlayCanvas;
    const context = overlayCanvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D overlay canvas context');
    }
    this.overlayCtx = context;
    this.callbacks = callbacks;

    this.threeRenderer = new OrbitaThreeRenderer(webglCanvas, this.orbSkin, this.backgroundWorldId);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 4,
        color: '#FF4D4F',
        rot: 0,
        vrot: 0,
        kind: 'crystal',
        gravity: 0,
        drag: 0.08,
      });
    }
    for (let i = 0; i < MAX_RINGS; i++) {
      this.rings.push({
        active: false,
        x: 0,
        y: 0,
        radius: 10,
        maxRadius: 80,
        life: 0,
        maxLife: 0.4,
        color: '#F59E0B',
        lineWidth: 3,
      });
    }
    for (let i = 0; i < MAX_POPUPS; i++) {
      this.popups.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: -48,
        kicker: '',
        text: '',
        subtext: '',
        color: '#18181B',
        gradientStart: '#FDE68A',
        gradientEnd: '#F59E0B',
        glowColor: '#F59E0B',
        scale: 1,
        tiltRad: 0,
        isComboCallout: false,
        life: 0,
        maxLife: 0.95,
      });
    }
    for (let i = 0; i < TRAIL_LENGTH; i++) {
      this.trailPool.push({ x: 0, y: 0 });
    }

    this.resize(
      webglCanvas.clientWidth || window.innerWidth,
      webglCanvas.clientHeight || window.innerHeight
    );
    this.setupTitleShowcase();
  }

  public startLoop(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();

    const scheduleNext = (didRenderWebGL: boolean) => {
      if (!this.running) return;
      if (this.threeRenderer.isSoftwareGl) {
        if (didRenderWebGL) {
          this.timeoutId = this.threeRenderer.scheduleAfterDraw(() => tick(performance.now()));
        } else {
          this.timeoutId = window.setTimeout(() => tick(performance.now()), 90);
        }
      } else {
        this.rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (!this.running) return;
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);

      const shouldAnimate =
        (!this.modalOpen || this.studioOpen) && (this.phase === 'playing' || this.phase === 'title');

      let didRender = false;
      if (shouldAnimate) {
        this.update(dt);
        this.render(dt);
        this.needsStaticRedraw = false;
        didRender = true;
      } else if (this.needsStaticRedraw) {
        this.render(0.016);
        this.needsStaticRedraw = false;
        didRender = true;
      }

      scheduleNext(didRender);
    };

    if (this.threeRenderer.isSoftwareGl) {
      this.timeoutId = window.setTimeout(() => tick(performance.now()), 16);
    } else {
      this.rafId = window.requestAnimationFrame(tick);
    }
  }

  public destroy(): void {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timeoutId !== null) {
      window.clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    this.threeRenderer.dispose();
  }

  public resize(width: number, height: number): void {
    const safeW = Math.max(320, Math.round(width));
    const safeH = Math.max(400, Math.round(height));
    this.viewWidth = safeW;
    this.viewHeight = safeH;
    this.dpr = this.threeRenderer.renderProfile.overlayDpr;

    this.overlayCanvas.width = Math.round(safeW * this.dpr);
    this.overlayCanvas.height = Math.round(safeH * this.dpr);
    this.overlayWasDrawn = true;
    this.threeRenderer.resize(safeW, safeH);
    this.needsStaticRedraw = true;
  }

  public setSkin(skinId: string): void {
    this.orbSkin = getSkinById(skinId);
    this.skin = resolveActiveTheme(this.orbSkin, this.world);
    this.threeRenderer.setSkin(this.orbSkin);
    this.needsStaticRedraw = true;
  }

  public setTrailStyle(trailId: TrailStyleId): void {
    this.trailStyle = trailId;
    this.threeRenderer.setTrailStyle(trailId);
    this.needsStaticRedraw = true;
  }

  public setBackgroundWorld(worldId: BackgroundWorldId): void {
    this.backgroundWorldId = worldId;
    this.world = getBackgroundWorldById(worldId);
    this.skin = resolveActiveTheme(this.orbSkin, this.world);
    this.threeRenderer.setBackgroundWorld(worldId);
    this.needsStaticRedraw = true;
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    this.needsStaticRedraw = true;
    if (!open) {
      this.lastTimestamp = performance.now();
    }
  }

  public setStudioOpen(open: boolean): void {
    this.studioOpen = open;
    this.needsStaticRedraw = true;
    if (open) {
      this.lastTimestamp = performance.now();
    }
  }

  public setScreenShakeIntensity(intensity: ScreenShakeIntensity, previewPulse = false): void {
    this.screenShakeIntensity = intensity;
    if (previewPulse && intensity !== 'off') {
      this.trauma = Math.max(this.trauma, 0.44);
      this.needsStaticRedraw = true;
    } else if (intensity === 'off') {
      this.trauma = 0;
      this.needsStaticRedraw = true;
    }
  }

  public setCursorParallax(normX: number, normY: number): void {
    this.cursorParallaxX = Math.max(-1, Math.min(1, normX));
    this.cursorParallaxY = Math.max(-1, Math.min(1, normY));
  }

  public triggerVisualHapticPulse(): void {
    this.pulseBorderAlpha = Math.min(1, this.pulseBorderAlpha + 0.55);
  }

  public enterTitle(): void {
    this.phase = 'title';
    this.isTutorial = false;
    this.tutorialStep = null;
    this.tutorialFrozen = false;
    this.tutorialFreezeDelay = 0;
    this.tutorialCompletedNotified = false;
    this.clearInputs();
    this.setupTitleShowcase();
    this.emitHud(true);
  }

  public setTutorialFrozen(frozen: boolean): void {
    if (!this.isTutorial || this.phase !== 'playing') return;
    this.tutorialFrozen = frozen;
    this.tutorialFreezeDelay = 0;
    this.clearInputs();
    soundEngine.playUiTap();
    this.emitHud(true);
  }

  public advanceTutorialManual(): void {
    if (!this.isTutorial || !this.tutorialStep || this.phase !== 'playing') return;
    this.handleTutorialEvent('manual_next', 0);
    this.emitHud(true);
  }

  public openTutorialCodex(): void {
    if (!this.isTutorial || this.phase !== 'playing') return;
    this.tutorialStep = 'codex';
    this.tutorialFrozen = true;
    this.tutorialFreezeDelay = 0;
    this.clearInputs();
    soundEngine.playUiTap();
    this.emitHud(true);
  }

  private handleTutorialEvent(event: TutorialEvent, freezeDelaySec = 0): void {
    if (!this.isTutorial || !this.tutorialStep) return;
    const prevStep = this.tutorialStep;
    const nextStep = advanceTutorialStep(prevStep, event);
    if (nextStep === prevStep) return;

    this.tutorialStep = nextStep;
    const stepInfo = TUTORIAL_STEPS[nextStep];

    if (nextStep === 'complete') {
      this.tutorialFrozen = true;
      this.tutorialFreezeDelay = 0;
      this.clearInputs();
      if (!this.tutorialCompletedNotified) {
        this.tutorialCompletedNotified = true;
        soundEngine.playVictoryFanfare();
        hapticEngine.trigger('reward');
        this.spawnMultiplierBurst(this.orbX, this.orbY, 6, this.skin.palette.sweetSpot);
        this.spawnPopup(
          0,
          this.orbY - 56,
          'FLIGHT SCHOOL CLEARED!',
          '+50 Shards Bonus',
          this.skin.palette.sweetSpot,
          {
            kicker: 'CERTIFIED PILOT',
            gradientStart: '#FFF7AE',
            gradientEnd: '#10B981',
            glowColor: '#10B981',
            scale: 1.32,
            isComboCallout: true,
            maxLife: 1.8,
          }
        );
        this.callbacks.onTutorialComplete?.();
      }
      return;
    }

    if (stepInfo.freezeOnEnter) {
      if (freezeDelaySec > 0) {
        this.tutorialFreezeDelay = freezeDelaySec;
      } else {
        this.tutorialFrozen = true;
        this.tutorialFreezeDelay = 0;
        this.clearInputs();
      }
    }
  }

  public setPaused(paused: boolean): void {
    if (paused && this.phase === 'playing' && this.endPendingTimer <= 0) {
      this.phase = 'paused';
      this.clearInputs();
      this.needsStaticRedraw = true;
      this.emitHud(true);
    } else if (!paused && this.phase === 'paused') {
      this.phase = 'playing';
      this.clearInputs();
      this.lastTimestamp = performance.now();
      this.needsStaticRedraw = true;
      this.emitHud(true);
    }
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public reviveCurrentRun(): void {
    if (this.phase !== 'revive') return;
    this.reviveUsedThisRun = true;
    this.pendingReviveOffer = false;
    this.endPendingTimer = 0;
    this.phase = 'playing';
    this.invulnTimer = 1.65;
    this.tetheredAnchor = null;
    this.clearInputs();

    // Boost orb cleanly back into safe airspace above the abyss
    const safeY = Math.min(this.minOrbY + 65, this.abyssY - 135);
    this.orbX = Math.max(-WORLD_HALF_WIDTH + 90, Math.min(WORLD_HALF_WIDTH - 90, this.orbX));
    this.orbY = safeY;
    this.orbVx = 0;
    this.orbVy = -650;
    this.trauma = 0.28;
    this.pulseBorderAlpha = 0.9;

    soundEngine.playRewardChime();
    hapticEngine.trigger('reward');
    this.spawnRing(this.orbX, this.orbY, 12, 128, this.skin.palette.prismGate, 4, 0.5);
    this.spawnParticles(this.orbX, this.orbY, 24, this.skin.palette.sweetSpot, 90, 280, 5);
    this.spawnPopup(this.orbX, this.orbY - 36, 'REVIVED!', '', this.skin.palette.prismGate);

    this.lastTimestamp = performance.now();
    this.emitHud(true);
  }

  public declineRevive(): void {
    if (this.phase !== 'revive') return;
    this.pendingReviveOffer = false;
    this.finalizeGameOver();
  }

  public clearInputs(): void {
    this.inputHeld = false;
    this.startTapBuffered = false;
    this.catchBufferTimer = 0;
  }

  public handleInputDown(): void {
    if (this.phase !== 'playing' || this.endPendingTimer > 0) return;
    if (this.isTutorial && this.tutorialFrozen) return;

    if (this.tetheredAnchor && (this.isTutorial || (this.tetheredAnchor.type === 'start' && !this.hasLaunchedOnce))) {
      this.inputHeld = true;
      this.startTapBuffered = true;
      return;
    }

    if (!this.inputHeld) {
      this.inputHeld = true;
      if (!this.tetheredAnchor) {
        if (!this.tryAttachNearestAnchor()) {
          // 140ms forgiving input buffer so slightly early taps catch cleanly
          this.catchBufferTimer = CATCH_BUFFER_SECONDS;
        }
      }
    }
  }

  public handleInputUp(): void {
    if (this.phase !== 'playing' || this.endPendingTimer > 0) {
      this.inputHeld = false;
      return;
    }
    if (this.isTutorial && this.tutorialFrozen) {
      this.inputHeld = false;
      return;
    }

    const wasHeld = this.inputHeld;
    this.inputHeld = false;

    if (this.tetheredAnchor && (wasHeld || this.startTapBuffered)) {
      this.startTapBuffered = false;
      this.releaseCurrentAnchor();
    }
  }

  public startRun(options: StartRunOptions): void {
    this.mode = options.mode;
    this.orbSkin = getSkinById(options.skinId);
    this.trailStyle = options.trailId;
    this.backgroundWorldId = options.backgroundWorldId;
    this.world = getBackgroundWorldById(options.backgroundWorldId);
    this.skin = resolveActiveTheme(this.orbSkin, this.world);
    this.threeRenderer.setBackgroundWorld(this.backgroundWorldId);
    this.threeRenderer.setSkin(this.orbSkin);
    this.threeRenderer.setTrailStyle(this.trailStyle);

    this.bestScoreBeforeRun = options.bestScore;
    this.bestAltitudeBeforeRun = options.bestAltitude;
    this.crossedBestAltitude = false;
    this.doubleShards = options.doubleShards;
    this.upgradeBonuses = getEffectiveUpgradeBonuses(options.upgrades);
    this.pilotLevel = Math.max(1, options.pilotLevel ?? 1);
    this.pilotBonuses = getPilotMasteryBonuses(this.pilotLevel);
    this.altitudeOffset = Math.max(0, Math.floor(options.startAltitude ?? 0));
    this.currentZoneIndex = getAltitudeZone(this.altitudeOffset).index;
    this.dailyConfig = getDailyChallenge(getLocalDateKey());
    this.activeMission =
      options.mode === 'mission' ? getMissionByIndex(options.missionIndex ?? 0) : null;
    this.missionGoalBannerShown = false;
    this.missionTwoStarBannerShown = false;
    this.blitzTimeRemaining = BLITZ_DURATION_SECONDS;

    this.isTutorial = Boolean(options.isTutorial);
    this.tutorialStep = this.isTutorial ? 'launch' : null;
    this.tutorialFrozen = this.isTutorial;
    this.tutorialFreezeDelay = 0;
    this.tutorialCompletedNotified = false;

    const seed =
      options.mode === 'daily'
        ? this.dailyConfig.seed
        : options.mode === 'mission' && this.activeMission
          ? this.activeMission.seed
          : (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;

    this.gen = createWorldGenerator(
      seed,
      options.mode === 'daily' ? this.dailyConfig : undefined,
      this.activeMission ?? undefined,
      options.mode,
      this.upgradeBonuses,
      this.pilotLevel
    );
    const startAnchor = createStartAnchor(
      (this.isTutorial ? 1.28 : 1) *
        this.upgradeBonuses.sweetArcMultiplier *
        (1 + this.pilotBonuses.sweetArcBonus)
    );
    if (this.isTutorial) {
      startAnchor.angularSpeed = 2.05;
    }
    this.anchors = [startAnchor];
    this.shards = [];
    this.prismGates = [];
    this.hazards = [];
    this.nearMissedHazardIds.clear();

    if (this.isTutorial) {
      // Friendly handcrafted training lane: calm speed, wide golden arc, live power-ups, Warp/Drifter/Pulse showcases
      for (let i = 1; i <= 14; i++) {
        const ax = i % 2 === 1 ? 58 : -58;
        const ay = -i * 172;
        const nextAx = (i + 1) % 2 === 1 ? 58 : -58;
        const nextAy = -(i + 1) * 172;
        const desiredAngle = Math.atan2(nextAy - ay, nextAx - ax);
        const spinDir: 1 | -1 = i % 2 === 1 ? -1 : 1;
        const anchorType =
          i === 3 || i === 8
            ? 'warp'
            : i === 5 || i === 10
              ? 'drifter'
              : i === 6 || i === 11
                ? 'pulse'
                : 'classic';
        this.anchors.push({
          id: i + 1,
          type: anchorType,
          x: ax,
          baseX: ax,
          y: ay,
          radius: 17,
          orbitRadius: 72,
          sweetAngle: normalizeAngle(desiredAngle - spinDir * (Math.PI / 2)),
          sweetArcWidth: 1.18,
          angularSpeed: 2.15,
          spinDir,
          driftRange: anchorType === 'drifter' ? 32 : 0,
          driftSpeed: anchorType === 'drifter' ? 1.05 : 0,
          driftPhase: i * 0.7,
          collapseDuration: 0,
          collapseRemaining: 0,
          visited: false,
          expired: false,
          pulseTimer: 0,
          hitFlash: 0,
        });

        // Showcase every sky collectible right along the Flight School lane
        if (i === 2) {
          // Bounce Shield pickup right along the Step 4 launch lane
          this.shards.push({
            id: 500 + i,
            x: 0,
            y: ay - 62,
            value: 5,
            collected: false,
            isShield: true,
            isCrown: false,
            bobPhase: i * 0.8,
          });
        } else if (i === 3) {
          // Combo Crown (+1x multiplier) right above the Warp Anchor
          this.shards.push({
            id: 500 + i,
            x: 0,
            y: ay - 82,
            value: 6,
            collected: false,
            isShield: false,
            isCrown: true,
            bobPhase: i * 0.8,
          });
        } else {
          this.shards.push({
            id: 500 + i,
            x: ax * 0.5,
            y: ay + 86,
            value: 2,
            collected: false,
            isShield: false,
            isCrown: false,
            bobPhase: i * 0.8,
          });
        }

        if (i === 2 || i === 6) {
          this.prismGates.push({
            id: 700 + i,
            x: 0,
            y: ay - 118,
            width: 96,
            passed: false,
            flash: 0,
          });
        }
      }
      startAnchor.sweetAngle = normalizeAngle(
        Math.atan2(-172 - startAnchor.y, 58 - startAnchor.x) - startAnchor.spinDir * (Math.PI / 2)
      );
      this.gen.highestY = -14 * 172;
      this.gen.lastAnchorX = -58;
      this.gen.anchorCount = 14;
      this.gen.nextId = 900;
    } else {
      for (let i = 0; i < 12; i++) {
        this.appendNextChunk();
      }
    }

    this.tetheredAnchor = startAnchor;
    this.orbitAngle = Math.PI * 0.72;
    this.orbX = startAnchor.x + Math.cos(this.orbitAngle) * startAnchor.orbitRadius;
    this.orbY = startAnchor.y + Math.sin(this.orbitAngle) * startAnchor.orbitRadius;
    this.orbVx = 0;
    this.orbVy = 0;
    this.orbScaleX = 1;
    this.orbScaleY = 1;

    this.hasLaunchedOnce = false;
    this.lastReleasedAnchorId = -1;
    this.releaseGraceTimer = 0;
    this.catchBufferTimer = 0;
    this.hyperDashTimer = 0;
    this.invulnTimer = 0;
    const baseShields = (options.startWithShield ? 1 : 0) + this.pilotBonuses.startingShieldsCount;
    this.shieldCount = Math.min(2, baseShields);

    this.cameraY = -140;
    this.minOrbY = 0;
    this.abyssY = 250;

    this.score = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.perfectSnaps = 0;
    this.flowShieldCounter = 0;
    this.totalSnaps = 0;
    this.shardsRun = 0;
    this.prismGatesPassed = 0;
    this.snapHistory = [];

    this.hitstopTimer = 0;
    this.trauma = 0;
    this.endPendingTimer = 0;
    this.reviveUsedThisRun = false;
    this.pendingReviveOffer = false;
    this.tetherFlex = 0;
    this.wasInSweetSpot = false;
    this.trail.length = 0;
    this.clearPools();
    this.clearInputs();

    this.phase = 'playing';
    this.needsStaticRedraw = true;
    this.lastTimestamp = performance.now();
    this.emitHud(true);
  }

  private setupTitleShowcase(): void {
    const heroAnchor = createStartAnchor();
    heroAnchor.y = -48;
    heroAnchor.orbitRadius = 76;
    heroAnchor.angularSpeed = 1.65;
    this.anchors = [heroAnchor];
    this.shards = [
      { id: 101, x: -124, y: -158, value: 3, collected: false, isShield: false, bobPhase: 0.4 },
      { id: 102, x: 128, y: -116, value: 3, collected: false, isShield: false, bobPhase: 2.1 },
      { id: 103, x: -138, y: -14, value: 3, collected: false, isShield: false, bobPhase: 4.0 },
    ];
    this.prismGates = [{ id: 201, x: 0, y: -196, width: 84, passed: false, flash: 0 }];
    this.hazards = [];
    this.tetheredAnchor = heroAnchor;
    this.orbitAngle = -Math.PI * 0.65;
    this.orbX = heroAnchor.x + Math.cos(this.orbitAngle) * heroAnchor.orbitRadius;
    this.orbY = heroAnchor.y + Math.sin(this.orbitAngle) * heroAnchor.orbitRadius;
    this.orbVx = 0;
    this.orbVy = 0;
    this.cameraY = -44;
    this.wasInSweetSpot = false;
    this.trail.length = 0;
    this.clearPools();
    this.needsStaticRedraw = true;
  }

  private clearPools(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].active = false;
    for (let i = 0; i < MAX_RINGS; i++) this.rings[i].active = false;
    for (let i = 0; i < MAX_POPUPS; i++) this.popups[i].active = false;
  }

  private appendNextChunk(): void {
    if (!this.gen) return;
    const chunk = generateNextChunk(this.gen);
    if (this.isTutorial) {
      chunk.anchor.collapseDuration = 0;
      chunk.anchor.collapseRemaining = 0;
      chunk.anchor.angularSpeed = Math.min(chunk.anchor.angularSpeed, 2.35);
      chunk.anchor.sweetArcWidth = Math.max(chunk.anchor.sweetArcWidth, 1.15);
      chunk.hazard = null;
    }
    this.anchors.push(chunk.anchor);
    for (const shard of chunk.shards) this.shards.push(shard);
    if (chunk.prismGate) this.prismGates.push(chunk.prismGate);
    if (chunk.hazard) this.hazards.push(chunk.hazard);
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    sizeBase = 4.5,
    kind: ParticleKind = 'crystal',
    options?: {
      palette?: string[];
      gravity?: number;
      drag?: number;
      zSpread?: number;
      lifeMin?: number;
      lifeSpan?: number;
    }
  ): void {
    const palette = options?.palette;
    const gravity = options?.gravity ?? 0;
    const drag = options?.drag ?? 0.08;
    const zSpread = options?.zSpread ?? 16;
    const lifeMin = options?.lifeMin ?? 0.28;
    const lifeSpan = options?.lifeSpan ?? 0.34;

    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const angle =
        kind === 'streak'
          ? (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.22
          : Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = (Math.random() - 0.3) * 10;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.vz = (Math.random() - 0.25) * zSpread * 4;
      p.life = 0;
      p.maxLife = lifeMin + Math.random() * lifeSpan;
      p.size = sizeBase * (0.68 + Math.random() * 0.72);
      p.color = palette ? palette[i % palette.length] : color;
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() - 0.5) * (kind === 'confetti' ? 16 : 10);
      p.kind = kind;
      p.gravity = gravity;
      p.drag = drag;
    }
  }

  /**
   * Multi-layered dynamic 3D particle & shockwave burst that escalates dramatically
   * with the active combo multiplier (3x On Fire, 5x Solar Fever, 8x Supercharged, 11x+ Celestial Max).
   */
  private spawnMultiplierBurst(x: number, y: number, combo: number, primaryColor?: string): void {
    const tier = getComboFeedbackTier(combo);
    const pal = this.skin.palette;
    const coreColor = primaryColor ?? pal.sweetSpot;
    const dynamicPalette =
      combo >= 8
        ? HIGH_COMBO_BURST_PALETTE
        : combo >= 5
          ? [tier.gradientStart, tier.gradientEnd, pal.sweetSpot, pal.prismGate]
          : [coreColor, tier.gradientStart, pal.orbCore];

    // 1. Primary expanding shockwave ring + secondary/tertiary chromatic rings for high multipliers
    this.spawnRing(x, y, ORB_RADIUS, 92 + combo * 4.5, coreColor, 3.6, 0.44);
    if (tier.ringCount >= 2) {
      this.spawnRing(x, y, ORB_RADIUS * 0.6, 128 + combo * 5, tier.gradientEnd, 3.2, 0.54);
    }
    if (tier.ringCount >= 3) {
      this.spawnRing(x, y, ORB_RADIUS * 1.1, 166 + combo * 4, pal.prismGate, 2.8, 0.64);
    }

    // 2. Faceted 3D crystal / starburst core explosion
    this.spawnParticles(
      x,
      y,
      tier.particleCount,
      coreColor,
      95,
      265 + combo * 14,
      combo >= 5 ? 5.6 : 4.8,
      combo >= 5 ? 'star' : 'crystal',
      {
        palette: dynamicPalette,
        zSpread: 26,
        lifeMin: 0.34,
        lifeSpan: 0.36,
      }
    );

    // 3. Radial elongated velocity spark streaks (3x+ combos)
    if (tier.sparkStreaks > 0) {
      this.spawnParticles(
        x,
        y,
        tier.sparkStreaks,
        tier.gradientStart,
        240,
        440 + combo * 16,
        4.6,
        'streak',
        {
          palette: [tier.gradientStart, '#FFFFFF', tier.gradientEnd],
          drag: 0.18,
          zSpread: 14,
          lifeMin: 0.22,
          lifeSpan: 0.24,
        }
      );
    }

    // 4. Buoyant 3D celebratory confetti ribbons popping toward camera (3x+ combos)
    if (tier.confettiCount > 0) {
      this.spawnParticles(
        x,
        y,
        tier.confettiCount,
        tier.gradientEnd,
        120,
        300 + combo * 10,
        5.8,
        'confetti',
        {
          palette: HIGH_COMBO_BURST_PALETTE,
          gravity: 240,
          drag: 0.25,
          zSpread: 44,
          lifeMin: 0.55,
          lifeSpan: 0.5,
        }
      );
    }
  }

  private spawnRing(
    x: number,
    y: number,
    startRadius: number,
    maxRadius: number,
    color: string,
    lineWidth = 3,
    maxLife = 0.42
  ): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    r.active = true;
    r.x = x;
    r.y = y;
    r.radius = startRadius;
    r.maxRadius = maxRadius;
    r.life = 0;
    r.maxLife = maxLife;
    r.color = color;
    r.lineWidth = lineWidth;
  }

  private spawnPopup(
    x: number,
    y: number,
    text: string,
    subtext: string,
    color: string,
    options?: {
      kicker?: string;
      gradientStart?: string;
      gradientEnd?: string;
      glowColor?: string;
      scale?: number;
      isComboCallout?: boolean;
      maxLife?: number;
    }
  ): void {
    const pop = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % MAX_POPUPS;
    this.popupTiltFlip = -this.popupTiltFlip;
    const isCombo = Boolean(options?.isComboCallout);

    pop.active = true;
    pop.x = Math.max(-WORLD_HALF_WIDTH + 60, Math.min(WORLD_HALF_WIDTH - 60, x));
    pop.y = y;
    pop.vx = isCombo ? this.popupTiltFlip * 18 : 0;
    pop.vy = isCombo ? -68 : -46;
    pop.kicker = options?.kicker ?? '';
    pop.text = text;
    pop.subtext = subtext;
    pop.color = color;
    pop.gradientStart = options?.gradientStart ?? color;
    pop.gradientEnd = options?.gradientEnd ?? color;
    pop.glowColor = options?.glowColor ?? color;
    pop.scale = options?.scale ?? 1;
    pop.tiltRad = isCombo ? this.popupTiltFlip * (0.045 + Math.min(0.04, (pop.scale - 1) * 0.06)) : 0;
    pop.isComboCallout = isCombo;
    pop.life = 0;
    pop.maxLife = options?.maxLife ?? (isCombo ? 1.18 : 0.95);
  }

  private getCurrentMissionMetric(): number {
    if (!this.activeMission) return 0;
    const altitude = Math.max(0, Math.round(-this.minOrbY / 10));
    switch (this.activeMission.goalType) {
      case 'altitude':
        return altitude;
      case 'perfects':
        return this.perfectSnaps;
      case 'prisms':
        return this.prismGatesPassed;
      case 'combo':
        return this.maxCombo;
      case 'shards':
        return this.shardsRun;
      case 'score':
        return Math.round(this.score + altitude);
    }
  }

  private findNearestReachableAnchor(): AnchorNode | null {
    let best: AnchorNode | null = null;
    let bestDist = this.upgradeBonuses.tetherRange + this.pilotBonuses.tetherReachBonus;

    for (const anchor of this.anchors) {
      if (anchor.expired) continue;
      if (anchor.id === this.lastReleasedAnchorId && this.releaseGraceTimer > 0) continue;
      if (anchor.type === 'start' && this.hasLaunchedOnce) continue;

      const dx = anchor.x - this.orbX;
      const dy = anchor.y - this.orbY;
      const dist = Math.hypot(dx, dy);
      if (dist <= bestDist) {
        bestDist = dist;
        best = anchor;
      }
    }
    return best;
  }

  private tryAttachNearestAnchor(): boolean {
    const target = this.findNearestReachableAnchor();
    if (!target) return false;

    this.tetheredAnchor = target;
    this.catchBufferTimer = 0;
    this.orbitAngle = normalizeAngle(Math.atan2(this.orbY - target.y, this.orbX - target.x));
    const currentDist = Math.hypot(this.orbX - target.x, this.orbY - target.y);
    target.orbitRadius = Math.max(48, Math.min(82, currentDist * 0.65 + target.orbitRadius * 0.35));

    const rx = this.orbX - target.x;
    const ry = this.orbY - target.y;
    const cross = rx * this.orbVy - ry * this.orbVx;
    if (Math.abs(cross) > 400) {
      target.spinDir = cross >= 0 ? 1 : -1;
    }

    const nextAnchor = this.anchors.find((a) => a.id > target.id && !a.expired);
    const desiredLaunchAngle = nextAnchor
      ? Math.atan2(nextAnchor.y - target.y, nextAnchor.x - target.x)
      : -Math.PI / 2;
    target.sweetAngle = normalizeAngle(desiredLaunchAngle - target.spinDir * (Math.PI / 2));

    target.hitFlash = 1;
    this.tetherFlex = 1;
    this.wasInSweetSpot = false;
    this.orbScaleX = 1.24;
    this.orbScaleY = 0.78;
    this.hyperDashTimer = 0;

    if (!target.visited) {
      target.visited = true;
      this.score += 15;
    }

    soundEngine.playTetherAttach();
    hapticEngine.trigger('tether');
    this.spawnRing(
      target.x,
      target.y,
      target.radius,
      target.orbitRadius + 16,
      this.skin.palette.tether,
      2.5,
      0.32
    );
    this.spawnParticles(this.orbX, this.orbY, 7, this.skin.palette.orbCore, 50, 145, 3.8);

    if (this.isTutorial && this.tutorialStep) {
      const prevStep = this.tutorialStep;
      this.handleTutorialEvent('tether', 0.08);
      if (this.tutorialStep !== prevStep) {
        soundEngine.playRewardChime();
        this.spawnPopup(
          target.x,
          target.y - 44,
          'NICE CATCH!',
          'Read Next Lesson',
          this.skin.palette.prismGate
        );
      }
    }

    this.emitHud();
    return true;
  }

  private releaseCurrentAnchor(forcedExpire = false): void {
    const anchor = this.tetheredAnchor;
    if (!anchor) return;

    const isStart = anchor.type === 'start';
    const isWarp = anchor.type === 'warp';
    // Fair sweet-spot release with subtle coyote tolerance so razor-edge taps feel amazing
    const isPerfect =
      !forcedExpire &&
      isAngleInSweetSpot(
        this.orbitAngle,
        anchor.sweetAngle,
        anchor.sweetArcWidth,
        SWEET_SPOT_FORGIVENESS_RAD
      );

    const speedMult = this.activeMission
      ? this.activeMission.speedMultiplier
      : this.mode === 'daily'
        ? this.dailyConfig.speedMultiplier
        : this.mode === 'blitz'
          ? 1.12
          : 1;

    const liveAltitude = this.getLiveAltitude();
    const altitudePace = this.isTutorial ? 1 : computeAltitudePace(liveAltitude).mapSpeedMultiplier;

    const warpMult = isWarp && !forcedExpire ? WARP_SPEED_MULTIPLIER : 1;
    const rawSpeed =
      BASE_LAUNCH_SPEED *
      speedMult *
      altitudePace *
      warpMult *
      this.pilotBonuses.launchSpeedMultiplier *
      (isPerfect ? PERFECT_SPEED_MULTIPLIER : forcedExpire ? 0.88 : 1.0);
    const speed = Math.min(MAX_ORB_SPEED, rawSpeed);

    const vel = computeTangentLaunchVelocity(this.orbitAngle, anchor.spinDir, speed);
    this.orbVx = vel.vx;
    this.orbVy = vel.vy;

    this.tetheredAnchor = null;
    this.lastReleasedAnchorId = anchor.id;
    this.releaseGraceTimer = 0.24;
    this.hasLaunchedOnce = true;

    this.orbScaleX = 1.32;
    this.orbScaleY = 0.72;

    if (!isStart) {
      anchor.expired = true;
      this.totalSnaps += 1;
    }

    if (isWarp && !forcedExpire) {
      this.invulnTimer = Math.max(this.invulnTimer, 0.55);
      soundEngine.playWarpBoost();
      this.spawnRing(
        this.orbX,
        this.orbY,
        ORB_RADIUS,
        106,
        this.skin.palette.anchorWarp,
        3.5,
        0.44
      );
      this.spawnParticles(this.orbX, this.orbY, 16, this.skin.palette.anchorWarp, 110, 290, 4.8);
    }

    if (forcedExpire) {
      this.combo = 1;
      soundEngine.playAnchorExpire();
      hapticEngine.trigger('bounce');
      this.spawnRing(anchor.x, anchor.y, anchor.radius, 64, this.skin.palette.muted, 2, 0.3);
      this.emitHud();
      return;
    }

    const currentAltForScore = Math.max(0, Math.round(-this.minOrbY / 10));
    const currentZone = getAltitudeZone(currentAltForScore);
    const totalScoreMult = currentZone.scoreMultiplier * this.pilotBonuses.scoreMultiplier;

    if (isPerfect) {
      const wasFever = isFeverActive(this.combo);
      const snap = calculateSnapPoints({
        isPerfect: true,
        combo: this.combo,
        anchorType: anchor.type,
      });
      const scaledPoints = Math.round(snap.points * totalScoreMult);
      this.combo = snap.nextCombo;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.perfectSnaps += 1;
      this.score += scaledPoints;
      this.snapHistory.push('perfect');

      // Skill-rewarding Flow Shield: earns a free Bounce Shield (goal improves with Pilot Rank!)
      const flowGoal = this.pilotBonuses.flowShieldGoal;
      if (!isStart) {
        this.flowShieldCounter += 1;
        if (this.flowShieldCounter >= flowGoal) {
          this.flowShieldCounter = 0;
          if (this.shieldCount < 2) {
            this.shieldCount += 1;
            soundEngine.playRewardChime();
            this.spawnPopup(
              this.orbX,
              this.orbY - 56,
              '+1 SHIELD',
              '',
              this.skin.palette.prismGate
            );
          }
        }
      }

      const comboTier = getComboFeedbackTier(this.combo);

      this.hitstopTimer = 0.036 + Math.min(0.022, Math.max(0, this.combo - 3) * 0.003);
      this.trauma = Math.min(1, this.trauma + 0.3 + comboTier.shakeBonus);
      this.triggerVisualHapticPulse();
      if (!wasFever && snap.feverActive) {
        soundEngine.playFeverIgnite();
        this.spawnPopup(
          this.orbX,
          this.orbY - 58,
          'FEVER!',
          '1.5×',
          this.skin.palette.sweetSpot,
          {
            gradientStart: '#FFF7AE',
            gradientEnd: '#F97316',
            glowColor: '#F59E0B',
            scale: 1.32,
            isComboCallout: true,
            maxLife: 1.2,
          }
        );
      } else {
        soundEngine.playPerfectSnap(this.combo);
      }
      hapticEngine.trigger('perfect');

      // Dynamic multi-stage 3D particle burst scaled to multiplier tier
      this.spawnMultiplierBurst(
        this.orbX,
        this.orbY,
        this.combo,
        isWarp ? this.skin.palette.anchorWarp : this.skin.palette.sweetSpot
      );

      this.spawnPopup(
        this.orbX,
        this.orbY - 22,
        isWarp ? `WARP ${this.combo}×` : `${this.combo}×`,
        `+${scaledPoints.toLocaleString()}`,
        isWarp ? this.skin.palette.anchorWarp : comboTier.gradientEnd,
        {
          gradientStart: isWarp ? '#E0F2FE' : comboTier.gradientStart,
          gradientEnd: isWarp ? this.skin.palette.anchorWarp : comboTier.gradientEnd,
          glowColor: isWarp ? this.skin.palette.anchorWarp : comboTier.glowColor,
          scale: comboTier.scale,
          isComboCallout: true,
        }
      );
    } else {
      if (!isStart) {
        const snap = calculateSnapPoints({
          isPerfect: false,
          combo: this.combo,
          anchorType: anchor.type,
        });
        this.combo = 1;
        this.score += Math.round(snap.points * totalScoreMult);
        this.snapHistory.push('good');
      }
      if (!isWarp) {
        soundEngine.playNormalLaunch();
      }
      hapticEngine.trigger('tap');
      this.spawnParticles(this.orbX, this.orbY, 6, this.skin.palette.orbCore, 50, 140, 3.8);
    }

    if (this.isTutorial && this.tutorialStep) {
      if (isWarp && !forcedExpire) {
        this.handleTutorialEvent('warp_launch', 0.24);
      }
      this.handleTutorialEvent(isPerfect ? 'perfect_launch' : 'launch', 0.16);
    }

    this.checkMissionCompletion();
    this.emitHud();
  }

  private checkMissionCompletion(): void {
    if (this.mode !== 'mission' || !this.activeMission || this.endPendingTimer > 0) return;
    const metric = this.getCurrentMissionMetric();
    const stars = calculateMissionStars(this.activeMission, metric);

    if (stars >= 1 && !this.missionGoalBannerShown) {
      this.missionGoalBannerShown = true;
      soundEngine.playRewardChime();
      hapticEngine.trigger('reward');
      this.spawnPopup(
        this.orbX,
        this.orbY - 48,
        '★ CLEAR',
        `★★ ${formatCompactTarget(this.activeMission.goalType, this.activeMission.twoStarTarget)}`,
        this.skin.palette.prismGate
      );
    }

    if (stars >= 2 && !this.missionTwoStarBannerShown) {
      this.missionTwoStarBannerShown = true;
      if (stars < 3) {
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
        this.spawnPopup(
          this.orbX,
          this.orbY - 56,
          '★★',
          `★★★ ${formatCompactTarget(this.activeMission.goalType, this.activeMission.threeStarTarget)}`,
          this.skin.palette.sweetSpot
        );
      }
    }

    if (stars === 3) {
      this.triggerRunEnd('victory');
    }
  }

  private triggerRunEnd(reason: 'abyss' | 'hazard' | 'timeup' | 'victory'): void {
    if (this.endPendingTimer > 0) return;

    // Flight School Training Safety Net: gently snap the newcomer back onto a safe training anchor
    if (this.isTutorial) {
      const fallbackAnchor =
        this.anchors.find((a) => !a.expired && a.y <= this.minOrbY + 120) ?? this.anchors[0];
      if (fallbackAnchor) {
        fallbackAnchor.expired = false;
        this.tetheredAnchor = fallbackAnchor;
        this.orbitAngle = normalizeAngle(fallbackAnchor.sweetAngle - fallbackAnchor.spinDir * 1.15);
        this.orbX = fallbackAnchor.x + Math.cos(this.orbitAngle) * fallbackAnchor.orbitRadius;
        this.orbY = fallbackAnchor.y + Math.sin(this.orbitAngle) * fallbackAnchor.orbitRadius;
        this.orbVx = 0;
        this.orbVy = 0;
        this.cameraY = fallbackAnchor.y - 120;
        this.abyssY = fallbackAnchor.y + 340;
        this.clearInputs();
        soundEngine.playTetherAttach();
        this.spawnRing(
          fallbackAnchor.x,
          fallbackAnchor.y,
          fallbackAnchor.radius,
          fallbackAnchor.orbitRadius + 24,
          this.skin.palette.prismGate,
          3,
          0.42
        );
        this.spawnPopup(
          fallbackAnchor.x,
          fallbackAnchor.y - 44,
          'TRAINING NET',
          'Try again — hold near a ring to catch!',
          this.skin.palette.prismGate
        );
        this.emitHud(true);
      }
      return;
    }

    // In Blitz mode, abyss fall rebounds you with a -3s time penalty instead of ending run
    if (this.mode === 'blitz' && reason === 'abyss' && this.blitzTimeRemaining > 3.5) {
      this.blitzTimeRemaining = Math.max(0.5, this.blitzTimeRemaining - 3);
      this.invulnTimer = 1.0;
      this.tetheredAnchor = null;
      this.orbVx *= 0.35;
      this.orbVy = -640;
      this.orbY = Math.min(this.orbY, this.abyssY - 36);
      this.trauma = 0.38;
      soundEngine.playShieldBreak();
      hapticEngine.trigger('bounce');
      this.spawnRing(this.orbX, this.orbY, 14, 96, this.skin.palette.orbCore, 3, 0.4);
      this.spawnPopup(this.orbX, this.orbY - 24, 'REBOUND', '-3.0s', this.skin.palette.orbCore);
      this.emitHud(true);
      return;
    }

    // Bounce Shield save on hazard or abyss
    if ((reason === 'abyss' || reason === 'hazard') && this.shieldCount > 0) {
      this.shieldCount -= 1;
      this.invulnTimer = 1.25;
      this.hitstopTimer = 0.05;
      this.trauma = Math.min(1, this.trauma + 0.5);
      soundEngine.playShieldBreak();
      hapticEngine.trigger('shieldBreak');

      this.tetheredAnchor = null;
      this.orbVx *= 0.35;
      this.orbVy = -620;
      this.orbY = Math.min(this.orbY, this.abyssY - 40);

      this.spawnRing(this.orbX, this.orbY, 14, 112, this.skin.palette.prismGate, 4, 0.5);
      this.spawnParticles(this.orbX, this.orbY, 22, this.skin.palette.prismGate, 100, 280, 5);
      this.spawnPopup(
        this.orbX,
        this.orbY - 24,
        'SHIELD!',
        '',
        this.skin.palette.prismGate
      );
      this.emitHud(true);
      return;
    }

    this.endReason = reason;
    const liveAlt = this.getLiveAltitude();
    const eligibleForRevive =
      (reason === 'abyss' || reason === 'hazard') &&
      !this.isTutorial &&
      !this.reviveUsedThisRun &&
      (liveAlt >= 35 || this.score >= 120 || this.mode === 'mission');
    this.pendingReviveOffer = eligibleForRevive;
    this.endPendingTimer =
      reason === 'victory' || reason === 'timeup' ? 0.55 : eligibleForRevive ? 0.36 : 0.48;
    this.tetheredAnchor = null;
    this.clearInputs();

    if (reason === 'victory' || reason === 'timeup') {
      soundEngine.playVictoryFanfare();
      hapticEngine.trigger('reward');
      this.spawnRing(this.orbX, this.orbY, 16, 130, this.skin.palette.sweetSpot, 4, 0.55);
      this.spawnParticles(this.orbX, this.orbY, 28, this.skin.palette.sweetSpot, 110, 320, 5.5);
    } else {
      this.trauma = 0.68;
      this.hitstopTimer = 0.042;
      soundEngine.playDefeat();
      hapticEngine.trigger('defeat');
      this.spawnRing(this.orbX, this.orbY, 10, 95, this.skin.palette.orbCore, 3.5, 0.48);
      this.spawnParticles(this.orbX, this.orbY, 24, this.skin.palette.orbCore, 80, 290, 5.2);
    }
  }

  private finalizeGameOver(): void {
    this.phase = 'gameover';
    this.needsStaticRedraw = true;
    const altitude = Math.max(0, Math.round(-this.minOrbY / 10));
    const totalScore = Math.round(this.score + altitude);
    const dailyStars =
      this.mode === 'daily' ? calculateDailyStars(totalScore, this.dailyConfig) : 0;

    let missionStars: 0 | 1 | 2 | 3 = 0;
    let missionCleared = false;
    let missionGoalLabel: string | undefined;
    let missionMetric: number | undefined;
    if (this.mode === 'mission' && this.activeMission) {
      const metric = this.getCurrentMissionMetric();
      missionMetric = metric;
      missionStars = calculateMissionStars(this.activeMission, metric);
      missionCleared = missionStars >= 1;
      missionGoalLabel = formatMissionGoalLabel(this.activeMission, metric);
    }

    const altitudeBonusShards = Math.floor(altitude / 32);
    const starBonusShards = (dailyStars || missionStars) * 15;
    const rawTotalShards = this.shardsRun + altitudeBonusShards + starBonusShards;
    const finalShards = this.doubleShards ? rawTotalShards * 2 : rawTotalShards;

    const xpEarned = Math.max(
      25,
      Math.round(
        altitude * 0.45 +
          this.perfectSnaps * 12 +
          this.prismGatesPassed * 18 +
          (missionCleared && this.activeMission ? this.activeMission.rewardXp : 0)
      )
    );

    const summary: RunSummary = {
      mode: this.mode,
      score: totalScore,
      bestScore: Math.max(this.bestScoreBeforeRun, totalScore),
      isNewBest: totalScore > this.bestScoreBeforeRun,
      altitude,
      maxCombo: this.maxCombo,
      perfectSnaps: this.perfectSnaps,
      totalSnaps: this.totalSnaps,
      shardsEarned: finalShards,
      xpEarned,
      prismGatesPassed: this.prismGatesPassed,
      dailyStars,
      challengeNumber: this.mode === 'daily' ? this.dailyConfig.challengeNumber : undefined,
      dateKey: this.mode === 'daily' ? this.dailyConfig.dateKey : undefined,
      missionIndex: this.activeMission ? this.activeMission.index : undefined,
      missionCleared,
      missionStars,
      missionGoalLabel,
      missionMetric,
      snapHistory: this.snapHistory.slice(0, 14),
      endReason: missionCleared ? 'victory' : this.endReason,
    };

    this.emitHud(true);
    this.callbacks.onRunComplete(summary);
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.pulseBorderAlpha = Math.max(0, this.pulseBorderAlpha - dt * 2.8);
    this.tetherFlex = Math.max(0, this.tetherFlex - dt * 5.2);
    this.orbScaleX += (1 - this.orbScaleX) * Math.min(1, dt * 14);
    this.orbScaleY += (1 - this.orbScaleY) * Math.min(1, dt * 14);

    this.updateVisualPools(dt);

    if (this.phase === 'paused' || this.phase === 'revive' || this.phase === 'gameover') {
      return;
    }

    if (this.phase === 'title') {
      const anchor = this.anchors[0];
      if (anchor) {
        this.orbitAngle = normalizeAngle(this.orbitAngle + anchor.angularSpeed * dt);
        this.orbX = anchor.x + Math.cos(this.orbitAngle) * anchor.orbitRadius;
        this.orbY = anchor.y + Math.sin(this.orbitAngle) * anchor.orbitRadius;
        this.pushTrail(this.orbX, this.orbY);
      }
      return;
    }

    if (this.endPendingTimer > 0) {
      this.endPendingTimer -= dt;
      if (this.endPendingTimer <= 0) {
        if (this.pendingReviveOffer) {
          this.phase = 'revive';
          this.needsStaticRedraw = true;
          this.emitHud(true);
        } else {
          this.finalizeGameOver();
        }
      }
      return;
    }

    if (this.isTutorial) {
      if (this.tutorialFreezeDelay > 0) {
        this.tutorialFreezeDelay = Math.max(0, this.tutorialFreezeDelay - dt);
        if (this.tutorialFreezeDelay <= 0) {
          this.tutorialFrozen = true;
          this.clearInputs();
          this.emitHud(true);
          return;
        }
      }
      if (this.tutorialFrozen) {
        return;
      }
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.mode === 'blitz' && this.hasLaunchedOnce) {
      this.blitzTimeRemaining = Math.max(0, this.blitzTimeRemaining - dt);
      if (this.blitzTimeRemaining <= 0) {
        this.triggerRunEnd('timeup');
        return;
      }
    }

    if (this.releaseGraceTimer > 0) this.releaseGraceTimer = Math.max(0, this.releaseGraceTimer - dt);
    if (this.catchBufferTimer > 0) this.catchBufferTimer = Math.max(0, this.catchBufferTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hyperDashTimer > 0) this.hyperDashTimer = Math.max(0, this.hyperDashTimer - dt);

    for (const anchor of this.anchors) {
      if (anchor.hitFlash > 0) anchor.hitFlash = Math.max(0, anchor.hitFlash - dt * 6);
      if (anchor.type === 'drifter' && !anchor.expired) {
        anchor.x =
          anchor.baseX +
          Math.sin(this.elapsedTime * anchor.driftSpeed + anchor.driftPhase) * anchor.driftRange;
      }
    }
    for (const hazard of this.hazards) {
      if (hazard.hitFlash > 0) hazard.hitFlash = Math.max(0, hazard.hitFlash - dt * 5);
      if (hazard.driftRange > 0) {
        hazard.x =
          hazard.baseX +
          Math.sin(this.elapsedTime * hazard.driftSpeed + hazard.phase) * hazard.driftRange;
      }
    }
    for (const gate of this.prismGates) {
      if (gate.flash > 0) gate.flash = Math.max(0, gate.flash - dt * 3);
    }

    const prevOrbX = this.orbX;
    const prevOrbY = this.orbY;

    const liveAltitude = this.getLiveAltitude();
    const liveDiff = getDifficultyAtAltitude(liveAltitude, {
      daily: this.mode === 'daily' ? this.dailyConfig : undefined,
      mission: this.activeMission ?? undefined,
      mode: this.mode,
      upgradeBonuses: this.upgradeBonuses,
      pilotLevel: this.pilotLevel,
    });
    const livePace = computeAltitudePace(liveAltitude);

    if (this.tetheredAnchor) {
      const a = this.tetheredAnchor;

      if (a.type === 'pulse') {
        a.pulseTimer += dt;
        if (a.pulseTimer >= liveDiff.pulseFlipInterval) {
          a.pulseTimer = 0;
          a.spinDir = a.spinDir === 1 ? -1 : 1;
          a.hitFlash = 0.85;
          soundEngine.playPulseFlip();
          this.spawnRing(a.x, a.y, a.radius, a.orbitRadius, this.skin.palette.anchorPulse, 2, 0.25);
        }
      }

      this.orbitAngle = normalizeAngle(this.orbitAngle + a.angularSpeed * a.spinDir * dt);
      this.orbX = a.x + Math.cos(this.orbitAngle) * a.orbitRadius;
      this.orbY = a.y + Math.sin(this.orbitAngle) * a.orbitRadius;

      const inSweetNow = isAngleInSweetSpot(
        this.orbitAngle,
        a.sweetAngle,
        a.sweetArcWidth,
        SWEET_SPOT_FORGIVENESS_RAD
      );
      if (inSweetNow && !this.wasInSweetSpot && this.hasLaunchedOnce) {
        soundEngine.playSweetSpotTick();
      }
      this.wasInSweetSpot = inSweetNow;

      if (a.collapseDuration > 0) {
        a.collapseRemaining -= dt;
        if (a.collapseRemaining <= 0) {
          this.releaseCurrentAnchor(true);
        }
      }
    } else {
      const gravityScale = this.isTutorial ? 1 : liveDiff.gravityScale;
      const gravity = (this.hyperDashTimer > 0 ? 110 : 390) * gravityScale;
      this.orbVy += gravity * dt;

      if (this.hyperDashTimer > 0) {
        this.orbVy = Math.min(this.orbVy, -HYPER_DASH_SPEED * 0.65 * liveDiff.mapSpeedMultiplier);
      }

      // Unbreakable physics guard: clamp velocity & prevent NaN
      const spd = Math.hypot(this.orbVx, this.orbVy);
      if (spd > MAX_ORB_SPEED) {
        const ratio = MAX_ORB_SPEED / spd;
        this.orbVx *= ratio;
        this.orbVy *= ratio;
      }

      this.orbX += this.orbVx * dt;
      this.orbY += this.orbVy * dt;

      if (!Number.isFinite(this.orbX) || !Number.isFinite(this.orbY)) {
        this.orbX = 0;
        this.orbY = this.cameraY;
        this.orbVx = 0;
        this.orbVy = -350;
      }

      const wallLimit = WORLD_HALF_WIDTH - ORB_RADIUS - 4;
      if (this.orbX < -wallLimit) {
        this.orbX = -wallLimit;
        this.orbVx = Math.abs(this.orbVx) * 0.92;
        this.orbScaleX = 0.72;
        this.orbScaleY = 1.28;
        soundEngine.playWallBounce();
        hapticEngine.trigger('bounce');
        this.spawnParticles(this.orbX - 6, this.orbY, 7, this.skin.palette.ink, 50, 150, 3.5);
      } else if (this.orbX > wallLimit) {
        this.orbX = wallLimit;
        this.orbVx = -Math.abs(this.orbVx) * 0.92;
        this.orbScaleX = 0.72;
        this.orbScaleY = 1.28;
        soundEngine.playWallBounce();
        hapticEngine.trigger('bounce');
        this.spawnParticles(this.orbX + 6, this.orbY, 7, this.skin.palette.ink, 50, 150, 3.5);
      }

      if (this.inputHeld || this.catchBufferTimer > 0) {
        this.tryAttachNearestAnchor();
      }
    }

    this.pushTrail(this.orbX, this.orbY);

    if (this.hasLaunchedOnce && this.orbY < this.minOrbY) {
      this.minOrbY = this.orbY;
      const currentAlt = this.getLiveAltitude();

      // Live Altitude Zone escalation callout when crossing into a tougher atmosphere tier
      const reachedZone = getAltitudeZone(currentAlt);
      if (!this.isTutorial && reachedZone.index > this.currentZoneIndex) {
        this.currentZoneIndex = reachedZone.index;
        soundEngine.playZoneAscent(reachedZone.index);
        hapticEngine.trigger('reward');
        this.trauma = Math.min(1, this.trauma + 0.28);
        this.spawnRing(this.orbX, this.orbY, 16, 148, reachedZone.accent, 4, 0.56);
        this.spawnParticles(this.orbX, this.orbY, 26, reachedZone.accent, 95, 290, 5.2);
        this.spawnPopup(
          0,
          this.orbY - 56,
          reachedZone.name.toUpperCase(),
          `${reachedZone.scoreMultiplier}×`,
          reachedZone.accent,
          {
            gradientStart: '#FFFFFF',
            gradientEnd: reachedZone.accent,
            glowColor: reachedZone.accent,
            scale: 1.2,
            isComboCallout: true,
            maxLife: 1.3,
          }
        );
      }

      if (
        !this.crossedBestAltitude &&
        this.bestAltitudeBeforeRun > 25 &&
        currentAlt > this.bestAltitudeBeforeRun
      ) {
        this.crossedBestAltitude = true;
        soundEngine.playRewardChime();
        hapticEngine.trigger('reward');
        this.spawnRing(this.orbX, this.orbY, 12, 128, this.skin.palette.sweetSpot, 4, 0.52);
        this.spawnParticles(this.orbX, this.orbY, 22, this.skin.palette.sweetSpot, 90, 260, 5);
        this.spawnPopup(
          this.orbX,
          this.orbY - 40,
          'NEW BEST!',
          `${currentAlt}m`,
          this.skin.palette.sweetSpot
        );
      }
      this.checkMissionCompletion();
    }

    const targetCameraY = Math.min(this.minOrbY - 125, this.orbY - 95);
    const camFollowRate = 6.5 * (this.isTutorial ? 1 : livePace.cameraFollowMultiplier);
    this.cameraY += (targetCameraY - this.cameraY) * Math.min(1, dt * camFollowRate);

    if (this.hasLaunchedOnce && !this.isTutorial) {
      // Abyss accelerates noticeably at higher altitudes and tightens the safety margin
      const chaseOffset = Math.max(295, 380 - liveDiff.zoneIndex * 14);
      const minSafeOffset = Math.max(225, 280 - liveDiff.zoneIndex * 10);
      const floorFollow = this.minOrbY + chaseOffset;
      const gentleRise = this.abyssY - dt * liveDiff.abyssRiseSpeed;
      this.abyssY = Math.min(
        this.abyssY,
        Math.max(this.minOrbY + minSafeOffset, Math.min(floorFollow, gentleRise))
      );
    } else if (this.isTutorial) {
      this.abyssY = this.minOrbY + 340;
    }

    // Magnetic & swept shard pickups (cannot tunnel past shards at high speed)
    const feverBonus = isFeverActive(this.combo) ? 55 : 0;
    const pickupRadius =
      (this.hyperDashTimer > 0 ? 56 : 30) + this.upgradeBonuses.pickupRadiusBonus + feverBonus;
    const magnetPullRadius = pickupRadius + 58;

    for (const shard of this.shards) {
      if (shard.collected) continue;
      const dx = this.orbX - shard.x;
      const dy = this.orbY - shard.y;
      const distSq = dx * dx + dy * dy;

      if (
        (this.upgradeBonuses.pickupRadiusBonus > 0 || feverBonus > 0) &&
        distSq < magnetPullRadius * magnetPullRadius &&
        distSq > 4
      ) {
        const dist = Math.sqrt(distSq);
        shard.x += (dx / dist) * dt * 270;
        shard.y += (dy / dist) * dt * 270;
      }

      const sweptDistSq = pointToSegmentDistSq(
        shard.x,
        shard.y,
        prevOrbX,
        prevOrbY,
        this.orbX,
        this.orbY
      );
      if (sweptDistSq <= pickupRadius * pickupRadius) {
        shard.collected = true;
        if (shard.isShield) {
          this.shieldCount = Math.min(2, this.shieldCount + 1);
          this.shardsRun += shard.value;
          this.score += 75;
          soundEngine.playShardPickup(true);
          hapticEngine.trigger('reward');
          this.spawnRing(shard.x, shard.y, 8, 66, this.skin.palette.prismGate, 3, 0.4);
          this.spawnPopup(shard.x, shard.y - 16, 'SHIELD +1', '+75', this.skin.palette.prismGate);
          if (this.isTutorial) {
            this.handleTutorialEvent('powerup_collected', 0.24);
          }
        } else if (shard.isCrown) {
          this.shardsRun += shard.value;
          this.combo = Math.min(MAX_COMBO, this.combo + 1);
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.score += 180;
          const crownTier = getComboFeedbackTier(this.combo);
          this.trauma = Math.min(1, this.trauma + 0.24 + crownTier.shakeBonus * 0.5);
          soundEngine.playRewardChime();
          hapticEngine.trigger('reward');
          this.spawnMultiplierBurst(shard.x, shard.y, this.combo, this.skin.palette.sweetSpot);
          this.spawnPopup(
            shard.x,
            shard.y - 20,
            `${this.combo}×`,
            '+180',
            crownTier.gradientEnd,
            {
              gradientStart: crownTier.gradientStart,
              gradientEnd: crownTier.gradientEnd,
              glowColor: crownTier.glowColor,
              scale: Math.max(1.2, crownTier.scale),
              isComboCallout: true,
            }
          );
          if (this.isTutorial) {
            this.handleTutorialEvent('powerup_collected', 0.24);
          }
        } else {
          this.shardsRun += shard.value;
          this.score += 30;
          soundEngine.playShardPickup(false);
          hapticEngine.trigger('shard');
          this.spawnParticles(shard.x, shard.y, 8, this.skin.palette.shard, 60, 170, 4);
        }
        this.checkMissionCompletion();
        this.emitHud();
      }
    }

    // Swept Prism Gate check so fast Warp launches never skip through a gate
    for (const gate of this.prismGates) {
      if (gate.passed || this.tetheredAnchor) continue;
      const minY = Math.min(prevOrbY, this.orbY) - 18;
      const maxY = Math.max(prevOrbY, this.orbY) + 18;
      const crossedY = gate.y >= minY && gate.y <= maxY;
      const midX = (prevOrbX + this.orbX) * 0.5;
      const withinX =
        Math.abs(this.orbX - gate.x) <= gate.width / 2 + ORB_RADIUS + 4 ||
        Math.abs(midX - gate.x) <= gate.width / 2 + ORB_RADIUS + 4;
      if (withinX && crossedY) {
        gate.passed = true;
        gate.flash = 1;
        this.prismGatesPassed += 1;
        this.hyperDashTimer = 0.72;
        this.invulnTimer = Math.max(this.invulnTimer, 0.85);
        this.orbVy = -HYPER_DASH_SPEED;
        this.orbVx *= 0.45;
        const feverMult = isFeverActive(this.combo) ? 1.5 : 1;
        const bonus = Math.round(120 * this.combo * feverMult);
        this.score += bonus;
        this.snapHistory.push('prism');

        const gateTier = getComboFeedbackTier(Math.max(this.combo, 3));
        this.hitstopTimer = 0.042;
        this.trauma = Math.min(1, this.trauma + 0.34 + gateTier.shakeBonus * 0.5);
        this.triggerVisualHapticPulse();
        soundEngine.playPrismDash();
        hapticEngine.trigger('prism');

        this.spawnMultiplierBurst(gate.x, gate.y, Math.max(this.combo, 4), this.skin.palette.prismGate);
        this.spawnPopup(
          gate.x,
          gate.y - 24,
          this.combo >= 3 ? `DASH ${this.combo}×` : 'DASH!',
          `+${bonus.toLocaleString()}`,
          this.skin.palette.prismGate,
          {
            gradientStart: '#E0F2FE',
            gradientEnd: this.skin.palette.prismGate,
            glowColor: this.skin.palette.prismGate,
            scale: Math.max(1.18, gateTier.scale * 0.92),
            isComboCallout: true,
          }
        );
        if (this.isTutorial) {
          this.handleTutorialEvent('prism_passed', 0.28);
        }
        this.checkMissionCompletion();
        this.emitHud();
      }
    }

    // Fair Hazard collision + Adrenaline Near-Miss Bonus
    if (this.invulnTimer <= 0 && this.hyperDashTimer <= 0) {
      for (const hazard of this.hazards) {
        const hState = getHazardPhaseState(hazard, this.elapsedTime);
        if (hState.state !== 'active') continue;
        const dist = Math.hypot(this.orbX - hazard.x, this.orbY - hazard.y);
        const hitDist = hState.radius + ORB_RADIUS - 4;
        if (dist < hitDist) {
          hazard.hitFlash = 1;
          this.triggerRunEnd('hazard');
          return;
        }
        // Adrenaline Near-Miss bonus when skimming close to an active hazard in mid-air
        if (
          !this.tetheredAnchor &&
          !this.nearMissedHazardIds.has(hazard.id) &&
          dist < hitDist + 26
        ) {
          this.nearMissedHazardIds.add(hazard.id);
          this.score += NEAR_MISS_BONUS;
          soundEngine.playNearMiss();
          hapticEngine.trigger('tap');
          this.spawnRing(this.orbX, this.orbY, ORB_RADIUS, 54, this.skin.palette.sweetSpot, 2.5, 0.3);
          this.spawnPopup(
            this.orbX,
            this.orbY - 24,
            'CLOSE!',
            `+${NEAR_MISS_BONUS}`,
            this.skin.palette.sweetSpot
          );
          this.emitHud();
        }
      }
    }

    if (this.hasLaunchedOnce && !this.tetheredAnchor && this.orbY > this.abyssY + 26) {
      this.triggerRunEnd('abyss');
      return;
    }

    if (this.gen && this.gen.highestY > this.cameraY - 950) {
      this.appendNextChunk();
    }
    const pruneBelow = this.cameraY + 720;
    if (this.anchors.length > 26) {
      this.anchors = this.anchors.filter((a) => a.y < pruneBelow || a === this.tetheredAnchor);
    }
    if (this.shards.length > 36) {
      this.shards = this.shards.filter((s) => !s.collected && s.y < pruneBelow);
    }
    if (this.prismGates.length > 16) {
      this.prismGates = this.prismGates.filter((g) => g.y < pruneBelow);
    }
    if (this.hazards.length > 16) {
      this.hazards = this.hazards.filter((h) => h.y < pruneBelow);
    }

    this.emitHud();
  }

  private updateVisualPools(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      if (p.gravity !== 0) {
        p.vy += p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const damp = Math.pow(p.drag, dt);
      p.vx *= damp;
      p.vy *= damp;
      p.vz *= damp;
      p.rot += p.vrot * dt;
    }

    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        continue;
      }
      const t = r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - t, 3);
      r.radius = r.radius + (r.maxRadius - r.radius) * Math.min(1, ease * dt * 12);
    }

    for (let i = 0; i < MAX_POPUPS; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        pop.active = false;
        continue;
      }
      pop.x += pop.vx * dt;
      pop.y += pop.vy * dt;
      // Buoyant deceleration so combo callouts punch up then linger cleanly
      pop.vx *= Math.pow(0.18, dt);
      pop.vy *= Math.pow(0.42, dt);
    }
  }

  private pushTrail(x: number, y: number): void {
    let pt: RenderTrailPoint;
    if (this.trail.length >= TRAIL_LENGTH) {
      pt = this.trail.pop()!;
    } else {
      pt = this.trailPool[this.trail.length];
    }
    pt.x = x;
    pt.y = y;
    this.trail.unshift(pt);
  }

  private emitHud(force = false): void {
    const altitude = this.getLiveAltitude();
    const displayScore = Math.round(this.score + altitude);
    const feverActive = isFeverActive(this.combo);
    const dailyStars =
      this.mode === 'daily' ? calculateDailyStars(displayScore, this.dailyConfig) : 0;
    const isFirstOrbit = this.phase === 'playing' && !this.hasLaunchedOnce;
    const blitzTenths =
      this.mode === 'blitz' ? Math.ceil(this.blitzTimeRemaining * 10) / 10 : -1;

    let missionInfo: HudSnapshot['missionInfo'];
    let missionKey = '';
    if (this.mode === 'mission' && this.activeMission) {
      const m = this.activeMission;
      const metric = this.getCurrentMissionMetric();
      const stars = calculateMissionStars(m, metric);
      const progressPct = Math.min(100, Math.round((metric / Math.max(1, m.goalTarget)) * 100));
      const masteryPct = Math.min(100, Math.round((metric / Math.max(1, m.threeStarTarget)) * 100));
      const oneStarPctPos = Math.round((m.goalTarget / Math.max(1, m.threeStarTarget)) * 100);
      const twoStarPctPos = Math.round((m.twoStarTarget / Math.max(1, m.threeStarTarget)) * 100);
      const activeTarget = getActiveMissionTarget(m, metric);
      missionInfo = {
        index: m.index,
        chapter: m.chapter,
        difficultyTier: m.difficultyTier,
        estimatedDuration: m.estimatedDuration,
        name: m.name,
        goalType: m.goalType,
        activeTarget,
        goalLabel: formatMissionGoalLabel(m, metric),
        hudActionCue: m.hudActionCue,
        howToComplete: m.howToComplete,
        tacticalNote: m.tacticalNote,
        currentValue: metric,
        oneStarLabel: formatMissionTargetValue(m.goalType, m.goalTarget),
        twoStarLabel: formatMissionTargetValue(m.goalType, m.twoStarTarget),
        threeStarLabel: formatMissionTargetValue(m.goalType, m.threeStarTarget),
        oneStarCompact: formatCompactTarget(m.goalType, m.goalTarget),
        twoStarCompact: formatCompactTarget(m.goalType, m.twoStarTarget),
        threeStarCompact: formatCompactTarget(m.goalType, m.threeStarTarget),
        oneStarPctPos,
        twoStarPctPos,
        progressPct,
        masteryPct,
        stars,
        cleared: stars >= 1,
      };
      missionKey = `${metric}|${stars}`;
    }

    const zone = getAltitudeZone(altitude);
    const nextZone = getNextAltitudeZone(altitude);
    const livePace = this.isTutorial ? 1 : computeAltitudePace(altitude).mapSpeedMultiplier;
    const rawNextZonePct = nextZone
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(((altitude - zone.minAltitude) / Math.max(1, nextZone.minAltitude - zone.minAltitude)) * 100)
          )
        )
      : 100;
    const nextZoneProgressPct = rawNextZonePct >= 100 ? 100 : Math.floor(rawNextZonePct / 2) * 2;
    const flowGoal = this.pilotBonuses.flowShieldGoal;

    const tutorialKey = this.isTutorial
      ? `${this.tutorialStep ?? ''}:${this.tutorialFrozen ? 1 : 0}`
      : '';

    const paceKey = Math.round(livePace * 20);
    const key = `${this.phase}|${this.mode}|${displayScore}|${this.combo}|${feverActive ? 1 : 0}|${altitude}|${this.shardsRun}|${this.shieldCount}|${this.hyperDashTimer > 0 ? 1 : 0}|${dailyStars}|${isFirstOrbit ? 1 : 0}|${blitzTenths}|${missionKey}|${this.flowShieldCounter}|${flowGoal}|${zone.index}|${paceKey}|${nextZoneProgressPct}|${tutorialKey}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.callbacks.onHudChange({
      phase: this.phase,
      mode: this.mode,
      score: displayScore,
      combo: this.combo,
      feverActive,
      altitude,
      shardsRun: this.shardsRun,
      shieldCount: this.shieldCount,
      hyperDash: this.hyperDashTimer > 0,
      dailyStars,
      dailyTargets:
        this.mode === 'daily'
          ? {
              bronze: this.dailyConfig.bronzeTarget,
              silver: this.dailyConfig.silverTarget,
              gold: this.dailyConfig.goldTarget,
              number: this.dailyConfig.challengeNumber,
            }
          : undefined,
      blitzTimeLeft: this.mode === 'blitz' ? blitzTenths : undefined,
      missionInfo,
      isFirstOrbit,
      doubleShardsActive: this.doubleShards,
      flowShieldProgress: this.flowShieldCounter,
      flowShieldGoal: flowGoal,
      zoneIndex: zone.index,
      zoneName: zone.name,
      zoneAccent: zone.accent,
      zoneScoreMultiplier: zone.scoreMultiplier,
      mapSpeedMultiplier: livePace,
      nextZoneName: nextZone?.name ?? null,
      nextZoneAltitude: nextZone?.minAltitude ?? null,
      nextZoneProgressPct,
      tutorialStep: this.isTutorial ? this.tutorialStep : null,
      tutorialFrozen: this.isTutorial ? this.tutorialFrozen : false,
    });
  }

  private getLiveAltitude(): number {
    return Math.max(0, Math.round(-this.minOrbY / 10)) + this.altitudeOffset;
  }

  private render(dt: number): void {
    const shakeMult = getScreenShakeMultiplier(this.screenShakeIntensity);
    const shakeMag = this.trauma * this.trauma * 13 * shakeMult;
    const shakeX = shakeMag > 0.08 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.08 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeRoll =
      shakeMag > 0.15 ? (Math.random() * 2 - 1) * Math.min(0.042, this.trauma * this.trauma * 0.024 * shakeMult) : 0;

    const lockTarget =
      this.phase === 'playing' && !this.tetheredAnchor ? this.findNearestReachableAnchor() : null;
    const feverActive = isFeverActive(this.combo) && this.phase === 'playing';
    const orbVisible =
      this.endPendingTimer <= 0 || this.endReason === 'victory' || this.endReason === 'timeup';
    const inSweetSpot = Boolean(
      this.tetheredAnchor &&
        isAngleInSweetSpot(
          this.orbitAngle,
          this.tetheredAnchor.sweetAngle,
          this.tetheredAnchor.sweetArcWidth,
          SWEET_SPOT_FORGIVENESS_RAD
        )
    );

    const renderAltitude = this.phase === 'title' ? 0 : this.getLiveAltitude();
    const renderPace = this.isTutorial ? 1 : computeAltitudePace(renderAltitude).mapSpeedMultiplier;

    this.threeRenderer.renderFrame({
      elapsedTime: this.elapsedTime,
      dt,
      cameraY: this.cameraY,
      shakeX,
      shakeY,
      shakeRoll,
      cursorParallaxX: this.cursorParallaxX,
      cursorParallaxY: this.cursorParallaxY,
      isTitle: this.phase === 'title',
      studioOpen: this.studioOpen,
      orbX: this.orbX,
      orbY: this.orbY,
      orbVx: this.orbVx,
      orbVy: this.orbVy,
      orbScaleX: this.orbScaleX,
      orbScaleY: this.orbScaleY,
      orbVisible,
      shieldCount: this.shieldCount,
      feverActive,
      hyperDash: this.hyperDashTimer > 0,
      invuln: this.invulnTimer > 0,
      inSweetSpot,
      combo: this.combo,
      tetheredAnchor: this.tetheredAnchor,
      nearestReachableAnchor: lockTarget,
      tetherFlex: this.tetherFlex,
      orbitAngle: this.orbitAngle,
      abyssY: this.abyssY,
      altitude: renderAltitude,
      mapSpeedMultiplier: renderPace,
      bestAltitude: this.bestAltitudeBeforeRun,
      anchors: this.anchors,
      shards: this.shards,
      prismGates: this.prismGates,
      hazards: this.hazards,
      trail: this.trail,
      particles: this.particles,
      rings: this.rings,
    });

    this.render2DOverlay(feverActive, lockTarget);
  }

  private render2DOverlay(feverActive: boolean, lockTarget: AnchorNode | null): void {
    const ctx = this.overlayCtx;
    const w = this.viewWidth;
    const h = this.viewHeight;
    const pal = this.skin.palette;

    // Skip 2D canvas clear + GPU upload on completely idle frames (e.g. Title screen)
    let hasActivePopups = false;
    for (let i = 0; i < MAX_POPUPS; i++) {
      if (this.popups[i].active) {
        hasActivePopups = true;
        break;
      }
    }
    const needsOverlay =
      this.phase === 'playing' ||
      hasActivePopups ||
      this.pulseBorderAlpha > 0.02 ||
      feverActive;
    if (!needsOverlay) {
      if (this.overlayWasDrawn) {
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        this.overlayWasDrawn = false;
      }
      return;
    }
    this.overlayWasDrawn = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. Gravity-curved ballistic launch preview arc when tethered during gameplay
    if (this.phase === 'playing' && this.tetheredAnchor && this.endPendingTimer <= 0) {
      const anchor = this.tetheredAnchor;
      const inSweet = isAngleInSweetSpot(
        this.orbitAngle,
        anchor.sweetAngle,
        anchor.sweetArcWidth,
        SWEET_SPOT_FORGIVENESS_RAD
      );
      const speedMult = this.activeMission
        ? this.activeMission.speedMultiplier
        : this.mode === 'daily'
          ? this.dailyConfig.speedMultiplier
          : this.mode === 'blitz'
            ? 1.12
            : 1;
      const livePace = this.isTutorial
        ? { mapSpeedMultiplier: 1, gravityScale: 1 }
        : computeAltitudePace(this.getLiveAltitude());
      const warpMult = anchor.type === 'warp' ? WARP_SPEED_MULTIPLIER : 1;
      const launchSpeed = Math.min(
        MAX_ORB_SPEED,
        BASE_LAUNCH_SPEED *
          speedMult *
          livePace.mapSpeedMultiplier *
          warpMult *
          this.pilotBonuses.launchSpeedMultiplier *
          (inSweet ? PERFECT_SPEED_MULTIPLIER : 1.0)
      );
      const vel = computeTangentLaunchVelocity(this.orbitAngle, anchor.spinDir, launchSpeed);
      const dots = computeLaunchTrajectoryDots({
        x: this.orbX,
        y: this.orbY,
        vx: vel.vx,
        vy: vel.vy,
        gravity: 390 * livePace.gravityScale,
        steps: inSweet ? 8 : 5,
        stepDt: 0.044,
      });

      const guideColor = inSweet
        ? anchor.type === 'warp'
          ? pal.anchorWarp
          : pal.sweetSpot
        : pal.ink;

      ctx.save();
      let prevPt = this.threeRenderer.projectWorldToScreen(this.orbX, this.orbY);
      let tipPt = prevPt;
      for (let i = 0; i < dots.length; i++) {
        const pt = this.threeRenderer.projectWorldToScreen(dots[i].x, dots[i].y);
        const fade = 1 - i / (dots.length + 1);
        const radius = (inSweet ? 3.8 : 2.5) * (0.45 + fade * 0.55);

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = guideColor;
        ctx.globalAlpha = (inSweet ? 0.92 : 0.42) * fade;
        ctx.fill();

        if (inSweet && i === 0) {
          ctx.beginPath();
          ctx.moveTo(prevPt.x, prevPt.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.strokeStyle = guideColor;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
        prevPt = pt;
        if (i === Math.min(2, dots.length - 1)) {
          tipPt = pt;
        }
      }

      // Crisp directional chevron near launch tip
      const originScreen = this.threeRenderer.projectWorldToScreen(this.orbX, this.orbY);
      const screenAngle = Math.atan2(tipPt.y - originScreen.y, tipPt.x - originScreen.x);
      const headLen = inSweet ? 9 : 6.5;
      ctx.strokeStyle = guideColor;
      ctx.globalAlpha = inSweet ? 0.95 : 0.48;
      ctx.lineWidth = inSweet ? 2.6 : 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tipPt.x, tipPt.y);
      ctx.lineTo(
        tipPt.x - Math.cos(screenAngle - 0.55) * headLen,
        tipPt.y - Math.sin(screenAngle - 0.55) * headLen
      );
      ctx.moveTo(tipPt.x, tipPt.y);
      ctx.lineTo(
        tipPt.x - Math.cos(screenAngle + 0.55) * headLen,
        tipPt.y - Math.sin(screenAngle + 0.55) * headLen
      );
      ctx.stroke();
      ctx.restore();
    }

    // 1b. Animated mid-air Tether Lock-On Reticle around nearest reachable anchor
    if (this.phase === 'playing' && !this.tetheredAnchor && lockTarget && this.endPendingTimer <= 0) {
      const center = this.threeRenderer.projectWorldToScreen(lockTarget.x, lockTarget.y);
      const edge = this.threeRenderer.projectWorldToScreen(lockTarget.x + lockTarget.radius + 14, lockTarget.y);
      const ringR = Math.max(22, Math.min(44, Math.hypot(edge.x - center.x, edge.y - center.y)));
      const pulse = 1 + Math.sin(this.elapsedTime * 11) * 0.07;
      const r = ringR * pulse;
      const rot = this.elapsedTime * 1.8;
      const lockColor = lockTarget.type === 'warp' ? pal.anchorWarp : pal.prismGate;

      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(rot);
      ctx.strokeStyle = lockColor;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.88;
      for (let q = 0; q < 4; q++) {
        const a = (q * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, a + 0.24, a + Math.PI / 2 - 0.24);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 1c. Rising Abyss Peripheral Danger Glow when dropping near the floor
    if (
      this.phase === 'playing' &&
      this.hasLaunchedOnce &&
      !this.tetheredAnchor &&
      this.endPendingTimer <= 0
    ) {
      const distToAbyss = this.abyssY - this.orbY;
      if (distToAbyss < 170) {
        const danger = Math.max(0, Math.min(1, 1 - distToAbyss / 170));
        const pulse = 0.72 + Math.sin(this.elapsedTime * 16) * 0.28;
        const grad = ctx.createLinearGradient(0, h - 130, 0, h);
        grad.addColorStop(0, 'rgba(239, 68, 68, 0)');
        grad.addColorStop(1, `rgba(239, 68, 68, ${(0.34 * danger * pulse).toFixed(3)})`);
        ctx.save();
        ctx.fillStyle = grad;
        ctx.fillRect(0, h - 130, w, 130);
        ctx.restore();
      }
    }

    // 2. Personal Best Altitude Ribbon Tag
    if (this.phase === 'playing' && this.bestAltitudeBeforeRun > 25) {
      const bestWorldY = -this.bestAltitudeBeforeRun * 10;
      if (Math.abs(bestWorldY - this.cameraY) < 420) {
        const pt = this.threeRenderer.projectWorldToScreen(WORLD_HALF_WIDTH - 40, bestWorldY);
        if (pt.y > 48 && pt.y < h - 48) {
          ctx.save();
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = pal.sweetSpot;
          ctx.fillText(`BEST ${this.bestAltitudeBeforeRun}m`, Math.min(w - 16, pt.x), pt.y - 6);
          ctx.restore();
        }
      }
    }

    // 3. Vibrant Kinetic Floating Combo Text Effects (elastic pop, gradient fill, crisp stroke & glow)
    for (let i = 0; i < MAX_POPUPS; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      const progress = pop.life / pop.maxLife;
      const alpha =
        progress < 0.14
          ? progress / 0.14
          : progress > 0.72
            ? Math.max(0, 1 - (progress - 0.72) / 0.28)
            : 1;

      // Elastic overshoot pop-in (0.55 -> 1.28 -> 1.0)
      let elasticScale = 1;
      if (progress < 0.12) {
        const u = progress / 0.12;
        elasticScale = 0.55 + u * 0.73;
      } else if (progress < 0.28) {
        const u = (progress - 0.12) / 0.16;
        elasticScale = 1.28 - u * 0.28;
      } else if (pop.isComboCallout) {
        elasticScale = 1 + Math.sin(progress * Math.PI * 2) * 0.035;
      }

      const screen = this.threeRenderer.projectWorldToScreen(pop.x, pop.y);
      const clampedX = Math.max(104, Math.min(w - 104, screen.x));
      const clampedY = Math.max(82, Math.min(h - 72, screen.y));
      const totalScale = pop.scale * elasticScale;
      const strokeCol = this.skin.isDark ? 'rgba(6, 9, 18, 0.94)' : 'rgba(255, 255, 255, 0.96)';

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(clampedX, clampedY);
      if (pop.tiltRad !== 0) {
        ctx.rotate(pop.tiltRad * (1 - progress * 0.4));
      }
      ctx.scale(totalScale, totalScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      // Optional top tier kicker (e.g. ON FIRE!, SOLAR FEVER!, SUPERCHARGED!, CELESTIAL MAX!)
      if (pop.kicker) {
        ctx.font = '800 9.5px "Oxanium", "DM Sans", system-ui, sans-serif';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = strokeCol;
        ctx.strokeText(pop.kicker, 0, -17);
        ctx.fillStyle = this.skin.isDark ? pop.gradientStart : pop.gradientEnd;
        ctx.fillText(pop.kicker, 0, -17);
      }

      // Main vibrant gradient combo headline (Oxanium + fast zero-blur halo stroke for iOS 60fps)
      const fontSize = pop.isComboCallout ? 24 : 16;
      ctx.font = `800 ${fontSize}px "Oxanium", "DM Sans", system-ui, sans-serif`;
      const grad = ctx.createLinearGradient(0, -fontSize * 0.65, 0, fontSize * 0.65);
      grad.addColorStop(0, pop.gradientStart);
      grad.addColorStop(1, pop.gradientEnd);

      if (pop.isComboCallout) {
        ctx.save();
        ctx.globalAlpha = alpha * (this.skin.isDark ? 0.34 : 0.22);
        ctx.lineWidth = 10.5;
        ctx.strokeStyle = pop.glowColor;
        ctx.strokeText(pop.text, 0, 0);
        ctx.restore();
      }
      ctx.lineWidth = pop.isComboCallout ? 5.2 : 3.8;
      ctx.strokeStyle = strokeCol;
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = grad;
      ctx.fillText(pop.text, 0, 0);

      // Crisp tabular points subtext
      if (pop.subtext) {
        const subY = pop.isComboCallout ? 20 : 17;
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.lineWidth = 3.6;
        ctx.strokeStyle = strokeCol;
        ctx.strokeText(pop.subtext, 0, subY);
        ctx.fillStyle = pop.isComboCallout ? (this.skin.isDark ? '#F2F8FB' : '#0F172A') : pal.ink;
        ctx.fillText(pop.subtext, 0, subY);
      }
      ctx.restore();
    }

    // 4. Tactile Solar Fever / Haptic Pulse Border Cue
    if (this.pulseBorderAlpha > 0.02 || feverActive) {
      const borderAlpha = Math.max(
        this.pulseBorderAlpha * 0.45,
        feverActive ? 0.2 + Math.sin(this.elapsedTime * 7) * 0.08 : 0
      );
      ctx.save();
      ctx.strokeStyle = pal.sweetSpot;
      ctx.globalAlpha = borderAlpha;
      ctx.lineWidth = feverActive ? 6 : 4;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.restore();
    }

    ctx.restore();
  }
}
