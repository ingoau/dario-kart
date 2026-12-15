import type { TrackId } from './types';

interface TrackMusicPattern {
  bpm: number;
  bass: number[]; // MIDI notes (0 = rest)
  lead: number[];
  arp: number[];
}

const MUSIC_PATTERNS: Record<TrackId, TrackMusicPattern> = {
  rainbow: {
    bpm: 138,
    bass: [45, 0, 45, 48, 50, 0, 50, 52, 48, 0, 48, 52, 43, 0, 47, 50],
    lead: [69, 0, 72, 74, 76, 0, 79, 76, 74, 0, 72, 69, 71, 74, 76, 0],
    arp: [57, 60, 64, 69, 62, 65, 69, 74, 60, 64, 67, 72, 55, 59, 62, 67],
  },
  circuit: {
    bpm: 132,
    bass: [48, 0, 48, 52, 53, 0, 53, 55, 45, 0, 45, 48, 43, 0, 47, 50],
    lead: [72, 74, 76, 0, 79, 76, 74, 72, 74, 0, 76, 79, 81, 79, 76, 0],
    arp: [60, 64, 67, 72, 65, 69, 72, 77, 57, 60, 64, 69, 55, 59, 62, 67],
  },
  foundry: {
    bpm: 144,
    bass: [40, 40, 0, 43, 45, 45, 0, 47, 43, 43, 0, 40, 38, 40, 43, 0],
    lead: [64, 0, 67, 69, 71, 69, 67, 64, 67, 0, 71, 74, 76, 0, 71, 69],
    arp: [52, 55, 59, 64, 57, 60, 64, 69, 55, 59, 62, 67, 50, 55, 59, 62],
  },
};

