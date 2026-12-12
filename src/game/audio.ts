import { SoundtrackId } from './types';

interface TrackSpec {
  stepMs: number;
  chords: number[][];
  melody: number[];
  bass: number[];
  padWave: OscillatorType;
  leadWave: OscillatorType;
  filterHz: number;
}

const TRACKS: Record<SoundtrackId, TrackSpec> = {
  // Warm sunlit D-Lydian fantasy theme
  citadel: {
    stepMs: 395, // ~76 BPM eighth notes
    chords: [
      [146.83, 220.0, 293.66, 369.99], // Dmaj
      [164.81, 246.94, 329.63, 415.3], // E/D feel
      [123.47, 185.0, 246.94, 329.63], // Bm7
      [110.0, 164.81, 220.0, 277.18],  // A
    ],
    melody: [
      587.33, 0, 659.25, 739.99, 880.0, 0, 739.99, 659.25,
      587.33, 0, 554.37, 587.33, 659.25, 0, 440.0, 0,
      493.88, 0, 587.33, 659.25, 739.99, 0, 659.25, 587.33,
      554.37, 0, 440.0, 493.88, 554.37, 0, 0, 0,
    ],
    bass: [73.42, 82.41, 61.74, 55.0],
    padWave: 'triangle',
    leadWave: 'sine',
    filterHz: 1450,
  },
  // Heroic A-Dorian soaring flight theme
  peaks: {
    stepMs: 357, // ~84 BPM
    chords: [
      [110.0, 164.81, 220.0, 261.63], // Am
      [146.83, 220.0, 293.66, 369.99], // D
      [130.81, 196.0, 261.63, 329.63], // C
      [98.0, 146.83, 196.0, 246.94],   // G
    ],
    melody: [
      440.0, 523.25, 587.33, 0, 659.25, 587.33, 523.25, 440.0,
      587.33, 0, 739.99, 659.25, 587.33, 0, 440.0, 0,
      523.25, 587.33, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
      392.0, 0, 493.88, 587.33, 440.0, 0, 0, 0,
    ],
    bass: [55.0, 73.42, 65.41, 49.0],
    padWave: 'sawtooth',
    leadWave: 'triangle',
    filterHz: 1100,
  },
  // Nocturnal F#m / A dreamy celesta theme
  starlight: {
    stepMs: 454, // ~66 BPM
    chords: [
      [185.0, 220.0, 277.18, 329.63], // F#m7
      [146.83, 185.0, 220.0, 277.18], // Dmaj7
      [110.0, 164.81, 220.0, 277.18], // A
      [164.81, 207.65, 246.94, 329.63], // E
    ],
    melody: [
      739.99, 0, 880.0, 0, 659.25, 554.37, 0, 0,
      587.33, 0, 739.99, 0, 554.37, 440.0, 0, 0,
      440.0, 554.37, 659.25, 0, 880.0, 0, 739.99, 0,
      659.25, 0, 493.88, 0, 440.0, 0, 0, 0,
    ],
    bass: [92.5, 73.42, 55.0, 82.41],
    padWave: 'sine',
    leadWave: 'sine',
    filterHz: 1650,
  },
};

export class GameAudio {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;

  public muted: boolean = false;
  private sfxEnabled: boolean = true;
  private sfxVolume: number = 0.85;
  private musicEnabled: boolean = true;
  private musicVolume: number = 0.65;
  private currentTrack: SoundtrackId = 'citadel';

