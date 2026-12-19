import React, { useEffect, useRef } from 'react';
import { HudSnapshot, OrbitaEngine } from '../game/engine';
import { hapticEngine } from '../game/haptics';
import { RunSummary, ScreenShakeIntensity } from '../game/rules';
import { BackgroundWorldId, TrailStyleId } from '../game/skins';

interface GameCanvasProps {
  engineRef: React.MutableRefObject<OrbitaEngine | null>;
  activeSkinId: string;
  activeTrailId: TrailStyleId;
  activeBackgroundId: BackgroundWorldId;
  screenShakeIntensity: ScreenShakeIntensity;
  modalOpen: boolean;
  studioOpen?: boolean;
  onHudChange: (snapshot: HudSnapshot) => void;
  onRunComplete: (summary: RunSummary) => void;
  onTutorialComplete?: () => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  engineRef,
  activeSkinId,
  activeTrailId,
  activeBackgroundId,
  screenShakeIntensity,
  modalOpen,
  studioOpen = false,
  onHudChange,
  onRunComplete,
  onTutorialComplete,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 0, height: 0 });
  const hudCbRef = useRef(onHudChange);
  const runCompleteCbRef = useRef(onRunComplete);
  const tutorialCompleteCbRef = useRef(onTutorialComplete);

  hudCbRef.current = onHudChange;
  runCompleteCbRef.current = onRunComplete;
  tutorialCompleteCbRef.current = onTutorialComplete;

  useEffect(() => {
    const container = containerRef.current;
    const webglCanvas = webglCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!container || !webglCanvas || !overlayCanvas) return;

    const engine = new OrbitaEngine(webglCanvas, overlayCanvas, {
      onHudChange: (snap) => hudCbRef.current(snap),
      onRunComplete: (summary) => runCompleteCbRef.current(summary),
      onTutorialComplete: () => tutorialCompleteCbRef.current?.(),
    });
    engineRef.current = engine;
    engine.setSkin(activeSkinId);
    engine.setTrailStyle(activeTrailId);
    engine.setBackgroundWorld(activeBackgroundId);
    engine.setScreenShakeIntensity(screenShakeIntensity);
    engine.startLoop();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        sizeRef.current.width = width;
        sizeRef.current.height = height;
        engine.resize(width, height);
      }
    });
    ro.observe(container);

    const unsubscribeHaptic = hapticEngine.subscribe((pattern) => {
      if (pattern === 'perfect' || pattern === 'prism' || pattern === 'shieldBreak') {
        engine.triggerVisualHapticPulse();
      }
    });

    const handleBlur = () => {
      engine.clearInputs();
    };
    const handleVisibility = () => {
      if (document.hidden) {
        engine.clearInputs();
        engine.setPaused(true);
      }
    };

    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribeHaptic();
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, [engineRef]);

  useEffect(() => {
    engineRef.current?.setSkin(activeSkinId);
  }, [activeSkinId, engineRef]);

  useEffect(() => {
    engineRef.current?.setTrailStyle(activeTrailId);
  }, [activeTrailId, engineRef]);

  useEffect(() => {
    engineRef.current?.setBackgroundWorld(activeBackgroundId);
  }, [activeBackgroundId, engineRef]);

  useEffect(() => {
    engineRef.current?.setScreenShakeIntensity(screenShakeIntensity);
  }, [screenShakeIntensity, engineRef]);

  useEffect(() => {
    engineRef.current?.setModalOpen(modalOpen);
  }, [modalOpen, engineRef]);

  useEffect(() => {
    engineRef.current?.setStudioOpen(studioOpen);
  }, [studioOpen, engineRef]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    engineRef.current?.handleInputDown();
  };

  const handlePointerUp = () => {
    engineRef.current?.handleInputUp();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Skip touch move parallax so iOS/Android touch gestures never trigger layout reads
    if (e.pointerType === 'touch') return;
    const { width, height } = sizeRef.current;
    if (width <= 0 || height <= 0) return;
    const nx = (e.clientX / width) * 2 - 1;
    const ny = (e.clientY / height) * 2 - 1;
    engineRef.current?.setCursorParallax(nx, ny);
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerMove={handlePointerMove}
      className="fixed inset-0 w-full h-full touch-none cursor-pointer overflow-hidden"
      aria-label="ORBITA 3D orbital playfield"
    >
      <canvas
        ref={webglCanvasRef}
        data-testid="orbita-canvas"
        className="w-full h-full block"
      />
      <canvas
        ref={overlayCanvasRef}
        className="fixed inset-0 w-full h-full block pointer-events-none"
      />
    </div>
  );
};
