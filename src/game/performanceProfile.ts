/**
 * Pure device rendering budget & adaptive pixel-ratio governor.
 * Separates software WebGL (SwiftShader/llvmpipe) from mobile touch GPUs
 * (e.g. iPhone 16 Pro / iOS Safari WebKit) so high-DPR phones stay locked
 * at silky 60fps without sacrificing desktop fidelity or scene content.
 */

export interface DeviceRenderProfileInput {
  isSoftwareGl: boolean;
  isMobileTouch: boolean;
  devicePixelRatio: number;
}

export interface DeviceRenderProfile {
  maxWebGlDpr: number;
  minWebGlDpr: number;
  initialWebGlDpr: number;
  overlayDpr: number;
  enableShadows: boolean;
  enableRectAreaLights: boolean;
  maxAnisotropy: number;
  adaptiveDprEnabled: boolean;
}

export function detectMobileTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  const isIosOrAndroidUa = /iPhone|iPad|iPod|Android|Mobile/i.test(ua);
  const isIpadDesktopUa =
    /Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  return isIosOrAndroidUa || isIpadDesktopUa || hasCoarsePointer;
}

export function resolveDeviceRenderProfile(input: DeviceRenderProfileInput): DeviceRenderProfile {
  const safeDpr = Math.max(1, Math.min(4, Number.isFinite(input.devicePixelRatio) ? input.devicePixelRatio : 1));

  if (input.isSoftwareGl) {
    return {
      maxWebGlDpr: 1,
      minWebGlDpr: 1,
      initialWebGlDpr: 1,
      overlayDpr: 1,
      enableShadows: false,
      enableRectAreaLights: false,
      maxAnisotropy: 1,
      adaptiveDprEnabled: false,
    };
  }

  if (input.isMobileTouch) {
    // High-DPI phones (e.g. iPhone 16 Pro 3x OLED): 1.5x WebGL DPR cuts fragment fill by ~44%
    // versus 2x while staying razor-sharp on 460ppi screens, and disables expensive iOS Metal
    // 1024px PCFSoftShadowMap + dual RectAreaLight LTC shaders.
    const maxWebGlDpr = Math.min(safeDpr, 1.5);
    const minWebGlDpr = Math.min(maxWebGlDpr, 1.0);
    return {
      maxWebGlDpr,
      minWebGlDpr,
      initialWebGlDpr: maxWebGlDpr,
      overlayDpr: Math.min(safeDpr, 1.25),
      enableShadows: false,
      enableRectAreaLights: false,
      maxAnisotropy: 2,
      adaptiveDprEnabled: true,
    };
  }

  const maxWebGlDpr = Math.min(safeDpr, 2);
  const minWebGlDpr = Math.min(maxWebGlDpr, 1.25);
  return {
    maxWebGlDpr,
    minWebGlDpr,
    initialWebGlDpr: maxWebGlDpr,
    overlayDpr: Math.min(safeDpr, 2),
    enableShadows: true,
    enableRectAreaLights: true,
    maxAnisotropy: 4,
    adaptiveDprEnabled: false,
  };
}

/**
 * Pure adaptive pixel-ratio step function evaluated over a rolling frame window (~1.2s).
 * Steps down cleanly if average frame time exceeds 22ms (<45fps) and steps back up
 * smoothly once frame time stays under 13ms (>75fps headroom).
 */
export function stepAdaptiveDpr(
  currentDpr: number,
  avgFrameMs: number,
  minDpr: number,
  maxDpr: number
): number {
  const safeMin = Math.max(0.75, minDpr);
  const safeMax = Math.max(safeMin, maxDpr);
  const clamped = Math.max(safeMin, Math.min(safeMax, currentDpr));

  if (!Number.isFinite(avgFrameMs) || avgFrameMs <= 0) {
    return Number(clamped.toFixed(2));
  }

  if (avgFrameMs > 22) {
    const next = Math.max(safeMin, clamped - 0.15);
    return Number(next.toFixed(2));
  }

  if (avgFrameMs < 13 && clamped < safeMax) {
    const next = Math.min(safeMax, clamped + 0.1);
    return Number(next.toFixed(2));
  }

  return Number(clamped.toFixed(2));
}