  private musicTimer: number | null = null;
  private stepIndex = 0;
  public isMusicPlaying = false;

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncBusVolumes();
    return this.muted;
  }

  setAudioPreferences(opts: {
    musicEnabled: boolean;
    musicVolume: number;
    sfxEnabled: boolean;
    sfxVolume: number;
    soundtrackId: SoundtrackId;
  }) {
    const trackChanged = this.currentTrack !== opts.soundtrackId;
    this.musicEnabled = opts.musicEnabled;
    this.musicVolume = opts.musicVolume;
    this.sfxEnabled = opts.sfxEnabled;
    this.sfxVolume = opts.sfxVolume;
    this.currentTrack = opts.soundtrackId;
    this.muted = !opts.musicEnabled && !opts.sfxEnabled;

    this.syncBusVolumes();

    if (!this.musicEnabled) {
      this.stopMusic();
    } else if (this.isMusicPlaying && trackChanged) {
      this.stopMusic();
      this.startMusic();
    }
  }

  private syncBusVolumes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxBus) {
      const targetSfx = this.muted || !this.sfxEnabled ? 0.0001 : this.sfxVolume;
      this.sfxBus.gain.setTargetAtTime(targetSfx, now, 0.04);
    }
    if (this.musicBus) {
      const targetMusic = this.muted || !this.musicEnabled ? 0.0001 : this.musicVolume * 0.42;
      this.musicBus.gain.setTargetAtTime(targetMusic, now, 0.12);
    }
  }

  private init(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.connect(this.ctx.destination);

        this.musicBus = this.ctx.createGain();
        this.musicBus.connect(this.ctx.destination);

        // Ambient stereo-feel echo network for soundtrack melody
        this.delayNode = this.ctx.createDelay(1.0);
        this.delayNode.delayTime.value = 0.34;
        this.delayFeedback = this.ctx.createGain();
        this.delayFeedback.gain.value = 0.28;
        this.delayNode.connect(this.delayFeedback);
        this.delayFeedback.connect(this.delayNode);
        this.delayNode.connect(this.musicBus);

        this.syncBusVolumes();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startMusic() {
    if (!this.musicEnabled || this.muted) return;
    const ctx = this.init();
    if (!ctx) return;
    this.syncBusVolumes();
    if (this.musicTimer !== null) return;

    this.isMusicPlaying = true;
    this.stepIndex = 0;
    const spec = TRACKS[this.currentTrack];

    const scheduleStep = () => {
      if (!this.musicEnabled || this.muted || !this.ctx || !this.musicBus) return;
      const track = TRACKS[this.currentTrack];
      const step = this.stepIndex % 32;
      const chordIdx = Math.floor(step / 8) % track.chords.length;
      const t = this.ctx.currentTime;

      // Every 8 steps (1 bar): trigger warm pad chord + deep bass root
      if (step % 8 === 0) {
        const chord = track.chords[chordIdx];
        const barDuration = (track.stepMs * 8) / 1000;

        chord.forEach((freq, idx) => {
          const osc = this.ctx!.createOscillator();
          const filter = this.ctx!.createBiquadFilter();
          const gain = this.ctx!.createGain();

          osc.type = track.padWave;
          osc.frequency.setValueAtTime(freq, t);
          osc.detune.setValueAtTime((idx % 2 === 0 ? -4 : 4), t);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(track.filterHz, t);

          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(0.055, t + 0.55);
          gain.gain.setValueAtTime(0.05, t + barDuration * 0.65);
          gain.gain.exponentialRampToValueAtTime(0.0005, t + barDuration + 0.35);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.musicBus!);
          osc.start(t);
          osc.stop(t + barDuration + 0.4);
        });

        // Sub-bass root
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sine';
        bassOsc.frequency.setValueAtTime(track.bass[chordIdx], t);
        bassGain.gain.setValueAtTime(0.0001, t);
        bassGain.gain.linearRampToValueAtTime(0.11, t + 0.18);
        bassGain.gain.exponentialRampToValueAtTime(0.0005, t + barDuration);
        bassOsc.connect(bassGain);
        bassGain.connect(this.musicBus);
        bassOsc.start(t);
        bassOsc.stop(t + barDuration + 0.05);
      }

      // Plucked melody voice on active steps
      const melFreq = track.melody[step];
      if (melFreq > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = track.leadWave;
        osc.frequency.setValueAtTime(melFreq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.075, t + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.52);
        osc.connect(gain);
        gain.connect(this.musicBus);
        if (this.delayNode) gain.connect(this.delayNode);
        osc.start(t);
        osc.stop(t + 0.56);
      }

      this.stepIndex++;
    };

    scheduleStep();
    this.musicTimer = window.setInterval(scheduleStep, spec.stepMs);
  }

  stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.isMusicPlaying = false;
  }

  private getSfxTarget(): AudioNode | null {
    const ctx = this.init();
    if (!ctx || !this.sfxBus) return null;
    if (this.muted || !this.sfxEnabled) return null;
    return this.sfxBus;
  }

  playBreak() {
    const dest = this.getSfxTarget();
    if (!dest || !this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(dest);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.14);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.005, t + 0.14);
    osc.start(t);
    osc.stop(t + 0.15);

    this.playFilteredNoise(0.09, 1100, 0.12);
  }

  playPlace() {
    const dest = this.getSfxTarget();
    if (!dest || !this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(dest);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(85, t + 0.08);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.005, t + 0.08);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  playTameAttempt() {
    const dest = this.getSfxTarget();
    if (!dest || !this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(dest);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.11);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.005, t + 0.11);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playTameSuccess() {
    const dest = this.getSfxTarget();
    if (!dest || !this.ctx) return;

    const t = this.ctx.currentTime;
    const notes = [293.66, 369.99, 440.0, 587.33];
    notes.forEach((freq, idx) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.connect(g);
      g.connect(dest);
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t + idx * 0.075);
      g.gain.setValueAtTime(0.001, t + idx * 0.075);
      g.gain.linearRampToValueAtTime(0.11, t + idx * 0.075 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.005, t + idx * 0.075 + 0.28);
      o.start(t + idx * 0.075);
      o.stop(t + idx * 0.075 + 0.3);
    });
  }

  playCraft() {
    const dest = this.getSfxTarget();
    if (!dest || !this.ctx) return;

    const t = this.ctx.currentTime;
    const freqs = [261.63, 392.0, 523.25];
    freqs.forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + i * 0.045);
      g.gain.setValueAtTime(0.11, t + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.004, t + i * 0.045 + 0.16);
      o.connect(g);
      g.connect(dest);
      o.start(t + i * 0.045);
      o.stop(t + i * 0.045 + 0.18);
    });
  }

  playPotion() {
    const dest = this.getSfxTarget();
    if (!dest || !this.ctx) return;

    const t = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t + i * 0.06);
      g.gain.setValueAtTime(0.09, t + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.004, t + i * 0.06 + 0.25);
      o.connect(g);
      g.connect(dest);
      o.start(t + i * 0.06);
      o.stop(t + i * 0.06 + 0.27);
    });
  }

  playRoar() {
    const dest = this.getSfxTarget();
    if (!dest || !this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + 0.65);

    lfo.frequency.setValueAtTime(28, t);
    lfoGain.gain.setValueAtTime(18, t);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.65);

    sub.type = 'triangle';
    sub.frequency.setValueAtTime(64, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.65);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.005, t + 0.68);

    lfo.start(t);
    osc.start(t);
    sub.start(t);
    lfo.stop(t + 0.7);
    osc.stop(t + 0.7);
    sub.stop(t + 0.7);

    this.playFilteredNoise(0.45, 550, 0.08);
  }

  playWing() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.sfxEnabled) return;
    this.playFilteredNoise(0.22, 240, 0.07);
  }

  playBreath() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.sfxEnabled) return;
    this.playFilteredNoise(0.26, 780, 0.11);
  }

  private playFilteredNoise(duration: number, cutoffHz: number, volume: number) {
    const dest = this.getSfxTarget();
    if (!dest || !this.ctx) return;

    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoffHz;
    filter.Q.value = 0.85;

    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.004, t + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    source.start(t);
    source.stop(t + duration);
  }
}
