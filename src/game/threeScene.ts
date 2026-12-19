import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  AnchorNode,
  getHazardPhaseState,
  HazardOrb,
  ORB_RADIUS,
  PrismGate,
  ShardPickup,
  WORLD_HALF_WIDTH,
} from './rules';
import {
  computeAltitudeAtmosphere,
  computeAltitudePace,
} from './altitudeAtmosphere';
import {
  AuraParticleSample,
  evaluateOrbAuraParticle,
  MAX_ORB_AURA_GLINTS,
  MAX_ORB_AURA_SHARDS,
  OrbParticleAuraConfig,
  resolveOrbParticleAuraConfig,
} from './auraParticles';
import {
  BACKGROUND_WORLDS,
  BackgroundWorld,
  BackgroundWorldId,
  GameSkin,
  getBackgroundWorldById,
  MaterialFinish,
  OrbAuraStyle,
  OrbShape,
  TrailStyleId,
} from './skins';
import {
  detectMobileTouchDevice,
  DeviceRenderProfile,
  resolveDeviceRenderProfile,
  stepAdaptiveDpr,
} from './performanceProfile';

export const WORLD_TO_3D = 0.05; // 20 gameplay px = 1.0 Three.js unit

export type ParticleKind = 'crystal' | 'streak' | 'confetti' | 'star';

export interface RenderParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
  kind: ParticleKind;
}

export interface RenderShockRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface RenderTrailPoint {
  x: number;
  y: number;
}

export interface SceneFrameState {
  elapsedTime: number;
  dt: number;
  cameraY: number;
  shakeX: number;
  shakeY: number;
  shakeRoll: number;
  cursorParallaxX: number;
  cursorParallaxY: number;
  isTitle: boolean;
  studioOpen?: boolean;
  orbX: number;
  orbY: number;
  orbVx: number;
  orbVy: number;
  orbScaleX: number;
  orbScaleY: number;
  orbVisible: boolean;
  shieldCount: number;
  feverActive: boolean;
  hyperDash: boolean;
  invuln: boolean;
  inSweetSpot?: boolean;
  combo?: number;
  tetheredAnchor: AnchorNode | null;
  nearestReachableAnchor: AnchorNode | null;
  tetherFlex: number;
  orbitAngle: number;
  abyssY: number;
  altitude: number;
  mapSpeedMultiplier?: number;
  bestAltitude: number;
  anchors: AnchorNode[];
  shards: ShardPickup[];
  prismGates: PrismGate[];
  hazards: HazardOrb[];
  trail: RenderTrailPoint[];
  particles: RenderParticle[];
  rings: RenderShockRing[];
}

const PRISM_SPECTRUM = [
  new THREE.Color('#EC4899'),
  new THREE.Color('#8B5CF6'),
  new THREE.Color('#3B82F6'),
  new THREE.Color('#06B6D4'),
  new THREE.Color('#10B981'),
  new THREE.Color('#F59E0B'),
];

const SAKURA_COLORS = [
  new THREE.Color('#F472B6'),
  new THREE.Color('#FBCFE8'),
  new THREE.Color('#FB7185'),
];

const CONFETTI_COLORS = [
  new THREE.Color('#EF4444'),
  new THREE.Color('#2563EB'),
  new THREE.Color('#EAB308'),
  new THREE.Color('#10B981'),
];

const CASH_COLORS = [
  new THREE.Color('#22C55E'),
  new THREE.Color('#86EFAC'),
  new THREE.Color('#16A34A'),
];

const BUBBLE_COLORS = [
  new THREE.Color('#38BDF8'),
  new THREE.Color('#F472B6'),
  new THREE.Color('#E0F2FE'),
];

// Reusable scratch objects (zero per-frame GC allocations)
const _dummy = new THREE.Object3D();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _col = new THREE.Color();
const _col2 = new THREE.Color();
const _trailBaseCol = new THREE.Color();
const _trailAccentCol = new THREE.Color();
const _auraPalette: [THREE.Color, THREE.Color, THREE.Color] = [
  new THREE.Color(),
  new THREE.Color(),
  new THREE.Color(),
];
const _auraSample: AuraParticleSample = {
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

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createProceduralMicroTexture(isDark: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#707070' : '#858585';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle brushed grain lines
    for (let y = 0; y < 128; y += 2) {
      const v = 116 + Math.floor(Math.sin(y * 1.7) * 14 + Math.cos(y * 0.45) * 10);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 128, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.32, 'rgba(255,255,255,0.42)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.10)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAtmosphericBackdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#07111B') },
      uBottomColor: { value: new THREE.Color('#0F2230') },
      uAccentColor: { value: new THREE.Color('#FFCA3A') },
      uSecondaryColor: { value: new THREE.Color('#2EE6B8') },
      uTime: { value: 0 },
      uFlowTime: { value: 0 },
      uScrollY: { value: 0 },
      uIsDark: { value: 1 },
      uFever: { value: 0 },
      uStarIntensity: { value: 0 },
      uSlipstream: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform vec3 uAccentColor;
      uniform vec3 uSecondaryColor;
      uniform float uTime;
      uniform float uFlowTime;
      uniform float uScrollY;
      uniform float uIsDark;
      uniform float uFever;
      uniform float uStarIntensity;
      uniform float uSlipstream;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float y = clamp(vUv.y, 0.0, 1.0);
        vec3 base = mix(uBottomColor, uTopColor, smoothstep(0.05, 0.95, y));

        // Whisper-soft architectural light washes that glide faster as you climb higher
        float wave1 = sin(vUv.x * 3.6 + uFlowTime * 0.22 + y * 1.8 + uScrollY * 0.03) * 0.5 + 0.5;
        float wave2 = cos(vUv.x * 2.4 - uFlowTime * 0.16 + y * 3.0 - uScrollY * 0.022) * 0.5 + 0.5;
        float ribbon = smoothstep(0.28, 0.92, wave1 * 0.55 + wave2 * 0.45);

        // Soft studio spotlight framing the central orbital corridor
        vec2 centerDelta = (vUv - vec2(0.5, 0.52)) * vec2(1.3, 1.0);
        float centerDist = length(centerDelta);
        float spotlight = exp(-centerDist * centerDist * 3.4);

        float accentStrength = mix(0.06, 0.145, uIsDark) + uFever * 0.065 + uStarIntensity * 0.035;
        float secondaryStrength = mix(0.04, 0.095, uIsDark) + uStarIntensity * 0.025;

        vec3 col = base;
        col = mix(col, uAccentColor, ribbon * accentStrength * (0.42 + 0.58 * y));
        col = mix(col, uSecondaryColor, (1.0 - ribbon) * secondaryStrength * (1.0 - y * 0.45));

        // Subtle luminous center veil vs soft perimeter vignette for gallery depth
        vec3 spotTint = mix(vec3(1.0, 0.995, 0.985), uAccentColor * 0.55 + vec3(0.22), uIsDark);
        col = mix(col, spotTint, spotlight * mix(0.14, 0.08, uIsDark));

        // Upper-atmosphere vertical slipstream currents that build as climbing speed escalates
        if (uSlipstream > 0.005) {
          float colId = floor(vUv.x * 28.0);
          float colFract = fract(vUv.x * 28.0);
          float seed = hash21(vec2(colId, 7.13));
          float streakSpeed = (0.75 + seed * 0.85) * uFlowTime + uScrollY * 0.065;
          float streakY = fract(vUv.y * (1.4 + seed * 1.1) + streakSpeed);
          float streakLine = smoothstep(0.42, 0.5, colFract) * (1.0 - smoothstep(0.5, 0.58, colFract));
          float streakTail = smoothstep(0.0, 0.35, streakY) * (1.0 - smoothstep(0.35, 0.82, streakY));
          float edgeMask = smoothstep(0.16, 0.48, abs(vUv.x - 0.5));
          float streakAlpha = streakLine * streakTail * edgeMask * uSlipstream * mix(0.16, 0.24, uIsDark);
          vec3 streakCol = mix(vec3(1.0), uAccentColor * 0.65 + vec3(0.35), 0.5);
          col = mix(col, streakCol, streakAlpha);
        }

        // High-altitude celestial starlight shimmer emerging past Stratosphere
        if (uStarIntensity > 0.005) {
          vec2 starGrid = vec2(vUv.x * 24.0, vUv.y * 15.0 + uScrollY * 0.045);
          vec2 cell = floor(starGrid);
          vec2 f = fract(starGrid) - 0.5;
          float rnd = hash21(cell);
          if (rnd > 0.78) {
            vec2 jitter = (vec2(hash21(cell + 19.3), hash21(cell + 47.1)) - 0.5) * 0.6;
            float d = length(f - jitter);
            float twinkle = 0.62 + 0.38 * sin(uTime * (1.8 + rnd * 2.6) + rnd * 18.0);
            float starDot = smoothstep(0.085, 0.012, d) * twinkle * smoothstep(0.12, 0.88, y);
            vec3 starColor = mix(vec3(1.0, 0.99, 0.96), uAccentColor * 0.4 + vec3(0.6), 0.35);
            float starAlpha = starDot * uStarIntensity * mix(0.42, 0.82, uIsDark);
            col = mix(col, starColor, starAlpha);
          }
        }

        float vignette = smoothstep(0.48, 1.12, centerDist);
        col *= mix(1.0, mix(0.94, 0.78, uIsDark), vignette);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createBeachballTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const colors = ['#F43F5E', '#FFFBEB', '#06B6D4', '#FFFBEB', '#F59E0B', '#FFFBEB'];
    const stripeW = c.width / colors.length;
    colors.forEach((hex, idx) => {
      ctx.fillStyle = hex;
      ctx.fillRect(idx * stripeW, 0, Math.ceil(stripeW) + 1, c.height);
    });
    // Crisp white polar buttons
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, 16);
    ctx.fillRect(0, c.height - 16, c.width, 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVoxelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Rich mineral terracotta base with subtle clean pixel facets
    ctx.fillStyle = '#8C5E3C';
    ctx.fillRect(0, 0, 64, 64);
    const earth = ['#7A4F30', '#9D6D47', '#6E4528'];
    for (let y = 16; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        ctx.fillStyle = earth[((x * 3 + y * 5) / 8) % earth.length | 0];
        ctx.fillRect(x, y, 8, 8);
      }
    }
    // Crisp emerald grass cap with stepped edge
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(0, 0, 64, 18);
    ctx.fillStyle = '#16A34A';
    for (let x = 0; x < 64; x += 8) {
      const h = (x / 8) % 2 === 0 ? 8 : 4;
      ctx.fillRect(x, 16, 8, h);
    }
    ctx.fillStyle = '#4ADE80';
    for (let x = 0; x < 64; x += 16) {
      ctx.fillRect(x, 0, 8, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function createDiscoMosaicTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, c.width, c.height);
    const tones = ['#F8FAFC', '#E2E8F0', '#CBD5E1', '#F1F5F9', '#94A3B8'];
    for (let y = 0; y < c.height; y += 16) {
      for (let x = 0; x < c.width; x += 16) {
        ctx.fillStyle = tones[((x * 7 + y * 13) >> 4) % tones.length];
        ctx.fillRect(x + 1, y + 1, 14, 14);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFresnelRimMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 0.58 },
      uPower: { value: 3.2 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - max(0.0, dot(n, v)), uPower);
        float alpha = clamp(fresnel * uIntensity, 0.0, 0.88);
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

function createAuraGlintShaderMaterial(pixelRatio: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uPixelRatio: { value: pixelRatio },
      uIsDark: { value: 0.0 },
      uShape: { value: 1.0 },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aOpacity;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vOpacity;
      void main() {
        vColor = aColor;
        vOpacity = aOpacity;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float distScale = 275.0 / max(6.0, -mvPosition.z);
        gl_PointSize = clamp(aSize * uPixelRatio * distScale, 0.0, 42.0);
      }
    `,
    fragmentShader: `
      uniform float uIsDark;
      uniform float uShape;
      varying vec3 vColor;
      varying float vOpacity;
      void main() {
        if (vOpacity <= 0.01) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float mask = 0.0;
        float core = 0.0;

        if (uShape < 0.5) {
          // 0: Pearlescent hollow micro-bubble with specular highlight dot
          float rim = smoothstep(0.98, 0.72, r) * smoothstep(0.46, 0.76, r);
          float fill = smoothstep(0.92, 0.0, r) * 0.24;
          float spec = exp(-dot(p - vec2(-0.3, -0.3), p - vec2(-0.3, -0.3)) * 18.0);
          mask = clamp(rim * 0.9 + fill + spec * 0.85, 0.0, 1.0);
          core = spec;
        } else if (uShape < 1.5) {
          // 1: Crisp 4-point horological jewelry star glint
          vec2 ap = abs(p);
          float crossRay = exp(-ap.x * 11.5) * exp(-ap.y * 2.2) + exp(-ap.y * 11.5) * exp(-ap.x * 2.2);
          float diag = exp(-(ap.x + ap.y) * 5.2);
          float centerDot = exp(-r * r * 14.0);
          mask = clamp((crossRay * 0.75 + diag * 0.45 + centerDot * 0.9) * smoothstep(1.0, 0.65, r), 0.0, 1.0);
          core = centerDot;
        } else {
          // 2: Sharp faceted diamond / ember spark
          float manhattan = abs(p.x) + abs(p.y);
          float facet = smoothstep(0.96, 0.34, manhattan);
          float halo = exp(-r * r * 4.8) * 0.42;
          float centerDot = exp(-manhattan * 5.5);
          mask = clamp(facet * 0.88 + halo, 0.0, 1.0);
          core = centerDot;
        }

        // Adapt jewel contrast: deeper saturated edges on light alabaster, radiant highlight on dark worlds
        vec3 baseCol = mix(vColor * 0.84, vColor * 1.15, uIsDark);
        vec3 finalCol = mix(baseCol, vec3(1.0, 0.99, 0.96), core * mix(0.62, 0.88, uIsDark));
        float alpha = clamp(mask * vOpacity * mix(0.86, 0.98, uIsDark), 0.0, 1.0);
        if (alpha <= 0.015) discard;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
}

function createExtrudedOrbShapeGeometry(shapeType: OrbShape, radius: number): THREE.BufferGeometry {
  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: radius * 0.62,
    bevelEnabled: true,
    bevelThickness: radius * 0.24,
    bevelSize: radius * 0.16,
    bevelSegments: 3,
    curveSegments: 16,
  };

  if (shapeType === 'circle') {
    return new THREE.IcosahedronGeometry(radius, 3);
  }
  if (shapeType === 'diamond') {
    return new THREE.OctahedronGeometry(radius * 1.12, 0);
  }
  if (shapeType === 'ring') {
    return new THREE.TorusGeometry(radius * 0.78, radius * 0.34, 16, 32);
  }
  if (shapeType === 'prism') {
    const s = new THREE.Shape();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + Math.PI / 2;
      const x = Math.cos(a) * radius * 1.12;
      const y = Math.sin(a) * radius * 1.12;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'hexagon') {
    const s = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const x = Math.cos(a) * radius * 1.05;
      const y = Math.sin(a) * radius * 1.05;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'star' || shapeType === 'nova') {
    const spikes = shapeType === 'nova' ? 8 : 5;
    const innerR = shapeType === 'nova' ? radius * 0.48 : radius * 0.52;
    const outerR = radius * 1.18;
    const s = new THREE.Shape();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / spikes + Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'shuriken') {
    const s = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? radius * 1.2 : radius * 0.42;
      const a = (i * Math.PI) / 4 + (i % 2 === 0 ? 0.24 : 0);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'origami') {
    const s = new THREE.Shape();
    s.moveTo(0, radius * 1.25);
    s.lineTo(radius * 0.95, -radius * 0.22);
    s.lineTo(0, -radius * 1.12);
    s.lineTo(-radius * 0.95, -radius * 0.22);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'ducky') {
    // Sculpted iconic rubber ducky silhouette (body + head + pointed beak + tail)
    const s = new THREE.Shape();
    s.moveTo(-radius * 1.05, -radius * 0.12);
    s.quadraticCurveTo(-radius * 1.15, -radius * 0.88, 0, -radius * 0.92);
    s.quadraticCurveTo(radius * 0.98, -radius * 0.9, radius * 0.85, -radius * 0.12);
    s.quadraticCurveTo(radius * 0.72, radius * 0.18, radius * 0.78, radius * 0.34);
    s.lineTo(radius * 1.26, radius * 0.44); // Beak tip
    s.lineTo(radius * 0.74, radius * 0.62);
    s.quadraticCurveTo(radius * 0.56, radius * 1.14, 0.08 * radius, radius * 1.08);
    s.quadraticCurveTo(-radius * 0.44, radius * 1.02, -radius * 0.36, radius * 0.32);
    s.quadraticCurveTo(-radius * 0.68, radius * 0.14, -radius * 1.12, radius * 0.36); // Tail tip
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'donut') {
    // Extra-chunky frosted pastry torus
    return new THREE.TorusGeometry(radius * 0.72, radius * 0.45, 18, 32);
  }
  if (shapeType === 'toiletRoll') {
    // Luxury quilted roll cylinder
    const g = new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, radius * 1.44, 24);
    g.rotateZ(0.22);
    return g;
  }
  if (shapeType === 'visor') {
    // Iconic bean-astronaut silhouette with tiny backpack & leg notch
    const s = new THREE.Shape();
    s.moveTo(-radius * 0.68, -radius * 0.96);
    s.lineTo(-radius * 0.18, -radius * 0.96);
    s.lineTo(-radius * 0.18, -radius * 0.54);
    s.lineTo(radius * 0.18, -radius * 0.54);
    s.lineTo(radius * 0.18, -radius * 0.96);
    s.lineTo(radius * 0.68, -radius * 0.96);
    s.lineTo(radius * 0.72, radius * 0.44);
    s.quadraticCurveTo(radius * 0.7, radius * 1.12, 0, radius * 1.12);
    s.quadraticCurveTo(-radius * 0.7, radius * 1.12, -radius * 0.72, radius * 0.44);
    s.lineTo(-radius * 1.02, radius * 0.32); // Backpack bump
    s.lineTo(-radius * 1.02, -radius * 0.42);
    s.lineTo(-radius * 0.7, -radius * 0.46);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'rocket') {
    // Sleek meme stonks rocket with twin side fins
    const s = new THREE.Shape();
    s.moveTo(0, radius * 1.32);
    s.quadraticCurveTo(radius * 0.62, radius * 0.62, radius * 0.56, -radius * 0.35);
    s.lineTo(radius * 1.06, -radius * 0.95);
    s.lineTo(radius * 0.42, -radius * 0.72);
    s.lineTo(radius * 0.3, -radius * 1.05);
    s.lineTo(-radius * 0.3, -radius * 1.05);
    s.lineTo(-radius * 0.42, -radius * 0.72);
    s.lineTo(-radius * 1.06, -radius * 0.95);
    s.lineTo(-radius * 0.56, -radius * 0.35);
    s.quadraticCurveTo(-radius * 0.62, radius * 0.62, 0, radius * 1.32);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'coin') {
    // Heavy minted 24k meme coin medallion
    const g = new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, radius * 0.34, 28);
    g.rotateX(Math.PI / 2);
    return g;
  }
  if (shapeType === 'voxel') {
    // Crisp Minecraft-inspired 3D voxel block tilted slightly for depth
    const g = new THREE.BoxGeometry(radius * 1.62, radius * 1.62, radius * 1.62);
    g.rotateX(0.32);
    g.rotateY(0.42);
    return g;
  }
  if (shapeType === 'ornament') {
    // Classic holiday bauble sphere (top crown cap rendered as accent ring)
    return new THREE.SphereGeometry(radius * 0.96, 24, 20);
  }
  if (shapeType === 'snowflake') {
    // Six-pointed alpine snowflake crystal star
    const s = new THREE.Shape();
    const spikes = 6;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? radius * 1.18 : radius * 0.44;
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'beachball') {
    // Glossy summer beach ball sphere
    return new THREE.SphereGeometry(radius * 1.02, 24, 18);
  }
  if (shapeType === 'neural') {
    // Sleek futuristic AI icosahedral prism core
    return new THREE.IcosahedronGeometry(radius * 1.06, 0);
  }
  if (shapeType === 'saturn') {
    // Sculpted cosmic planet sphere (paired with tilted satellite halo)
    return new THREE.SphereGeometry(radius * 0.95, 24, 20);
  }
  if (shapeType === 'ufo') {
    // Sleek flying saucer profile (dome + wide rim disk)
    const s = new THREE.Shape();
    s.moveTo(-radius * 1.24, -radius * 0.08);
    s.quadraticCurveTo(-radius * 0.72, -radius * 0.48, 0, -radius * 0.48);
    s.quadraticCurveTo(radius * 0.72, -radius * 0.48, radius * 1.24, -radius * 0.08);
    s.quadraticCurveTo(radius * 0.84, radius * 0.22, radius * 0.54, radius * 0.28);
    s.quadraticCurveTo(radius * 0.36, radius * 0.86, 0, radius * 0.86);
    s.quadraticCurveTo(-radius * 0.36, radius * 0.86, -radius * 0.54, radius * 0.28);
    s.quadraticCurveTo(-radius * 0.84, radius * 0.22, -radius * 1.24, -radius * 0.08);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
    g.center();
    return g;
  }
  if (shapeType === 'boba') {
    // Tapered bubble-tea cup cylinder
    const g = new THREE.CylinderGeometry(radius * 0.88, radius * 0.64, radius * 1.48, 22);
    g.rotateZ(-0.12);
    return g;
  }
  if (shapeType === 'disco') {
    // Faceted low-poly mirrored disco ball
    return new THREE.IcosahedronGeometry(radius * 1.04, 1);
  }
  // Crescent
  const s = new THREE.Shape();
  s.absarc(0, 0, radius * 1.05, Math.PI * 0.22, Math.PI * 1.78, false);
  s.absarc(radius * 0.36, 0, radius * 0.74, Math.PI * 1.66, Math.PI * 0.34, true);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, extrudeSettings);
  g.center();
  return g;
}

