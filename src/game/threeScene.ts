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
      uTopColor: { value: new THREE.Color('#EFE9DF') },
      uBottomColor: { value: new THREE.Color('#FAF7F2') },
      uAccentColor: { value: new THREE.Color('#F59E0B') },
      uSecondaryColor: { value: new THREE.Color('#06B6D4') },
      uTime: { value: 0 },
      uScrollY: { value: 0 },
      uIsDark: { value: 0 },
      uFever: { value: 0 },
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
      uniform float uScrollY;
      uniform float uIsDark;
      uniform float uFever;
      varying vec2 vUv;

      void main() {
        float y = clamp(vUv.y, 0.0, 1.0);
        vec3 base = mix(uBottomColor, uTopColor, smoothstep(0.05, 0.95, y));

        // Gentle atmospheric silk bands that drift with ascent
        float wave1 = sin(vUv.x * 5.2 + uTime * 0.24 + y * 2.4 + uScrollY * 0.04) * 0.5 + 0.5;
        float wave2 = cos(vUv.x * 3.6 - uTime * 0.18 + y * 4.2 - uScrollY * 0.025) * 0.5 + 0.5;
        float ribbon = smoothstep(0.32, 0.88, wave1 * 0.58 + wave2 * 0.42);

        // Soft studio spotlight framing the central orbital corridor
        vec2 centerDelta = (vUv - vec2(0.5, 0.52)) * vec2(1.35, 1.0);
        float centerDist = length(centerDelta);
        float spotlight = exp(-centerDist * centerDist * 3.8);

        float accentStrength = mix(0.085, 0.20, uIsDark) + uFever * 0.08;
        float secondaryStrength = mix(0.055, 0.14, uIsDark);

        vec3 col = base;
        col = mix(col, uAccentColor, ribbon * accentStrength * (0.45 + 0.55 * y));
        col = mix(col, uSecondaryColor, (1.0 - ribbon) * secondaryStrength * (1.0 - y * 0.5));

        // Subtle luminous center veil vs soft perimeter vignette for gallery depth
        vec3 spotTint = mix(vec3(1.0, 0.99, 0.97), uAccentColor * 0.75 + vec3(0.25), uIsDark);
        col = mix(col, spotTint, spotlight * mix(0.18, 0.10, uIsDark));

        float vignette = smoothstep(0.45, 1.08, centerDist);
        col *= mix(1.0, mix(0.92, 0.74, uIsDark), vignette);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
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
  crystal: THREE.Mesh;
  band: THREE.Mesh;
  crownPoints: THREE.Mesh;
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
const CORRIDOR_RING_COUNT = 8;
const BG_PROP_COUNT = 56;
const BG_MOTE_COUNT = 72;
const BG_SPAN_Y = 76;

export class OrbitaThreeRenderer {
  public readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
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
  private anchorClassicMat: THREE.MeshStandardMaterial;
  private anchorPulseMat: THREE.MeshStandardMaterial;
  private anchorDrifterMat: THREE.MeshStandardMaterial;
  private anchorWarpMat: THREE.MeshStandardMaterial;
  private anchorStartMat: THREE.MeshStandardMaterial;
  private shardMat: THREE.MeshPhysicalMaterial;
  private shieldPickupMat: THREE.MeshPhysicalMaterial;
  private crownMat: THREE.MeshPhysicalMaterial;
  private gatePylonMat: THREE.MeshPhysicalMaterial;
  private gateBeamMat: THREE.MeshBasicMaterial;
  private hazardCoreMat: THREE.MeshStandardMaterial;
  private hazardSpikeMat: THREE.MeshStandardMaterial;
  private hazardWarnMat: THREE.MeshBasicMaterial;
  private bgPropMat: THREE.MeshStandardMaterial;
  private bgMoteMat: THREE.MeshBasicMaterial;

  // Hero orb composite group
  private heroGroup: THREE.Group;
  private heroBodyMesh: THREE.Mesh;
  private heroFresnelMesh: THREE.Mesh;
  private heroFresnelMat: THREE.ShaderMaterial;
  private heroGlowDisc: THREE.Mesh;
  private heroGlowMat: THREE.MeshBasicMaterial;
  private heroGimbalOuter: THREE.Mesh;
  private heroGimbalInner: THREE.Mesh;
  private heroCoreLightMesh: THREE.Mesh;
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
  private currentOrbShape: OrbShape;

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

  // Smooth camera state
  private smoothCamY = 0;
  private smoothCamX = 0;
  private smoothFov = 46;
  private smoothStudioShiftX = 0;
  private smoothStudioShiftY = 0;
  private smoothStudioZoom = 0;
  private smoothFeverMix = 0;
  private viewWidth = 1280;
  private viewHeight = 800;
  private contextLost = false;

  constructor(canvas: HTMLCanvasElement, initialSkin: GameSkin, initialWorldId: BackgroundWorldId) {
    this.skin = initialSkin;
    this.world = getBackgroundWorldById(initialWorldId);
    this.currentOrbShape = initialSkin.orbShape;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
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
    if (!this.isSoftwareGl) {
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

    this.orbLight = new THREE.PointLight('#FF4D4F', 2.4, 15, 2);
    this.scene.add(this.orbLight);

    // Studio Softbox Area Lights on GPU devices for authentic elongated specular reflections
    if (!this.isSoftwareGl) {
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
    this.bumpTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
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
      color: initialSkin.palette.surface,
      metalness: 0.35,
      roughness: 0.45,
      bumpMap: this.bumpTex,
      bumpScale: 0.01,
    });
    this.anchorClassicMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.anchorClassic,
      metalness: 0.45,
      roughness: 0.25,
      emissive: new THREE.Color(initialSkin.palette.anchorClassic),
      emissiveIntensity: 0.2,
    });
    this.anchorPulseMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.anchorPulse,
      metalness: 0.55,
      roughness: 0.22,
      emissive: new THREE.Color(initialSkin.palette.anchorPulse),
      emissiveIntensity: 0.26,
    });
    this.anchorDrifterMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.anchorDrifter,
      metalness: 0.5,
      roughness: 0.26,
      emissive: new THREE.Color(initialSkin.palette.anchorDrifter),
      emissiveIntensity: 0.22,
    });
    this.anchorWarpMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.anchorWarp,
      metalness: 0.65,
      roughness: 0.16,
      emissive: new THREE.Color(initialSkin.palette.anchorWarp),
      emissiveIntensity: 0.4,
    });
    this.anchorStartMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.anchorStart,
      metalness: 0.5,
      roughness: 0.3,
    });
    this.shardMat = new THREE.MeshPhysicalMaterial({
      color: initialSkin.palette.shard,
      metalness: 0.65,
      roughness: 0.15,
      clearcoat: 0.9,
      emissive: new THREE.Color(initialSkin.palette.shard),
      emissiveIntensity: 0.35,
    });
    this.shieldPickupMat = new THREE.MeshPhysicalMaterial({
      color: initialSkin.palette.prismGate,
      metalness: 0.35,
      roughness: 0.12,
      clearcoat: 1.0,
      emissive: new THREE.Color(initialSkin.palette.prismGate),
      emissiveIntensity: 0.45,
    });
    this.crownMat = new THREE.MeshPhysicalMaterial({
      color: '#FACC15',
      metalness: 0.92,
      roughness: 0.14,
      clearcoat: 0.9,
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 0.38,
    });
    this.gatePylonMat = new THREE.MeshPhysicalMaterial({
      color: initialSkin.palette.prismGate,
      metalness: 0.45,
      roughness: 0.14,
      clearcoat: 1.0,
      emissive: new THREE.Color(initialSkin.palette.prismGate),
      emissiveIntensity: 0.35,
    });
    this.gateBeamMat = new THREE.MeshBasicMaterial({
      color: initialSkin.palette.prismGate,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.hazardCoreMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.hazard,
      metalness: 0.55,
      roughness: 0.48,
    });
    this.hazardSpikeMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      metalness: 0.72,
      roughness: 0.2,
      emissive: new THREE.Color('#EF4444'),
      emissiveIntensity: 0.45,
    });
    this.hazardWarnMat = new THREE.MeshBasicMaterial({
      color: '#EF4444',
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.bgPropMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.surface,
      metalness: 0.25,
      roughness: 0.62,
    });
    this.bgMoteMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    // Build Hero Spark Orb (Composite procedural 3D group + Fresnel rim shell + figure-ground depth halo)
    this.heroGroup = new THREE.Group();
    const orbR = ORB_RADIUS * WORLD_TO_3D;
    this.heroBodyMesh = new THREE.Mesh(
      createExtrudedOrbShapeGeometry(initialSkin.orbShape, orbR),
      this.orbBodyMat
    );
    this.heroBodyMesh.castShadow = !this.isSoftwareGl;
    this.heroGroup.add(this.heroBodyMesh);

    this.heroFresnelMat = createFresnelRimMaterial(initialSkin.palette.orbCore);
    this.heroFresnelMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(orbR * 1.18, 2),
      this.heroFresnelMat
    );
    this.heroFresnelMesh.renderOrder = 3;
    this.heroGroup.add(this.heroFresnelMesh);

    this.heroGlowMat = new THREE.MeshBasicMaterial({
      color: initialSkin.palette.orbCore,
      map: this.glowTex,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.heroGlowDisc = new THREE.Mesh(new THREE.PlaneGeometry(orbR * 4.8, orbR * 4.8), this.heroGlowMat);
    this.heroGlowDisc.position.z = -0.36;
    this.heroGroup.add(this.heroGlowDisc);

    this.heroGimbalOuter = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.24, orbR * 0.11, 10, 28),
      this.orbTrimMat
    );
    this.heroGroup.add(this.heroGimbalOuter);

    this.heroGimbalInner = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.08, orbR * 0.065, 8, 24),
      this.sweetMat
    );
    this.heroGimbalInner.rotation.x = Math.PI / 2.6;
    this.heroGroup.add(this.heroGimbalInner);

    this.heroCoreLightMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(orbR * 0.34, 0),
      this.orbCoreMat
    );
    this.heroCoreLightMesh.position.z = orbR * 0.65;
    this.heroGroup.add(this.heroCoreLightMesh);

    this.heroShieldDome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(orbR * 1.62, 1),
      this.shieldDomeMat
    );
    this.heroShieldDome.visible = false;
    this.heroGroup.add(this.heroShieldDome);

    this.heroFeverGroup = new THREE.Group();
    const feverRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.72, orbR * 0.08, 8, 32),
      this.feverHaloMat
    );
    const feverRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.98, orbR * 0.05, 8, 32),
      this.feverHaloMat
    );
    feverRing2.rotation.y = Math.PI / 3;
    this.heroFeverGroup.add(feverRing1, feverRing2);
    this.heroFeverGroup.visible = false;
    this.heroGroup.add(this.heroFeverGroup);

    // Pre-allocated Prestige 3D Aura Geometry (switched by skin.auraStyle with zero GC)
    this.heroAuraGroup = new THREE.Group();

    // 1. Orbiting Micro-Satellites (Couture / Artisan)
    this.auraSatellitesGroup = new THREE.Group();
    const satOrbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.68, orbR * 0.028, 6, 36),
      this.orbTrimMat
    );
    satOrbitRing.rotation.x = Math.PI / 3;
    this.auraSatellitesGroup.add(satOrbitRing);
    const satMoonGeo = new THREE.OctahedronGeometry(orbR * 0.21, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const moon = new THREE.Mesh(satMoonGeo, this.sweetMat);
      moon.position.set(
        Math.cos(a) * orbR * 1.68,
        Math.sin(a) * orbR * 1.68 * Math.cos(Math.PI / 3),
        Math.sin(a) * orbR * 1.68 * Math.sin(Math.PI / 3)
      );
      this.auraSatellitesGroup.add(moon);
    }
    this.auraSatellitesGroup.visible = false;
    this.heroAuraGroup.add(this.auraSatellitesGroup);

    // 2. Sovereign Crown Ring (Mythic Celestial / Royal)
    this.auraCrownRingGroup = new THREE.Group();
    const crownBand = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.56, orbR * 0.062, 10, 36),
      this.crownMat
    );
    crownBand.rotation.x = Math.PI / 2.6;
    this.auraCrownRingGroup.add(crownBand);
    const jewelGeo = new THREE.OctahedronGeometry(orbR * 0.16, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const jewel = new THREE.Mesh(jewelGeo, this.sweetMat);
      jewel.position.set(
        Math.cos(a) * orbR * 1.56,
        Math.sin(a) * orbR * 1.56 * Math.cos(Math.PI / 2.6),
        Math.sin(a) * orbR * 1.56 * Math.sin(Math.PI / 2.6)
      );
      this.auraCrownRingGroup.add(jewel);
    }
    this.auraCrownRingGroup.visible = false;
    this.heroAuraGroup.add(this.auraCrownRingGroup);

    // 3. Faceted Prism Halo (Artisan Aurora / Vapor / Crystal)
    this.auraPrismHaloGroup = new THREE.Group();
    const prismOuter = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.62, orbR * 0.044, 6, 6),
      this.gatePylonMat
    );
    const prismInner = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.38, orbR * 0.032, 6, 8),
      this.orbTrimMat
    );
    prismInner.rotation.x = Math.PI / 2.8;
    this.auraPrismHaloGroup.add(prismOuter, prismInner);
    this.auraPrismHaloGroup.visible = false;
    this.heroAuraGroup.add(this.auraPrismHaloGroup);

    // 4. Solar Corona Fins (Mythic Solar Gold / Hypernova)
    this.auraSolarCoronaGroup = new THREE.Group();
    const coronaCoreRing = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.44, orbR * 0.052, 8, 32),
      this.crownMat
    );
    this.auraSolarCoronaGroup.add(coronaCoreRing);
    const finGeo = new THREE.ConeGeometry(orbR * 0.15, orbR * 0.56, 4);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const fin = new THREE.Mesh(finGeo, i % 2 === 0 ? this.sweetMat : this.crownMat);
      fin.position.set(Math.cos(a) * orbR * 1.72, Math.sin(a) * orbR * 1.72, 0);
      fin.rotation.z = a - Math.PI / 2;
      this.auraSolarCoronaGroup.add(fin);
    }
    this.auraSolarCoronaGroup.visible = false;
    this.heroAuraGroup.add(this.auraSolarCoronaGroup);

    // 5. Floating Soap Bubbles (Viral Rubber Ducky)
    this.auraBubblesGroup = new THREE.Group();
    const bubbleGeo = new THREE.SphereGeometry(orbR * 0.24, 12, 10);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const r = orbR * (1.52 + (i % 2) * 0.34);
      const b = new THREE.Mesh(bubbleGeo, i % 2 === 0 ? this.shieldDomeMat : this.gatePylonMat);
      b.position.set(Math.cos(a) * r, Math.sin(a) * r, (i % 3 - 1) * 0.35);
      b.scale.setScalar(0.75 + (i % 3) * 0.28);
      this.auraBubblesGroup.add(b);
    }
    this.auraBubblesGroup.visible = false;
    this.heroAuraGroup.add(this.auraBubblesGroup);

    // 6. Orbiting Rainbow Sprinkles (Viral Glazed Donut)
    this.auraSprinklesGroup = new THREE.Group();
    const sprinkleGeo = new THREE.CylinderGeometry(orbR * 0.085, orbR * 0.085, orbR * 0.38, 6);
    const sprinkleMats = [this.sweetMat, this.gatePylonMat, this.shardMat, this.anchorWarpMat];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const sp = new THREE.Mesh(sprinkleGeo, sprinkleMats[i % sprinkleMats.length]);
      sp.position.set(
        Math.cos(a) * orbR * 1.58,
        Math.sin(a) * orbR * 1.58,
        Math.sin(a * 2) * 0.28
      );
      sp.rotation.set(i * 0.7, i * 0.5, a + 0.5);
      this.auraSprinklesGroup.add(sp);
    }
    this.auraSprinklesGroup.visible = false;
    this.heroAuraGroup.add(this.auraSprinklesGroup);

    // 7. Diamond-Hands Orbiting Gems (Viral Stonks Rocket)
    this.auraDiamondHandsGroup = new THREE.Group();
    const diamondGeo = new THREE.OctahedronGeometry(orbR * 0.28, 0);
    diamondGeo.scale(0.85, 1.35, 0.85);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI * 2) / 4;
      const gem = new THREE.Mesh(diamondGeo, this.gatePylonMat);
      gem.position.set(Math.cos(a) * orbR * 1.72, Math.sin(a) * orbR * 1.72, 0.12);
      this.auraDiamondHandsGroup.add(gem);
    }
    this.auraDiamondHandsGroup.visible = false;
    this.heroAuraGroup.add(this.auraDiamondHandsGroup);

    // 8. Emergency Alert '!' Ping Marker (Viral Totally Not Sus)
    this.auraAlertPingGroup = new THREE.Group();
    const bangStem = new THREE.Mesh(
      new THREE.CylinderGeometry(orbR * 0.13, orbR * 0.09, orbR * 0.74, 8),
      this.sweetMat
    );
    bangStem.position.set(0, orbR * 2.15, 0.25);
    const bangDot = new THREE.Mesh(new THREE.SphereGeometry(orbR * 0.14, 10, 8), this.sweetMat);
    bangDot.position.set(0, orbR * 1.58, 0.25);
    const pingRing = new THREE.Mesh(
      new THREE.TorusGeometry(orbR * 1.55, orbR * 0.04, 8, 28),
      this.sweetMat
    );
    this.auraAlertPingGroup.add(bangStem, bangDot, pingRing);
    this.auraAlertPingGroup.visible = false;
    this.heroAuraGroup.add(this.auraAlertPingGroup);

    this.heroGroup.add(this.heroAuraGroup);
    this.scene.add(this.heroGroup);

    // Build Sculpted 3D Title Astrolabe Showcase Stage (frames hero centerpiece on Title)
    this.titleStageGroup = new THREE.Group();
    this.titleStageGroup.position.set(0, 0, -2.5);
    this.titleStageMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.ink,
      metalness: 0.82,
      roughness: 0.24,
      transparent: true,
      opacity: 0.26,
    });
    this.titleStageAccentMat = new THREE.MeshStandardMaterial({
      color: initialSkin.palette.sweetSpot,
      emissive: new THREE.Color(initialSkin.palette.sweetSpot),
      emissiveIntensity: 0.35,
      metalness: 0.72,
      roughness: 0.2,
      transparent: true,
      opacity: 0.55,
    });
    this.titleRingOuter = new THREE.Mesh(
      new THREE.TorusGeometry(7.1, 0.055, 10, 72),
      this.titleStageMat
    );
    this.titleRingInner = new THREE.Mesh(
      new THREE.TorusGeometry(5.55, 0.04, 10, 64),
      this.titleStageAccentMat
    );
    this.titleRingInner.rotation.x = 0.42;
    this.titleRingHalo = new THREE.Mesh(
      new THREE.TorusGeometry(8.9, 0.025, 8, 72),
      this.titleStageMat
    );
    this.titleRingHalo.rotation.y = 0.25;

    const tickGeo = new THREE.BoxGeometry(0.14, 0.72, 0.14);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const tick = new THREE.Mesh(tickGeo, this.titleStageAccentMat);
      tick.position.set(Math.cos(a) * 7.1, Math.sin(a) * 7.1, 0);
      tick.rotation.z = a + Math.PI / 2;
      this.titleRingOuter.add(tick);
    }

    this.titleStageGlowMat = new THREE.MeshBasicMaterial({
      color: initialSkin.palette.sweetSpot,
      map: this.glowTex,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.titleStageGlowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(17.5, 17.5),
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
    this.applySkinPalette(initialSkin);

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
    this.applySkinPalette(this.skin);
  };

  private initAnchorPool(): void {
    const casingGeo = new THREE.CylinderGeometry(0.92, 1.02, 0.42, 24);
    casingGeo.rotateX(Math.PI / 2);
    const coreGeo = new THREE.OctahedronGeometry(0.56, 1);
    const collarGeo = new THREE.TorusGeometry(1.06, 0.08, 10, 32);
    const trackGeo = new THREE.TorusGeometry(1, 0.025, 8, 56);
    const fuseGeo = new THREE.RingGeometry(1.16, 1.32, 32);
    const railGeo = new THREE.BoxGeometry(1, 0.06, 0.06);
    const wingGeo = new THREE.BoxGeometry(2.35, 0.24, 0.2);

    for (let i = 0; i < ANCHOR_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const casing = new THREE.Mesh(casingGeo, this.anchorBodyMat);
      casing.position.z = -0.18;
      casing.receiveShadow = !this.isSoftwareGl;
      group.add(casing);

      const core = new THREE.Mesh(coreGeo, this.anchorClassicMat);
      core.position.z = 0.2;
      core.castShadow = !this.isSoftwareGl;
      group.add(core);

      const collar = new THREE.Mesh(collarGeo, this.orbTrimMat);
      collar.position.z = 0.08;
      group.add(collar);

      const orbitTrack = new THREE.Mesh(trackGeo, this.trackMat);
      orbitTrack.position.z = -0.15;
      group.add(orbitTrack);

      const sweetArc = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.095, 10, 24, 1.1),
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
      wings.position.z = -0.2;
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
    const crystalGeo = new THREE.OctahedronGeometry(0.55, 0);
    crystalGeo.scale(0.82, 1.25, 0.82);
    const bandGeo = new THREE.TorusGeometry(0.58, 0.055, 8, 22);
    const crownGeo = new THREE.TorusKnotGeometry(0.42, 0.11, 32, 6, 2, 3);

    for (let i = 0; i < SHARD_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const crystal = new THREE.Mesh(crystalGeo, this.shardMat);
      const band = new THREE.Mesh(bandGeo, this.orbTrimMat);
      band.rotation.x = Math.PI / 2.2;
      const crownPoints = new THREE.Mesh(crownGeo, this.crownMat);
      crownPoints.visible = false;

      group.add(crystal, band, crownPoints);
      this.scene.add(group);
      this.shardSlots.push({ group, crystal, band, crownPoints });
    }
  }

  private initGatePool(): void {
    const pylonBodyGeo = new THREE.OctahedronGeometry(0.56, 0);
    pylonBodyGeo.scale(0.75, 1.45, 0.75);
    const pylonRingGeo = new THREE.TorusGeometry(0.68, 0.06, 8, 20);
    const beamGeo = new THREE.PlaneGeometry(1, 0.24);
    const chevGeo = new THREE.ConeGeometry(0.32, 0.64, 4);

    for (let i = 0; i < GATE_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const makePylon = () => {
        const g = new THREE.Group();
        const body = new THREE.Mesh(pylonBodyGeo, this.gatePylonMat);
        const ring = new THREE.Mesh(pylonRingGeo, this.orbTrimMat);
        ring.rotation.x = Math.PI / 2;
        g.add(body, ring);
        return g;
      };

      const leftPylon = makePylon();
      const rightPylon = makePylon();
      const beam = new THREE.Mesh(beamGeo, this.gateBeamMat);
      const chevron = new THREE.Mesh(chevGeo, this.gatePylonMat);
      chevron.position.y = 0.2;

      group.add(leftPylon, rightPylon, beam, chevron);
      this.scene.add(group);
      this.gateSlots.push({ group, leftPylon, rightPylon, beam, chevron });
    }
  }

  private initHazardPool(): void {
    const coreGeo = new THREE.IcosahedronGeometry(0.7, 1);
    const spikeGeo = new THREE.ConeGeometry(0.18, 0.62, 6);
    const warnGeo = new THREE.RingGeometry(0.92, 1.08, 28);

    for (let i = 0; i < HAZARD_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const core = new THREE.Mesh(coreGeo, this.hazardCoreMat);
      group.add(core);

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
        s.position.set(dx * 0.78, dy * 0.78, dz * 0.78);
        _v1.set(dx, dy, dz).normalize();
        s.quaternion.setFromUnitVectors(_up, _v1);
        spikesGroup.add(s);
      }
      group.add(spikesGroup);

      const warningRing = new THREE.Mesh(warnGeo, this.hazardWarnMat);
      group.add(warningRing);

      this.scene.add(group);
      this.hazardSlots.push({ group, core, spikesGroup, warningRing });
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
        geo1 = new THREE.TorusGeometry(3.4, 0.14, 10, 36);
        geo2 = new THREE.CylinderGeometry(0.7, 0.7, 5.6, 12);
        break;
    }

    this.bgPrimaryInstances = new THREE.InstancedMesh(geo1, this.bgPropMat, BG_PROP_COUNT);
    this.bgPrimaryInstances.frustumCulled = false;
    this.bgGroup.add(this.bgPrimaryInstances);

    this.bgSecondaryInstances = new THREE.InstancedMesh(geo2, this.bgPropMat, BG_PROP_COUNT / 2);
    this.bgSecondaryInstances.frustumCulled = false;
    this.bgGroup.add(this.bgSecondaryInstances);

    this.bgPrimaryMeta = [];
    this.bgSecondaryMeta = [];

    for (let i = 0; i < BG_PROP_COUNT; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const band = 13.5 + (((i * 41) % 100) / 100) * 18;
      const baseScale = 0.65 + (((i * 23) % 100) / 100) * 1.15;
      this.bgPrimaryMeta.push({
        x: side * band,
        baseY: ((((i * 19) % 100) / 100) - 0.5) * BG_SPAN_Y,
        z: -6 - (((i * 31) % 100) / 100) * 28,
        scaleX: style === 'clouds' ? baseScale * 2.1 : baseScale,
        scaleY: style === 'clouds' ? baseScale * 0.58 : style === 'crystals' ? baseScale * 1.9 : baseScale,
        scaleZ: style === 'clouds' ? baseScale * 1.15 : baseScale,
        rotX: style === 'clouds' || style === 'monolith' ? 0 : ((i * 17) % 100) * 0.04,
        rotY: ((i * 29) % 100) * 0.04,
        rotZ: style === 'clouds' || style === 'monolith' ? 0 : ((i * 13) % 100) * 0.02,
        spinSpeed: style === 'clouds' ? 0.03 : style === 'monolith' ? 0.05 : 0.12 + ((i * 7) % 10) * 0.025,
        driftPhase: i * 0.7,
      });
    }

    for (let i = 0; i < BG_PROP_COUNT / 2; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const band = 15 + (((i * 59) % 100) / 100) * 16;
      const baseScale = 0.75 + (((i * 43) % 100) / 100) * 0.9;
      this.bgSecondaryMeta.push({
        x: side * band,
        baseY: ((((i * 37) % 100) / 100) - 0.5) * BG_SPAN_Y,
        z: -10 - (((i * 47) % 100) / 100) * 24,
        scaleX: baseScale,
        scaleY: baseScale,
        scaleZ: baseScale,
        rotX: 0.25,
        rotY: i * 0.5,
        rotZ: style === 'arches' ? 0.18 * side : 0,
        spinSpeed: 0.08 + ((i * 11) % 10) * 0.02,
        driftPhase: i * 1.1,
      });
    }

    this.applyWorldPropColors();
  }

  private applyWorldPropColors(): void {
    const baseCol = new THREE.Color(
      this.skin.isDark ? this.skin.palette.surface : this.skin.palette.bgTop
    );
    const accentCol = new THREE.Color(this.world.accentColor);
    const inkCol = new THREE.Color(this.skin.palette.ink);
    const vividWorld =
      this.world.propStyle === 'voxels' ||
      this.world.propStyle === 'christmas' ||
      this.world.propStyle === 'beach' ||
      this.world.propStyle === 'matcha' ||
      this.world.propStyle === 'neural' ||
      this.world.propStyle === 'snow';

    if (this.bgPrimaryInstances) {
      for (let i = 0; i < BG_PROP_COUNT; i++) {
        // Sculptural tonal contrast so light-theme and themed worlds read vibrantly
        const useAccent = vividWorld ? i % 2 === 0 : i % 4 === 0;
        const target = useAccent ? accentCol : inkCol;
        const mix = vividWorld
          ? useAccent
            ? 0.48
            : 0.22
          : this.skin.isDark
            ? useAccent
              ? 0.34
              : 0.14
            : useAccent
              ? 0.28
              : 0.16;
        _col.copy(baseCol).lerp(target, mix);
        this.bgPrimaryInstances.setColorAt(i, _col);
      }
      if (this.bgPrimaryInstances.instanceColor) {
        this.bgPrimaryInstances.instanceColor.needsUpdate = true;
      }
    }

    if (this.bgSecondaryInstances) {
      for (let i = 0; i < BG_PROP_COUNT / 2; i++) {
        const mix = vividWorld
          ? 0.45 + (i % 3) * 0.1
          : this.skin.isDark
            ? 0.3 + (i % 3) * 0.1
            : 0.24 + (i % 3) * 0.08;
        _col.copy(baseCol).lerp(accentCol, mix);
        this.bgSecondaryInstances.setColorAt(i, _col);
      }
      if (this.bgSecondaryInstances.instanceColor) {
        this.bgSecondaryInstances.instanceColor.needsUpdate = true;
      }
    }

    for (let i = 0; i < BG_MOTE_COUNT; i++) {
      _col.copy(i % 2 === 0 ? accentCol : _col2.set(this.skin.palette.sweetSpot));
      this.bgMotes.setColorAt(i, _col);
    }
    if (this.bgMotes.instanceColor) {
      this.bgMotes.instanceColor.needsUpdate = true;
    }
  }

  public setSkin(skin: GameSkin): void {
    this.skin = skin;
    if (skin.orbShape !== this.currentOrbShape) {
      this.currentOrbShape = skin.orbShape;
      const nextGeo = createExtrudedOrbShapeGeometry(skin.orbShape, ORB_RADIUS * WORLD_TO_3D);
      this.heroBodyMesh.geometry.dispose();
      this.heroBodyMesh.geometry = nextGeo;

      // Hide spherical Fresnel wrap on iconic geometric/novelty shapes so silhouettes read razor-sharp
      const hideRoundWrap =
        skin.orbShape === 'voxel' ||
        skin.orbShape === 'toiletRoll' ||
        skin.orbShape === 'ducky' ||
        skin.orbShape === 'ufo' ||
        skin.orbShape === 'boba' ||
        skin.orbShape === 'snowflake' ||
        skin.orbShape === 'rocket';
      this.heroFresnelMesh.visible = !hideRoundWrap;
      this.heroGimbalOuter.visible = !hideRoundWrap;
    }
    this.applySkinPalette(skin);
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
    this.updateSkyAndFog();
  }

  private updateSkyAndFog(): void {
    const p = this.skin.palette;
    const bgColor = new THREE.Color(p.bgBottom).lerp(new THREE.Color(p.bgTop), 0.45);
    this.scene.background = bgColor;
    this.scene.fog = new THREE.FogExp2(bgColor, this.skin.isDark ? 0.014 : 0.0115);

    this.backdropMat.uniforms.uTopColor.value.set(p.bgTop);
    this.backdropMat.uniforms.uBottomColor.value.set(p.bgBottom);
    this.backdropMat.uniforms.uAccentColor.value.set(this.world.accentColor);
    this.backdropMat.uniforms.uSecondaryColor.value.set(p.prismGate);
    this.backdropMat.uniforms.uIsDark.value = this.skin.isDark ? 1.0 : 0.0;
  }

  private applySkinPalette(skin: GameSkin): void {
    const p = skin.palette;
    const finish = getFinishPbrParams(skin.materialFinish);

    this.updateSkyAndFog();

    // Harmonize lighting rig with light/dark theme
    this.hemiLight.color.set(skin.isDark ? '#CFE8FF' : '#FFFFFF');
    this.hemiLight.groundColor.set(skin.isDark ? '#1E293B' : p.bgTop);
    this.hemiLight.intensity = skin.isDark ? 0.88 : 1.02;
    this.keyLight.intensity = skin.isDark ? 1.9 : 1.55;
    this.rimLight.color.set(this.world.accentColor);
    this.rimLight.intensity = skin.isDark ? 1.25 : 0.85;
    this.orbLight.color.set(p.orbCore);

    if (this.softboxTop) {
      this.softboxTop.intensity = skin.isDark ? 3.2 : 2.1;
      this.softboxTop.color.set(skin.isDark ? '#F8FAFC' : '#FFFBF2');
    }
    if (this.softboxSide) {
      this.softboxSide.intensity = skin.isDark ? 2.2 : 1.4;
      this.softboxSide.color.set(this.world.accentColor);
    }

    this.orbBodyMat.color.set(p.orbCore);
    this.orbBodyMat.emissive.set(p.orbCore);
    this.orbBodyMat.emissiveIntensity = skin.isDark ? 0.28 : 0.14;
    this.orbBodyMat.metalness = finish.metalness;
    this.orbBodyMat.roughness = finish.roughness;
    this.orbBodyMat.clearcoat = finish.clearcoat;
    this.orbBodyMat.clearcoatRoughness = finish.clearcoatRoughness;
    this.orbBodyMat.iridescence = finish.iridescence;

    this.heroFresnelMat.uniforms.uColor.value.set(p.orbCore);
    this.heroGlowMat.color.set(p.orbCore);
    this.heroGlowMat.opacity = skin.isDark ? 0.42 : 0.24;

    this.titleStageMat.color.set(p.ink);
    this.titleStageMat.opacity = skin.isDark ? 0.34 : 0.22;
    this.titleStageAccentMat.color.set(p.sweetSpot);
    this.titleStageAccentMat.emissive.set(p.sweetSpot);
    this.titleStageGlowMat.color.set(this.world.accentColor);
    this.titleStageGlowMat.opacity = skin.isDark ? 0.24 : 0.16;

    this.corridorRingMat.color.set(p.ink);
    this.corridorRingMat.opacity = skin.isDark ? 0.2 : 0.12;

    this.orbTrimMat.color.set(p.orbRing);
    this.shieldDomeMat.color.set(p.prismGate);
    this.shieldDomeMat.emissive.set(p.prismGate);
    this.feverHaloMat.color.set(p.sweetSpot);
    this.feverHaloMat.emissive.set(p.sweetSpot);

    this.tetherMat.color.set(p.tether);
    this.tetherMat.emissive.set(p.sweetSpot);
    this.tetherSheathMat.color.set(p.sweetSpot);
    this.previewTetherMat.color.set(p.sweetSpot);
    this.railMat.color.set(p.ink);
    this.railMat.opacity = skin.isDark ? 0.22 : 0.14;
    this.bestLineMat.color.set(p.sweetSpot);
    this.bestLineMat.emissive.set(p.sweetSpot);
    this.abyssMat.color.set(p.orbCore);

    this.sweetMat.color.set(p.sweetSpot);
    this.sweetMat.emissive.set(p.sweetSpot);
    this.trackMat.color.set(p.ink);
    this.trackMat.opacity = skin.isDark ? 0.24 : 0.15;

    this.anchorBodyMat.color.set(p.surface);
    this.anchorClassicMat.color.set(p.anchorClassic);
    this.anchorClassicMat.emissive.set(p.anchorClassic);
    this.anchorPulseMat.color.set(p.anchorPulse);
    this.anchorPulseMat.emissive.set(p.anchorPulse);
    this.anchorDrifterMat.color.set(p.anchorDrifter);
    this.anchorDrifterMat.emissive.set(p.anchorDrifter);
    this.anchorWarpMat.color.set(p.anchorWarp);
    this.anchorWarpMat.emissive.set(p.anchorWarp);
    this.anchorStartMat.color.set(p.anchorStart);

    this.shardMat.color.set(p.shard);
    this.shardMat.emissive.set(p.shard);
    this.shieldPickupMat.color.set(p.prismGate);
    this.shieldPickupMat.emissive.set(p.prismGate);

    this.gatePylonMat.color.set(p.prismGate);
    this.gatePylonMat.emissive.set(p.prismGate);
    this.gateBeamMat.color.set(p.prismGate);

    this.hazardCoreMat.color.set(p.hazard);

    this.bgPropMat.color.set('#FFFFFF');
    this.bgPropMat.metalness = skin.isDark ? 0.48 : 0.28;
    this.bgPropMat.roughness = skin.isDark ? 0.38 : 0.48;
    this.bgMoteMat.opacity = skin.isDark ? 0.68 : 0.46;

    this.syncAuraVisibility(skin.auraStyle);
    this.applyWorldPropColors();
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

    const dt = Math.min(0.05, Math.max(0.001, state.dt));
    const camTargetY = -state.cameraY * WORLD_TO_3D;
    const camTargetX = state.isTitle
      ? state.cursorParallaxX * 1.45
      : state.orbX * WORLD_TO_3D * 0.14;

    // Frame-rate independent exponential camera damping
    const dampK = 1 - Math.exp(-8.5 * dt);
    this.smoothCamY += (camTargetY - this.smoothCamY) * dampK;
    this.smoothCamX += (camTargetX - this.smoothCamX) * dampK;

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

    const targetFov = state.hyperDash ? 51 : state.feverActive ? 48.5 : 46;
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

    // Update GLSL Atmospheric Backdrop plane so it fills frustum seamlessly at every aspect ratio
    this.smoothFeverMix += ((state.feverActive ? 1 : 0) - this.smoothFeverMix) * (1 - Math.exp(-4.5 * dt));
    const backdropDist = camZ + 44;
    const backdropH = 2 * Math.tan(halfFovRad) * backdropDist * 1.18;
    const backdropW = backdropH * Math.max(aspect, 0.55) * 1.15;
    this.backdropMesh.position.set(lookX, lookY, -44);
    this.backdropMesh.scale.set(backdropW, backdropH, 1);
    this.backdropMat.uniforms.uTime.value = state.elapsedTime;
    this.backdropMat.uniforms.uScrollY.value = this.smoothCamY;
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

    // 3D Corridor Depth Altitude Rings along ascent path
    this.corridorRings.visible = !state.isTitle;
    if (this.corridorRings.visible) {
      const ringSpacing = 9.5;
      const baseIndex = Math.floor(this.smoothCamY / ringSpacing);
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
    this.heroBodyMesh.rotation.z = bankZ;
    this.heroBodyMesh.rotation.y = state.elapsedTime * 1.45;
    this.heroBodyMesh.rotation.x = Math.sin(state.elapsedTime * 1.8) * 0.25;

    this.heroGimbalOuter.rotation.x = state.elapsedTime * 2.2;
    this.heroGimbalOuter.rotation.y = state.elapsedTime * 1.4;
    this.heroGimbalInner.rotation.z = -state.elapsedTime * 2.8;

    this.heroShieldDome.visible = state.shieldCount > 0;
    if (this.heroShieldDome.visible) {
      const pulse = 1 + Math.sin(state.elapsedTime * 5) * 0.06;
      this.heroShieldDome.scale.setScalar(pulse);
      this.heroShieldDome.rotation.y = state.elapsedTime * 1.1;
    }

    this.heroFeverGroup.visible = state.feverActive;
    if (state.feverActive) {
      this.heroFeverGroup.rotation.z = state.elapsedTime * 3.4;
      this.heroFeverGroup.rotation.x = Math.sin(state.elapsedTime * 4) * 0.45;
    }

    // Animate active prestige 3D aura
    if (this.auraSatellitesGroup.visible) {
      this.auraSatellitesGroup.rotation.z = state.elapsedTime * 1.9;
      this.auraSatellitesGroup.rotation.y = state.elapsedTime * 0.9;
    } else if (this.auraCrownRingGroup.visible) {
      this.auraCrownRingGroup.rotation.z = -state.elapsedTime * 1.35;
      this.auraCrownRingGroup.rotation.y = Math.sin(state.elapsedTime * 1.1) * 0.45;
    } else if (this.auraPrismHaloGroup.visible) {
      this.auraPrismHaloGroup.rotation.z = state.elapsedTime * 1.15;
      this.auraPrismHaloGroup.rotation.x = Math.cos(state.elapsedTime * 1.4) * 0.42;
      this.auraPrismHaloGroup.rotation.y = state.elapsedTime * 1.25;
    } else if (this.auraSolarCoronaGroup.visible) {
      const coronaPulse = 1 + Math.sin(state.elapsedTime * 3.8) * 0.05;
      this.auraSolarCoronaGroup.scale.setScalar(coronaPulse);
      this.auraSolarCoronaGroup.rotation.z = state.elapsedTime * 1.4;
      this.auraSolarCoronaGroup.rotation.y = Math.sin(state.elapsedTime * 1.2) * 0.25;
    } else if (this.auraBubblesGroup.visible) {
      this.auraBubblesGroup.rotation.z = state.elapsedTime * 1.1;
      this.auraBubblesGroup.position.y = Math.sin(state.elapsedTime * 3.2) * 0.14;
    } else if (this.auraSprinklesGroup.visible) {
      this.auraSprinklesGroup.rotation.z = -state.elapsedTime * 1.65;
      this.auraSprinklesGroup.rotation.x = Math.sin(state.elapsedTime * 1.8) * 0.35;
    } else if (this.auraDiamondHandsGroup.visible) {
      this.auraDiamondHandsGroup.rotation.z = state.elapsedTime * 2.1;
      this.auraDiamondHandsGroup.rotation.y = state.elapsedTime * 1.3;
    } else if (this.auraAlertPingGroup.visible) {
      this.auraAlertPingGroup.position.y = Math.abs(Math.sin(state.elapsedTime * 5.2)) * 0.26;
      const alertScale = 1 + Math.sin(state.elapsedTime * 6.5) * 0.08;
      this.auraAlertPingGroup.scale.setScalar(alertScale);
    }

    // Invulnerability pulse blink
    if (state.invuln) {
      this.orbBodyMat.emissiveIntensity = 0.55 + Math.sin(state.elapsedTime * 28) * 0.35;
    } else {
      this.orbBodyMat.emissiveIntensity = state.feverActive
        ? 0.55
        : this.skin.isDark
          ? 0.28
          : 0.14;
    }

    // Dynamic Fresnel rim shell & figure-ground glow responding to Sweet Spot, Fever & Hyper Dash
    const inSweet = Boolean(state.inSweetSpot);
    const activeAccentHex = state.hyperDash
      ? this.skin.palette.prismGate
      : state.feverActive || inSweet
        ? this.skin.palette.sweetSpot
        : this.skin.palette.orbCore;
    this.heroFresnelMat.uniforms.uColor.value.set(activeAccentHex);
    this.heroFresnelMat.uniforms.uIntensity.value = state.hyperDash
      ? 0.92
      : state.feverActive
        ? 0.85
        : inSweet
          ? 0.78
          : this.skin.isDark
            ? 0.56
            : 0.3;
    this.heroGlowMat.color.set(activeAccentHex);
    this.heroGlowMat.opacity = state.feverActive || state.hyperDash
      ? 0.44
      : inSweet
        ? 0.34
        : this.skin.isDark
          ? 0.32
          : 0.16;

    // Orb dynamic point light (balanced for light vs dark palettes so enamel tones stay saturated)
    this.orbLight.position.set(ox, oy, 2.2);
    const baseOrbLight = this.skin.isDark ? 2.2 : 1.05;
    this.orbLight.intensity = state.feverActive
      ? baseOrbLight + 2.0
      : state.hyperDash
        ? baseOrbLight + 1.7
        : inSweet
          ? baseOrbLight + 0.9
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
        flexScale * (inSweet ? 1.42 : 1.05)
      );
      this.tetherSheathMat.color.set(
        inSweet || state.feverActive ? this.skin.palette.sweetSpot : this.skin.palette.tether
      );
      this.tetherSheathMat.opacity = inSweet ? 0.44 : 0.18;
      this.tetherSheathMesh.visible = true;

      this.tetherClampRing.position.set(ax, ay, 0.14);
      this.tetherClampRing.scale.setScalar(inSweet ? 1.14 + Math.sin(state.elapsedTime * 16) * 0.06 : 0.94);
      this.tetherClampRing.rotation.z = state.elapsedTime * 2.4;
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
    this.syncBackgroundWorld(state.elapsedTime);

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

      // Sweet-Spot Golden 3D Arc (exact angle mapping: 2D angle -> 3D angle = -angle)
      slot.sweetArc.visible = isTethered || isReachable || state.isTitle;
      if (slot.sweetArc.visible) {
        if (Math.abs(slot.sweetArcWidthCached - a.sweetArcWidth) > 0.03) {
          slot.sweetArc.geometry.dispose();
          slot.sweetArc.geometry = new THREE.TorusGeometry(1, 0.055, 10, 24, a.sweetArcWidth);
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
      const bob = Math.sin(state.elapsedTime * 3.2 + s.bobPhase) * 0.22;
      slot.group.position.set(s.x * WORLD_TO_3D, sy + bob, 0.15);

      if (s.isCrown) {
        slot.crystal.visible = false;
        slot.band.visible = true;
        slot.crownPoints.visible = true;
        slot.crownPoints.rotation.y = state.elapsedTime * 2.2;
        slot.crownPoints.rotation.x = Math.sin(state.elapsedTime * 2) * 0.3;
        slot.band.material = this.crownMat;
        slot.band.scale.setScalar(1.35);
        slot.band.rotation.z = -state.elapsedTime * 1.8;
      } else if (s.isShield) {
        slot.crystal.visible = true;
        slot.crystal.material = this.shieldPickupMat;
        slot.crystal.scale.setScalar(1.22);
        slot.crystal.rotation.y = state.elapsedTime * 2.0;
        slot.band.visible = true;
        slot.band.material = this.shieldPickupMat;
        slot.band.scale.setScalar(1.32);
        slot.band.rotation.y = -state.elapsedTime * 2.4;
        slot.crownPoints.visible = false;
      } else {
        slot.crystal.visible = true;
        slot.crystal.material = this.shardMat;
        slot.crystal.scale.setScalar(1.0);
        slot.crystal.rotation.y = state.elapsedTime * 2.4 + s.bobPhase;
        slot.band.visible = false;
        slot.crownPoints.visible = false;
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
    const count = Math.min(state.trail.length, TRAIL_POOL_SIZE);
    const style = this.trailStyle;
    const baseColor = _trailBaseCol.set(
      state.feverActive
        ? this.skin.palette.sweetSpot
        : state.hyperDash
          ? this.skin.palette.prismGate
          : this.skin.palette.trail
    );
    const accentColor = _trailAccentCol.set(this.skin.palette.sweetSpot);

    for (let i = 0; i < TRAIL_POOL_SIZE; i++) {
      if (i >= count || !state.orbVisible) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.trailMesh.setMatrixAt(i, _dummy.matrix);
        if (style === 'rings') this.trailRingMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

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
      if (style === 'rings') {
        if (i % 3 === 0) {
          const rs = 0.45 + (1 - t) * 1.15;
          _dummy.position.set(tx, ty, tz);
          _dummy.rotation.set(0.45, state.elapsedTime * 2 + i, 0);
          _dummy.scale.setScalar(rs);
          _dummy.updateMatrix();
          this.trailRingMesh.setMatrixAt(i, _dummy.matrix);
          this.trailRingMesh.setColorAt(i, accentColor);
        } else {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          this.trailRingMesh.setMatrixAt(i, _dummy.matrix);
        }
      }
    }

    this.trailMesh.instanceMatrix.needsUpdate = true;
    if (this.trailMesh.instanceColor) this.trailMesh.instanceColor.needsUpdate = true;
    if (style === 'rings') {
      this.trailRingMesh.instanceMatrix.needsUpdate = true;
      if (this.trailRingMesh.instanceColor) this.trailRingMesh.instanceColor.needsUpdate = true;
    }
  }

  private syncParticles(particles: RenderParticle[]): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = particles[i];
      if (!p || !p.active) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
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
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      _col.set(p.color);
      this.particleMesh.setColorAt(i, _col);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private syncShockRings(rings: RenderShockRing[]): void {
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const r = rings[i];
      if (!r || !r.active) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.shockRingMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const progress = r.life / r.maxLife;
      const rad = (r.radius + (r.maxRadius - r.radius) * (1 - (1 - progress) * (1 - progress))) * WORLD_TO_3D;
      const thickness = Math.max(0.08, 1 - progress);
      _dummy.position.set(r.x * WORLD_TO_3D, -r.y * WORLD_TO_3D, 0.22);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(rad, rad, thickness);
      _dummy.updateMatrix();
      this.shockRingMesh.setMatrixAt(i, _dummy.matrix);
      _col.set(r.color);
      this.shockRingMesh.setColorAt(i, _col);
    }
    this.shockRingMesh.instanceMatrix.needsUpdate = true;
    if (this.shockRingMesh.instanceColor) this.shockRingMesh.instanceColor.needsUpdate = true;
  }

  private syncBackgroundWorld(elapsed: number): void {
    const wrapY = (baseY: number, parallax: number) => {
      const rel = ((baseY - this.smoothCamY * parallax) % BG_SPAN_Y + BG_SPAN_Y * 1.5) % BG_SPAN_Y - BG_SPAN_Y * 0.5;
      return this.smoothCamY + rel;
    };

    if (this.bgPrimaryInstances) {
      for (let i = 0; i < this.bgPrimaryMeta.length; i++) {
        const m = this.bgPrimaryMeta[i];
        const y = wrapY(m.baseY + (this.world.propStyle === 'lanterns' ? elapsed * 1.2 : 0), 0.35);
        const driftX = Math.sin(elapsed * 0.45 + m.driftPhase) * 0.7;
        _dummy.position.set(m.x + driftX, y, m.z);
        _dummy.rotation.set(m.rotX + elapsed * m.spinSpeed * 0.5, m.rotY + elapsed * m.spinSpeed, m.rotZ);
        _dummy.scale.set(m.scaleX, m.scaleY, m.scaleZ);
        _dummy.updateMatrix();
        this.bgPrimaryInstances.setMatrixAt(i, _dummy.matrix);
      }
      this.bgPrimaryInstances.instanceMatrix.needsUpdate = true;
    }

    if (this.bgSecondaryInstances) {
      for (let i = 0; i < this.bgSecondaryMeta.length; i++) {
        const m = this.bgSecondaryMeta[i];
        const y = wrapY(m.baseY, 0.22);
        _dummy.position.set(m.x, y, m.z);
        _dummy.rotation.set(m.rotX, m.rotY + elapsed * m.spinSpeed, m.rotZ);
        _dummy.scale.set(m.scaleX, m.scaleY, m.scaleZ);
        _dummy.updateMatrix();
        this.bgSecondaryInstances.setMatrixAt(i, _dummy.matrix);
      }
      this.bgSecondaryInstances.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < this.bgMoteMeta.length; i++) {
      const m = this.bgMoteMeta[i];
      const y = wrapY(m.baseY + elapsed * 0.9, 0.52);
      const x = m.x + Math.sin(elapsed * 0.8 + m.driftPhase) * 0.8;
      _dummy.position.set(x, y, m.z);
      _dummy.rotation.set(elapsed * m.spinSpeed, elapsed * 0.9, 0);
      _dummy.scale.setScalar(m.scaleX);
      _dummy.updateMatrix();
      this.bgMotes.setMatrixAt(i, _dummy.matrix);
    }
    this.bgMotes.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.disposeBackgroundInstances();
    this.envRT?.dispose();
    this.glowTex.dispose();
    this.bumpTex.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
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
