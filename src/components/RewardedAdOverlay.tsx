import React, { useEffect, useState } from 'react';
import { Play, Sparkles, X } from 'lucide-react';
import { REWARDED_AD_PLACEMENTS, RewardedAdPlacementId } from '../game/monetization';
import { GameSkin } from '../game/skins';
import { getContrastInk, getUiChrome } from './uiTheme';

interface RewardedAdOverlayProps {
  placementId: RewardedAdPlacementId;
  skin: GameSkin;
  onComplete: () => void;
  onCancel: () => void;
}

const PREVIEW_DURATION_MS = 2200;

export const RewardedAdOverlay: React.FC<RewardedAdOverlayProps> = ({
  placementId,
  skin,
  onComplete,
  onCancel,
}) => {
  const [progress, setProgress] = useState(0);
  const placement = REWARDED_AD_PLACEMENTS[placementId];
  const { ink, muted, surface, surfaceBorder, prismGate, sweetSpot } = skin.palette;
  const chrome = getUiChrome(skin);

  useEffect(() => {
    const start = performance.now();
    let rafId = 0;
    let completed = false;

    const tick = (now: number) => {
      const pct = Math.min(1, (now - start) / PREVIEW_DURATION_MS);
      setProgress(pct);
      if (pct >= 1) {
        if (!completed) {
          completed = true;
          onComplete();
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [onComplete]);

  const remainingSec = Math.max(0, ((1 - progress) * PREVIEW_DURATION_MS) / 1000);

  return (
    <div
      data-testid="rewarded-ad-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-5"
      style={{ backgroundColor: chrome.backdropScrim }}
      role="dialog"
      aria-modal="true"
      aria-label="Rewarded sponsor preview"
    >
      <div
        className="animate-modal-enter w-full max-w-sm rounded-xl border p-6 shadow-2xl flex flex-col gap-4"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
          boxShadow: chrome.panelShadow,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[11px] font-extrabold uppercase tracking-[0.16em]"
            style={{ color: prismGate }}
          >
            Rewarded Preview · AdMob Ready
          </span>
          <button
            type="button"
            data-testid="rewarded-ad-cancel"
            onClick={onCancel}
            aria-label="Cancel rewarded video"
            className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-opacity hover:opacity-75"
            style={{ borderColor: surfaceBorder, color: muted }}
          >
            <X size={16} />
          </button>
        </div>

        <div
          className="rounded-xl border p-5 flex flex-col items-center text-center gap-2.5"
          style={{
            borderColor: surfaceBorder,
            backgroundColor: chrome.subtleBg,
          }}
        >
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: prismGate, color: getContrastInk(prismGate) }}
          >
            {progress >= 0.95 ? <Sparkles size={22} /> : <Play size={20} fill="currentColor" />}
          </div>
          <h3 className="font-display font-extrabold text-lg leading-tight">{placement.title}</h3>
          <p className="text-xs leading-snug" style={{ color: muted }}>
            {placement.rewardSummary}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-bold tabular-nums">
            <span style={{ color: muted }}>Granting reward</span>
            <span className="font-mono-num" style={{ color: sweetSpot }}>
              {remainingSec.toFixed(1)}s
            </span>
          </div>
          <div
            className="w-full h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: surfaceBorder }}
          >
            <div
              className="h-full rounded-full origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${Math.max(0.02, progress)})`,
                backgroundColor: prismGate,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