function getFinishPbrParams(finish: MaterialFinish): {
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  iridescence: number;
} {
  switch (finish) {
    case 'porcelain':
      return { metalness: 0.08, roughness: 0.22, clearcoat: 0.95, clearcoatRoughness: 0.12, iridescence: 0 };
    case 'brushedMetal':
      return { metalness: 0.92, roughness: 0.24, clearcoat: 0.35, clearcoatRoughness: 0.2, iridescence: 0 };
    case 'anodized':
      return { metalness: 0.72, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.18, iridescence: 0 };
    case 'crystal':
      return { metalness: 0.12, roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05, iridescence: 0.45 };
    case 'obsidianGold':
      return { metalness: 0.88, roughness: 0.16, clearcoat: 0.85, clearcoatRoughness: 0.1, iridescence: 0 };
    case 'iridescent':
      return { metalness: 0.45, roughness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.08, iridescence: 1.0 };
    case 'velvetMatte':
      return { metalness: 0.05, roughness: 0.68, clearcoat: 0.08, clearcoatRoughness: 0.5, iridescence: 0 };
  }
}

interface AnchorMeshSlot {
  group: THREE.Group;
  casing: THREE.Mesh;
  core: THREE.Mesh;
  collar: THREE.Mesh;
  orbitTrack: THREE.Mesh;
  sweetArc: THREE.Mesh;
  fuseRing: THREE.Mesh;
  driftRail: THREE.Mesh;
  wings: THREE.Mesh;
  sweetArcWidthCached: number;
}

interface ShardMeshSlot {
  group: THREE.Group;
  shardGroup: THREE.Group;
  shardGem: THREE.Mesh;
  shardHalo: THREE.Mesh;
  shardGlow: THREE.Mesh;
  shieldGroup: THREE.Group;
  shieldCrest: THREE.Mesh;
  shieldRing: THREE.Mesh;
  crownGroup: THREE.Group;
  crownDiadem: THREE.Group;
  crownHalo: THREE.Mesh;
}

interface GateMeshSlot {
  group: THREE.Group;
  leftPylon: THREE.Group;
  rightPylon: THREE.Group;
  beam: THREE.Mesh;
  chevron: THREE.Mesh;
}

interface HazardMeshSlot {
  group: THREE.Group;
  core: THREE.Mesh;
  collar: THREE.Mesh;
  spikesGroup: THREE.Group;
  warningRing: THREE.Mesh;
}

interface WorldPropMeta {
  x: number;
  baseY: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinSpeed: number;
  driftPhase: number;
}

const ANCHOR_POOL_SIZE = 18;
const SHARD_POOL_SIZE = 28;
const GATE_POOL_SIZE = 10;
const HAZARD_POOL_SIZE = 12;
const TRAIL_POOL_SIZE = 32;
const PARTICLE_POOL_SIZE = 260;
const RING_POOL_SIZE = 34;
const CORRIDOR_RING_COUNT = 7;
const BG_PROP_COUNT = 20;
const BG_SECONDARY_COUNT = 10;
const BG_MOTE_COUNT = 34;
const BG_SPAN_Y = 78;

export class OrbitaThreeRenderer {
  public readonly isSoftwareGl: boolean;
  public readonly renderProfile: DeviceRenderProfile;
  private renderer: THREE.WebGLRenderer;
  private currentWebGlDpr = 1;
  private perfFrameAccumMs = 0;
  private perfFrameCount = 0;
  private lastCorridorBaseIndex = Number.NaN;
  private sweetArcGeoCache = new Map<number, THREE.TorusGeometry>();
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private glowTex: THREE.CanvasTexture;
  private bumpTex: THREE.CanvasTexture;
  private backdropMesh: THREE.Mesh;
  private backdropMat: THREE.ShaderMaterial;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private orbLight: THREE.PointLight;
  private softboxTop: THREE.RectAreaLight | null = null;
  private softboxSide: THREE.RectAreaLight | null = null;

  private skin: GameSkin;
  private trailStyle: TrailStyleId = 'ribbon';
  private world: BackgroundWorld = BACKGROUND_WORLDS[0];

  // Shared materials
  private orbBodyMat: THREE.MeshPhysicalMaterial;
  private orbTrimMat: THREE.MeshStandardMaterial;
  private orbCoreMat: THREE.MeshStandardMaterial;
  private shieldDomeMat: THREE.MeshPhysicalMaterial;
  private feverHaloMat: THREE.MeshStandardMaterial;
  private tetherMat: THREE.MeshStandardMaterial;
  private previewTetherMat: THREE.MeshBasicMaterial;
  private railMat: THREE.MeshStandardMaterial;
  private bestLineMat: THREE.MeshStandardMaterial;
  private abyssMat: THREE.MeshBasicMaterial;
  private sweetMat: THREE.MeshStandardMaterial;
  private trackMat: THREE.MeshBasicMaterial;
  private anchorBodyMat: THREE.MeshStandardMaterial;
  private anchorCollarMat: THREE.MeshStandardMaterial;
  private anchorClassicMat: THREE.MeshStandardMaterial;
  private anchorPulseMat: THREE.MeshStandardMaterial;
  private anchorDrifterMat: THREE.MeshStandardMaterial;
  private anchorWarpMat: THREE.MeshStandardMaterial;
  private anchorStartMat: THREE.MeshStandardMaterial;
  private shardMat: THREE.MeshPhysicalMaterial;
  private shardHaloMat: THREE.MeshStandardMaterial;
  private shardGlowMat: THREE.MeshBasicMaterial;
  private shieldPickupMat: THREE.MeshPhysicalMaterial;
  private shieldInlayMat: THREE.MeshStandardMaterial;
  private crownMat: THREE.MeshPhysicalMaterial;
  private crownGemMat: THREE.MeshPhysicalMaterial;
  private gatePylonMat: THREE.MeshPhysicalMaterial;
  private gateBeamMat: THREE.MeshBasicMaterial;
  private hazardCoreMat: THREE.MeshStandardMaterial;
  private hazardSpikeMat: THREE.MeshStandardMaterial;
  private hazardWarnMat: THREE.MeshBasicMaterial;
  private bgPropMat: THREE.MeshStandardMaterial;
  private bgMoteMat: THREE.MeshBasicMaterial;

  // Cached procedural textures for sculpted orbs
  private beachballTex: THREE.CanvasTexture | null = null;
  private voxelTex: THREE.CanvasTexture | null = null;
  private discoTex: THREE.CanvasTexture | null = null;

  // Hero orb composite group
  private heroGroup: THREE.Group;
  private heroBodyGroup: THREE.Group;
  private heroFresnelMesh: THREE.Mesh;
  private heroFresnelMat: THREE.ShaderMaterial;
  private heroGlowDisc: THREE.Mesh;
  private heroGlowMat: THREE.MeshBasicMaterial;
  private heroGimbalOuter: THREE.Mesh;
  private heroShieldDome: THREE.Mesh;
  private heroFeverGroup: THREE.Group;
  private heroAuraGroup: THREE.Group;
  private auraSatellitesGroup: THREE.Group;
  private auraCrownRingGroup: THREE.Group;
  private auraPrismHaloGroup: THREE.Group;
  private auraSolarCoronaGroup: THREE.Group;
  private auraBubblesGroup: THREE.Group;
  private auraSprinklesGroup: THREE.Group;
  private auraDiamondHandsGroup: THREE.Group;
  private auraAlertPingGroup: THREE.Group;
  private currentOrbShape: OrbShape | null = null;

  // Bespoke 3D particle aura pools for high-tier collectible orbs (zero-GC)
  private orbAuraConfig: OrbParticleAuraConfig;
  private heroAuraShardMat: THREE.MeshStandardMaterial;
  private heroAuraShardMesh: THREE.InstancedMesh;
  private heroAuraGlintGeo: THREE.BufferGeometry;
  private heroAuraGlintMat: THREE.ShaderMaterial;
  private heroAuraGlintPoints: THREE.Points;
  private heroAuraGlintPos: Float32Array;
  private heroAuraGlintCol: Float32Array;
  private heroAuraGlintSize: Float32Array;
  private heroAuraGlintOpacity: Float32Array;

  // Sculpted 3D Title Astrolabe Stage
  private titleStageGroup: THREE.Group;
  private titleRingOuter: THREE.Mesh;
  private titleRingInner: THREE.Mesh;
  private titleRingHalo: THREE.Mesh;
  private titleStageMat: THREE.MeshStandardMaterial;
  private titleStageAccentMat: THREE.MeshStandardMaterial;
  private titleStageGlowDisc: THREE.Mesh;
  private titleStageGlowMat: THREE.MeshBasicMaterial;
  private smoothTitleStageScale = 1;

  // Dynamic tether & corridor elements
  private tetherMesh: THREE.Mesh;
  private tetherSheathMesh: THREE.Mesh;
  private tetherSheathMat: THREE.MeshBasicMaterial;
  private tetherClampRing: THREE.Mesh;
  private previewTetherMesh: THREE.Mesh;
  private leftRail: THREE.Mesh;
  private rightRail: THREE.Mesh;
  private corridorRings: THREE.InstancedMesh;
  private corridorRingMat: THREE.MeshStandardMaterial;
  private bestAltitudeRibbon: THREE.Mesh;
  private abyssPlane: THREE.Mesh;

  // Entity pools
  private anchorSlots: AnchorMeshSlot[] = [];
  private shardSlots: ShardMeshSlot[] = [];
  private gateSlots: GateMeshSlot[] = [];
  private hazardSlots: HazardMeshSlot[] = [];

  // Instanced VFX pools (zero-GC)
  private trailMesh: THREE.InstancedMesh;
  private trailRingMesh: THREE.InstancedMesh;
  private particleMesh: THREE.InstancedMesh;
  private shockRingMesh: THREE.InstancedMesh;

  // 3D Parallax Background World
  private bgGroup: THREE.Group;
  private bgPrimaryInstances: THREE.InstancedMesh | null = null;
  private bgSecondaryInstances: THREE.InstancedMesh | null = null;
  private bgMotes: THREE.InstancedMesh;
  private bgPrimaryMeta: WorldPropMeta[] = [];
  private bgSecondaryMeta: WorldPropMeta[] = [];
  private bgMoteMeta: WorldPropMeta[] = [];

  // Smooth camera & dynamic altitude atmosphere state
  private smoothCamY = 0;
  private prevSmoothCamY = 0;
  private smoothCamX = 0;
  private smoothFov = 46;
  private smoothStudioShiftX = 0;
  private smoothStudioShiftY = 0;
  private smoothStudioZoom = 0;
  private smoothFeverMix = 0;
  private smoothAltitude = 0;
  private lastAppliedAltitude = -1;
  private bgFlowAccum = 0;
  private bgScrollAccum = 0;
  private bgRushOffset = 0;
  private bgMoteOffset = 0;
  private bgBaseColorScratch = new THREE.Color();
  private viewWidth = 1280;
  private viewHeight = 800;
  private contextLost = false;

  constructor(canvas: HTMLCanvasElement, initialSkin: GameSkin, initialWorldId: BackgroundWorldId) {
    this.skin = initialSkin;
    this.world = getBackgroundWorldById(initialWorldId);
    this.currentOrbShape = null;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderProfile = resolveDeviceRenderProfile({
      isSoftwareGl: this.isSoftwareGl,
      isMobileTouch: detectMobileTouchDevice(),
      devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    });
    this.currentWebGlDpr = this.renderProfile.initialWebGlDpr;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.currentWebGlDpr);
    this.renderer.shadowMap.enabled = this.renderProfile.enableShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.scene = new THREE.Scene();

    // Mandatory studio environment reflection map via RoomEnvironment on EVERY device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 160);
    this.camera.position.set(0, 0, 34);

