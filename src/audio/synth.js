/**
 * Web Audio API 레트로 판타지 신스 BGM & SFX 엔진
 */

const TRACKS = {
  overworld: { tempo: 340, wave: 'triangle', notes: [261.6, 293.7, 329.6, 392.0, 329.6, 293.7, 261.6, 220.0, 246.9, 293.7, 329.6, 392.0, 440.0, 392.0, 329.6, 293.7] },
  town:      { tempo: 300, wave: 'sine',     notes: [329.6, 392.0, 440.0, 392.0, 329.6, 293.7, 261.6, 293.7, 329.6, 392.0, 523.3, 440.0, 392.0, 329.6, 293.7, 261.6] },
  dungeon:   { tempo: 430, wave: 'sawtooth', notes: [146.8, 138.6, 146.8, 174.6, 164.8, 146.8, 130.8, 123.5, 146.8, 174.6, 196.0, 164.8, 146.8, 130.8, 110.0, 123.5] },
  space:     { tempo: 210, wave: 'square',   notes: [220.0, 330.0, 440.0, 330.0, 261.6, 392.0, 523.3, 392.0, 293.7, 440.0, 587.3, 440.0, 246.9, 370.0, 493.9, 370.0] },
  mondain:   { tempo: 185, wave: 'sawtooth', notes: [196.0, 207.7, 196.0, 164.8, 146.8, 196.0, 233.1, 220.0, 196.0, 261.6, 246.9, 220.0, 196.0, 174.6, 164.8, 146.8] },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.currentTrack = null;
    this.stepIdx = 0;
    this.timer = null;
  }

  _ensureCtx() {
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopBgm();
    else if (this.currentTrack) this.playBgm(this.currentTrack);
    return this.muted;
  }

  playBgm(trackName) {
    if (this.currentTrack === trackName && this.timer) return;
    this.currentTrack = trackName;
    this.stopBgm();
    if (this.muted || !TRACKS[trackName]) return;

    const track = TRACKS[trackName];
    this.stepIdx = 0;
    this.timer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const freq = track.notes[this.stepIdx % track.notes.length];
      this.stepIdx++;
      this._beep(freq, track.tempo / 1000 * 0.72, track.wave, 0.032);
    }, track.tempo);
  }

  stopBgm() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  unlock() {
    this._ensureCtx();
    if (!this.muted && this.currentTrack && !this.timer) {
      this.playBgm(this.currentTrack);
    }
  }

  _beep(freq, dur, wave = 'square', vol = 0.07, slideTo = null) {
    if (this.muted) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  sfx(name) {
    if (this.muted) return;
    switch (name) {
      case 'step':   this._beep(115, 0.04, 'triangle', 0.04, 80); break;
      case 'bump':   this._beep(85, 0.09, 'sawtooth', 0.06, 55); break;
      case 'hit':    this._beep(260, 0.09, 'sawtooth', 0.08, 110); break;
      case 'hurt':   this._beep(150, 0.14, 'square', 0.09, 70); break;
      case 'kill':   this._beep(330, 0.08, 'square', 0.07, 520); setTimeout(() => this._beep(520, 0.12, 'triangle', 0.07, 660), 75); break;
      case 'spell':  this._beep(420, 0.16, 'sine', 0.08, 860); break;
      case 'laser':  this._beep(780, 0.1, 'sawtooth', 0.07, 210); break;
      case 'door':   this._beep(190, 0.1, 'triangle', 0.06, 260); break;
      case 'coin':   this._beep(660, 0.07, 'sine', 0.07); setTimeout(() => this._beep(880, 0.1, 'sine', 0.07), 65); break;
      case 'fanfare':
        [392, 493.9, 587.3, 784].forEach((f, i) => setTimeout(() => this._beep(f, 0.16, 'triangle', 0.08), i * 110));
        break;
      default:
        this._beep(300, 0.05, 'triangle', 0.05);
    }
  }
}
