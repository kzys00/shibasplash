import {
  type CompiledBgmTrack,
  compileBgmTrack,
  getOrCreateNoiseBuffer,
  scheduleBgmStep,
} from './bgm';
import type { BgmTrackId, ReplaySfxKind } from './types';

export function scheduleSfxCue(
  ctx: BaseAudioContext,
  destination: AudioNode,
  kind: ReplaySfxKind,
  when: number,
  seedUnit = 0.5,
  winFlag = true,
): void {
  const now = Math.max(0, when);
  const pitchScale = 0.92 + seedUnit * 0.16;

  switch (kind) {
    case 'shot': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(140 * pitchScale, now + 0.09);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now);
      osc.stop(now + 0.1);
      break;
    }
    case 'splat': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.07);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now);
      osc.stop(now + 0.08);
      break;
    }
    case 'submerge_in':
    case 'submerge_out': {
      const enter = kind === 'submerge_in';
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      if (enter) {
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.12);
      } else {
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
      }
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now);
      osc.stop(now + 0.14);
      break;
    }
    case 'hit': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.05);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now);
      osc.stop(now + 0.065);
      break;
    }
    case 'ko': {
      [330, 440, 660].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.04;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(gain);
        gain.connect(destination);
        osc.start(t);
        osc.stop(t + 0.19);
      });
      break;
    }
    case 'jump': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.1);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now);
      osc.stop(now + 0.12);
      break;
    }
    case 'bomb_throw': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.11);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now);
      osc.stop(now + 0.13);
      break;
    }
    case 'bomb_explode': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now);
      osc.stop(now + 0.31);
      break;
    }
    case 'special': {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(gain);
        gain.connect(destination);
        osc.start(t);
        osc.stop(t + 0.22);
      });
      break;
    }
    case 'nice': {
      [659.25, 987.77].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.06;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain);
        gain.connect(destination);
        osc.start(t);
        osc.stop(t + 0.17);
      });
      break;
    }
    case 'match_start': {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.075;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
      break;
    }
    case 'match_end': {
      const notes = winFlag ? [523.25, 659.25, 783.99, 1046.5] : [440, 392, 349.23, 293.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.11;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(gain);
        gain.connect(destination);
        osc.start(t);
        osc.stop(t + 0.36);
      });
      break;
    }
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private lastShotAt = 0;
  private unlocked = false;

  // BGM sequencer state
  private desiredTrack: BgmTrackId | null = 'title';
  private activeTrack: CompiledBgmTrack | null = null;
  private bgmDucked = false;
  private bgmTemporarilyPaused = false;
  private bgmTimerId: number | null = null;
  private nextStepTime = 0;
  private stepCursor = 0;

  private sfxObserver: ((kind: ReplaySfxKind) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const onGesture = () => {
        this.unlocked = true;
        this.ensureContext();
        this.syncBgmState();
      };
      window.addEventListener('pointerdown', onGesture, { passive: true });
      window.addEventListener('keydown', onGesture, { passive: true });
      window.addEventListener('touchstart', onGesture, { passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.unlocked) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.ctx = new Ctx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.bgmGain = this.ctx.createGain();

        this.masterGain.gain.value = this.muted ? 0 : 1;
        this.sfxGain.gain.value = 1;
        this.bgmGain.gain.value = this.bgmDucked ? 0.2 : 0.56;

        this.sfxGain.connect(this.masterGain);
        this.bgmGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = getOrCreateNoiseBuffer(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setSfxObserver(fn: ((kind: ReplaySfxKind) => void) | null): void {
    this.sfxObserver = fn;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.03);
    }
    if (!muted) {
      this.ensureContext();
      this.syncBgmState();
    } else {
      this.stopBgmLoop();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  getBgmTrack(): BgmTrackId | null {
    return this.desiredTrack;
  }

  setBgmTrack(track: BgmTrackId | null): void {
    if (this.desiredTrack === track) return;
    this.desiredTrack = track;
    this.syncBgmState();
  }

  setBgmDucked(ducked: boolean): void {
    this.bgmDucked = ducked;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(ducked ? 0.2 : 0.56, this.ctx.currentTime, 0.08);
    }
  }

  setBgmPaused(paused: boolean): void {
    this.bgmTemporarilyPaused = paused;
    this.syncBgmState();
  }

  private syncBgmState(): void {
    if (this.muted || !this.desiredTrack || this.bgmTemporarilyPaused) {
      this.stopBgmLoop();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    const compiled = compileBgmTrack(this.desiredTrack);
    if (this.activeTrack?.spec.id !== compiled.spec.id) {
      this.activeTrack = compiled;
      this.stepCursor = 0;
      this.nextStepTime = ctx.currentTime + 0.05;
    }
    if (this.bgmTimerId === null) {
      if (this.nextStepTime < ctx.currentTime) {
        this.nextStepTime = ctx.currentTime + 0.04;
      }
      this.bgmTimerId = window.setInterval(this.tickBgmScheduler, 25);
      this.tickBgmScheduler();
    }
  }

  private stopBgmLoop(): void {
    if (this.bgmTimerId !== null) {
      window.clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }

  private tickBgmScheduler = (): void => {
    const ctx = this.ctx;
    const track = this.activeTrack;
    const dest = this.bgmGain;
    if (!ctx || !track || !dest || this.muted || this.bgmTemporarilyPaused) return;
    if (ctx.state !== 'running') return;
    if (!this.noiseBuffer) {
      this.noiseBuffer = getOrCreateNoiseBuffer(ctx);
    }

    const lookahead = 0.14;
    // Prevent runaway catch-up if tab was backgrounded
    if (this.nextStepTime < ctx.currentTime - 0.35) {
      this.nextStepTime = ctx.currentTime + 0.03;
    }

    while (this.nextStepTime < ctx.currentTime + lookahead) {
      const step = track.steps[this.stepCursor % track.totalSteps];
      scheduleBgmStep(ctx, dest, this.noiseBuffer, track, step, this.nextStepTime);
      this.nextStepTime += track.stepDurationSec;
      this.stepCursor++;
    }
  };

  private triggerSfx(kind: ReplaySfxKind, winFlag = true): void {
    this.sfxObserver?.(kind);
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    scheduleSfxCue(ctx, this.sfxGain, kind, ctx.currentTime, Math.random(), winFlag);
  }

  playReplayCue(kind: ReplaySfxKind, winFlag = true): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    scheduleSfxCue(ctx, this.sfxGain, kind, ctx.currentTime, Math.random(), winFlag);
  }

  playShot(): void {
    const nowPerf = performance.now();
    if (nowPerf - this.lastShotAt < 60) return;
    this.lastShotAt = nowPerf;
    this.triggerSfx('shot');
  }

  playSplatLand(): void {
    this.triggerSfx('splat');
  }

  playSubmerge(enter: boolean): void {
    this.triggerSfx(enter ? 'submerge_in' : 'submerge_out');
  }

  playHit(): void {
    this.triggerSfx('hit');
  }

  playKo(): void {
    this.triggerSfx('ko');
  }

  playJump(): void {
    this.triggerSfx('jump');
  }

  playBombThrow(): void {
    this.triggerSfx('bomb_throw');
  }

  playBombExplode(): void {
    this.triggerSfx('bomb_explode');
  }

  playSpecial(): void {
    this.triggerSfx('special');
  }

  playNice(): void {
    this.triggerSfx('nice');
  }

  playMatchStart(): void {
    this.triggerSfx('match_start');
  }

  playMatchEnd(win: boolean): void {
    this.triggerSfx('match_end', win);
  }
}

export const soundEngine = new SoundEngine();