    // 3-Point Warm/Cool Studio Lighting Rig + Dynamic Orb Point Light
    this.hemiLight = new THREE.HemisphereLight('#F8FAFC', '#CBD5E1', 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF7EA', 1.6);
    this.keyLight.position.set(14, 18, 24);
    if (this.renderProfile.enableShadows) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 1024;
      this.keyLight.shadow.mapSize.height = 1024;
      this.keyLight.shadow.camera.near = 4;
      this.keyLight.shadow.camera.far = 70;
      const d = 18;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight('#BAE6FD', 0.85);
    this.rimLight.position.set(-14, -8, -14);
    this.scene.add(this.rimLight);

    this.orbLight = new THREE.PointLight('#FF5E3A', 2.4, 15, 2);
    this.scene.add(this.orbLight);

    // Studio Softbox Area Lights on desktop GPU devices for elongated specular reflections
    if (this.renderProfile.enableRectAreaLights) {
      RectAreaLightUniformsLib.init();
      this.softboxTop = new THREE.RectAreaLight('#FFFBF2', 2.4, 16, 6);
      this.softboxTop.position.set(0, 14, 14);
      this.softboxTop.lookAt(0, 0, 0);
      this.scene.add(this.softboxTop);

      this.softboxSide = new THREE.RectAreaLight('#DBEAFE', 1.6, 8, 18);
      this.softboxSide.position.set(-16, 2, 10);
      this.softboxSide.lookAt(0, 0, 0);
      this.scene.add(this.softboxSide);
    }

    this.bumpTex = createProceduralMicroTexture(initialSkin.isDark);
    this.bumpTex.anisotropy = Math.min(
      this.renderProfile.maxAnisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.glowTex = createRadialGlowTexture();

    // Animated GLSL Atmospheric Backdrop Plane
    this.backdropMat = createAtmosphericBackdropMaterial();
    this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.backdropMat);
    this.backdropMesh.renderOrder = -100;
    this.backdropMesh.frustumCulled = false;
    this.scene.add(this.backdropMesh);

    // Shared PBR Materials
    const finish = getFinishPbrParams(initialSkin.materialFinish);
    this.orbBodyMat = new THREE.MeshPhysicalMaterial({
      color: initialSkin.palette.orbCore,
      metalness: finish.metalness,
      roughness: finish.roughness,
      clearcoat: finish.clearcoat,
      clearcoatRoughness: finish.clearcoatRoughness,
      iridescence: finish.iridescence,
      bumpMap: this.bumpTex,
      bumpScale: 0.012,
      emissive: new THREE.Color(initialSkin.palette.orbCore),
      emissiveIntensity: 0.16,
    });
    this.orbTrimMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.orbRing,
      metalness: 0.85,
      roughness: 0.22,
    });
    this.orbCoreMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: new THREE.Color('#FFFFFF'),
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.1,
    });
    this.shieldDomeMat = new THREE.MeshPhysicalMaterial({
      color: initialSkin.palette.prismGate,
      metalness: 0.1,
      roughness: 0.12,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      emissive: new THREE.Color(initialSkin.palette.prismGate),
      emissiveIntensity: 0.4,
    });
    this.feverHaloMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.sweetSpot,
      emissive: new THREE.Color(initialSkin.palette.sweetSpot),
      emissiveIntensity: 0.9,
      metalness: 0.8,
      roughness: 0.15,
    });
    this.tetherMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.tether,
      emissive: new THREE.Color(initialSkin.palette.sweetSpot),
      emissiveIntensity: 0.25,
      metalness: 0.65,
      roughness: 0.25,
    });
    this.previewTetherMat = new THREE.MeshBasicMaterial({
      color: initialSkin.palette.sweetSpot,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.railMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.ink,
      metalness: 0.5,
      roughness: 0.45,
      transparent: true,
      opacity: 0.18,
    });
    this.bestLineMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.sweetSpot,
      emissive: new THREE.Color(initialSkin.palette.sweetSpot),
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.abyssMat = new THREE.MeshBasicMaterial({
      color: initialSkin.palette.orbCore,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sweetMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.sweetSpot,
      emissive: new THREE.Color(initialSkin.palette.sweetSpot),
      emissiveIntensity: 0.62,
      metalness: 0.55,
      roughness: 0.18,
    });
    this.trackMat = new THREE.MeshBasicMaterial({
      color: initialSkin.palette.ink,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    this.anchorBodyMat = new THREE.MeshStandardMaterial({
      color: this.world.theme.surface,
      metalness: 0.42,
      roughness: 0.34,
      bumpMap: this.bumpTex,
      bumpScale: 0.008,
    });
    this.anchorCollarMat = new THREE.MeshStandardMaterial({
      color: '#C8B89D',
      metalness: 0.88,
      roughness: 0.22,
    });
    this.anchorClassicMat = new THREE.MeshStandardMaterial({
      color: '#0F766E',
      metalness: 0.48,
      roughness: 0.22,
      flatShading: true,
      emissive: new THREE.Color('#0F766E'),
      emissiveIntensity: 0.2,
    });
    this.anchorPulseMat = new THREE.MeshStandardMaterial({
      color: '#D97706',
      metalness: 0.58,
      roughness: 0.2,
      flatShading: true,
      emissive: new THREE.Color('#D97706'),
      emissiveIntensity: 0.24,
    });
    this.anchorDrifterMat = new THREE.MeshStandardMaterial({
      color: '#0284C7',
      metalness: 0.55,
      roughness: 0.24,
      flatShading: true,
      emissive: new THREE.Color('#0284C7'),
      emissiveIntensity: 0.22,
    });
    this.anchorWarpMat = new THREE.MeshStandardMaterial({
      color: '#7C3AED',
      metalness: 0.65,
      roughness: 0.16,
      flatShading: true,
      emissive: new THREE.Color('#7C3AED'),
      emissiveIntensity: 0.36,
    });
    this.anchorStartMat = new THREE.MeshStandardMaterial({
      color: '#1C1917',
      metalness: 0.68,
      roughness: 0.26,
      flatShading: true,
    });
    this.shardMat = new THREE.MeshPhysicalMaterial({
      color: '#F59E0B',
      metalness: 0.68,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      flatShading: true,
      emissive: new THREE.Color('#D97706'),
      emissiveIntensity: 0.28,
    });
    this.shardHaloMat = new THREE.MeshStandardMaterial({
      color: '#FDE68A',
      metalness: 0.9,
      roughness: 0.18,
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 0.22,
    });
    this.shardGlowMat = new THREE.MeshBasicMaterial({
      color: '#F59E0B',
      map: this.glowTex,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.shieldPickupMat = new THREE.MeshPhysicalMaterial({
      color: '#0EA5E9',
      metalness: 0.78,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      emissive: new THREE.Color('#0284C7'),
      emissiveIntensity: 0.28,
    });
    this.shieldInlayMat = new THREE.MeshStandardMaterial({
      color: '#E0F2FE',
      metalness: 0.25,
      roughness: 0.12,
      flatShading: true,
      emissive: new THREE.Color('#7DD3FC'),
      emissiveIntensity: 0.65,
    });
    this.crownMat = new THREE.MeshPhysicalMaterial({
      color: '#F5C451',
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 0.92,
      emissive: new THREE.Color('#D97706'),
      emissiveIntensity: 0.26,
    });
    this.crownGemMat = new THREE.MeshPhysicalMaterial({
      color: '#FFFBEB',
      metalness: 0.22,
      roughness: 0.08,
      clearcoat: 1.0,
      flatShading: true,
      emissive: new THREE.Color('#FACC15'),
      emissiveIntensity: 0.42,
    });
    this.gatePylonMat = new THREE.MeshPhysicalMaterial({
      color: '#0284C7',
      metalness: 0.62,
      roughness: 0.16,
      clearcoat: 1.0,
      flatShading: true,
      emissive: new THREE.Color('#0EA5E9'),
      emissiveIntensity: 0.24,
    });
    this.gateBeamMat = new THREE.MeshBasicMaterial({
      color: '#0EA5E9',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.hazardCoreMat = new THREE.MeshStandardMaterial({
      color: '#27131A',
      metalness: 0.72,
      roughness: 0.28,
      flatShading: true,
      emissive: new THREE.Color('#7F1D1D'),
      emissiveIntensity: 0.28,
    });
    this.hazardSpikeMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      metalness: 0.78,
      roughness: 0.18,
      emissive: new THREE.Color('#DC2626'),
      emissiveIntensity: 0.35,
    });
    this.hazardWarnMat = new THREE.MeshBasicMaterial({
      color: '#EF4444',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.bgPropMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      metalness: 0.22,
      roughness: 0.56,
    });
    this.bgMoteMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    // Build Hero Spark Orb (Sculpted minimalist multi-part group + subtle studio rim & aura)
    this.heroGroup = new THREE.Group();
    const orbR = ORB_RADIUS * WORLD_TO_3D;
    this.heroBodyGroup = new THREE.Group();
    this.heroGroup.add(this.heroBodyGroup);

    this.heroFresnelMat = createFresnelRimMaterial(initialSkin.palette.orbCore);
    this.heroFresnelMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(orbR * 1.05, 2),
      this.heroFresnelMat
    );
    this.heroFresnelMesh.renderOrder = 3;
    this.heroGroup.add(this.heroFresnelMesh);

    this.heroGlowMat = new THREE.MeshBasicMaterial({
      color: initialSkin.palette.orbCore,
      map: this.glowTex,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    this.heroGlowDisc = new THREE.Mesh(new THREE.PlaneGeometry(orbR * 3.4, orbR * 3.4), this.heroGlowMat);
    this.heroGlowDisc.position.z = -0.38;
    this.heroGroup.add(this.heroGlowDisc);

    // Single wafer-thin architectural meridian ring (shown only on classic orbs without a custom aura)
    this.heroGimbalOuter = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.32, orbR * 0.032, 10, 40),
      this.orbTrimMat
    );
    this.heroGroup.add(this.heroGimbalOuter);

    this.heroShieldDome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(orbR * 1.56, 2),
      this.shieldDomeMat
    );
    this.heroShieldDome.visible = false;
    this.heroGroup.add(this.heroShieldDome);

    this.heroFeverGroup = new THREE.Group();
    const feverRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.66, orbR * 0.042, 8, 40),
      this.feverHaloMat
    );
    const feverRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.88, orbR * 0.024, 8, 40),
      this.feverHaloMat
    );
    feverRing2.rotation.y = Math.PI / 3;
    this.heroFeverGroup.add(feverRing1, feverRing2);
    this.heroFeverGroup.visible = false;
    this.heroGroup.add(this.heroFeverGroup);

    // Pre-allocated Prestige 3D Aura Geometry — refined fine-jewelry / horology proportions
    this.heroAuraGroup = new THREE.Group();

    // 1. Orbiting Micro-Satellites (Couture / Artisan)
    this.auraSatellitesGroup = new THREE.Group();
    const satOrbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.62, orbR * 0.022, 8, 44),
      this.orbTrimMat
    );
    satOrbitRing.rotation.x = Math.PI / 3;
    this.auraSatellitesGroup.add(satOrbitRing);
    const satMoonGeo = new THREE.OctahedronGeometry(orbR * 0.13, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const moon = new THREE.Mesh(satMoonGeo, this.orbTrimMat);
      moon.position.set(
        Math.cos(a) * orbR * 1.62,
        Math.sin(a) * orbR * 1.62 * Math.cos(Math.PI / 3),
        Math.sin(a) * orbR * 1.62 * Math.sin(Math.PI / 3)
      );
      this.auraSatellitesGroup.add(moon);
    }
    this.auraSatellitesGroup.visible = false;
    this.heroAuraGroup.add(this.auraSatellitesGroup);

    // 2. Sovereign Crown Ring (Mythic Celestial / Royal)
    this.auraCrownRingGroup = new THREE.Group();
    const crownBandOuter = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.56, orbR * 0.032, 10, 44),
      this.crownMat
    );
    crownBandOuter.rotation.x = Math.PI / 2.6;
    const crownBandInner = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.38, orbR * 0.018, 8, 40),
      this.crownMat
    );
    crownBandInner.rotation.x = -Math.PI / 3.2;
    this.auraCrownRingGroup.add(crownBandOuter, crownBandInner);
    const jewelGeo = new THREE.OctahedronGeometry(orbR * 0.11, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI * 2) / 4;
      const jewel = new THREE.Mesh(jewelGeo, this.crownGemMat);
      jewel.position.set(
        Math.cos(a) * orbR * 1.56,
        Math.sin(a) * orbR * 1.56 * Math.cos(Math.PI / 2.6),
        Math.sin(a) * orbR * 1.56 * Math.sin(Math.PI / 2.6)
      );
      this.auraCrownRingGroup.add(jewel);
    }
    this.auraCrownRingGroup.visible = false;
    this.heroAuraGroup.add(this.auraCrownRingGroup);

    // 3. Faceted Prism Halo (Artisan Aurora / Vapor / Neural)
    this.auraPrismHaloGroup = new THREE.Group();
    const prismOuter = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.58, orbR * 0.026, 6, 6),
      this.orbTrimMat
    );
    const prismInner = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.38, orbR * 0.018, 6, 6),
      this.crownGemMat
    );
    prismInner.rotation.x = Math.PI / 2.8;
    prismInner.rotation.z = Math.PI / 6;
    this.auraPrismHaloGroup.add(prismOuter, prismInner);
    this.auraPrismHaloGroup.visible = false;
    this.heroAuraGroup.add(this.auraPrismHaloGroup);

    // 4. Solar Corona Astrolabe Rays (Mythic Solar Gold / Sunlit)
    this.auraSolarCoronaGroup = new THREE.Group();
    const coronaCoreRing = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.48, orbR * 0.026, 8, 40),
      this.crownMat
    );
    this.auraSolarCoronaGroup.add(coronaCoreRing);
    const finGeo = new THREE.ConeGeometry(orbR * 0.062, orbR * 0.36, 4);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const fin = new THREE.Mesh(finGeo, i % 2 === 0 ? this.crownMat : this.orbTrimMat);
      const rOff = orbR * (i % 2 === 0 ? 1.68 : 1.62);
      fin.position.set(Math.cos(a) * rOff, Math.sin(a) * rOff, 0);
      fin.rotation.z = a - Math.PI / 2;
      if (i % 2 === 1) fin.scale.setScalar(0.76);
      this.auraSolarCoronaGroup.add(fin);
    }
    this.auraSolarCoronaGroup.visible = false;
    this.heroAuraGroup.add(this.auraSolarCoronaGroup);

    // 5. Pearlescent Floating Bubbles (Ducky / Boba)
    this.auraBubblesGroup = new THREE.Group();
    const bubbleGeo = new THREE.SphereGeometry(orbR * 0.16, 14, 12);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const r = orbR * (1.48 + (i % 2) * 0.24);
      const b = new THREE.Mesh(bubbleGeo, i % 2 === 0 ? this.shieldDomeMat : this.shieldInlayMat);
      b.position.set(Math.cos(a) * r, Math.sin(a) * r, (i % 3 - 1) * 0.22);
      b.scale.setScalar(0.72 + (i % 3) * 0.2);
      this.auraBubblesGroup.add(b);
    }
    this.auraBubblesGroup.visible = false;
    this.heroAuraGroup.add(this.auraBubblesGroup);

    // 6. Refined Confetti Rods (Glazed Donut)
    this.auraSprinklesGroup = new THREE.Group();
    const sprinkleGeo = new THREE.CylinderGeometry(orbR * 0.044, orbR * 0.044, orbR * 0.22, 8);
    const sprinkleMats = [this.sweetMat, this.gatePylonMat, this.crownMat, this.anchorWarpMat];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const sp = new THREE.Mesh(sprinkleGeo, sprinkleMats[i % sprinkleMats.length]);
      sp.position.set(
        Math.cos(a) * orbR * 1.54,
        Math.sin(a) * orbR * 1.54,
        Math.sin(a * 2) * 0.18
      );
      sp.rotation.set(i * 0.7, i * 0.5, a + 0.5);
      this.auraSprinklesGroup.add(sp);
    }
    this.auraSprinklesGroup.visible = false;
    this.heroAuraGroup.add(this.auraSprinklesGroup);

    // 7. Diamond-Hands Cut Facets (Stonks Rocket)
    this.auraDiamondHandsGroup = new THREE.Group();
    const dhRing = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.62, orbR * 0.018, 8, 36),
      this.orbTrimMat
    );
    this.auraDiamondHandsGroup.add(dhRing);
    const diamondGeo = new THREE.OctahedronGeometry(orbR * 0.17, 0);
    diamondGeo.scale(0.82, 1.32, 0.82);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI * 2) / 4;
      const gem = new THREE.Mesh(diamondGeo, this.shieldInlayMat);
      gem.position.set(Math.cos(a) * orbR * 1.62, Math.sin(a) * orbR * 1.62, 0.08);
      this.auraDiamondHandsGroup.add(gem);
    }
    this.auraDiamondHandsGroup.visible = false;
    this.heroAuraGroup.add(this.auraDiamondHandsGroup);

    // 8. Minimalist Alert Ping Beacon (Sus Visor)
    this.auraAlertPingGroup = new THREE.Group();
    const bangStem = new THREE.Mesh(
      new THREE.CylinderGeometry(orbR * 0.075, orbR * 0.055, orbR * 0.44, 8),
      this.sweetMat
    );
    bangStem.position.set(0, orbR * 1.95, 0.18);
    const bangDot = new THREE.Mesh(new THREE.OctahedronGeometry(orbR * 0.085, 0), this.sweetMat);
    bangDot.position.set(0, orbR * 1.56, 0.18);
    const pingRing = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.5, orbR * 0.024, 8, 36),
      this.orbTrimMat
    );
    this.auraAlertPingGroup.add(bangStem, bangDot, pingRing);
    this.auraAlertPingGroup.visible = false;
    this.heroAuraGroup.add(this.auraAlertPingGroup);

    this.heroGroup.add(this.heroAuraGroup);
    this.scene.add(this.heroGroup);

    // Bespoke 3D Particle Aura System for High-Tier Collectible Orbs (Couture / Artisan / Mythic / Viral)
    this.orbAuraConfig = resolveOrbParticleAuraConfig(initialSkin);
    const auraShardGeo = new THREE.OctahedronGeometry(0.068, 0);
    this.heroAuraShardMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      metalness: 0.72,
      roughness: 0.16,
      flatShading: true,
      emissive: new THREE.Color(initialSkin.palette.orbCore),
      emissiveIntensity: 0.42,
    });
    this.heroAuraShardMesh = new THREE.InstancedMesh(
      auraShardGeo,
      this.heroAuraShardMat,
      MAX_ORB_AURA_SHARDS
    );
    this.heroAuraShardMesh.frustumCulled = false;
    this.heroAuraShardMesh.renderOrder = 4;
    this.heroAuraShardMesh.visible = this.orbAuraConfig.enabled;
    this.scene.add(this.heroAuraShardMesh);

    this.heroAuraGlintPos = new Float32Array(MAX_ORB_AURA_GLINTS * 3);
    this.heroAuraGlintCol = new Float32Array(MAX_ORB_AURA_GLINTS * 3);
    this.heroAuraGlintSize = new Float32Array(MAX_ORB_AURA_GLINTS);
    this.heroAuraGlintOpacity = new Float32Array(MAX_ORB_AURA_GLINTS);

    this.heroAuraGlintGeo = new THREE.BufferGeometry();
    this.heroAuraGlintGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.heroAuraGlintPos, 3)
    );
    this.heroAuraGlintGeo.setAttribute(
      'aColor',
      new THREE.BufferAttribute(this.heroAuraGlintCol, 3)
    );
    this.heroAuraGlintGeo.setAttribute(
      'aSize',
      new THREE.BufferAttribute(this.heroAuraGlintSize, 1)
    );
    this.heroAuraGlintGeo.setAttribute(
      'aOpacity',
      new THREE.BufferAttribute(this.heroAuraGlintOpacity, 1)
    );
    this.heroAuraGlintMat = createAuraGlintShaderMaterial(this.renderer.getPixelRatio());
    this.heroAuraGlintPoints = new THREE.Points(this.heroAuraGlintGeo, this.heroAuraGlintMat);
    this.heroAuraGlintPoints.frustumCulled = false;
    this.heroAuraGlintPoints.renderOrder = 5;
    this.heroAuraGlintPoints.visible = this.orbAuraConfig.enabled;
    this.scene.add(this.heroAuraGlintPoints);

    // Build Sculpted 3D Title Astrolabe Showcase Stage (hairline architectural horology)
    this.titleStageGroup = new THREE.Group();
    this.titleStageGroup.position.set(0, 0, -2.5);
    this.titleStageMat = new THREE.MeshStandardMaterial({
      color: this.world.theme.ink,
      metalness: 0.86,
      roughness: 0.22,
      transparent: true,
      opacity: 0.2,
    });
    this.titleStageAccentMat = new THREE.MeshStandardMaterial({
      color: this.world.accentColor,
      emissive: new THREE.Color(this.world.accentColor),
      emissiveIntensity: 0.24,
      metalness: 0.78,
      roughness: 0.18,
      transparent: true,
      opacity: 0.48,
    });
    this.titleRingOuter = new THREE.Mesh(
      new THREE.TorusGeometry(7.25, 0.03, 10, 84),
      this.titleStageMat
    );
    this.titleRingInner = new THREE.Mesh(
      new THREE.TorusGeometry(5.65, 0.022, 10, 72),
      this.titleStageAccentMat
    );
    this.titleRingInner.rotation.x = 0.42;
    this.titleRingHalo = new THREE.Mesh(
      new THREE.TorusGeometry(9.05, 0.016, 8, 84),
      this.titleStageMat
    );
    this.titleRingHalo.rotation.y = 0.25;

    const tickGeo = new THREE.BoxGeometry(0.055, 0.46, 0.04);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const tick = new THREE.Mesh(tickGeo, this.titleStageAccentMat);
      tick.position.set(Math.cos(a) * 7.25, Math.sin(a) * 7.25, 0);
      tick.rotation.z = a + Math.PI / 2;
      this.titleRingOuter.add(tick);
    }

    this.titleStageGlowMat = new THREE.MeshBasicMaterial({
      color: this.world.accentColor,
      map: this.glowTex,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    this.titleStageGlowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(16.5, 16.5),
      this.titleStageGlowMat
    );
    this.titleStageGlowDisc.position.z = -1.6;
    this.titleStageGroup.add(
      this.titleStageGlowDisc,
      this.titleRingOuter,
      this.titleRingInner,
      this.titleRingHalo
    );
    this.scene.add(this.titleStageGroup);

    // Build Composite 3D Energy Tether Rods, Clamp Ring & Corridor Depth Arches
    const cylGeo = new THREE.CylinderGeometry(0.075, 0.075, 1, 10);
    this.tetherMesh = new THREE.Mesh(cylGeo, this.tetherMat);
    this.tetherMesh.visible = false;
    this.scene.add(this.tetherMesh);

    this.tetherSheathMat = new THREE.MeshBasicMaterial({
      color: initialSkin.palette.sweetSpot,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const sheathGeo = new THREE.CylinderGeometry(0.19, 0.14, 1, 10);
    this.tetherSheathMesh = new THREE.Mesh(sheathGeo, this.tetherSheathMat);
    this.tetherSheathMesh.visible = false;
    this.scene.add(this.tetherSheathMesh);

    this.tetherClampRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.055, 8, 32),
      this.sweetMat
    );
    this.tetherClampRing.visible = false;
    this.scene.add(this.tetherClampRing);

    const previewCylGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 6);
    this.previewTetherMesh = new THREE.Mesh(previewCylGeo, this.previewTetherMat);
    this.previewTetherMesh.visible = false;
    this.scene.add(this.previewTetherMesh);

    const railGeo = new THREE.CylinderGeometry(0.055, 0.055, 120, 8);
    this.leftRail = new THREE.Mesh(railGeo, this.railMat);
    this.rightRail = new THREE.Mesh(railGeo, this.railMat);
    const railX = WORLD_HALF_WIDTH * WORLD_TO_3D;
    this.leftRail.position.set(-railX, 0, -0.8);
    this.rightRail.position.set(railX, 0, -0.8);
    this.scene.add(this.leftRail, this.rightRail);

    // Repeating 3D Architectural Altitude Rings framing the ascent corridor
    this.corridorRingMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.ink,
      metalness: 0.7,
      roughness: 0.3,
      transparent: true,
      opacity: 0.14,
    });
    const corridorRingGeo = new THREE.TorusGeometry(railX * 1.12, 0.055, 8, 48, Math.PI);
    this.corridorRings = new THREE.InstancedMesh(
      corridorRingGeo,
      this.corridorRingMat,
      CORRIDOR_RING_COUNT
    );
    this.corridorRings.frustumCulled = false;
    this.scene.add(this.corridorRings);

    this.bestAltitudeRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(railX * 2, 0.09, 0.09),
      this.bestLineMat
    );
    this.bestAltitudeRibbon.visible = false;
    this.scene.add(this.bestAltitudeRibbon);

    this.abyssPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(railX * 2.4, 10),
      this.abyssMat
    );
    this.abyssPlane.position.z = -0.6;
    this.scene.add(this.abyssPlane);

    // Initialize Pooled Composite 3D Entity Meshes
    this.initAnchorPool();
    this.initShardPool();
    this.initGatePool();
    this.initHazardPool();

    // Initialize InstancedMesh VFX Pools (Zero GC)
    const trailGeo = new THREE.OctahedronGeometry(0.36, 1);
    const trailMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      metalness: 0.3,
      roughness: 0.25,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.88,
    });
    this.trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, TRAIL_POOL_SIZE);
    this.trailMesh.frustumCulled = false;
    this.scene.add(this.trailMesh);

    const trailRingGeo = new THREE.TorusGeometry(0.65, 0.06, 8, 22);
    const trailRingMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.trailRingMesh = new THREE.InstancedMesh(trailRingGeo, trailRingMat, TRAIL_POOL_SIZE);
    this.trailRingMesh.frustumCulled = false;
    this.trailRingMesh.visible = false;
    this.scene.add(this.trailRingMesh);

    const particleGeo = new THREE.OctahedronGeometry(0.24, 0);
    const particleMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.25,
      metalness: 0.35,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveIntensity: 0.35,
    });
    this.particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);

    const shockGeo = new THREE.TorusGeometry(1, 0.055, 8, 36);
    const shockMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.shockRingMesh = new THREE.InstancedMesh(shockGeo, shockMat, RING_POOL_SIZE);
    this.shockRingMesh.frustumCulled = false;
    this.scene.add(this.shockRingMesh);

    // 3D Atmospheric Background World Group
    this.bgGroup = new THREE.Group();
    this.scene.add(this.bgGroup);

    const moteGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.bgMotes = new THREE.InstancedMesh(moteGeo, this.bgMoteMat, BG_MOTE_COUNT);
    this.bgMotes.frustumCulled = false;
    this.bgGroup.add(this.bgMotes);
    this.initBackgroundMotes();

    this.rebuildBackgroundWorld();
    this.applyWorldTheme();
    this.applyOrbAppearance(initialSkin);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.applyWorldTheme();
    this.applyOrbAppearance(this.skin);
  };

  private initAnchorPool(): void {
    // Stepped beveled medallion casing (architectural watch-bezel silhouette)
    const casingPts = [
      new THREE.Vector2(0.0, -0.22),
      new THREE.Vector2(0.96, -0.22),
      new THREE.Vector2(1.04, -0.08),
      new THREE.Vector2(1.04, 0.08),
      new THREE.Vector2(0.88, 0.2),
      new THREE.Vector2(0.68, 0.2),
      new THREE.Vector2(0.6, 0.08),
      new THREE.Vector2(0.0, 0.08),
    ];
    const casingGeo = new THREE.LatheGeometry(casingPts, 28);
    casingGeo.rotateX(Math.PI / 2);

    const coreGeo = new THREE.OctahedronGeometry(0.48, 0);
    const collarGeo = new THREE.TorusGeometry(1.06, 0.036, 10, 40);
    const trackGeo = new THREE.TorusGeometry(1, 0.018, 8, 64);
    const fuseGeo = new THREE.RingGeometry(1.16, 1.25, 36);
    const railGeo = new THREE.BoxGeometry(1, 0.035, 0.035);

    // Swept aerodynamic twin-fin chevron for drifter anchors
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-1.42, 0.02);
    wingShape.lineTo(-0.88, 0.2);
    wingShape.lineTo(0.88, 0.2);
    wingShape.lineTo(1.42, 0.02);
    wingShape.lineTo(1.18, -0.14);
    wingShape.lineTo(0.72, -0.06);
    wingShape.lineTo(-0.72, -0.06);
    wingShape.lineTo(-1.18, -0.14);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    wingGeo.center();

    for (let i = 0; i < ANCHOR_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const casing = new THREE.Mesh(casingGeo, this.anchorBodyMat);
      casing.position.z = -0.14;
      casing.receiveShadow = this.renderProfile.enableShadows;
      group.add(casing);

      const core = new THREE.Mesh(coreGeo, this.anchorClassicMat);
      core.position.z = 0.22;
      core.castShadow = this.renderProfile.enableShadows;
      group.add(core);

      const collar = new THREE.Mesh(collarGeo, this.anchorCollarMat);
      collar.position.z = 0.08;
      group.add(collar);

      const orbitTrack = new THREE.Mesh(trackGeo, this.trackMat);
      orbitTrack.position.z = -0.15;
      group.add(orbitTrack);

      const sweetArc = new THREE.Mesh(
        this.getCachedSweetArcGeo(1.1),
        this.sweetMat
      );
      sweetArc.position.z = 0.12;
      group.add(sweetArc);

      const fuseRing = new THREE.Mesh(fuseGeo, this.sweetMat);
      fuseRing.position.z = 0.02;
      fuseRing.visible = false;
      group.add(fuseRing);

      const driftRail = new THREE.Mesh(railGeo, this.trackMat);
      driftRail.position.z = -0.35;
      driftRail.visible = false;
      group.add(driftRail);

      const wings = new THREE.Mesh(wingGeo, this.anchorDrifterMat);
      wings.position.z = -0.22;
      wings.visible = false;
      group.add(wings);

      this.scene.add(group);
      this.anchorSlots.push({
        group,
        casing,
        core,
        collar,
        orbitTrack,
        sweetArc,
        fuseRing,
        driftRail,
        wings,
        sweetArcWidthCached: 1.1,
      });
    }
  }

  private initShardPool(): void {
    // 1. Stardust Shard — Faceted 6-sided marquise gem + hairline brushed-gold halo + soft studio glow
    const gemPts = [
      new THREE.Vector2(0.0, -0.66),
      new THREE.Vector2(0.32, -0.18),
      new THREE.Vector2(0.42, 0.04),
      new THREE.Vector2(0.3, 0.28),
      new THREE.Vector2(0.0, 0.66),
    ];
    const shardGemGeo = new THREE.LatheGeometry(gemPts, 6);
    const shardHaloGeo = new THREE.TorusGeometry(0.62, 0.022, 8, 32);
    const shardGlowGeo = new THREE.PlaneGeometry(1.9, 1.9);

    // 2. Aegis Shield Pickup — Chamfered architectural heraldic shield crest + inlaid crystal + meridian ring
    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(0, 0.68);
    shieldShape.lineTo(0.5, 0.48);
    shieldShape.quadraticCurveTo(0.54, -0.1, 0, -0.68);
    shieldShape.quadraticCurveTo(-0.54, -0.1, -0.5, 0.48);
    shieldShape.closePath();
    const shieldCrestGeo = new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.045,
      bevelSegments: 2,
    });
    shieldCrestGeo.center();
    const shieldInlayGeo = new THREE.OctahedronGeometry(0.22, 0);
    shieldInlayGeo.scale(0.85, 1.28, 0.48);
    const shieldRingGeo = new THREE.TorusGeometry(0.82, 0.024, 8, 36);

    // 3. Sovereign Crown Relic — Faceted diamond core + sculpted 4-point beveled diadem + hairline halo
    const crownCoreGeo = new THREE.OctahedronGeometry(0.36, 0);
    crownCoreGeo.scale(0.88, 1.24, 0.88);
    const crownCircletGeo = new THREE.TorusGeometry(0.56, 0.048, 8, 32);
    crownCircletGeo.rotateX(Math.PI / 2);
    const crownFinialGeo = new THREE.ConeGeometry(0.11, 0.34, 4);
    const crownHaloGeo = new THREE.TorusGeometry(0.88, 0.024, 8, 36);

    for (let i = 0; i < SHARD_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      // Stardust shard assembly
      const shardGroup = new THREE.Group();
      const shardGlow = new THREE.Mesh(shardGlowGeo, this.shardGlowMat);
      shardGlow.position.z = -0.25;
      const shardGem = new THREE.Mesh(shardGemGeo, this.shardMat);
      const shardHalo = new THREE.Mesh(shardHaloGeo, this.shardHaloMat);
      shardHalo.rotation.x = Math.PI / 2.4;
      shardGroup.add(shardGlow, shardGem, shardHalo);

      // Shield crest assembly
      const shieldGroup = new THREE.Group();
      const shieldCrest = new THREE.Mesh(shieldCrestGeo, this.shieldPickupMat);
      const shieldInlay = new THREE.Mesh(shieldInlayGeo, this.shieldInlayMat);
      shieldInlay.position.z = 0.12;
      shieldCrest.add(shieldInlay);
      const shieldRing = new THREE.Mesh(shieldRingGeo, this.shieldInlayMat);
      shieldRing.rotation.x = Math.PI / 2.8;
      shieldGroup.add(shieldCrest, shieldRing);
      shieldGroup.visible = false;

      // Sovereign crown relic assembly
      const crownGroup = new THREE.Group();
      const crownDiadem = new THREE.Group();
      const crownCore = new THREE.Mesh(crownCoreGeo, this.crownGemMat);
      const crownCirclet = new THREE.Mesh(crownCircletGeo, this.crownMat);
      crownCirclet.position.y = -0.06;
      crownDiadem.add(crownCore, crownCirclet);
      for (let f = 0; f < 4; f++) {
        const a = (f * Math.PI) / 2;
        const finial = new THREE.Mesh(crownFinialGeo, this.crownMat);
        finial.position.set(Math.cos(a) * 0.54, 0.16, Math.sin(a) * 0.54);
        crownDiadem.add(finial);
      }
      const crownHalo = new THREE.Mesh(crownHaloGeo, this.crownMat);
      crownHalo.rotation.x = Math.PI / 2.5;
      crownGroup.add(crownDiadem, crownHalo);
      crownGroup.visible = false;

      group.add(shardGroup, shieldGroup, crownGroup);
      this.scene.add(group);
      this.shardSlots.push({
        group,
        shardGroup,
        shardGem,
        shardHalo,
        shardGlow,
        shieldGroup,
        shieldCrest,
        shieldRing,
        crownGroup,
        crownDiadem,
        crownHalo,
      });
    }
  }

  private initGatePool(): void {
    // Sleek faceted needle obelisk pylons + hairline gimbal bezel
    const pylonPts = [
      new THREE.Vector2(0.0, -0.86),
      new THREE.Vector2(0.28, -0.24),
      new THREE.Vector2(0.34, 0.0),
      new THREE.Vector2(0.28, 0.24),
      new THREE.Vector2(0.0, 0.86),
    ];
    const pylonBodyGeo = new THREE.LatheGeometry(pylonPts, 6);
    const pylonRingGeo = new THREE.TorusGeometry(0.56, 0.028, 8, 28);
    const beamGeo = new THREE.PlaneGeometry(1, 0.14);
    const chevGeo = new THREE.OctahedronGeometry(0.24, 0);
    chevGeo.scale(0.75, 1.35, 0.75);

    for (let i = 0; i < GATE_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const makePylon = () => {
        const g = new THREE.Group();
        const body = new THREE.Mesh(pylonBodyGeo, this.gatePylonMat);
        const ring = new THREE.Mesh(pylonRingGeo, this.anchorCollarMat);
        ring.rotation.x = Math.PI / 2;
        g.add(body, ring);
        return g;
      };

      const leftPylon = makePylon();
      const rightPylon = makePylon();
      const beam = new THREE.Mesh(beamGeo, this.gateBeamMat);
      const chevron = new THREE.Mesh(chevGeo, this.gatePylonMat);
      chevron.position.y = 0.22;

      group.add(leftPylon, rightPylon, beam, chevron);
      this.scene.add(group);
      this.gateSlots.push({ group, leftPylon, rightPylon, beam, chevron });
    }
  }

  private initHazardPool(): void {
    const coreGeo = new THREE.IcosahedronGeometry(0.62, 0);
    const collarGeo = new THREE.TorusGeometry(0.74, 0.032, 8, 28);
    const spikeGeo = new THREE.ConeGeometry(0.11, 0.54, 4);
    const warnGeo = new THREE.RingGeometry(0.95, 1.03, 36);

    for (let i = 0; i < HAZARD_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const core = new THREE.Mesh(coreGeo, this.hazardCoreMat);
      group.add(core);

      const collar = new THREE.Mesh(collarGeo, this.hazardSpikeMat);
      group.add(collar);

      const spikesGroup = new THREE.Group();
      const dirs = [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ];
      for (const [dx, dy, dz] of dirs) {
        const s = new THREE.Mesh(spikeGeo, this.hazardSpikeMat);
        s.position.set(dx * 0.72, dy * 0.72, dz * 0.72);
        _v1.set(dx, dy, dz).normalize();
        s.quaternion.setFromUnitVectors(_up, _v1);
        spikesGroup.add(s);
      }
      group.add(spikesGroup);

      const warningRing = new THREE.Mesh(warnGeo, this.hazardWarnMat);
      group.add(warningRing);

      this.scene.add(group);
      this.hazardSlots.push({ group, core, collar, spikesGroup, warningRing });
    }
  }

  private initBackgroundMotes(): void {
    this.bgMoteMeta = [];
    for (let i = 0; i < BG_MOTE_COUNT; i++) {
      const s = 0.55 + ((i * 37) % 100) / 100;
      this.bgMoteMeta.push({
        x: ((((i * 73) % 100) / 100) - 0.5) * 44,
        baseY: ((((i * 29) % 100) / 100) - 0.5) * BG_SPAN_Y,
        z: -4 - (((i * 53) % 100) / 100) * 26,
        scaleX: s,
        scaleY: s,
        scaleZ: s,
        rotX: i * 0.4,
        rotY: i * 0.7,
        rotZ: i * 0.2,
        spinSpeed: 0.4 + ((i * 19) % 10) * 0.08,
        driftPhase: i * 0.85,
      });
    }
  }

  private disposeBackgroundInstances(): void {
    if (this.bgPrimaryInstances) {
      this.bgGroup.remove(this.bgPrimaryInstances);
      this.bgPrimaryInstances.geometry.dispose();
      this.bgPrimaryInstances = null;
    }
    if (this.bgSecondaryInstances) {
      this.bgGroup.remove(this.bgSecondaryInstances);
      this.bgSecondaryInstances.geometry.dispose();
      this.bgSecondaryInstances = null;
    }
  }

  private rebuildBackgroundWorld(): void {
    this.disposeBackgroundInstances();
    const style = this.world.propStyle;

    let geo1: THREE.BufferGeometry;
    let geo2: THREE.BufferGeometry;

    switch (style) {
      case 'clouds':
        geo1 = new THREE.IcosahedronGeometry(2.4, 1);
        geo2 = new THREE.BoxGeometry(1.1, 6.2, 1.1);
        break;
      case 'lanterns':
        geo1 = new THREE.CylinderGeometry(0.85, 0.7, 1.5, 6);
        geo2 = new THREE.TorusGeometry(2.8, 0.08, 8, 32);
        break;
      case 'crystals':
        geo1 = new THREE.OctahedronGeometry(1.8, 0);
        geo2 = new THREE.CylinderGeometry(0.25, 1.1, 5.2, 5);
        break;
      case 'grid':
        geo1 = new THREE.BoxGeometry(2.2, 2.2, 2.2);
        geo2 = new THREE.TorusGeometry(3.4, 0.07, 6, 4);
        break;
      case 'nebula':
        geo1 = new THREE.SphereGeometry(2.1, 16, 14);
        geo2 = new THREE.TorusGeometry(3.6, 0.12, 8, 36);
        break;
      case 'monolith':
        geo1 = new THREE.BoxGeometry(1.6, 7.2, 1.4);
        geo2 = new THREE.TorusGeometry(3.8, 0.16, 10, 32);
        break;
      case 'prisms':
        geo1 = new THREE.OctahedronGeometry(2.3, 0);
        geo2 = new THREE.TetrahedronGeometry(1.7, 0);
        break;
      case 'snacks':
        // Colossal zero-G frosted donuts + tumbling sugar cubes
        geo1 = new THREE.TorusGeometry(2.5, 1.02, 14, 28);
        geo2 = new THREE.BoxGeometry(1.5, 1.5, 1.5);
        break;
      case 'arcade':
        // 90s retro meme mall voxel cubes + octagonal neon hoops
        geo1 = new THREE.BoxGeometry(2.2, 2.2, 2.2);
        geo2 = new THREE.TorusGeometry(3.2, 0.24, 8, 8);
        break;
      case 'voxels':
        // Minecraft-style blocky grass cubes & flat blocky cloud slabs
        geo1 = new THREE.BoxGeometry(2.3, 2.3, 2.3);
        geo2 = new THREE.BoxGeometry(4.8, 1.1, 2.4);
        break;
      case 'christmas':
        // Evergreen stylized pine cones + sparkling holiday star octahedrons
        geo1 = new THREE.ConeGeometry(1.75, 4.4, 7);
        geo2 = new THREE.OctahedronGeometry(1.35, 0);
        break;
      case 'snow':
        // Crisp alpine mountain pyramids & weightless snow crystals
        geo1 = new THREE.ConeGeometry(2.4, 3.8, 4);
        geo2 = new THREE.OctahedronGeometry(1.1, 0);
        break;
      case 'beach':
        // Warm floating coastal sun rings & beach spheres
        geo1 = new THREE.TorusGeometry(2.6, 0.45, 12, 28);
        geo2 = new THREE.SphereGeometry(1.65, 16, 14);
        break;
      case 'matcha':
        // Tall serene bamboo stalks & minimalist tea rings
        geo1 = new THREE.CylinderGeometry(0.45, 0.52, 7.2, 10);
        geo2 = new THREE.TorusGeometry(2.9, 0.12, 8, 32);
        break;
      case 'neural':
        // Luminous AI synaptic spheres & diamond data-lattice frames
        geo1 = new THREE.IcosahedronGeometry(1.55, 0);
        geo2 = new THREE.TorusGeometry(3.5, 0.08, 6, 6);
        break;
      case 'arches':
      default:
        geo1 = new THREE.TorusGeometry(2.65, 0.085, 10, 40);
        geo2 = new THREE.CylinderGeometry(0.46, 0.46, 4.6, 14);
        break;
    }

    this.bgPrimaryInstances = new THREE.InstancedMesh(geo1, this.bgPropMat, BG_PROP_COUNT);
    this.bgPrimaryInstances.frustumCulled = false;
    this.bgGroup.add(this.bgPrimaryInstances);

    this.bgSecondaryInstances = new THREE.InstancedMesh(geo2, this.bgPropMat, BG_SECONDARY_COUNT);
    this.bgSecondaryInstances.frustumCulled = false;
    this.bgGroup.add(this.bgSecondaryInstances);

    this.bgPrimaryMeta = [];
    this.bgSecondaryMeta = [];

    for (let i = 0; i < BG_PROP_COUNT; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      // Generous wide gallery framing keeps the central flight corridor calm & uncluttered
      const band = 17.5 + (((i * 41) % 100) / 100) * 16.5;
      const baseScale = 0.56 + (((i * 23) % 100) / 100) * 0.72;
      this.bgPrimaryMeta.push({
        x: side * band,
        baseY: ((((i * 19) % 100) / 100) - 0.5) * BG_SPAN_Y,
        z: -10 - (((i * 31) % 100) / 100) * 26,
        scaleX: style === 'clouds' ? baseScale * 2.1 : baseScale,
        scaleY: style === 'clouds' ? baseScale * 0.56 : style === 'crystals' ? baseScale * 1.75 : baseScale,
        scaleZ: style === 'clouds' ? baseScale * 1.15 : baseScale,
        rotX: style === 'clouds' || style === 'monolith' ? 0 : ((i * 17) % 100) * 0.04,
        rotY: ((i * 29) % 100) * 0.04,
        rotZ: style === 'clouds' || style === 'monolith' ? 0 : ((i * 13) % 100) * 0.02,
        spinSpeed: style === 'clouds' ? 0.02 : style === 'monolith' ? 0.035 : 0.075 + ((i * 7) % 10) * 0.015,
        driftPhase: i * 0.7,
      });
    }

    for (let i = 0; i < BG_SECONDARY_COUNT; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const band = 18.5 + (((i * 59) % 100) / 100) * 15;
      const baseScale = 0.6 + (((i * 43) % 100) / 100) * 0.65;
      this.bgSecondaryMeta.push({
        x: side * band,
        baseY: ((((i * 37) % 100) / 100) - 0.5) * BG_SPAN_Y,
        z: -13 - (((i * 47) % 100) / 100) * 22,
        scaleX: baseScale,
        scaleY: baseScale,
        scaleZ: baseScale,
        rotX: 0.25,
        rotY: i * 0.5,
        rotZ: style === 'arches' ? 0.18 * side : 0,
        spinSpeed: 0.055 + ((i * 11) % 10) * 0.014,
        driftPhase: i * 1.1,
      });
    }

    this.applyWorldPropColors();
  }

  private applyWorldPropColors(): void {
    // Strictly derived from active BackgroundWorld — NEVER from the equipped Orb
    const primaryCol = new THREE.Color(this.world.theme.propPrimary);
    const secondaryCol = new THREE.Color(this.world.theme.propSecondary);
    const accentCol = new THREE.Color(this.world.accentColor);

    if (this.bgPrimaryInstances) {
      for (let i = 0; i < BG_PROP_COUNT; i++) {
        const useAccent = i % 5 === 0;
        _col.copy(primaryCol).lerp(useAccent ? accentCol : secondaryCol, useAccent ? 0.28 : (i % 3) * 0.16);
        this.bgPrimaryInstances.setColorAt(i, _col);
      }
      if (this.bgPrimaryInstances.instanceColor) {
        this.bgPrimaryInstances.instanceColor.needsUpdate = true;
      }
    }

    if (this.bgSecondaryInstances) {
      for (let i = 0; i < BG_SECONDARY_COUNT; i++) {
        _col.copy(secondaryCol).lerp(accentCol, 0.18 + (i % 3) * 0.08);
        this.bgSecondaryInstances.setColorAt(i, _col);
      }
      if (this.bgSecondaryInstances.instanceColor) {
        this.bgSecondaryInstances.instanceColor.needsUpdate = true;
      }
    }

    const warmGold = _col2.set(this.world.isDark ? '#FACC15' : '#D97706');
    for (let i = 0; i < BG_MOTE_COUNT; i++) {
      _col.copy(i % 2 === 0 ? accentCol : warmGold);
      this.bgMotes.setColorAt(i, _col);
    }
    if (this.bgMotes.instanceColor) {
      this.bgMotes.instanceColor.needsUpdate = true;
    }
  }

  private clearHeroBodyGroup(): void {
    for (let i = this.heroBodyGroup.children.length - 1; i >= 0; i--) {
      const child = this.heroBodyGroup.children[i];
      this.heroBodyGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.userData.ownedGeo !== false) {
            obj.geometry.dispose();
          }
          if (obj.userData.ownedMat === true) {
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else {
              obj.material.dispose();
            }
          }
        }
      });
    }
  }

  private addOwnedMesh(
    parent: THREE.Group,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    ownedMat = false
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = this.renderProfile.enableShadows;
    mesh.userData.ownedGeo = true;
    mesh.userData.ownedMat = ownedMat;
    parent.add(mesh);
    return mesh;
  }

  private getCachedSweetArcGeo(widthRad: number): THREE.TorusGeometry {
    const quantizedKey = Math.max(8, Math.min(157, Math.round(widthRad * 25)));
    let geo = this.sweetArcGeoCache.get(quantizedKey);
    if (!geo) {
      geo = new THREE.TorusGeometry(1, 0.055, 10, 24, quantizedKey / 25);
      this.sweetArcGeoCache.set(quantizedKey, geo);
    }
    return geo;
  }

  private rebuildHeroOrbAssembly(shape: OrbShape): void {
    this.clearHeroBodyGroup();
    const orbR = ORB_RADIUS * WORLD_TO_3D;
    const g = this.heroBodyGroup;

    if (shape === 'saturn') {
      // Sculpted celestial planet + flat beveled champagne ring
      this.addOwnedMesh(g, new THREE.SphereGeometry(orbR * 0.88, 28, 24), this.orbBodyMat);
      const ringGeo = new THREE.TorusGeometry(orbR * 1.44, orbR * 0.14, 12, 48);
      ringGeo.scale(1, 1, 0.16);
      const ring = this.addOwnedMesh(g, ringGeo, this.orbTrimMat);
      ring.rotation.set(Math.PI / 2.6, 0.2, 0.35);
      return;
    }

    if (shape === 'ornament') {
      // Hand-blown glass bauble + brushed gold crown cap + delicate bail loop + hairline gold band
      this.addOwnedMesh(g, new THREE.SphereGeometry(orbR * 0.94, 28, 22), this.orbBodyMat);
      const cap = this.addOwnedMesh(
        g,
        new THREE.CylinderGeometry(orbR * 0.24, orbR * 0.3, orbR * 0.26, 16),
        this.orbTrimMat
      );
      cap.position.y = orbR * 0.96;
      const loop = this.addOwnedMesh(
        g,
        new THREE.TorusGeometry(orbR * 0.16, orbR * 0.035, 8, 20),
        this.orbTrimMat
      );
      loop.position.y = orbR * 1.18;
      const band = this.addOwnedMesh(
        g,
        new THREE.TorusGeometry(orbR * 0.955, orbR * 0.032, 8, 36),
        this.orbTrimMat
      );
      band.rotation.x = Math.PI / 2;
      return;
    }

    if (shape === 'beachball') {
      // Crisp 6-panel striped coastal ball + twin porcelain polar buttons
      if (!this.beachballTex) this.beachballTex = createBeachballTexture();
      const ballMat = new THREE.MeshPhysicalMaterial({
        map: this.beachballTex,
        metalness: 0.04,
        roughness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
      this.addOwnedMesh(g, new THREE.SphereGeometry(orbR * 0.98, 28, 20), ballMat, true);
      const capGeo = new THREE.CylinderGeometry(orbR * 0.22, orbR * 0.26, orbR * 0.08, 16);
      const topCap = this.addOwnedMesh(g, capGeo, this.orbCoreMat);
      topCap.position.y = orbR * 0.95;
      return;
    }

    if (shape === 'voxel') {
      // Crisp mineral-and-grass voxel block with NearestFilter pixel art texture
      if (!this.voxelTex) this.voxelTex = createVoxelTexture();
      const voxelMat = new THREE.MeshStandardMaterial({
        map: this.voxelTex,
        metalness: 0.08,
        roughness: 0.42,
      });
      const cube = this.addOwnedMesh(
        g,
        new THREE.BoxGeometry(orbR * 1.48, orbR * 1.48, orbR * 1.48),
        voxelMat,
        true
      );
      cube.rotation.set(0.32, 0.42, 0);
      return;
    }

    if (shape === 'disco') {
      // Faceted brushed-silver mirror mosaic sphere
      if (!this.discoTex) this.discoTex = createDiscoMosaicTexture();
      const discoMat = new THREE.MeshPhysicalMaterial({
        map: this.discoTex,
        metalness: 0.96,
        roughness: 0.14,
        clearcoat: 0.9,
        flatShading: true,
      });
      this.addOwnedMesh(g, new THREE.IcosahedronGeometry(orbR * 1.0, 2), discoMat, true);
      return;
    }

    if (shape === 'boba') {
      // Frosted tapered milk-tea cup + porcelain lid + angled espresso straw + pearl band
      const cup = this.addOwnedMesh(
        g,
        new THREE.CylinderGeometry(orbR * 0.78, orbR * 0.56, orbR * 1.38, 24),
        this.orbBodyMat
      );
      cup.rotation.z = -0.1;
      const lidMat = new THREE.MeshPhysicalMaterial({
        color: '#FFFBEB',
        metalness: 0.06,
        roughness: 0.2,
        clearcoat: 0.9,
      });
      const lid = this.addOwnedMesh(
        g,
        new THREE.CylinderGeometry(orbR * 0.84, orbR * 0.84, orbR * 0.14, 24),
        lidMat,
        true
      );
      lid.position.set(orbR * 0.07, orbR * 0.72, 0);
      lid.rotation.z = -0.1;
      const straw = this.addOwnedMesh(
        g,
        new THREE.CylinderGeometry(orbR * 0.11, orbR * 0.11, orbR * 0.95, 12),
        this.orbTrimMat
      );
      straw.position.set(orbR * 0.22, orbR * 1.05, 0);
      straw.rotation.z = -0.26;
      // Subtle tapioca pearl collar at base
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const pearl = this.addOwnedMesh(g, new THREE.SphereGeometry(orbR * 0.13, 10, 8), this.orbTrimMat);
        pearl.position.set(
          Math.cos(a) * orbR * 0.44 - orbR * 0.05,
          -orbR * 0.5,
          Math.sin(a) * orbR * 0.44
        );
      }
      return;
    }

    if (shape === 'toiletRoll') {
      // Matte quilted ivory cylinder + warm kraft cardboard core + clean curved sheet tab
      const roll = this.addOwnedMesh(
        g,
        new THREE.CylinderGeometry(orbR * 0.82, orbR * 0.82, orbR * 1.34, 28),
        this.orbBodyMat
      );
      roll.rotation.set(0.28, 0, 0.22);
      const coreMat = new THREE.MeshStandardMaterial({
        color: '#A16207',
        roughness: 0.72,
        metalness: 0.05,
      });
      const innerCore = this.addOwnedMesh(
        g,
        new THREE.CylinderGeometry(orbR * 0.3, orbR * 0.3, orbR * 1.38, 16),
        coreMat,
        true
      );
      innerCore.rotation.set(0.28, 0, 0.22);
      const flap = this.addOwnedMesh(
        g,
        new THREE.BoxGeometry(orbR * 0.08, orbR * 1.26, orbR * 0.62),
        this.orbBodyMat
      );
      flap.position.set(orbR * 0.82, -orbR * 0.16, orbR * 0.22);
      flap.rotation.set(0.22, 0.18, 0.22);
      return;
    }

    if (shape === 'donut') {
      // Golden brioche torus + glossy sculpted frosting cap + 6 crisp sprinkles
      const doughMat = new THREE.MeshStandardMaterial({
        color: '#D99B52',
        roughness: 0.52,
        metalness: 0.06,
      });
      this.addOwnedMesh(g, new THREE.TorusGeometry(orbR * 0.66, orbR * 0.38, 18, 36), doughMat, true);
      const glaze = this.addOwnedMesh(
        g,
        new THREE.TorusGeometry(orbR * 0.67, orbR * 0.34, 16, 36),
        this.orbBodyMat
      );
      glaze.position.z = orbR * 0.12;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 + 0.3;
        const spr = this.addOwnedMesh(
          g,
          new THREE.CylinderGeometry(orbR * 0.04, orbR * 0.04, orbR * 0.18, 6),
          this.orbTrimMat
        );
        spr.position.set(Math.cos(a) * orbR * 0.68, Math.sin(a) * orbR * 0.68, orbR * 0.45);
        spr.rotation.z = a + 0.8;
      }
      return;
    }

    if (shape === 'ducky') {
      // Sculpted porcelain bath ducky (body + head + coral beak + subtle obsidian eyes)
      const bodyGeo = new THREE.SphereGeometry(orbR * 0.72, 22, 18);
      bodyGeo.scale(1.22, 0.84, 0.92);
      const body = this.addOwnedMesh(g, bodyGeo, this.orbBodyMat);
      body.position.set(-orbR * 0.06, -orbR * 0.28, 0);
      const head = this.addOwnedMesh(g, new THREE.SphereGeometry(orbR * 0.48, 20, 16), this.orbBodyMat);
      head.position.set(orbR * 0.24, orbR * 0.44, 0);
      const beakMat = new THREE.MeshPhysicalMaterial({
        color: '#F97316',
        roughness: 0.24,
        clearcoat: 0.8,
      });
      const beak = this.addOwnedMesh(g, new THREE.ConeGeometry(orbR * 0.18, orbR * 0.42, 12), beakMat, true);
      beak.rotation.z = -Math.PI / 2;
      beak.position.set(orbR * 0.78, orbR * 0.42, 0);
      const eyeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.15, metalness: 0.2 });
      const eyeGeo = new THREE.SphereGeometry(orbR * 0.08, 10, 8);
      const leftEye = this.addOwnedMesh(g, eyeGeo, eyeMat, true);
      leftEye.position.set(orbR * 0.56, orbR * 0.58, orbR * 0.24);
      const rightEye = this.addOwnedMesh(g, new THREE.SphereGeometry(orbR * 0.08, 10, 8), eyeMat);
      rightEye.position.set(orbR * 0.56, orbR * 0.58, -orbR * 0.24);
      return;
    }

    if (shape === 'visor') {
      // Matte crewmate suit + curved glossy cyan glass visor + rounded backpack
      const suit = this.addOwnedMesh(
        g,
        new THREE.CapsuleGeometry(orbR * 0.62, orbR * 0.52, 10, 20),
        this.orbBodyMat
      );
      suit.position.x = orbR * 0.08;
      const pack = this.addOwnedMesh(
        g,
        new THREE.CapsuleGeometry(orbR * 0.26, orbR * 0.42, 8, 14),
        this.orbBodyMat
      );
      pack.position.set(-orbR * 0.58, -orbR * 0.05, 0);
      const visorMat = new THREE.MeshPhysicalMaterial({
        color: '#7DD3FC',
        metalness: 0.2,
        roughness: 0.06,
        clearcoat: 1.0,
        emissive: new THREE.Color('#38BDF8'),
        emissiveIntensity: 0.24,
      });
      const visorGeo = new THREE.SphereGeometry(orbR * 0.44, 20, 14);
      visorGeo.scale(1.15, 0.72, 0.76);
      const visor = this.addOwnedMesh(g, visorGeo, visorMat, true);
      visor.position.set(orbR * 0.36, orbR * 0.26, orbR * 0.36);
      return;
    }

    if (shape === 'rocket') {
      // Lathe-turned sleek fuselage + contrast nosecone + 3 swept fins + sapphire porthole
      const hullPts = [
        new THREE.Vector2(0.0, -orbR * 0.92),
        new THREE.Vector2(orbR * 0.36, -orbR * 0.84),
        new THREE.Vector2(orbR * 0.52, -orbR * 0.22),
        new THREE.Vector2(orbR * 0.48, orbR * 0.42),
        new THREE.Vector2(orbR * 0.32, orbR * 0.72),
        new THREE.Vector2(0.0, orbR * 1.18),
      ];
      this.addOwnedMesh(g, new THREE.LatheGeometry(hullPts, 20), this.orbBodyMat);
      const finGeo = new THREE.BoxGeometry(orbR * 0.44, orbR * 0.52, orbR * 0.08);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const fin = this.addOwnedMesh(g, finGeo, this.orbTrimMat);
        fin.position.set(Math.cos(a) * orbR * 0.54, -orbR * 0.58, Math.sin(a) * orbR * 0.54);
        fin.rotation.y = -a;
        fin.rotation.z = -0.35;
      }
      const porthole = this.addOwnedMesh(
        g,
        new THREE.TorusGeometry(orbR * 0.2, orbR * 0.045, 8, 20),
        this.orbTrimMat
      );
      porthole.position.set(0, orbR * 0.16, orbR * 0.48);
      return;
    }

    if (shape === 'coin') {
      // Stepped minted medallion with raised rim & embossed diamond center
      const coinPts = [
        new THREE.Vector2(0.0, -orbR * 0.16),
        new THREE.Vector2(orbR * 0.84, -orbR * 0.16),
        new THREE.Vector2(orbR * 0.96, -orbR * 0.22),
        new THREE.Vector2(orbR * 1.04, -orbR * 0.18),
        new THREE.Vector2(orbR * 1.04, orbR * 0.18),
        new THREE.Vector2(orbR * 0.96, orbR * 0.22),
        new THREE.Vector2(orbR * 0.84, orbR * 0.16),
        new THREE.Vector2(0.0, orbR * 0.16),
      ];
      const coinGeo = new THREE.LatheGeometry(coinPts, 36);
      coinGeo.rotateX(Math.PI / 2);
      this.addOwnedMesh(g, coinGeo, this.orbBodyMat);
      const relief = this.addOwnedMesh(g, new THREE.OctahedronGeometry(orbR * 0.36, 0), this.orbTrimMat);
      relief.scale.set(0.85, 1.15, 0.35);
      relief.position.z = orbR * 0.16;
      return;
    }

    if (shape === 'ufo') {
      // Sleek lathe-turned metallic saucer + translucent dome + 6 minimal rim beads
      const saucerPts = [
        new THREE.Vector2(0.0, -orbR * 0.32),
        new THREE.Vector2(orbR * 0.65, -orbR * 0.24),
        new THREE.Vector2(orbR * 1.24, -orbR * 0.02),
        new THREE.Vector2(orbR * 1.18, orbR * 0.1),
        new THREE.Vector2(orbR * 0.56, orbR * 0.24),
        new THREE.Vector2(0.0, orbR * 0.26),
      ];
      this.addOwnedMesh(g, new THREE.LatheGeometry(saucerPts, 28), this.orbBodyMat);
      const domeMat = new THREE.MeshPhysicalMaterial({
        color: '#A7F3D0',
        metalness: 0.12,
        roughness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.82,
      });
      const dome = this.addOwnedMesh(
        g,
        new THREE.SphereGeometry(orbR * 0.52, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        domeMat,
        true
      );
      dome.position.y = orbR * 0.16;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const bead = this.addOwnedMesh(g, new THREE.SphereGeometry(orbR * 0.075, 8, 6), this.orbTrimMat);
        bead.position.set(Math.cos(a) * orbR * 1.02, -orbR * 0.02, Math.sin(a) * orbR * 1.02);
      }
      return;
    }

    if (shape === 'snowflake') {
      // Precision 6-axis cut ice crystal + central faceted diamond jewel
      this.addOwnedMesh(g, createExtrudedOrbShapeGeometry('snowflake', orbR), this.orbBodyMat);
      const center = this.addOwnedMesh(g, new THREE.OctahedronGeometry(orbR * 0.34, 0), this.orbCoreMat);
      center.scale.set(1, 1, 0.55);
      center.position.z = orbR * 0.36;
      return;
    }

    // Classic architectural & sculpted geometric shapes (circle, diamond, prism, ring, star, origami, hexagon, crescent, nova, shuriken, neural)
    this.addOwnedMesh(g, createExtrudedOrbShapeGeometry(shape, orbR), this.orbBodyMat);

    // Subtle precision horological equatorial inlay on classic radial silhouettes
    if (shape === 'circle' || shape === 'diamond' || shape === 'hexagon' || shape === 'nova') {
      const inlay = this.addOwnedMesh(
        g,
        new THREE.TorusGeometry(orbR * 1.05, orbR * 0.036, 10, 40),
        this.orbTrimMat
      );
      inlay.rotation.x = Math.PI / 2.2;
    }
  }

  public setSkin(skin: GameSkin): void {
    this.skin = skin;
    this.applyOrbAppearance(skin);
  }

  public setTrailStyle(trailStyle: TrailStyleId): void {
    this.trailStyle = trailStyle;
    this.trailRingMesh.visible = trailStyle === 'rings';
  }

  public setBackgroundWorld(worldId: BackgroundWorldId): void {
    const nextWorld = getBackgroundWorldById(worldId);
    if (nextWorld.id === this.world.id) return;
    this.world = nextWorld;
    this.rebuildBackgroundWorld();
    this.applyWorldTheme();
  }

  private updateSkyAndFog(): void {
    const t = this.world.theme;
    this.bgBaseColorScratch.set(t.bgBottom).lerp(_col.set(t.bgTop), 0.45);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.bgBaseColorScratch);
    } else {
      this.scene.background = this.bgBaseColorScratch.clone();
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.bgBaseColorScratch);
      this.scene.fog.density = this.world.isDark ? 0.0135 : 0.0105;
    } else {
      this.scene.fog = new THREE.FogExp2(
        this.bgBaseColorScratch.clone(),
        this.world.isDark ? 0.0135 : 0.0105
      );
    }

    this.backdropMat.uniforms.uTopColor.value.set(t.bgTop);
    this.backdropMat.uniforms.uBottomColor.value.set(t.bgBottom);
    this.backdropMat.uniforms.uAccentColor.value.set(this.world.accentColor);
    this.backdropMat.uniforms.uSecondaryColor.value.set(t.propSecondary);
    this.backdropMat.uniforms.uIsDark.value = this.world.isDark ? 1.0 : 0.0;
    this.backdropMat.uniforms.uStarIntensity.value = 0;
    this.backdropMat.uniforms.uSlipstream.value = 0;
    this.lastAppliedAltitude = -1;
  }

  /**
   * Smoothly evolves sky gradient, horizon fog, studio rim light, corridor tint,
   * starlight, and atmospheric slipstream as the player climbs higher (zero-GC).
   */
  private updateDynamicAltitudeAtmosphere(altitude: number): void {
    if (Math.abs(altitude - this.lastAppliedAltitude) < 0.25) return;
    this.lastAppliedAltitude = altitude;

    const t = this.world.theme;
    const isDark = this.world.isDark;
    const sample = computeAltitudeAtmosphere(
      altitude,
      {
        bgTop: t.bgTop,
        bgBottom: t.bgBottom,
        accentColor: this.world.accentColor,
        secondaryColor: t.propSecondary,
      },
      isDark
    );

    this.backdropMat.uniforms.uTopColor.value.setRGB(
      sample.topRgb.r,
      sample.topRgb.g,
      sample.topRgb.b
    );
    this.backdropMat.uniforms.uBottomColor.value.setRGB(
      sample.bottomRgb.r,
      sample.bottomRgb.g,
      sample.bottomRgb.b
    );
    this.backdropMat.uniforms.uAccentColor.value.setRGB(
      sample.accentRgb.r,
      sample.accentRgb.g,
      sample.accentRgb.b
    );
    this.backdropMat.uniforms.uSecondaryColor.value.setRGB(
      sample.secondaryRgb.r,
      sample.secondaryRgb.g,
      sample.secondaryRgb.b
    );
    this.backdropMat.uniforms.uStarIntensity.value = sample.starIntensity;
    this.backdropMat.uniforms.uSlipstream.value = sample.slipstreamIntensity;

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setRGB(sample.fogRgb.r, sample.fogRgb.g, sample.fogRgb.b);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setRGB(sample.fogRgb.r, sample.fogRgb.g, sample.fogRgb.b);
      const baseDensity = isDark ? 0.0135 : 0.0105;
      this.scene.fog.density = baseDensity * sample.fogDensityScale;
    }

    // Harmonize ambient hemisphere ground bounce, rim light & corridor depth rings with elevation
    if (isDark) {
      this.hemiLight.groundColor.setRGB(
        sample.bottomRgb.r * 1.15,
        sample.bottomRgb.g * 1.15,
        sample.bottomRgb.b * 1.25
      );
    } else {
      this.hemiLight.groundColor.setRGB(sample.topRgb.r, sample.topRgb.g, sample.topRgb.b);
    }
    this.rimLight.color.setRGB(sample.rimRgb.r, sample.rimRgb.g, sample.rimRgb.b);
    if (this.softboxSide) {
      this.softboxSide.color.setRGB(sample.rimRgb.r, sample.rimRgb.g, sample.rimRgb.b);
    }

    // Subtle elevation tint on corridor depth rings & background motes so speed & height pop
    _col.set(t.ink);
    this.corridorRingMat.color
      .copy(_col)
      .lerp(this.rimLight.color, Math.min(0.65, sample.blendStrength * 0.72));
    this.corridorRingMat.opacity =
      (isDark ? 0.16 : 0.09) + sample.altitudeProgress * (isDark ? 0.08 : 0.055);
  }

  /** Updates ONLY the 3D environment, studio lighting, world architecture & world-harmonized gameplay elements. */
  private applyWorldTheme(): void {
    const w = this.world;
    const t = w.theme;
    const isDark = w.isDark;

    this.updateSkyAndFog();

    // Studio lighting rig calibrated strictly to the active Background World
    this.hemiLight.color.set(isDark ? '#D6EAFF' : '#FFFFFF');
    this.hemiLight.groundColor.set(isDark ? '#162032' : t.bgTop);
    this.hemiLight.intensity = isDark ? 0.92 : 1.04;
    this.keyLight.intensity = isDark ? 1.85 : 1.5;
    this.rimLight.color.set(w.accentColor);
    this.rimLight.intensity = isDark ? 1.15 : 0.78;

    if (this.softboxTop) {
      this.softboxTop.intensity = isDark ? 3.0 : 2.0;
      this.softboxTop.color.set(isDark ? '#F8FAFC' : '#FFFBF2');
    }
    if (this.softboxSide) {
      this.softboxSide.intensity = isDark ? 2.0 : 1.3;
      this.softboxSide.color.set(w.accentColor);
    }

    const sweetHex = isDark ? '#FFCA3A' : '#D97706';
    const prismHex = isDark ? '#2EE6B8' : '#0D9488';
    const tetherHex = isDark ? '#E2F1F8' : '#334155';

    // Title Astrolabe & Corridor Architecture
    this.titleStageMat.color.set(t.ink);
    this.titleStageMat.opacity = isDark ? 0.28 : 0.18;
    this.titleStageAccentMat.color.set(w.accentColor);
    this.titleStageAccentMat.emissive.set(w.accentColor);
    this.titleStageGlowMat.color.set(w.accentColor);
    this.titleStageGlowMat.opacity = isDark ? 0.18 : 0.12;

    this.corridorRingMat.color.set(t.ink);
    this.corridorRingMat.opacity = isDark ? 0.16 : 0.09;

    this.railMat.color.set(t.ink);
    this.railMat.opacity = isDark ? 0.18 : 0.11;
    this.trackMat.color.set(t.ink);
    this.trackMat.opacity = isDark ? 0.22 : 0.14;
    this.bestLineMat.color.set(sweetHex);
    this.bestLineMat.emissive.set(sweetHex);
    this.abyssMat.color.set(w.accentColor);

    this.sweetMat.color.set(sweetHex);
    this.sweetMat.emissive.set(sweetHex);
    this.feverHaloMat.color.set(sweetHex);
    this.feverHaloMat.emissive.set(sweetHex);
    this.shieldDomeMat.color.set(prismHex);
    this.shieldDomeMat.emissive.set(prismHex);

    this.tetherMat.color.set(tetherHex);
    this.tetherMat.emissive.set(sweetHex);
    this.tetherSheathMat.color.set(sweetHex);
    this.previewTetherMat.color.set(sweetHex);

    // Anchors, Collectibles, Gates & Hazards harmonized with Obsidian Celestia / Gallery register
    this.anchorBodyMat.color.set(isDark ? '#0F1E2D' : '#FAF8F4');
    this.anchorCollarMat.color.set(isDark ? '#86A5B8' : '#B8A88E');
    this.anchorClassicMat.color.set(isDark ? '#2EE6B8' : '#0F766E');
    this.anchorClassicMat.emissive.set(isDark ? '#2EE6B8' : '#0F766E');
    this.anchorPulseMat.color.set(isDark ? '#FFCA3A' : '#D97706');
    this.anchorPulseMat.emissive.set(isDark ? '#FFCA3A' : '#D97706');
    this.anchorDrifterMat.color.set(isDark ? '#38BDF8' : '#0284C7');
    this.anchorDrifterMat.emissive.set(isDark ? '#38BDF8' : '#0284C7');
    this.anchorWarpMat.color.set(isDark ? '#B983FF' : '#7C3AED');
    this.anchorWarpMat.emissive.set(isDark ? '#B983FF' : '#7C3AED');
    this.anchorStartMat.color.set(isDark ? '#F2F8FB' : '#1C1917');

    this.shardMat.color.set(isDark ? '#FFCA3A' : '#D97706');
    this.shardMat.emissive.set(isDark ? '#F59E0B' : '#B45309');
    this.shardGlowMat.color.set(isDark ? '#FFCA3A' : '#F59E0B');
    this.shardGlowMat.opacity = isDark ? 0.28 : 0.16;

    this.shieldPickupMat.color.set(isDark ? '#2EE6B8' : '#0284C7');
    this.shieldPickupMat.emissive.set(isDark ? '#14B8A6' : '#0369A1');

    this.gatePylonMat.color.set(prismHex);
    this.gatePylonMat.emissive.set(prismHex);
    this.gateBeamMat.color.set(prismHex);
    this.gateBeamMat.opacity = isDark ? 0.28 : 0.2;

    this.hazardCoreMat.color.set(isDark ? '#2A0F19' : '#3B151E');
    this.hazardSpikeMat.color.set(isDark ? '#FF3B5C' : '#DC2626');
    this.hazardSpikeMat.emissive.set(isDark ? '#F43F5E' : '#B91C1C');

    this.bgPropMat.color.set('#FFFFFF');
    this.bgPropMat.metalness = isDark ? 0.42 : 0.18;
    this.bgPropMat.roughness = isDark ? 0.4 : 0.56;
    this.bgMoteMat.opacity = isDark ? 0.52 : 0.34;

    this.applyWorldPropColors();

    // Keep orb glow/fresnel contrast harmonized with world brightness without altering orb colors
    this.orbBodyMat.emissiveIntensity = isDark ? 0.24 : 0.1;
    this.heroFresnelMat.uniforms.uIntensity.value = isDark ? 0.46 : 0.24;
    this.heroGlowMat.opacity = isDark ? 0.24 : 0.11;
    this.heroAuraGlintMat.uniforms.uIsDark.value = isDark ? 1.0 : 0.0;
    this.heroAuraShardMat.emissiveIntensity =
      this.orbAuraConfig.emissiveBoost * (isDark ? 1.15 : 0.65);
  }

  /** Updates ONLY the Hero Orb geometry, PBR material finish, orb glow & 3D aura. Never changes the World! */
  private applyOrbAppearance(skin: GameSkin): void {
    const p = skin.palette;
    const finish = getFinishPbrParams(skin.materialFinish);

    if (skin.orbShape !== this.currentOrbShape || this.heroBodyGroup.children.length === 0) {
      this.currentOrbShape = skin.orbShape;
      this.rebuildHeroOrbAssembly(skin.orbShape);
    }

    const useFlatFacets =
      skin.orbShape === 'diamond' ||
      skin.orbShape === 'neural' ||
      skin.orbShape === 'origami' ||
      skin.orbShape === 'disco';
    if (this.orbBodyMat.flatShading !== useFlatFacets) {
      this.orbBodyMat.flatShading = useFlatFacets;
      this.orbBodyMat.needsUpdate = true;
    }

    this.orbBodyMat.color.set(p.orbCore);
    this.orbBodyMat.emissive.set(p.orbCore);
    this.orbBodyMat.emissiveIntensity = this.world.isDark ? 0.24 : 0.1;
    this.orbBodyMat.metalness = finish.metalness;
    this.orbBodyMat.roughness = finish.roughness;
    this.orbBodyMat.clearcoat = finish.clearcoat;
    this.orbBodyMat.clearcoatRoughness = finish.clearcoatRoughness;
    this.orbBodyMat.iridescence = finish.iridescence;

    this.orbTrimMat.color.set(p.orbRing);
    this.orbLight.color.set(p.orbCore);
    this.heroFresnelMat.uniforms.uColor.value.set(p.orbCore);
    this.heroFresnelMat.uniforms.uIntensity.value = this.world.isDark ? 0.46 : 0.24;
    this.heroGlowMat.color.set(p.orbCore);
    this.heroGlowMat.opacity = this.world.isDark ? 0.24 : 0.11;

    // Keep silhouettes crisp and uncrowded:
    // - Hide spherical Fresnel wrap on sculpted/novelty shapes
    // - Show hairline gimbal ONLY on classic shapes without a bespoke aura
    const sculptedSilhouette =
      skin.orbShape === 'voxel' ||
      skin.orbShape === 'toiletRoll' ||
      skin.orbShape === 'ducky' ||
      skin.orbShape === 'ufo' ||
      skin.orbShape === 'boba' ||
      skin.orbShape === 'snowflake' ||
      skin.orbShape === 'rocket' ||
      skin.orbShape === 'visor' ||
      skin.orbShape === 'donut' ||
      skin.orbShape === 'saturn' ||
      skin.orbShape === 'ornament' ||
      skin.orbShape === 'beachball' ||
      skin.orbShape === 'coin';
    this.heroFresnelMesh.visible = !sculptedSilhouette;
    this.heroGimbalOuter.visible = !sculptedSilhouette && skin.auraStyle === 'none';

    this.syncAuraVisibility(skin.auraStyle);

    // Update bespoke high-tier 3D particle aura configuration strictly from the active Orb
    this.orbAuraConfig = resolveOrbParticleAuraConfig(skin);
    this.heroAuraShardMat.emissive.set(this.orbAuraConfig.colors[0]);
    this.heroAuraShardMat.emissiveIntensity =
      this.orbAuraConfig.emissiveBoost * (this.world.isDark ? 1.15 : 0.65);
    this.heroAuraGlintMat.uniforms.uShape.value = this.orbAuraConfig.glintShape;
    this.heroAuraGlintMat.uniforms.uIsDark.value = this.world.isDark ? 1.0 : 0.0;
    this.heroAuraShardMesh.visible = this.orbAuraConfig.enabled;
    this.heroAuraGlintPoints.visible = this.orbAuraConfig.enabled;
  }

  private syncAuraVisibility(style: OrbAuraStyle): void {
    this.auraSatellitesGroup.visible = style === 'satellites';
    this.auraCrownRingGroup.visible = style === 'crownRing';
    this.auraPrismHaloGroup.visible = style === 'prismHalo';
    this.auraSolarCoronaGroup.visible = style === 'solarCorona';
    this.auraBubblesGroup.visible = style === 'bubbles';
    this.auraSprinklesGroup.visible = style === 'sprinkles';
    this.auraDiamondHandsGroup.visible = style === 'diamondHands';
    this.auraAlertPingGroup.visible = style === 'alertPing';
  }

  public resize(width: number, height: number): void {
    this.viewWidth = Math.max(320, Math.round(width));
    this.viewHeight = Math.max(400, Math.round(height));
    this.camera.aspect = this.viewWidth / this.viewHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.viewWidth, this.viewHeight, false);
  }

  public projectWorldToScreen(worldX: number, worldY: number): { x: number; y: number } {
    _v1.set(worldX * WORLD_TO_3D, -worldY * WORLD_TO_3D, 0.35);
    _v1.project(this.camera);
    return {
      x: (_v1.x * 0.5 + 0.5) * this.viewWidth,
      y: (-_v1.y * 0.5 + 0.5) * this.viewHeight,
    };
  }

  /** Software-WebGL fence sync pacing (from threejs skill) */
  public scheduleAfterDraw(cb: () => void): number {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          window.setTimeout(cb, 75);
        }
      };
      return window.setTimeout(poll, 5);
    }
    return window.setTimeout(cb, 80);
  }

  public renderFrame(state: SceneFrameState): void {
    if (this.contextLost) return;

    // Adaptive pixel-ratio governor for high-DPI mobile GPUs (e.g. iPhone 16 Pro 3x OLED)
    if (this.renderProfile.adaptiveDprEnabled && !state.isTitle) {
      this.perfFrameAccumMs += state.dt * 1000;
      this.perfFrameCount++;
      if (this.perfFrameCount >= 60) {
        const avgMs = this.perfFrameAccumMs / this.perfFrameCount;
        this.perfFrameAccumMs = 0;
        this.perfFrameCount = 0;
        const nextDpr = stepAdaptiveDpr(
          this.currentWebGlDpr,
          avgMs,
          this.renderProfile.minWebGlDpr,
          this.renderProfile.maxWebGlDpr
        );
        if (Math.abs(nextDpr - this.currentWebGlDpr) >= 0.05) {
          this.currentWebGlDpr = nextDpr;
          this.renderer.setPixelRatio(this.currentWebGlDpr);
          this.renderer.setSize(this.viewWidth, this.viewHeight, false);
        }
      }
    }

    const dt = Math.min(0.05, Math.max(0.001, state.dt));
    const camTargetY = -state.cameraY * WORLD_TO_3D;
    const camTargetX = state.isTitle
      ? state.cursorParallaxX * 1.45
      : state.orbX * WORLD_TO_3D * 0.14;

    // Frame-rate independent exponential camera & altitude atmosphere damping
    const targetAlt = state.isTitle ? 0 : Math.max(0, state.altitude);
    const altDamp = 1 - Math.exp(-(state.isTitle ? 6.0 : 3.2) * dt);
    if (Math.abs(targetAlt - this.smoothAltitude) > 220) {
      // Snap cleanly on run restart or instant zone jump
      this.smoothAltitude = targetAlt;
    } else {
      this.smoothAltitude += (targetAlt - this.smoothAltitude) * altDamp;
    }
    const altitudePace = computeAltitudePace(this.smoothAltitude);

    const dampK = 1 - Math.exp(-8.5 * altitudePace.cameraFollowMultiplier * dt);
    this.prevSmoothCamY = this.smoothCamY;
    this.smoothCamY += (camTargetY - this.smoothCamY) * dampK;
    this.smoothCamX += (camTargetX - this.smoothCamX) * dampK;

    // Monotonic flow & integrated parallax accumulators so accelerating speed never stutters or jumps
    const camDeltaY = this.smoothCamY - this.prevSmoothCamY;
    const parallaxScale = state.isTitle ? 1 : altitudePace.parallaxSpeedScale;
    this.bgFlowAccum += dt * (state.isTitle ? 1 : 1 + (parallaxScale - 1) * 1.15);
    this.bgRushOffset += dt * Math.max(0, parallaxScale - 1) * 2.4;
    const moteVel = state.isTitle ? 0.85 : 0.85 - Math.max(0, parallaxScale - 1) * 4.6;
    this.bgMoteOffset += dt * moteVel;
    if (Math.abs(camDeltaY) > 25) {
      this.bgScrollAccum = this.smoothCamY;
    } else {
      this.bgScrollAccum += camDeltaY * parallaxScale;
    }

    // Responsive camera distance so full WORLD_WIDTH fits cleanly on narrow 390px mobile AND 1440px desktop
    const aspect = this.viewWidth / this.viewHeight;
    const isStudioDesktop = Boolean(state.isTitle && state.studioOpen && this.viewWidth >= 1024);
    const isStudioMobile = Boolean(state.isTitle && state.studioOpen && this.viewWidth < 1024);

    // Shift camera gracefully when ORBITA Atelier boutique is open so the live 3D orb frames unobstructed
    const targetStudioShiftX = isStudioDesktop ? Math.min(7.4, Math.max(4.8, aspect * 3.8)) : 0;
    const targetStudioShiftY = isStudioMobile ? -8.6 : 0;
    const targetStudioZoom = isStudioDesktop ? 7.6 : isStudioMobile ? 3.5 : 0;
    const studioDamp = 1 - Math.exp(-7.5 * dt);
    this.smoothStudioShiftX += (targetStudioShiftX - this.smoothStudioShiftX) * studioDamp;
    this.smoothStudioShiftY += (targetStudioShiftY - this.smoothStudioShiftY) * studioDamp;
    this.smoothStudioZoom += (targetStudioZoom - this.smoothStudioZoom) * studioDamp;

    const altitudeFovBonus = state.isTitle ? 0 : altitudePace.fovBonusDeg;
    const baseFov = 46 + altitudeFovBonus;
    const targetFov = state.hyperDash ? baseFov + 4.8 : state.feverActive ? baseFov + 2.4 : baseFov;
    this.smoothFov += (targetFov - this.smoothFov) * (1 - Math.exp(-6 * dt));
    if (Math.abs(this.camera.fov - this.smoothFov) > 0.04) {
      this.camera.fov = this.smoothFov;
      this.camera.updateProjectionMatrix();
    }

    const halfFovRad = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const minVisibleHalfW = WORLD_HALF_WIDTH * WORLD_TO_3D + 1.8;
    const distForWidth = minVisibleHalfW / (Math.tan(halfFovRad) * Math.max(0.42, aspect));
    const distForHeight = 32;
    const camZ = Math.max(20, Math.max(distForHeight, Math.min(54, distForWidth)) - this.smoothStudioZoom);

    const shakeX3 = state.shakeX * WORLD_TO_3D;
    const shakeY3 = -state.shakeY * WORLD_TO_3D;
    const tiltYOffset = state.isTitle ? -1.2 + state.cursorParallaxY * 0.65 : -2.6;

    const camPosX = this.smoothCamX + this.smoothStudioShiftX + shakeX3;
    const camPosY = this.smoothCamY + this.smoothStudioShiftY + tiltYOffset + shakeY3;
    const lookX = this.smoothCamX * 0.45 + this.smoothStudioShiftX + shakeX3 * 0.4;
    const lookY = this.smoothCamY + this.smoothStudioShiftY + 0.6 + shakeY3 * 0.4;

    this.camera.position.set(camPosX, camPosY, camZ);
    this.camera.lookAt(lookX, lookY, 0);
    if (Math.abs(state.shakeRoll) > 0.0001) {
      this.camera.rotateZ(state.shakeRoll);
    }

    // Shift sky gradient, horizon fog, lighting & stars seamlessly with climbing altitude
    this.updateDynamicAltitudeAtmosphere(this.smoothAltitude);

    // Update GLSL Atmospheric Backdrop plane so it fills frustum seamlessly at every aspect ratio
    this.smoothFeverMix += ((state.feverActive ? 1 : 0) - this.smoothFeverMix) * (1 - Math.exp(-4.5 * dt));
    const backdropDist = camZ + 44;
    const backdropH = 2 * Math.tan(halfFovRad) * backdropDist * 1.18;
    const backdropW = backdropH * Math.max(aspect, 0.55) * 1.15;
    this.backdropMesh.position.set(lookX, lookY, -44);
    this.backdropMesh.scale.set(backdropW, backdropH, 1);
    this.backdropMat.uniforms.uTime.value = state.elapsedTime;
    this.backdropMat.uniforms.uFlowTime.value = this.bgFlowAccum;
    this.backdropMat.uniforms.uScrollY.value = this.bgScrollAccum;
    this.backdropMat.uniforms.uFever.value = this.smoothFeverMix;

    // Move studio key light, softboxes & corridor rails with camera ascent
    this.keyLight.position.set(14, this.smoothCamY + 18, 24);
    this.keyLight.target.position.set(0, this.smoothCamY, 0);
    this.keyLight.target.updateMatrixWorld();

    if (this.softboxTop) {
      this.softboxTop.position.set(0, this.smoothCamY + 14, 14);
      this.softboxTop.lookAt(0, this.smoothCamY, 0);
    }
    if (this.softboxSide) {
      this.softboxSide.position.set(-16, this.smoothCamY + 2, 10);
      this.softboxSide.lookAt(0, this.smoothCamY, 0);
    }

    // Animate 3D Title Astrolabe Stage (strictly title-only so gameplay stays distraction-free)
    this.titleStageGroup.visible = state.isTitle;
    if (this.titleStageGroup.visible) {
      this.smoothTitleStageScale += (1 - this.smoothTitleStageScale) * (1 - Math.exp(-9 * dt));
      this.titleStageGroup.position.set(
        -state.cursorParallaxX * 0.45,
        this.smoothCamY + 0.1 + state.cursorParallaxY * 0.35,
        -2.5
      );
      this.titleStageGroup.scale.setScalar(0.86 + this.smoothTitleStageScale * 0.14);
      this.titleRingOuter.rotation.z = state.elapsedTime * 0.14;
      this.titleRingOuter.rotation.y = state.cursorParallaxX * 0.18;
      this.titleRingInner.rotation.z = -state.elapsedTime * 0.26;
      this.titleRingInner.rotation.x = 0.44 + state.cursorParallaxY * 0.18;
      this.titleRingHalo.rotation.z = state.elapsedTime * 0.07;
    } else {
      this.smoothTitleStageScale = 0;
    }

    this.leftRail.position.y = this.smoothCamY;
    this.rightRail.position.y = this.smoothCamY;
    this.leftRail.visible = !state.isTitle;
    this.rightRail.visible = !state.isTitle;

    // 3D Corridor Depth Altitude Rings along ascent path (only upload when crossing interval)
    this.corridorRings.visible = !state.isTitle;
    if (this.corridorRings.visible) {
      const ringSpacing = 9.5;
      const baseIndex = Math.floor(this.smoothCamY / ringSpacing);
      if (baseIndex !== this.lastCorridorBaseIndex) {
        this.lastCorridorBaseIndex = baseIndex;
        for (let i = 0; i < CORRIDOR_RING_COUNT; i++) {
          const ringY = (baseIndex + i - 3) * ringSpacing;
          _dummy.position.set(0, ringY, -2.4);
          _dummy.rotation.set(0.32, 0, 0);
          _dummy.scale.set(1, 0.55, 1);
          _dummy.updateMatrix();
          this.corridorRings.setMatrixAt(i, _dummy.matrix);
        }
        this.corridorRings.instanceMatrix.needsUpdate = true;
      }
    }

    // Best Altitude Ghost Ribbon
    if (!state.isTitle && state.bestAltitude > 25) {
      const bestWorldY = state.bestAltitude * 10 * WORLD_TO_3D;
      this.bestAltitudeRibbon.position.set(0, bestWorldY, -0.35);
      this.bestAltitudeRibbon.visible = Math.abs(bestWorldY - this.smoothCamY) < 28;
    } else {
      this.bestAltitudeRibbon.visible = false;
    }

    // Rising Abyss Plane
    if (!state.isTitle) {
      this.abyssPlane.visible = true;
      this.abyssPlane.position.y = -state.abyssY * WORLD_TO_3D - 5;
    } else {
      this.abyssPlane.visible = false;
    }

    // Update Hero Orb
    const ox = state.orbX * WORLD_TO_3D;
    const oy = -state.orbY * WORLD_TO_3D;
    this.heroGroup.visible = state.orbVisible;
    this.heroGroup.position.set(ox, oy, 0.25);

    const speed = Math.hypot(state.orbVx, state.orbVy);
    const bankZ = state.tetheredAnchor
      ? -state.orbitAngle
      : Math.atan2(-state.orbVy, state.orbVx) - Math.PI / 2;

    this.heroGroup.scale.set(state.orbScaleX, state.orbScaleY, 1);
    const keepUpright =
      this.currentOrbShape === 'ducky' ||
      this.currentOrbShape === 'boba' ||
      this.currentOrbShape === 'visor' ||
      this.currentOrbShape === 'ornament' ||
      this.currentOrbShape === 'ufo' ||
      this.currentOrbShape === 'toiletRoll';
    this.heroBodyGroup.rotation.z = keepUpright
      ? Math.sin(state.elapsedTime * 1.4) * 0.14
      : bankZ;
    this.heroBodyGroup.rotation.y = state.elapsedTime * 1.15;
    this.heroBodyGroup.rotation.x = Math.sin(state.elapsedTime * 1.4) * 0.18;

    if (this.heroGimbalOuter.visible) {
      this.heroGimbalOuter.rotation.x = state.elapsedTime * 1.6;
      this.heroGimbalOuter.rotation.y = state.elapsedTime * 1.1;
    }

    this.heroShieldDome.visible = state.shieldCount > 0;
    if (this.heroShieldDome.visible) {
      const pulse = 1 + Math.sin(state.elapsedTime * 4.5) * 0.04;
      this.heroShieldDome.scale.setScalar(pulse);
      this.heroShieldDome.rotation.y = state.elapsedTime * 0.9;
    }

    this.heroFeverGroup.visible = state.feverActive;
    if (state.feverActive) {
      this.heroFeverGroup.rotation.z = state.elapsedTime * 2.8;
      this.heroFeverGroup.rotation.x = Math.sin(state.elapsedTime * 3.5) * 0.4;
    }

    // Animate active prestige 3D aura with calm, horological precision
    if (this.auraSatellitesGroup.visible) {
      this.auraSatellitesGroup.rotation.z = state.elapsedTime * 1.45;
      this.auraSatellitesGroup.rotation.y = state.elapsedTime * 0.72;
    } else if (this.auraCrownRingGroup.visible) {
      this.auraCrownRingGroup.rotation.z = -state.elapsedTime * 1.05;
      this.auraCrownRingGroup.rotation.y = Math.sin(state.elapsedTime * 0.9) * 0.35;
    } else if (this.auraPrismHaloGroup.visible) {
      this.auraPrismHaloGroup.rotation.z = state.elapsedTime * 0.95;
      this.auraPrismHaloGroup.rotation.x = Math.cos(state.elapsedTime * 1.1) * 0.35;
      this.auraPrismHaloGroup.rotation.y = state.elapsedTime * 0.95;
    } else if (this.auraSolarCoronaGroup.visible) {
      const coronaPulse = 1 + Math.sin(state.elapsedTime * 3.0) * 0.035;
      this.auraSolarCoronaGroup.scale.setScalar(coronaPulse);
      this.auraSolarCoronaGroup.rotation.z = state.elapsedTime * 1.05;
      this.auraSolarCoronaGroup.rotation.y = Math.sin(state.elapsedTime * 0.9) * 0.2;
    } else if (this.auraBubblesGroup.visible) {
      this.auraBubblesGroup.rotation.z = state.elapsedTime * 0.85;
      this.auraBubblesGroup.position.y = Math.sin(state.elapsedTime * 2.6) * 0.1;
    } else if (this.auraSprinklesGroup.visible) {
      this.auraSprinklesGroup.rotation.z = -state.elapsedTime * 1.25;
      this.auraSprinklesGroup.rotation.x = Math.sin(state.elapsedTime * 1.4) * 0.28;
    } else if (this.auraDiamondHandsGroup.visible) {
      this.auraDiamondHandsGroup.rotation.z = state.elapsedTime * 1.55;
      this.auraDiamondHandsGroup.rotation.y = state.elapsedTime * 0.95;
    } else if (this.auraAlertPingGroup.visible) {
      this.auraAlertPingGroup.position.y = Math.abs(Math.sin(state.elapsedTime * 4.2)) * 0.18;
      const alertScale = 1 + Math.sin(state.elapsedTime * 5.2) * 0.05;
      this.auraAlertPingGroup.scale.setScalar(alertScale);
    }

    // Sync bespoke 3D particle aura around high-tier collectible orbs (zero-GC)
    this.syncOrbAuraParticles(ox, oy, state, speed);

    const worldIsDark = this.world.isDark;
    const worldSweetHex = worldIsDark ? '#FACC15' : '#D97706';
    const worldPrismHex = worldIsDark ? '#22D3EE' : '#0284C7';
    const worldTetherHex = worldIsDark ? '#E2E8F0' : '#334155';

    // Invulnerability pulse blink
    if (state.invuln) {
      this.orbBodyMat.emissiveIntensity = 0.55 + Math.sin(state.elapsedTime * 28) * 0.35;
    } else {
      this.orbBodyMat.emissiveIntensity = state.feverActive
        ? 0.48
        : worldIsDark
          ? 0.24
          : 0.1;
    }

    // Dynamic Fresnel rim shell & figure-ground glow responding to Sweet Spot, Fever & Hyper Dash
    const inSweet = Boolean(state.inSweetSpot);
    const activeAccentHex = state.hyperDash
      ? worldPrismHex
      : state.feverActive || inSweet
        ? worldSweetHex
        : this.skin.palette.orbCore;
    this.heroFresnelMat.uniforms.uColor.value.set(activeAccentHex);
    this.heroFresnelMat.uniforms.uIntensity.value = state.hyperDash
      ? 0.84
      : state.feverActive
        ? 0.78
        : inSweet
          ? 0.68
          : worldIsDark
            ? 0.44
            : 0.22;
    this.heroGlowMat.color.set(activeAccentHex);
    this.heroGlowMat.opacity = state.feverActive || state.hyperDash
      ? 0.38
      : inSweet
        ? 0.28
        : worldIsDark
          ? 0.24
          : 0.13;

    // Orb dynamic point light (balanced strictly against active World light/dark register)
    this.orbLight.position.set(ox, oy, 2.2);
    const baseOrbLight = worldIsDark ? 2.0 : 0.95;
    this.orbLight.intensity = state.feverActive
      ? baseOrbLight + 1.8
      : state.hyperDash
        ? baseOrbLight + 1.5
        : inSweet
          ? baseOrbLight + 0.75
          : baseOrbLight;
    this.orbLight.color.set(activeAccentHex);

    // Update Active Composite Tether Rod + Luminous Energy Sheath + Anchor Clamp Ring
    if (state.tetheredAnchor) {
      const ax = state.tetheredAnchor.x * WORLD_TO_3D;
      const ay = -state.tetheredAnchor.y * WORLD_TO_3D;
      const flexScale = 1 + state.tetherFlex * 0.5;
      this.orientCylinderBetween(this.tetherMesh, ax, ay, 0.12, ox, oy, 0.25, flexScale);
      this.tetherMesh.visible = true;

      this.orientCylinderBetween(
        this.tetherSheathMesh,
        ax,
        ay,
        0.12,
        ox,
        oy,
        0.25,
        flexScale * (inSweet ? 1.38 : 1.02)
      );
      this.tetherSheathMat.color.set(inSweet || state.feverActive ? worldSweetHex : worldTetherHex);
      this.tetherSheathMat.opacity = inSweet ? 0.42 : 0.16;
      this.tetherSheathMesh.visible = true;

      this.tetherClampRing.position.set(ax, ay, 0.14);
      this.tetherClampRing.scale.setScalar(inSweet ? 1.12 + Math.sin(state.elapsedTime * 14) * 0.05 : 0.92);
      this.tetherClampRing.rotation.z = state.elapsedTime * 2.0;
      this.tetherClampRing.visible = true;

      this.previewTetherMesh.visible = false;
    } else {
      this.tetherMesh.visible = false;
      this.tetherSheathMesh.visible = false;
      this.tetherClampRing.visible = false;
      if (state.nearestReachableAnchor && !state.isTitle) {
        const ax = state.nearestReachableAnchor.x * WORLD_TO_3D;
        const ay = -state.nearestReachableAnchor.y * WORLD_TO_3D;
        this.orientCylinderBetween(this.previewTetherMesh, ax, ay, 0.05, ox, oy, 0.15, 1);
        this.previewTetherMesh.visible = true;
      } else {
        this.previewTetherMesh.visible = false;
      }
    }

    // Update Entity Pools
    this.syncAnchors(state);
    this.syncShards(state);
    this.syncGates(state);
    this.syncHazards(state);

    // Update Zero-GC Instanced VFX
    this.syncTrail(state, speed);
    this.syncParticles(state.particles);
    this.syncShockRings(state.rings);
    this.syncBackgroundWorld(this.bgFlowAccum, this.bgScrollAccum, parallaxScale);

    this.renderer.render(this.scene, this.camera);
  }

  private orientCylinderBetween(
    mesh: THREE.Mesh,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    thicknessScale: number
  ): void {
    _v1.set(x1, y1, z1);
    _v2.set(x2, y2, z2);
    _v3.subVectors(_v2, _v1);
    const len = _v3.length();
    if (len < 0.001) {
      mesh.visible = false;
      return;
    }
    mesh.position.copy(_v1).addScaledVector(_v3, 0.5);
    _v3.divideScalar(len);
    _quat.setFromUnitVectors(_up, _v3);
    mesh.quaternion.copy(_quat);
    mesh.scale.set(thicknessScale, len, thicknessScale);
  }

  private syncAnchors(state: SceneFrameState): void {
    let slotIdx = 0;
    for (let i = 0; i < state.anchors.length && slotIdx < ANCHOR_POOL_SIZE; i++) {
      const a = state.anchors[i];
      if (a.expired) continue;
      const ay = -a.y * WORLD_TO_3D;
      if (Math.abs(ay - this.smoothCamY) > 26) continue;

      const slot = this.anchorSlots[slotIdx++];
      slot.group.visible = true;
      slot.group.position.set(a.x * WORLD_TO_3D, ay, 0);

      const coreMat =
        a.type === 'start'
          ? this.anchorStartMat
          : a.type === 'pulse'
            ? this.anchorPulseMat
            : a.type === 'drifter'
              ? this.anchorDrifterMat
              : a.type === 'warp'
                ? this.anchorWarpMat
                : this.anchorClassicMat;
      slot.core.material = coreMat;

      const hitScale = 1 + a.hitFlash * 0.25;
      slot.core.scale.setScalar(hitScale);
      slot.core.rotation.z = state.elapsedTime * (a.spinDir * 1.4);
      slot.core.rotation.y = state.elapsedTime * 1.1;
      slot.collar.rotation.z = -state.elapsedTime * a.spinDir * 1.8;

      const isTethered = state.tetheredAnchor?.id === a.id;
      const isReachable = !state.tetheredAnchor && state.nearestReachableAnchor?.id === a.id;
      const orbitR = a.orbitRadius * WORLD_TO_3D;

      slot.orbitTrack.scale.setScalar(orbitR);
      slot.orbitTrack.visible = isTethered || isReachable || state.isTitle;

      // Sweet-Spot Golden 3D Arc (cached quantized geometry pool -> zero mid-flight GPU realloc)
      slot.sweetArc.visible = isTethered || isReachable || state.isTitle;
      if (slot.sweetArc.visible) {
        const nextGeo = this.getCachedSweetArcGeo(a.sweetArcWidth);
        if (slot.sweetArc.geometry !== nextGeo) {
          slot.sweetArc.geometry = nextGeo;
          slot.sweetArcWidthCached = a.sweetArcWidth;
        }
        slot.sweetArc.scale.setScalar(orbitR);
        // Gameplay angle increases clockwise (Y down); in 3D Y is up, so theta3D = -angle2D
        slot.sweetArc.rotation.z = -(a.sweetAngle + a.sweetArcWidth / 2);
      }

      // Fuse countdown ring when tethered to a non-start anchor
      if (isTethered && a.collapseDuration > 0) {
        const ratio = Math.max(0.05, a.collapseRemaining / a.collapseDuration);
        slot.fuseRing.visible = true;
        slot.fuseRing.scale.setScalar(0.65 + ratio * 0.85);
        slot.fuseRing.rotation.z = state.elapsedTime * 2.4;
      } else {
        slot.fuseRing.visible = false;
      }

      // Drifter guide rail & shuttle wings
      if (a.type === 'drifter' && a.driftRange > 0) {
        slot.driftRail.visible = true;
        slot.driftRail.position.x = (a.baseX - a.x) * WORLD_TO_3D;
        slot.driftRail.scale.x = a.driftRange * 2 * WORLD_TO_3D;
        slot.wings.visible = true;
      } else {
        slot.driftRail.visible = false;
        slot.wings.visible = false;
      }
    }

    for (let i = slotIdx; i < ANCHOR_POOL_SIZE; i++) {
      this.anchorSlots[i].group.visible = false;
    }
  }

  private syncShards(state: SceneFrameState): void {
    let slotIdx = 0;
    for (let i = 0; i < state.shards.length && slotIdx < SHARD_POOL_SIZE; i++) {
      const s = state.shards[i];
      if (s.collected) continue;
      const sy = -s.y * WORLD_TO_3D;
      if (Math.abs(sy - this.smoothCamY) > 25) continue;

      const slot = this.shardSlots[slotIdx++];
      slot.group.visible = true;
      const bob = Math.sin(state.elapsedTime * 2.8 + s.bobPhase) * 0.18;
      slot.group.position.set(s.x * WORLD_TO_3D, sy + bob, 0.18);

      if (s.isCrown) {
        slot.shardGroup.visible = false;
        slot.shieldGroup.visible = false;
        slot.crownGroup.visible = true;
        slot.crownDiadem.rotation.y = state.elapsedTime * 1.9 + s.bobPhase;
        slot.crownDiadem.rotation.z = Math.sin(state.elapsedTime * 1.6 + s.bobPhase) * 0.14;
        slot.crownHalo.rotation.z = -state.elapsedTime * 1.4;
      } else if (s.isShield) {
        slot.shardGroup.visible = false;
        slot.crownGroup.visible = false;
        slot.shieldGroup.visible = true;
        slot.shieldCrest.rotation.y = Math.sin(state.elapsedTime * 1.8 + s.bobPhase) * 0.52;
        slot.shieldRing.rotation.y = -state.elapsedTime * 1.9;
        slot.shieldRing.rotation.z = state.elapsedTime * 0.8;
      } else {
        slot.shieldGroup.visible = false;
        slot.crownGroup.visible = false;
        slot.shardGroup.visible = true;
        slot.shardGem.rotation.y = state.elapsedTime * 2.1 + s.bobPhase;
        slot.shardHalo.rotation.z = -state.elapsedTime * 1.5 + s.bobPhase;
      }
    }

    for (let i = slotIdx; i < SHARD_POOL_SIZE; i++) {
      this.shardSlots[i].group.visible = false;
    }
  }

  private syncGates(state: SceneFrameState): void {
    let slotIdx = 0;
    for (let i = 0; i < state.prismGates.length && slotIdx < GATE_POOL_SIZE; i++) {
      const g = state.prismGates[i];
      const gy = -g.y * WORLD_TO_3D;
      if (Math.abs(gy - this.smoothCamY) > 25) continue;

      const slot = this.gateSlots[slotIdx++];
      slot.group.visible = true;
      slot.group.position.set(g.x * WORLD_TO_3D, gy, 0.08);

      const halfW = (g.width / 2) * WORLD_TO_3D;
      slot.leftPylon.position.x = -halfW;
      slot.rightPylon.position.x = halfW;
      slot.leftPylon.rotation.y = state.elapsedTime * 1.8;
      slot.rightPylon.rotation.y = -state.elapsedTime * 1.8;

      slot.beam.scale.set(halfW * 2, g.passed ? 0.35 + g.flash * 0.8 : 1, 1);
      slot.beam.visible = !g.passed || g.flash > 0.05;
      slot.chevron.visible = !g.passed;
      if (slot.chevron.visible) {
        slot.chevron.position.y = 0.25 + Math.sin(state.elapsedTime * 4.5) * 0.14;
        slot.chevron.rotation.y = state.elapsedTime * 2;
      }
    }

    for (let i = slotIdx; i < GATE_POOL_SIZE; i++) {
      this.gateSlots[i].group.visible = false;
    }
  }

  private syncHazards(state: SceneFrameState): void {
    let slotIdx = 0;
    for (let i = 0; i < state.hazards.length && slotIdx < HAZARD_POOL_SIZE; i++) {
      const h = state.hazards[i];
      const hy = -h.y * WORLD_TO_3D;
      if (Math.abs(hy - this.smoothCamY) > 25) continue;

      const slot = this.hazardSlots[slotIdx++];
      slot.group.visible = true;
      slot.group.position.set(h.x * WORLD_TO_3D, hy, 0.15);

      const phase = getHazardPhaseState(h, state.elapsedTime);
      const rScale = (phase.radius / 14) * 0.95;
      slot.core.scale.setScalar(rScale);
      slot.group.rotation.z = state.elapsedTime * (phase.state === 'active' ? 2.6 : 0.7);
      slot.group.rotation.y = state.elapsedTime * 1.2;

      const spikeScale =
        phase.state === 'active' ? 1.2 : phase.state === 'telegraph' ? 0.65 : 0.22;
      slot.spikesGroup.scale.setScalar(spikeScale);

      slot.warningRing.visible = phase.state !== 'dormant';
      if (slot.warningRing.visible) {
        const ringS = phase.state === 'active' ? 1.48 : 1.05 + phase.intensity * 0.3;
        slot.warningRing.scale.setScalar(ringS);
      }
    }

    for (let i = slotIdx; i < HAZARD_POOL_SIZE; i++) {
      this.hazardSlots[i].group.visible = false;
    }
  }

  private syncTrail(state: SceneFrameState, speed: number): void {
    const count = state.orbVisible ? Math.min(state.trail.length, TRAIL_POOL_SIZE) : 0;
    const style = this.trailStyle;
    const worldSweetHex = this.world.isDark ? '#FFCA3A' : '#D97706';
    const worldPrismHex = this.world.isDark ? '#2EE6B8' : '#0D9488';
    const baseColor = _trailBaseCol.set(
      state.feverActive
        ? worldSweetHex
        : state.hyperDash
          ? worldPrismHex
          : this.skin.palette.trail
    );
    const accentColor = _trailAccentCol.set(worldSweetHex);

    if (count === 0) {
      this.trailMesh.count = 0;
      this.trailRingMesh.count = 0;
      return;
    }

    let ringIdx = 0;
    for (let i = 0; i < count; i++) {

      const pt = state.trail[i];
      const t = 1 - i / Math.max(1, count); // 1 newest (behind orb) -> 0 oldest (tail tip)
      let tx = pt.x * WORLD_TO_3D;
      let ty = -pt.y * WORLD_TO_3D;
      let tz = 0.06 - (1 - t) * 0.4;

      if (style === 'plasma') {
        const wave = Math.sin(i * 0.8 + state.elapsedTime * 14) * 0.42 * t;
        tx += wave;
        tz += Math.cos(i * 0.8 + state.elapsedTime * 14) * 0.25;
      } else if (style === 'lightning') {
        const jitter = Math.sin(i * 17.3 + state.elapsedTime * 35) * 0.38 * (1 - t * 0.5);
        tx += jitter;
      } else if (style === 'sakura') {
        tx += Math.sin(i * 1.1 + state.elapsedTime * 5) * 0.32 * (1 - t);
        ty -= (1 - t) * 0.35;
      } else if (style === 'bubble-bath') {
        tx += Math.sin(i * 1.4 + state.elapsedTime * 4.2) * 0.42 * (1 - t);
        ty += (1 - t) * 0.32;
      } else if (style === 'nyan-rainbow') {
        ty += Math.sin(i * 0.9 + state.elapsedTime * 12) * 0.22;
      } else if (style === 'cash-rain') {
        tx += Math.cos(i * 1.5 + state.elapsedTime * 6) * 0.45 * (1 - t);
        ty -= (1 - t) * 0.28;
      } else if (style === 'tp-streamer') {
        tx += Math.sin(i * 0.9 + state.elapsedTime * 5.2) * 0.34 * (1 - t);
      } else if (style === 'snow-flurries') {
        tx += Math.sin(i * 1.3 + state.elapsedTime * 3.2) * 0.46 * (1 - t);
        ty -= (1 - t) * 0.42;
      } else if (style === 'token-stream') {
        const wave = Math.sin(i * 1.1 + state.elapsedTime * 16) * 0.26 * (1 - t);
        tx += wave;
      }

      _dummy.position.set(tx, ty, tz);

      if (style === 'dotted' && i % 2 === 1) {
        _dummy.scale.setScalar(0);
      } else if (style === 'confetti') {
        const s = (0.35 + t * 0.72) * (i % 2 === 0 ? 1.1 : 0.85);
        _dummy.scale.set(s, s * 0.45, s);
        _dummy.rotation.set(state.elapsedTime * 4 + i, i * 0.9, state.elapsedTime * 3);
      } else if (style === 'sakura') {
        const s = 0.3 + t * 0.8;
        _dummy.scale.set(s * 1.2, s * 0.25, s * 0.7);
        _dummy.rotation.set(i * 0.6 + state.elapsedTime * 3, i * 0.9, state.elapsedTime * 2);
      } else if (style === 'bubble-bath') {
        const s = 0.32 + (1 - t) * 0.78;
        _dummy.scale.setScalar(s);
        _dummy.rotation.set(i * 0.4, state.elapsedTime * 1.5, 0);
      } else if (style === 'nyan-rainbow') {
        const s = 0.45 + t * 0.65;
        _dummy.scale.set(s * 1.25, s * 0.88, s * 0.55);
        _dummy.rotation.set(0, 0, 0);
      } else if (style === 'cash-rain') {
        const s = 0.42 + t * 0.78;
        _dummy.scale.set(s * 1.5, s * 0.16, s * 0.75);
        _dummy.rotation.set(state.elapsedTime * 4.5 + i, i * 1.1, Math.sin(state.elapsedTime * 3 + i));
      } else if (style === 'tp-streamer') {
        const s = 0.48 + t * 0.66;
        _dummy.scale.set(s * 1.4, s * 0.18, s * 1.2);
        _dummy.rotation.set(state.elapsedTime * 2.2 + i * 0.4, i * 0.3, Math.sin(state.elapsedTime * 3 + i) * 0.6);
      } else if (style === 'voxel-pixels') {
        const s = 0.38 + t * 0.68;
        _dummy.scale.set(s, s, s);
        _dummy.rotation.set(0, Math.floor((state.elapsedTime * 2 + i) * 2) * 0.4, 0);
      } else if (style === 'tinsel-glow') {
        const s = 0.28 + t * 0.82;
        _dummy.scale.set(s * 0.75, s * 1.35, s * 0.75);
        _dummy.rotation.set(state.elapsedTime * 5 + i, i * 0.7, state.elapsedTime * 3);
      } else if (style === 'snow-flurries') {
        const s = 0.28 + t * 0.76;
        _dummy.scale.setScalar(s * 0.95);
        _dummy.rotation.set(i * 0.6, state.elapsedTime * 2.2 + i, i * 0.4);
      } else if (style === 'sun-rays') {
        const s = 0.32 + t * 0.85;
        _dummy.scale.set(s * 0.65, s * 1.65, s * 0.65);
        _dummy.rotation.set(0, state.elapsedTime * 3 + i, 0);
      } else if (style === 'token-stream') {
        const s = 0.3 + t * 0.82;
        _dummy.scale.set(s * 0.55, s * 1.55, s * 0.55);
        _dummy.rotation.set(i * 0.3, state.elapsedTime * 6 + i, 0);
      } else if (style === 'stonks-arrows') {
        const s = 0.36 + t * 0.85;
        _dummy.scale.set(s * 0.48, s * 1.85, s * 0.48);
        _dummy.rotation.set(0, state.elapsedTime * 3 + i, 0);
      } else if (style === 'sparks' || style === 'stardust') {
        const s = 0.22 + t * 0.75;
        _dummy.scale.set(s * 0.7, s * 1.35, s * 0.7);
        _dummy.rotation.set(i * 0.5, state.elapsedTime * 5 + i, 0);
      } else if (style === 'rings') {
        _dummy.scale.setScalar(0.18 + t * 0.45);
        _dummy.rotation.set(0, 0, i * 0.3);
      } else {
        const stretch = 1 + Math.min(0.8, speed / 900);
        const s = 0.22 + t * 0.92;
        _dummy.scale.set(s * 0.85, s * stretch, s * 0.85);
        _dummy.rotation.set(i * 0.3, state.elapsedTime * 2, i * 0.4);
      }

      _dummy.updateMatrix();
      this.trailMesh.setMatrixAt(i, _dummy.matrix);

      // Per-instance trail color
      if (style === 'prism' || style === 'nyan-rainbow') {
        _col.copy(PRISM_SPECTRUM[i % PRISM_SPECTRUM.length]);
      } else if (style === 'confetti') {
        _col.copy(CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
      } else if (style === 'sakura') {
        _col.copy(SAKURA_COLORS[i % SAKURA_COLORS.length]);
      } else if (style === 'bubble-bath') {
        _col.copy(BUBBLE_COLORS[i % BUBBLE_COLORS.length]);
      } else if (style === 'cash-rain') {
        _col.copy(CASH_COLORS[i % CASH_COLORS.length]);
      } else if (style === 'tp-streamer') {
        _col.set(i % 4 === 0 ? '#E2E8F0' : '#FFFFFF');
      } else if (style === 'voxel-pixels') {
        _col.set(i % 4 === 0 ? '#38BDF8' : i % 3 === 0 ? '#A16207' : '#22C55E');
      } else if (style === 'tinsel-glow') {
        _col.set(i % 3 === 0 ? '#DC2626' : i % 3 === 1 ? '#16A34A' : '#FACC15');
      } else if (style === 'snow-flurries') {
        _col.set(i % 2 === 0 ? '#FFFFFF' : '#BAE6FD');
      } else if (style === 'sun-rays') {
        _col.set(i % 3 === 0 ? '#FACC15' : i % 3 === 1 ? '#FB923C' : '#06B6D4');
      } else if (style === 'token-stream') {
        _col.set(i % 3 === 0 ? '#22D3EE' : i % 3 === 1 ? '#818CF8' : '#E879F9');
      } else if (style === 'stonks-arrows') {
        _col.set(i % 4 === 0 ? '#FACC15' : i % 2 === 0 ? '#4ADE80' : '#10B981');
      } else if (style === 'stardust') {
        _col.copy(i % 2 === 0 ? PRISM_SPECTRUM[1] : accentColor);
      } else if (style === 'lightning') {
        _col.set(i % 2 === 0 ? '#38BDF8' : '#E0F2FE');
      } else if (style === 'plasma') {
        _col.copy(i % 2 === 0 ? accentColor : baseColor);
      } else {
        _col.copy(baseColor).lerp(accentColor, t * 0.35);
      }
      this.trailMesh.setColorAt(i, _col);

      // Optional expanding gyro rings for the 'rings' trail
      if (style === 'rings' && i % 3 === 0) {
        const rs = 0.45 + (1 - t) * 1.15;
        _dummy.position.set(tx, ty, tz);
        _dummy.rotation.set(0.45, state.elapsedTime * 2 + i, 0);
        _dummy.scale.setScalar(rs);
        _dummy.updateMatrix();
        this.trailRingMesh.setMatrixAt(ringIdx, _dummy.matrix);
        this.trailRingMesh.setColorAt(ringIdx, accentColor);
        ringIdx++;
      }
    }

    this.trailMesh.count = count;
    this.trailMesh.instanceMatrix.needsUpdate = true;
    if (this.trailMesh.instanceColor) this.trailMesh.instanceColor.needsUpdate = true;
    if (style === 'rings') {
      this.trailRingMesh.count = ringIdx;
      if (ringIdx > 0) {
        this.trailRingMesh.instanceMatrix.needsUpdate = true;
        if (this.trailRingMesh.instanceColor) this.trailRingMesh.instanceColor.needsUpdate = true;
      }
    } else {
      this.trailRingMesh.count = 0;
    }
  }

  private syncParticles(particles: RenderParticle[]): void {
    let activeCount = 0;
    const len = Math.min(particles.length, PARTICLE_POOL_SIZE);
    for (let i = 0; i < len; i++) {
      const p = particles[i];
      if (!p || !p.active) continue;
      const progress = p.life / p.maxLife;
      const fade = Math.max(0.01, 1 - progress);
      const baseScale = fade * (p.size / 4.0);
      const pz = 0.35 + p.z * WORLD_TO_3D + fade * 0.25;
      _dummy.position.set(p.x * WORLD_TO_3D, -p.y * WORLD_TO_3D, pz);

      if (p.kind === 'streak') {
        const angle = Math.atan2(-p.vy, p.vx);
        const speedStretch = 1.8 + Math.min(2.6, Math.hypot(p.vx, p.vy) / 140);
        _dummy.rotation.set(0, 0, angle);
        _dummy.scale.set(baseScale * speedStretch, baseScale * 0.32, baseScale * 0.32);
      } else if (p.kind === 'confetti') {
        _dummy.rotation.set(p.rot * 1.4, p.rot * 1.9, p.rot * 0.8);
        _dummy.scale.set(baseScale * 1.45, baseScale * 0.22, baseScale * 0.85);
      } else if (p.kind === 'star') {
        const flare = 1 + Math.sin(progress * Math.PI) * 0.65;
        _dummy.rotation.set(p.rot, p.rot * 1.3, p.rot * 0.9);
        _dummy.scale.setScalar(baseScale * 1.25 * flare);
      } else {
        _dummy.rotation.set(p.rot, p.rot * 0.7, p.rot * 1.2);
        _dummy.scale.setScalar(baseScale);
      }

      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(activeCount, _dummy.matrix);
      _col.set(p.color);
      this.particleMesh.setColorAt(activeCount, _col);
      activeCount++;
    }
    this.particleMesh.count = activeCount;
    if (activeCount > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private syncShockRings(rings: RenderShockRing[]): void {
    let activeCount = 0;
    const len = Math.min(rings.length, RING_POOL_SIZE);
    for (let i = 0; i < len; i++) {
      const r = rings[i];
      if (!r || !r.active) continue;
      const progress = r.life / r.maxLife;
      const rad = (r.radius + (r.maxRadius - r.radius) * (1 - (1 - progress) * (1 - progress))) * WORLD_TO_3D;
      const thickness = Math.max(0.08, 1 - progress);
      _dummy.position.set(r.x * WORLD_TO_3D, -r.y * WORLD_TO_3D, 0.22);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(rad, rad, thickness);
      _dummy.updateMatrix();
      this.shockRingMesh.setMatrixAt(activeCount, _dummy.matrix);
      _col.set(r.color);
      this.shockRingMesh.setColorAt(activeCount, _col);
      activeCount++;
    }
    this.shockRingMesh.count = activeCount;
    if (activeCount > 0) {
      this.shockRingMesh.instanceMatrix.needsUpdate = true;
      if (this.shockRingMesh.instanceColor) this.shockRingMesh.instanceColor.needsUpdate = true;
    }
  }

  private syncBackgroundWorld(
    flowTime: number,
    scrollAccum: number,
    parallaxScale: number
  ): void {
    const wrapY = (baseY: number, parallax: number) => {
      const rel =
        (((baseY - scrollAccum * parallax) % BG_SPAN_Y) + BG_SPAN_Y * 1.5) % BG_SPAN_Y -
        BG_SPAN_Y * 0.5;
      return this.smoothCamY + rel;
    };

    if (this.bgPrimaryInstances) {
      for (let i = 0; i < this.bgPrimaryMeta.length; i++) {
        const m = this.bgPrimaryMeta[i];
        const lanternLift = this.world.propStyle === 'lanterns' ? flowTime * 1.2 : 0;
        const y = wrapY(m.baseY + lanternLift - this.bgRushOffset * 0.55, 0.35);
        const driftX = Math.sin(flowTime * 0.45 + m.driftPhase) * 0.7;
        _dummy.position.set(m.x + driftX, y, m.z);
        _dummy.rotation.set(
          m.rotX + flowTime * m.spinSpeed * 0.5,
          m.rotY + flowTime * m.spinSpeed,
          m.rotZ
        );
        _dummy.scale.set(m.scaleX, m.scaleY, m.scaleZ);
        _dummy.updateMatrix();
        this.bgPrimaryInstances.setMatrixAt(i, _dummy.matrix);
      }
      this.bgPrimaryInstances.instanceMatrix.needsUpdate = true;
    }

    if (this.bgSecondaryInstances) {
      for (let i = 0; i < this.bgSecondaryMeta.length; i++) {
        const m = this.bgSecondaryMeta[i];
        const y = wrapY(m.baseY - this.bgRushOffset * 0.35, 0.22);
        _dummy.position.set(m.x, y, m.z);
        _dummy.rotation.set(m.rotX, m.rotY + flowTime * m.spinSpeed, m.rotZ);
        _dummy.scale.set(m.scaleX, m.scaleY, m.scaleZ);
        _dummy.updateMatrix();
        this.bgSecondaryInstances.setMatrixAt(i, _dummy.matrix);
      }
      this.bgSecondaryInstances.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < this.bgMoteMeta.length; i++) {
      const m = this.bgMoteMeta[i];
      const y = wrapY(m.baseY + this.bgMoteOffset, 0.52);
      const x = m.x + Math.sin(flowTime * 0.8 + m.driftPhase) * 0.8;
      _dummy.position.set(x, y, m.z);
      _dummy.rotation.set(flowTime * m.spinSpeed, flowTime * 0.9, 0);
      // Subtle vertical stretch at high climb pace for kinetic wind-streak polish
      const stretchY = 1 + Math.max(0, parallaxScale - 1.08) * 1.15;
      _dummy.scale.set(m.scaleX, m.scaleX * stretchY, m.scaleX);
      _dummy.updateMatrix();
      this.bgMotes.setMatrixAt(i, _dummy.matrix);
    }
    this.bgMotes.instanceMatrix.needsUpdate = true;
  }

  private syncOrbAuraParticles(
    ox: number,
    oy: number,
    state: SceneFrameState,
    speed: number
  ): void {
    const cfg = this.orbAuraConfig;
    const show = state.orbVisible && cfg.enabled;
    this.heroAuraShardMesh.visible = show;
    this.heroAuraGlintPoints.visible = show;
    if (!show) return;

    const orbR = ORB_RADIUS * WORLD_TO_3D;
    const speedNorm = Math.min(1.5, speed / 420);
    // Subtle physical slipstream lag during gameplay flight; centered serene orbit on title/Atelier
    const lagFactor = state.isTitle ? 0 : 0.0011;
    const lagX = -state.orbVx * lagFactor;
    const lagY = state.orbVy * lagFactor;

    _auraPalette[0].set(cfg.colors[0]);
    _auraPalette[1].set(cfg.colors[1]);
    _auraPalette[2].set(cfg.colors[2]);

    // Layer 1: Faceted metallic / gemstone micro-shards (InstancedMesh)
    for (let i = 0; i < MAX_ORB_AURA_SHARDS; i++) {
      if (i >= cfg.shardCount) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.heroAuraShardMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      evaluateOrbAuraParticle(
        cfg,
        i,
        cfg.shardCount,
        orbR,
        state.elapsedTime,
        speedNorm,
        state.feverActive,
        false,
        _auraSample
      );

      const wakeWeight = (i / Math.max(1, cfg.shardCount)) * 0.9;
      _dummy.position.set(
        ox + _auraSample.x + lagX * wakeWeight,
        oy + _auraSample.y + lagY * wakeWeight,
        0.28 + _auraSample.z
      );
      _dummy.rotation.set(_auraSample.rotX, _auraSample.rotY, _auraSample.rotZ);
      const s = _auraSample.scale * Math.max(0.1, _auraSample.opacity);
      if (cfg.archetype === 'solar-embers' || cfg.archetype === 'diamond-sparkle') {
        _dummy.scale.set(s * 0.72, s * 1.38, s * 0.72);
      } else if (cfg.archetype === 'mercury-vortex' || cfg.archetype === 'telemetry-ping') {
        _dummy.scale.set(s * 1.32, s * 0.52, s * 0.52);
      } else {
        _dummy.scale.setScalar(s);
      }
      _dummy.updateMatrix();
      this.heroAuraShardMesh.setMatrixAt(i, _dummy.matrix);
      this.heroAuraShardMesh.setColorAt(i, _auraPalette[_auraSample.colorIndex]);
    }
    this.heroAuraShardMesh.instanceMatrix.needsUpdate = true;
    if (this.heroAuraShardMesh.instanceColor) {
      this.heroAuraShardMesh.instanceColor.needsUpdate = true;
    }

    // Layer 2: Procedural GLSL 4-point jewelry star glints / diamond sparks / pearlescent bubbles
    const posArr = this.heroAuraGlintPos;
    const colArr = this.heroAuraGlintCol;
    const sizeArr = this.heroAuraGlintSize;
    const opArr = this.heroAuraGlintOpacity;

    for (let i = 0; i < MAX_ORB_AURA_GLINTS; i++) {
      const i3 = i * 3;
      if (i >= cfg.glintCount) {
        sizeArr[i] = 0;
        opArr[i] = 0;
        continue;
      }

      evaluateOrbAuraParticle(
        cfg,
        i,
        cfg.glintCount,
        orbR,
        state.elapsedTime,
        speedNorm,
        state.feverActive,
        true,
        _auraSample
      );

      const wakeWeight = (i / Math.max(1, cfg.glintCount)) * 1.15;
      posArr[i3] = ox + _auraSample.x + lagX * wakeWeight;
      posArr[i3 + 1] = oy + _auraSample.y + lagY * wakeWeight;
      posArr[i3 + 2] = 0.34 + _auraSample.z;

      const c = _auraPalette[_auraSample.colorIndex];
      colArr[i3] = c.r;
      colArr[i3 + 1] = c.g;
      colArr[i3 + 2] = c.b;

      sizeArr[i] = _auraSample.scale * 1.18;
      opArr[i] = _auraSample.opacity;
    }

    (this.heroAuraGlintGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.heroAuraGlintGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    (this.heroAuraGlintGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.heroAuraGlintGeo.attributes.aOpacity as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.disposeBackgroundInstances();
    for (const geo of this.sweetArcGeoCache.values()) {
      geo.dispose();
    }
    this.sweetArcGeoCache.clear();
    this.envRT?.dispose();
    this.glowTex.dispose();
    this.bumpTex.dispose();
    this.beachballTex?.dispose();
    this.voxelTex?.dispose();
    this.discoTex?.dispose();

    this.scene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.InstancedMesh ||
        obj instanceof THREE.Points
      ) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.renderer.dispose();
  }
}