const STAR_MELODY = [72, 72, 72, 0, 72, 72, 74, 76, 74, 74, 74, 0, 74, 74, 72, 71];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private muted = false;
  private musicActive = false;
  private currentTrack: TrackId = 'rainbow';
  private finalLap = false;
  private starMode = false;
  private musicStep = 0;
  private nextStepTime = 0;
  private musicInterval: number | null = null;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);
      this.setupEngineNodes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private setupEngineNodes(): void {
    if (!this.ctx || !this.masterGain) return;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 260;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 64;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 128;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public updateEngine(
    speedRatio: number,
    drifting: boolean,
    boosting: boolean,
    active: boolean
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const clamped = Math.max(0, Math.min(1.6, speedRatio));
    const baseFreq = 58 + clamped * 112 + (boosting ? 36 : 0) + (drifting ? 14 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(
      240 + clamped * 680 + (boosting ? 420 : 0),
      now,
      0.05
    );
    this.engineGain.gain.setTargetAtTime(0.08 + Math.min(0.07, clamped * 0.05), now, 0.05);
  }

  public startMusic(trackId: TrackId): void {
    this.currentTrack = trackId;
    this.finalLap = false;
    this.starMode = false;
    this.musicActive = true;
    this.musicStep = 0;

    if (!this.ctx) return;
    this.nextStepTime = this.ctx.currentTime + 0.06;

    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
    }
    this.musicInterval = window.setInterval(() => this.scheduleMusic(), 45);
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public setFinalLap(v: boolean): void {
    this.finalLap = v;
  }

  public setStarMode(v: boolean): void {
    this.starMode = v;
  }

  private scheduleMusic(): void {
    if (!this.musicActive || !this.ctx || !this.masterGain || this.muted) return;
    const pattern = MUSIC_PATTERNS[this.currentTrack];
    const tempoMult = (this.finalLap ? 1.15 : 1) * (this.starMode ? 1.2 : 1);
    const stepDur = 60 / (pattern.bpm * tempoMult) / 2; // eighth notes

    while (this.nextStepTime < this.ctx.currentTime + 0.16) {
      const idx = this.musicStep % 16;
      const t = this.nextStepTime;

      if (this.starMode) {
        const starNote = STAR_MELODY[idx];
        if (starNote > 0) {
          this.scheduleTone(midiToHz(starNote), t, stepDur * 0.85, 'square', 0.1);
          this.scheduleTone(midiToHz(starNote - 12), t, stepDur * 0.75, 'triangle', 0.08);
        }
      } else {
        const bass = pattern.bass[idx];
        if (bass > 0) {
          this.scheduleTone(midiToHz(bass), t, stepDur * 0.85, 'triangle', 0.11);
        }
        const arp = pattern.arp[idx];
        if (arp > 0) {
          this.scheduleTone(midiToHz(arp), t, stepDur * 0.45, 'sine', 0.045);
        }
        const lead = pattern.lead[idx];
        if (lead > 0) {
          this.scheduleTone(midiToHz(lead), t, stepDur * 0.78, 'square', 0.052);
        }
      }

      // Crisp synthesized percussion pulse
      if (idx % 4 === 0) {
        this.scheduleKick(t, 0.11);
      } else if (idx % 4 === 2) {
        this.scheduleHat(t, 0.035);
      }

      this.nextStepTime += stepDur;
      this.musicStep++;
    }
  }

  private scheduleTone(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private scheduleKick(t: number, vol: number): void {
    this.scheduleTone(135, t, 0.11, 'sine', vol, 42);
  }

  private scheduleHat(t: number, vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.04);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    noise.start(t);
  }

  // --- Gameplay Sound Effects ---
  public playCountdown(isGo: boolean): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    if (isGo) {
      this.scheduleTone(880, t, 0.32, 'square', 0.22);
      this.scheduleTone(1320, t + 0.04, 0.34, 'triangle', 0.18);
    } else {
      this.scheduleTone(440, t, 0.18, 'square', 0.18);
    }
  }

  public playHop(): void {
    if (!this.ctx || this.muted) return;
    this.scheduleTone(190, this.ctx.currentTime, 0.11, 'triangle', 0.18, 330);
  }

  public playDriftTier(tier: number): void {
    if (!this.ctx || this.muted) return;
    const notes = [523, 659, 880];
    const f = notes[Math.min(2, Math.max(0, tier - 1))];
    const t = this.ctx.currentTime;
    this.scheduleTone(f, t, 0.14, 'triangle', 0.16, f * 1.18);
  }

  public playBoost(tier = 1): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const startFreq = 220 + tier * 70;
    this.scheduleTone(startFreq, t, 0.36, 'sawtooth', 0.16, startFreq * 2.4);
    this.scheduleTone(startFreq * 1.5, t + 0.03, 0.28, 'triangle', 0.14, startFreq * 3.0);
  }

  public playCoin(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.scheduleTone(988, t, 0.09, 'square', 0.13);
    this.scheduleTone(1319, t + 0.07, 0.22, 'square', 0.14);
  }

  public playItemBox(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.scheduleTone(587, t, 0.08, 'triangle', 0.16);
    this.scheduleTone(880, t + 0.06, 0.12, 'triangle', 0.16);
  }

  public playRouletteTick(): void {
    if (!this.ctx || this.muted) return;
    this.scheduleTone(720 + Math.random() * 180, this.ctx.currentTime, 0.045, 'square', 0.07);
  }

  public playItemReady(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.scheduleTone(659, t, 0.09, 'square', 0.15);
    this.scheduleTone(880, t + 0.08, 0.09, 'square', 0.15);
    this.scheduleTone(1175, t + 0.16, 0.22, 'square', 0.16);
  }

  public playItemUse(): void {
    if (!this.ctx || this.muted) return;
    this.scheduleTone(460, this.ctx.currentTime, 0.18, 'sawtooth', 0.15, 190);
  }

  public playCrash(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.scheduleTone(180, t, 0.32, 'sawtooth', 0.24, 42);
    this.scheduleHat(t, 0.2);
    this.scheduleHat(t + 0.06, 0.14);
  }

  public playLap(isFinal: boolean): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const seq = isFinal ? [587, 698, 880, 1046, 1175] : [523, 659, 784, 1046];
    seq.forEach((f, i) => {
      this.scheduleTone(f, t + i * 0.08, 0.16, 'square', 0.14);
    });
  }

  public playFinish(won: boolean): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const seq = won
      ? [523, 659, 784, 1046, 988, 1046, 1319]
      : [523, 659, 784, 659, 587, 523];
    seq.forEach((f, i) => {
      this.scheduleTone(f, t + i * 0.11, 0.22, 'triangle', 0.18);
    });
  }

  public dispose(): void {
    this.stopMusic();
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
    } catch {
      // ignore
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
