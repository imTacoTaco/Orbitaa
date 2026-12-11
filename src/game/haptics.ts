export type HapticPattern =
  | 'tap'
  | 'tether'
  | 'perfect'
  | 'prism'
  | 'shard'
  | 'bounce'
  | 'shieldBreak'
  | 'defeat'
  | 'reward';

const VIBRATION_PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 8,
  tether: 14,
  perfect: [14, 22, 28],
  prism: [16, 18, 22, 18, 34],
  shard: 10,
  bounce: 12,
  shieldBreak: [30, 25, 40],
  defeat: [35, 30, 55],
  reward: [12, 20, 16, 20, 28],
};

class HapticEngine {
  private enabled = true;
  private listeners = new Set<(pattern: HapticPattern) => void>();

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public subscribe(listener: (pattern: HapticPattern) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public trigger(pattern: HapticPattern): void {
    if (!this.enabled) return;

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
        .userActivation;
      if (!activation || activation.hasBeenActive) {
        try {
          navigator.vibrate(VIBRATION_PATTERNS[pattern]);
        } catch {
          // Ignore browser vibration restrictions silently
        }
      }
    }

    for (const listener of this.listeners) {
      listener(pattern);
    }
  }
}

export const hapticEngine = new HapticEngine();
