import type { UISettings, ZoneId } from '../types/game';

// Pentatonic frequencies (Hz) for cozy fantasy ambience per zone
const ZONE_SCALES: Record<ZoneId, number[]> = {
  haven: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33], // Warm C major pentatonic
  forest: [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25], // Airy D/G forest chime
  cave: [220.0, 261.63, 329.63, 392.0, 493.88, 659.25, 783.99], // Crystalline A minor 9th
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private unlocked = false;
  private isPlayingMusic = false;
  private currentZone: ZoneId = 'haven';
  private musicTimer: number | null = null;
  private stepIndex = 0;

  private settings: Pick<UISettings, 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'muted'> = {
    masterVolume: 0.7,
    musicVolume: 0.55,
    sfxVolume: 0.8,
    muted: false,
  };

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
    if (!this.isPlayingMusic) {
      this.startAmbientLoop();
    }
  }

  public updateSettings(next: Pick<UISettings, 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'muted'>): void {
    this.settings = { ...next };
    this.applyVolumes();
  }

  public setZone(zone: ZoneId): void {
    this.currentZone = zone;
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.25, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.5, now, 0.04);
  }

  private startAmbientLoop(): void {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    this.isPlayingMusic = true;

    const scheduleNote = () => {
      if (!this.isPlayingMusic) return;
      if (this.ctx && this.musicGain && this.ctx.state === 'running' && !this.settings.muted) {
        const scale = ZONE_SCALES[this.currentZone];
        const pattern = [0, 2, 4, 3, 5, 4, 2, 1];
        const idx = pattern[this.stepIndex % pattern.length];
        const freq = scale[idx % scale.length];
        this.stepIndex++;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = this.currentZone === 'cave' ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        const attack = this.currentZone === 'cave' ? 0.22 : 0.04;
        const release = this.currentZone === 'cave' ? 1.8 : 1.15;

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.18, now + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + release);

        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + attack + release + 0.05);
      }

      const nextIntervalMs = this.currentZone === 'haven' ? 1350 : this.currentZone === 'forest' ? 1550 : 1900;
      this.musicTimer = window.setTimeout(scheduleNote, nextIntervalMs);
    };

    this.musicTimer = window.setTimeout(scheduleNote, 400);
  }

  public stopAll(): void {
    this.isPlayingMusic = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.unlocked || !this.ctx || !this.sfxGain || this.settings.muted) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playUiClick(): void {
    this.unlock();
    this.playTone(540, 680, 0.08, 'sine', 0.25);
  }

  public playFootstep(zone: ZoneId): void {
    if (!this.unlocked) return;
    const jitter = 0.92 + Math.random() * 0.16;
    const base = zone === 'cave' ? 190 : zone === 'haven' ? 145 : 110;
    this.playTone(base * jitter, base * 0.55 * jitter, 0.06, 'triangle', 0.09);
  }

  public playDodge(): void {
    this.playTone(320, 140, 0.18, 'sine', 0.22);
  }

  public playJump(): void {
    this.playTone(240, 460, 0.13, 'sine', 0.16);
  }

  public playLand(): void {
    this.playTone(135, 68, 0.09, 'triangle', 0.16);
  }

  public playInteract(): void {
    this.playTone(440, 587.33, 0.12, 'triangle', 0.24);
  }

  public playPortalWarp(): void {
    this.playTone(392, 784, 0.34, 'sine', 0.28);
    window.setTimeout(() => this.playTone(523.25, 1046.5, 0.36, 'triangle', 0.2), 90);
  }

  public playPickup(): void {
    this.playTone(587.33, 880, 0.16, 'triangle', 0.26);
    window.setTimeout(() => this.playTone(880, 1174.66, 0.2, 'sine', 0.22), 75);
  }

  public playSaveChime(): void {
    this.playTone(523.25, 659.25, 0.14, 'sine', 0.2);
    window.setTimeout(() => this.playTone(659.25, 783.99, 0.18, 'sine', 0.2), 90);
  }

  public playAttackSwing(comboStep: 1 | 2 | 3 = 1): void {
    if (comboStep === 3) {
      this.playTone(340, 110, 0.16, 'triangle', 0.26);
      window.setTimeout(() => this.playTone(190, 85, 0.14, 'sine', 0.2), 35);
    } else if (comboStep === 2) {
      this.playTone(310, 145, 0.11, 'triangle', 0.22);
    } else {
      this.playTone(260, 120, 0.1, 'triangle', 0.2);
    }
  }

  public playHitEnemy(isCrit = false, comboStep: 1 | 2 | 3 = 1): void {
    const stepBoost = comboStep === 3 ? 1.15 : comboStep === 2 ? 1.06 : 1.0;
    if (isCrit) {
      this.playTone(480 * stepBoost, 220, 0.15, 'sawtooth', 0.25);
      window.setTimeout(() => this.playTone(760 * stepBoost, 980, 0.11, 'triangle', 0.2), 35);
    } else {
      this.playTone(220 * stepBoost, 95, 0.11, 'square', 0.15);
    }
  }

  public playPlayerHurt(): void {
    this.playTone(170, 75, 0.2, 'sawtooth', 0.22);
  }

  public playFireball(): void {
    this.playTone(280, 520, 0.14, 'sine', 0.18);
    window.setTimeout(() => this.playTone(340, 140, 0.22, 'sawtooth', 0.22), 70);
  }

  public playFireballImpact(): void {
    this.playTone(150, 52, 0.28, 'sawtooth', 0.26);
    window.setTimeout(() => this.playTone(240, 88, 0.22, 'triangle', 0.2), 30);
  }

  public playWaterShield(): void {
    this.playTone(392, 659.25, 0.26, 'sine', 0.22);
    window.setTimeout(() => this.playTone(587.33, 783.99, 0.28, 'sine', 0.18), 60);
  }

  public playWaterShieldAbsorb(): void {
    this.playTone(620, 940, 0.14, 'sine', 0.2);
  }

  public playWaterShieldExpire(): void {
    this.playTone(680, 320, 0.2, 'sine', 0.18);
  }

  public playWindDash(): void {
    this.playTone(520, 920, 0.16, 'sine', 0.18);
    window.setTimeout(() => this.playTone(720, 360, 0.18, 'triangle', 0.14), 50);
  }

  public playElementalCombo(
    comboId:
      | 'fire_tornado'
      | 'ice_storm'
      | 'steam_explosion'
      | 'electro_charged'
      | 'overload'
      | 'crystallize'
  ): void {
    if (comboId === 'fire_tornado') {
      this.playTone(220, 620, 0.35, 'sawtooth', 0.22);
      window.setTimeout(() => this.playTone(440, 260, 0.3, 'triangle', 0.24), 90);
    } else if (comboId === 'ice_storm') {
      this.playTone(784, 1174.66, 0.26, 'sine', 0.22);
      window.setTimeout(() => this.playTone(1046.5, 659.25, 0.3, 'triangle', 0.2), 70);
    } else if (comboId === 'electro_charged') {
      this.playTone(880, 1320, 0.16, 'sawtooth', 0.18);
      window.setTimeout(() => this.playTone(1046.5, 620, 0.22, 'triangle', 0.2), 60);
    } else if (comboId === 'overload') {
      this.playTone(135, 48, 0.36, 'sawtooth', 0.28);
      window.setTimeout(() => this.playTone(520, 180, 0.24, 'square', 0.18), 45);
    } else if (comboId === 'crystallize') {
      this.playTone(659.25, 987.77, 0.2, 'sine', 0.22);
      window.setTimeout(() => this.playTone(987.77, 1318.5, 0.22, 'triangle', 0.2), 65);
    } else {
      this.playTone(160, 55, 0.32, 'sawtooth', 0.28);
      window.setTimeout(() => this.playTone(520, 220, 0.24, 'triangle', 0.22), 50);
    }
  }

  public playLightningCast(): void {
    this.playTone(740, 1480, 0.12, 'sawtooth', 0.18);
    window.setTimeout(() => this.playTone(980, 420, 0.18, 'triangle', 0.2), 45);
  }

  public playEarthQuake(): void {
    this.playTone(130, 52, 0.3, 'sawtooth', 0.26);
    window.setTimeout(() => this.playTone(220, 90, 0.24, 'triangle', 0.2), 55);
  }

  public playCrystalShieldPickup(): void {
    this.playTone(587.33, 880, 0.14, 'sine', 0.22);
    window.setTimeout(() => this.playTone(880, 1174.66, 0.18, 'triangle', 0.18), 55);
  }

  public playInnRest(): void {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, n * 1.01, 0.26, 'sine', 0.2), idx * 95);
    });
  }

  public playFishingCast(): void {
    this.playTone(460, 240, 0.16, 'sine', 0.18);
  }

  public playFishingCatch(): void {
    this.playTone(523.25, 783.99, 0.14, 'triangle', 0.22);
    window.setTimeout(() => this.playTone(783.99, 1046.5, 0.22, 'sine', 0.22), 80);
  }

  public playMonsterDeath(isBoss = false): void {
    if (isBoss) {
      this.playTone(140, 42, 0.65, 'sawtooth', 0.3);
      window.setTimeout(() => this.playTone(523.25, 1046.5, 0.45, 'triangle', 0.24), 180);
    } else {
      this.playTone(290, 90, 0.18, 'triangle', 0.16);
    }
  }

  public playBossSkill(type: 'shockwave' | 'crystal_barrage' | 'crystal_beam' | 'nova'): void {
    if (type === 'crystal_beam') {
      this.playTone(240, 760, 0.38, 'sawtooth', 0.26);
    } else if (type === 'nova') {
      this.playTone(130, 48, 0.48, 'sawtooth', 0.28);
      window.setTimeout(() => this.playTone(440, 180, 0.32, 'triangle', 0.22), 70);
    } else if (type === 'crystal_barrage') {
      this.playTone(580, 320, 0.22, 'triangle', 0.22);
    } else {
      this.playTone(155, 58, 0.3, 'square', 0.22);
    }
  }

  public playGatherComplete(): void {
    this.playTone(440, 554.37, 0.12, 'triangle', 0.2);
    window.setTimeout(() => this.playTone(659.25, 880, 0.16, 'sine', 0.2), 65);
  }

  public playBossRoar(): void {
    this.playTone(115, 58, 0.55, 'sawtooth', 0.28);
    window.setTimeout(() => this.playTone(145, 72, 0.45, 'square', 0.18), 110);
  }

  public playLevelUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, n * 1.03, 0.22, 'triangle', 0.24), idx * 85);
    });
  }
}

export const soundEngine = new SoundEngine();
