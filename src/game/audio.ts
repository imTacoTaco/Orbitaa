import type { SoundProfileId } from './rules';
export type { SoundProfileId };

export interface SoundProfileOption {
  id: SoundProfileId;
  label: string;
  shortLabel: string;
  description: string;
}

export const SOUND_PROFILES: SoundProfileOption[] = [
  {
    id: 'atelier',
    label: 'Warm Glass',
    shortLabel: 'Glass',
    description: 'Resonant kalimba, brushed glass chimes, and airy orbital reverb',
  },
  {
    id: 'synth',
    label: 'Deep Cosmic',
    shortLabel: 'Cosmic',
    description: 'Lush analog pads, punchy sub-bass, and celestial shimmer',
  },
  {
    id: 'minimal',
    label: 'Tactile Crisp',
    shortLabel: 'Crisp',
    description: 'Dry ceramic clicks, soft wood plucks, and ultra-clean focus',
  },
];

// Warm F Lydian-Pentatonic voicing (F3 -> E5) — musical, lush, never shrill
const LYDIAN_SCALE_HZ = [
  174.61, // F3
  196.0, // G3
  220.0, // A3
  261.63, // C4
  293.66, // D4
  329.63, // E4
  349.23, // F4
  392.0, // G4
  440.0, // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
];

// Warm upper harmonic voicing for shards & sparkle
const CRYSTAL_CHIME_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private profile: SoundProfileId = 'atelier';
  private shardStreak = 0;
  private lastShardTime = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.88, this.ctx.currentTime, 0.015);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setProfile(profile: SoundProfileId): void {
    this.profile = profile;
    if (this.reverbSend && this.ctx) {
      const wet = profile === 'minimal' ? 0.08 : profile === 'synth' ? 0.34 : 0.26;
      this.reverbSend.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.04);
    }
    if (this.warmthFilter && this.ctx) {
      const cutoff = profile === 'minimal' ? 4600 : profile === 'synth' ? 5400 : 6200;
      this.warmthFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.04);
    }
  }

  public getProfile(): SoundProfileId {
    return this.profile;
  }

  private ensureGraph(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    const ctx = this.ctx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (!this.masterGain) {
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      const warmthFilter = ctx.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.value =
        this.profile === 'minimal' ? 4600 : this.profile === 'synth' ? 5400 : 6200;
      warmthFilter.Q.value = 0.55;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.muted ? 0.0001 : 0.88;

      // Algorithmic stereo hall impulse response for lush spatial depth
      const reverb = ctx.createConvolver();
      reverb.buffer = this.createStereoReverbImpulse(ctx, 1.25, 2.8);

      const reverbFilter = ctx.createBiquadFilter();
      reverbFilter.type = 'lowpass';
      reverbFilter.frequency.value = 3100;

      const reverbSend = ctx.createGain();
      reverbSend.gain.value =
        this.profile === 'minimal' ? 0.08 : this.profile === 'synth' ? 0.34 : 0.26;

      warmthFilter.connect(compressor);
      reverbSend.connect(reverb);
      reverb.connect(reverbFilter);
      reverbFilter.connect(compressor);

      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.compressor = compressor;
      this.warmthFilter = warmthFilter;
      this.masterGain = masterGain;
      this.reverbNode = reverb;
      this.reverbSend = reverbSend;
      this.noiseBuffer = this.createNoiseBuffer(ctx, 1.4);
    }

    return ctx;
  }

  private createStereoReverbImpulse(
    ctx: AudioContext,
    duration: number,
    decay: number
  ): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        // One-pole smooth damping so the reverb tail is velvety, never fizzy
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env;
      }
    }
    return buffer;
  }

  private createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Warm pink-tinted noise
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.16) * 1.45));
    }
    return buffer;
  }

  private routeToBus(node: AudioNode, wetAmount: number): void {
    if (!this.ctx || !this.warmthFilter) return;
    node.connect(this.warmthFilter);
    if (wetAmount > 0.001 && this.reverbSend) {
      const send = this.ctx.createGain();
      send.gain.value = wetAmount;
      node.connect(send);
      send.connect(this.reverbSend);
    }
  }

  /**
   * Warm FM-modulated bell / kalimba / analog voice with dynamic lowpass filter sweep.
   */
  private playVoice(opts: {
    freq: number;
    endFreq?: number;
    duration: number;
    volume: number;
    delay?: number;
    attack?: number;
    wave?: OscillatorType;
    fmRatio?: number;
    fmDepth?: number;
    filterStart?: number;
    filterEnd?: number;
    filterQ?: number;
    wet?: number;
    detuneCents?: number;
  }): void {
    const ctx = this.ensureGraph();
    if (!ctx) return;

    const now = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.02, opts.duration);
    const attack = Math.min(dur * 0.4, opts.attack ?? 0.007);

    const osc = ctx.createOscillator();
    osc.type = opts.wave ?? 'triangle';
    osc.frequency.setValueAtTime(Math.max(24, opts.freq), now);
    if (opts.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, opts.endFreq), now + dur);
    }
    if (opts.detuneCents) {
      osc.detune.setValueAtTime(opts.detuneCents, now);
    }

    // Optional FM harmonic modulator for organic glass/kalimba attack richness
    let modOsc: OscillatorNode | null = null;
    if (opts.fmDepth && opts.fmDepth > 0 && opts.fmRatio) {
      modOsc = ctx.createOscillator();
      const modGain = ctx.createGain();
      modOsc.type = 'sine';
      modOsc.frequency.setValueAtTime(opts.freq * opts.fmRatio, now);
      modGain.gain.setValueAtTime(opts.fmDepth, now);
      modGain.gain.exponentialRampToValueAtTime(0.01, now + Math.min(dur * 0.72, 0.24));
      modOsc.connect(modGain);
      modGain.connect(osc.frequency);
      modOsc.start(now);
      modOsc.stop(now + dur + 0.04);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const fStart = opts.filterStart ?? Math.min(6000, opts.freq * 6);
    const fEnd = opts.filterEnd ?? Math.max(280, opts.freq * 1.45);
    filter.frequency.setValueAtTime(fStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, fEnd), now + dur);
    filter.Q.value = opts.filterQ ?? 0.9;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(opts.volume, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(env);
    this.routeToBus(env, opts.wet ?? 0.25);

    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  /**
   * Filtered noise burst for tactile clicks, aerodynamic slingshot whooshes, and crystalline shimmer.
   */
  private playNoise(opts: {
    duration: number;
    volume: number;
    delay?: number;
    attack?: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    wet?: number;
  }): void {
    const ctx = this.ensureGraph();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.015, opts.duration);
    const attack = Math.min(dur * 0.45, opts.attack ?? 0.006);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(Math.max(60, opts.freqStart), now);
    if (opts.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.freqEnd), now + dur);
    }
    filter.Q.value = opts.q ?? 1.2;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(opts.volume, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);
    this.routeToBus(env, opts.wet ?? 0.14);

    // Randomize buffer offset so consecutive clicks/whooshes never sound identical
    const maxOffset = Math.max(0, this.noiseBuffer.duration - dur - 0.05);
    src.start(now, Math.random() * maxOffset, dur + 0.03);
  }

  /**
   * Plays a brief musical signature preview when the user switches Sound Themes.
   */
  public playProfilePreview(): void {
    this.playTetherAttach();
    window.setTimeout(() => {
      this.playPerfectSnap(3);
    }, 150);
  }

  public playUiTap(): void {
    // Tactile ceramic/wood detent click (no harsh sine chirp)
    const pitch = this.profile === 'synth' ? 310 : this.profile === 'minimal' ? 420 : 350;
    this.playVoice({
      freq: pitch,
      endFreq: pitch * 0.62,
      duration: 0.045,
      volume: 0.09,
      attack: 0.003,
      wave: 'sine',
      filterStart: 1800,
      filterEnd: 420,
      wet: 0.06,
    });
    this.playNoise({
      duration: 0.022,
      volume: 0.042,
      attack: 0.002,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 1400,
      q: 2.2,
      wet: 0.04,
    });
  }

  public playTetherAttach(): void {
    const jitter = 0.97 + Math.random() * 0.06;
    if (this.profile === 'minimal') {
      // Crisp magnetic ceramic latch
      this.playVoice({
        freq: 220 * jitter,
        endFreq: 135 * jitter,
        duration: 0.085,
        volume: 0.18,
        attack: 0.003,
        wave: 'sine',
        filterStart: 900,
        filterEnd: 260,
        wet: 0.08,
      });
      this.playNoise({
        duration: 0.028,
        volume: 0.065,
        attack: 0.002,
        filterType: 'bandpass',
        freqStart: 2600,
        freqEnd: 1600,
        q: 2.6,
        wet: 0.05,
      });
      return;
    }

    // Sub-bass gravity lock thud + warm resonant catch + silky latch click
    this.playVoice({
      freq: 155 * jitter,
      endFreq: 74 * jitter,
      duration: 0.12,
      volume: 0.22,
      attack: 0.004,
      wave: 'sine',
      filterStart: 520,
      filterEnd: 160,
      wet: 0.12,
    });
    this.playVoice({
      freq: (this.profile === 'synth' ? 293.66 : 349.23) * jitter,
      endFreq: (this.profile === 'synth' ? 392.0 : 440.0) * jitter,
      duration: 0.11,
      volume: 0.11,
      delay: 0.008,
      attack: 0.005,
      wave: this.profile === 'synth' ? 'sawtooth' : 'triangle',
      fmRatio: 2,
      fmDepth: this.profile === 'atelier' ? 95 : 40,
      filterStart: 1900,
      filterEnd: 520,
      wet: 0.25,
    });
    this.playNoise({
      duration: 0.032,
      volume: 0.055,
      attack: 0.002,
      filterType: 'bandpass',
      freqStart: 2800,
      freqEnd: 1500,
      q: 2.2,
      wet: 0.1,
    });
  }

  public playNormalLaunch(): void {
    const jitter = 0.96 + Math.random() * 0.08;
    // Soft aerodynamic slingshot release whoosh + warm body pluck
    this.playNoise({
      duration: 0.15,
      volume: 0.085,
      attack: 0.012,
      filterType: 'bandpass',
      freqStart: 420 * jitter,
      freqEnd: 1650 * jitter,
      q: 1.4,
      wet: 0.2,
    });
    this.playVoice({
      freq: 210 * jitter,
      endFreq: 315 * jitter,
      duration: 0.14,
      volume: 0.12,
      attack: 0.006,
      wave: 'triangle',
      filterStart: 1200,
      filterEnd: 380,
      wet: 0.18,
    });
  }

  public playPerfectSnap(combo: number): void {
    const idx = Math.min(LYDIAN_SCALE_HZ.length - 1, Math.max(0, combo - 1));
    const root = LYDIAN_SCALE_HZ[idx];
    const isSynth = this.profile === 'synth';
    const isMinimal = this.profile === 'minimal';

    // 1. Tactile launch whoosh so every slingshot feels physical
    this.playNoise({
      duration: 0.16,
      volume: isMinimal ? 0.065 : 0.095,
      attack: 0.008,
      filterType: 'bandpass',
      freqStart: 560,
      freqEnd: 2300,
      q: 1.3,
      wet: isMinimal ? 0.08 : 0.24,
    });

    // 2. Deep sub-bass punch (stronger at 3x+ combos)
    this.playVoice({
      freq: combo >= 3 ? 115 : 132,
      endFreq: 52,
      duration: combo >= 3 ? 0.19 : 0.13,
      volume: combo >= 3 ? 0.24 : 0.16,
      attack: 0.003,
      wave: 'sine',
      filterStart: 360,
      filterEnd: 120,
      wet: 0.08,
    });

    // 3. Signature resonant Kalimba / Warm Glass / Analog Lead voice
    this.playVoice({
      freq: root * (isMinimal ? 1.5 : 1),
      duration: isMinimal ? 0.22 : 0.42,
      volume: 0.2,
      attack: 0.005,
      wave: isSynth ? 'sawtooth' : 'triangle',
      fmRatio: isSynth ? 2 : 3,
      fmDepth: isMinimal ? 45 : isSynth ? 110 : 185,
      filterStart: isSynth ? 2600 : 3200,
      filterEnd: 620,
      filterQ: isSynth ? 2.1 : 0.9,
      wet: isMinimal ? 0.12 : 0.42,
    });

    // 4. Warm harmonic fifth pluck (detuned slightly for stereo lushness)
    this.playVoice({
      freq: root * 1.5,
      duration: isMinimal ? 0.18 : 0.36,
      volume: 0.115,
      delay: 0.024,
      attack: 0.006,
      wave: isSynth ? 'triangle' : 'sine',
      fmRatio: 2,
      fmDepth: isMinimal ? 20 : 90,
      detuneCents: 5,
      filterStart: 2800,
      filterEnd: 780,
      wet: isMinimal ? 0.12 : 0.48,
    });

    // 5. Heated (3x+): warm major 9th color tone
    if (combo >= 3) {
      this.playVoice({
        freq: root * 2.25,
        duration: 0.34,
        volume: 0.075,
        delay: 0.048,
        attack: 0.008,
        wave: 'sine',
        detuneCents: -6,
        filterStart: 3200,
        filterEnd: 950,
        wet: 0.52,
      });
    }

    // 6. Solar Fever (5x+): airy shimmering octave bloom
    if (combo >= 5 && !isMinimal) {
      this.playVoice({
        freq: Math.min(1760, root * 2),
        duration: 0.48,
        volume: 0.09,
        delay: 0.068,
        attack: 0.015,
        wave: isSynth ? 'triangle' : 'sine',
        fmRatio: 3,
        fmDepth: 120,
        filterStart: 3600,
        filterEnd: 1100,
        wet: 0.62,
      });
    }

    // 7. Supercharged & Celestial Max (8x+): crystalline cascading harp sparkle
    if (combo >= 8 && !isMinimal) {
      this.playVoice({
        freq: Math.min(2093, root * 3),
        duration: 0.42,
        volume: 0.065,
        delay: 0.098,
        attack: 0.01,
        wave: 'sine',
        filterStart: 4200,
        filterEnd: 1400,
        wet: 0.68,
      });
    }
  }

  public playSweetSpotTick(): void {
    // Ultra-subtle, buttery watch-escapement / brushed-glass tick (never harsh)
    this.playNoise({
      duration: 0.018,
      volume: 0.028,
      attack: 0.002,
      filterType: 'bandpass',
      freqStart: 2900,
      freqEnd: 1900,
      q: 3.4,
      wet: 0.08,
    });
    this.playVoice({
      freq: 659.25,
      endFreq: 783.99,
      duration: 0.04,
      volume: 0.032,
      attack: 0.003,
      wave: 'sine',
      filterStart: 1600,
      filterEnd: 700,
      wet: 0.15,
    });
  }

  public playPulseFlip(): void {
    // Crisp gyroscope polarity detent
    this.playVoice({
      freq: 360,
      endFreq: 215,
      duration: 0.065,
      volume: 0.1,
      attack: 0.003,
      wave: 'triangle',
      filterStart: 1500,
      filterEnd: 400,
      wet: 0.16,
    });
    this.playNoise({
      duration: 0.045,
      volume: 0.045,
      delay: 0.02,
      attack: 0.004,
      filterType: 'bandpass',
      freqStart: 1200,
      freqEnd: 2400,
      q: 2.0,
      wet: 0.14,
    });
  }

  public playNearMiss(): void {
    // Cinematic Doppler air-slice + breathy glass harmonic
    this.playNoise({
      duration: 0.18,
      volume: 0.11,
      attack: 0.02,
      filterType: 'bandpass',
      freqStart: 700,
      freqEnd: 3200,
      q: 1.8,
      wet: 0.34,
    });
    this.playVoice({
      freq: 587.33,
      endFreq: 880.0,
      duration: 0.2,
      volume: 0.085,
      delay: 0.025,
      attack: 0.012,
      wave: 'sine',
      fmRatio: 2,
      fmDepth: 75,
      wet: 0.45,
    });
  }

  public playPrismDash(): void {
    // Euphoric hyperspace rush + shimmering glass triad
    this.playNoise({
      duration: 0.34,
      volume: 0.13,
      attack: 0.025,
      filterType: 'bandpass',
      freqStart: 480,
      freqEnd: 3600,
      q: 1.1,
      wet: 0.45,
    });
    const chord = [349.23, 523.25, 659.25, 880.0];
    chord.forEach((freq, i) => {
      this.playVoice({
        freq,
        duration: 0.44,
        volume: 0.12 - i * 0.012,
        delay: i * 0.036,
        attack: 0.008,
        wave: this.profile === 'synth' ? 'sawtooth' : 'triangle',
        fmRatio: 2.5,
        fmDepth: 110,
        filterStart: 3600,
        filterEnd: 900,
        wet: 0.56,
      });
    });
  }

  public playShardPickup(isShield: boolean): void {
    if (isShield) {
      // Warm protective Aegis harmonic swell
      this.playVoice({
        freq: 293.66,
        duration: 0.38,
        volume: 0.15,
        attack: 0.02,
        wave: 'triangle',
        fmRatio: 2,
        fmDepth: 65,
        filterStart: 1800,
        filterEnd: 650,
        wet: 0.48,
      });
      this.playVoice({
        freq: 440.0,
        duration: 0.44,
        volume: 0.13,
        delay: 0.045,
        attack: 0.02,
        wave: 'sine',
        detuneCents: 6,
        wet: 0.56,
      });
      this.playVoice({
        freq: 659.25,
        duration: 0.46,
        volume: 0.09,
        delay: 0.09,
        attack: 0.02,
        wave: 'sine',
        wet: 0.6,
      });
      return;
    }

    // Consecutive shard pickups climb gracefully up a crystal chime scale!
    const nowMs = performance.now();
    if (nowMs - this.lastShardTime < 720) {
      this.shardStreak = Math.min(CRYSTAL_CHIME_HZ.length - 1, this.shardStreak + 1);
    } else {
      this.shardStreak = 0;
    }
    this.lastShardTime = nowMs;

    const note = CRYSTAL_CHIME_HZ[this.shardStreak];
    this.playVoice({
      freq: note,
      duration: 0.24,
      volume: 0.115,
      attack: 0.004,
      wave: 'sine',
      fmRatio: 2.756, // Classic tubular bell partial for realistic crystal feel
      fmDepth: this.profile === 'minimal' ? 40 : 140,
      filterStart: 3800,
      filterEnd: 1100,
      wet: this.profile === 'minimal' ? 0.12 : 0.44,
    });
  }

  public playWallBounce(): void {
    const jitter = 0.95 + Math.random() * 0.1;
    // Tactile rubberized bumper thump
    this.playVoice({
      freq: 138 * jitter,
      endFreq: 56 * jitter,
      duration: 0.11,
      volume: 0.2,
      attack: 0.003,
      wave: 'sine',
      filterStart: 420,
      filterEnd: 130,
      wet: 0.1,
    });
    this.playNoise({
      duration: 0.03,
      volume: 0.055,
      attack: 0.002,
      filterType: 'lowpass',
      freqStart: 950,
      freqEnd: 320,
      wet: 0.06,
    });
  }

  public playAnchorExpire(): void {
    // Soft ceramic power-down exhale
    this.playVoice({
      freq: 245,
      endFreq: 145,
      duration: 0.16,
      volume: 0.12,
      attack: 0.006,
      wave: 'triangle',
      filterStart: 1100,
      filterEnd: 260,
      wet: 0.22,
    });
    this.playNoise({
      duration: 0.1,
      volume: 0.05,
      attack: 0.008,
      filterType: 'bandpass',
      freqStart: 900,
      freqEnd: 340,
      q: 1.5,
      wet: 0.2,
    });
  }

  public playShieldBreak(): void {
    // Protective bass rebound + shimmering glass scatter
    this.playVoice({
      freq: 185,
      endFreq: 68,
      duration: 0.22,
      volume: 0.24,
      attack: 0.004,
      wave: 'sine',
      filterStart: 620,
      filterEnd: 160,
      wet: 0.18,
    });
    this.playNoise({
      duration: 0.2,
      volume: 0.12,
      attack: 0.004,
      filterType: 'highpass',
      freqStart: 2400,
      freqEnd: 1100,
      q: 1.1,
      wet: 0.42,
    });
    this.playVoice({
      freq: 659.25,
      endFreq: 392.0,
      duration: 0.24,
      volume: 0.1,
      delay: 0.015,
      attack: 0.004,
      wave: 'triangle',
      fmRatio: 3,
      fmDepth: 150,
      wet: 0.45,
    });
  }

  public playZoneAscent(zoneIndex: number): void {
    // Monumental ascending atmospheric chord pitched to the new Altitude Zone
    const baseIdx = Math.min(5, Math.max(0, zoneIndex));
    const base = LYDIAN_SCALE_HZ[baseIdx + 2];
    this.playNoise({
      duration: 0.42,
      volume: 0.085,
      attack: 0.08,
      filterType: 'bandpass',
      freqStart: 380,
      freqEnd: 2400,
      q: 1.2,
      wet: 0.5,
    });
    [1, 1.25, 1.5, 2].forEach((ratio, i) => {
      this.playVoice({
        freq: base * ratio,
        duration: 0.58,
        volume: 0.12 - i * 0.014,
        delay: i * 0.055,
        attack: 0.022,
        wave: this.profile === 'synth' ? 'sawtooth' : 'triangle',
        fmRatio: 2,
        fmDepth: 85,
        filterStart: 2800,
        filterEnd: 780,
        wet: 0.6,
      });
    });
  }

  public playDefeat(): void {
    // Gentle, warm descending Rhodes-like cadence (never grating)
    const notes = [329.63, 293.66, 220.0];
    notes.forEach((freq, i) => {
      this.playVoice({
        freq,
        endFreq: freq * 0.96,
        duration: 0.38 + i * 0.1,
        volume: 0.13 - i * 0.015,
        delay: i * 0.12,
        attack: 0.015,
        wave: 'triangle',
        fmRatio: 2,
        fmDepth: 35,
        filterStart: 1200,
        filterEnd: 340,
        wet: 0.42,
      });
    });
  }

  public playRewardChime(): void {
    // Warm Fmaj9 celesta flourish
    const notes = [349.23, 440.0, 523.25, 659.25];
    notes.forEach((freq, i) => {
      this.playVoice({
        freq,
        duration: 0.36 + (i === notes.length - 1 ? 0.2 : 0),
        volume: 0.13,
        delay: i * 0.058,
        attack: 0.006,
        wave: 'triangle',
        fmRatio: 2.5,
        fmDepth: 105,
        filterStart: 3200,
        filterEnd: 880,
        wet: 0.48,
      });
    });
  }

  public playWarpBoost(): void {
    this.playNoise({
      duration: 0.28,
      volume: 0.11,
      attack: 0.015,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 2900,
      q: 1.3,
      wet: 0.42,
    });
    this.playVoice({
      freq: 261.63,
      endFreq: 523.25,
      duration: 0.28,
      volume: 0.15,
      attack: 0.01,
      wave: this.profile === 'synth' ? 'sawtooth' : 'triangle',
      filterStart: 2400,
      filterEnd: 920,
      wet: 0.46,
    });
    this.playVoice({
      freq: 523.25,
      endFreq: 1046.5,
      duration: 0.32,
      volume: 0.095,
      delay: 0.04,
      attack: 0.01,
      wave: 'sine',
      wet: 0.54,
    });
  }

  public playFeverIgnite(): void {
    // Rich solar surge: sub boom + rising Lydian chord bloom
    this.playVoice({
      freq: 110,
      endFreq: 58,
      duration: 0.32,
      volume: 0.24,
      attack: 0.008,
      wave: 'sine',
      filterStart: 360,
      filterEnd: 120,
      wet: 0.15,
    });
    const chord = [349.23, 440.0, 523.25, 659.25, 783.99];
    chord.forEach((freq, i) => {
      this.playVoice({
        freq,
        duration: 0.48,
        volume: 0.115,
        delay: i * 0.044,
        attack: 0.01,
        wave: this.profile === 'synth' ? 'sawtooth' : 'triangle',
        fmRatio: 2,
        fmDepth: 110,
        filterStart: 3400,
        filterEnd: 980,
        wet: 0.58,
      });
    });
  }

  public playVictoryFanfare(): void {
    const chord = [349.23, 440.0, 523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      this.playVoice({
        freq,
        duration: 0.44 + (i >= 4 ? 0.24 : 0),
        volume: 0.13,
        delay: i * 0.072,
        attack: 0.008,
        wave: 'triangle',
        fmRatio: 2.5,
        fmDepth: 115,
        filterStart: 3600,
        filterEnd: 980,
        wet: 0.56,
      });
    });
  }

  public playWheelTick(velocityNorm = 0.6): void {
    const clamped = Math.max(0.1, Math.min(1, velocityNorm));
    // Realistic tactile wooden/brass peg clack
    const bodyFreq = 320 + clamped * 240;
    this.playVoice({
      freq: bodyFreq,
      endFreq: bodyFreq * 0.55,
      duration: 0.036,
      volume: 0.095 + clamped * 0.05,
      attack: 0.002,
      wave: 'triangle',
      filterStart: 1900,
      filterEnd: 460,
      wet: 0.08,
    });
    this.playNoise({
      duration: 0.018,
      volume: 0.045 + clamped * 0.03,
      attack: 0.001,
      filterType: 'bandpass',
      freqStart: 2500 + clamped * 900,
      freqEnd: 1400,
      q: 2.6,
      wet: 0.06,
    });
  }

  public playWheelJackpot(): void {
    const notes = [349.23, 440.0, 523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      this.playVoice({
        freq,
        duration: 0.46 + (i >= 5 ? 0.28 : 0),
        volume: 0.135,
        delay: i * 0.062,
        attack: 0.007,
        wave: 'triangle',
        fmRatio: 2.756,
        fmDepth: 130,
        filterStart: 4000,
        filterEnd: 1050,
        wet: 0.62,
      });
    });
  }
}

export const soundEngine = new SoundEngine();
