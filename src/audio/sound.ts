// 효과음. public/sounds/manifest.json에 적힌 녹음 파일을 먼저 쓰고,
// 없으면 노이즈를 필터에 통과시켜 만든 합성음을 쓴다. 순음 오실레이터는 쓰지 않는다.

export type SoundName =
  | 'card-draw' | 'card-pick' | 'card-unpick' | 'card-play' | 'card-discard' | 'shuffle'
  | 'tick' | 'mult-add' | 'mult-x' | 'flame-out' | 'coin' | 'buy' | 'stamp' | 'gong' | 'hell' | 'ui-tap'
  | 'burn' | 'whoosh';

interface PlayOpts { semitone?: number; gain?: number; delay?: number }

class SoundBank {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  noise: AudioBuffer | null = null;
  samples = new Map<string, AudioBuffer>();
  volume = 0.8;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      const shaper = this.ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const x = (i / 1023) * 2 - 1;
        curve[i] = Math.tanh(x * 1.6) / Math.tanh(1.6);
      }
      shaper.curve = curve;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(shaper).connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      void this.loadSamples();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  private async loadSamples() {
    try {
      const base = import.meta.env.BASE_URL + 'sounds/';
      const res = await fetch(base + 'manifest.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const files: string[] = await res.json();
      await Promise.all(files.map(async f => {
        try {
          const r = await fetch(base + f);
          if (!r.ok) return;
          const buf = await this.ctx!.decodeAudioData(await r.arrayBuffer());
          this.samples.set(f.replace(/\.(m4a|ogg|mp3|wav)$/, ''), buf);
        } catch { /* 이 파일만 합성음으로 */ }
      }));
    } catch { /* 목록이 없으면 전부 합성음 */ }
  }

  play(name: SoundName, opts: PlayOpts = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.volume <= 0) return;
    const t = ctx.currentTime + (opts.delay ?? 0) + 0.005;
    const jitter = 1 + (Math.random() * 2 - 1) * 0.05;
    const pitch = Math.pow(2, (opts.semitone ?? 0) / 12) * jitter;
    const gainDb = (Math.random() * 2 - 1) * 2;
    const gain = (opts.gain ?? 1) * Math.pow(10, gainDb / 20);
    const sample = this.samples.get(name);
    if (sample) {
      const src = ctx.createBufferSource();
      src.buffer = sample;
      src.playbackRate.value = pitch;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(g).connect(this.master);
      src.start(t);
      return;
    }
    this.synth(name, t, pitch, gain);
  }

  // 노이즈 한 조각을 필터와 엔벨로프로 다듬는다
  private burst(t: number, dur: number, gain: number, filters: BiquadFilterNode[], attack = 0.002) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = src;
    for (const f of filters) { node.connect(f); node = f; }
    node.connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  private filt(type: BiquadFilterType, freq: number, q = 1, t?: number, to?: number, dur?: number): BiquadFilterNode {
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    if (t !== undefined && to !== undefined && dur !== undefined) {
      f.frequency.setValueAtTime(freq, t);
      f.frequency.exponentialRampToValueAtTime(to, t + dur);
    }
    return f;
  }

  // 금속성: 정수배가 아닌 비율의 공진 필터를 노이즈로 때린다
  private metal(t: number, base: number, dur: number, gain: number) {
    for (const [k, ratio] of [1, 2.76, 5.4, 8.93].entries()) {
      this.burst(t, dur * (1 - k * 0.18), gain * (k === 0 ? 1 : 0.6), [this.filt('bandpass', base * ratio, 40)], 0.001);
    }
  }

  private synth(name: SoundName, t: number, p: number, g: number) {
    switch (name) {
      case 'card-draw':
        this.burst(t, 0.07, 0.5 * g, [this.filt('bandpass', 2400 * p, 1.2, t, 5200 * p, 0.06)]);
        break;
      case 'card-pick':
        this.burst(t, 0.025, 0.6 * g, [this.filt('highpass', 3200 * p, 0.7)], 0.001);
        this.burst(t, 0.05, 0.4 * g, [this.filt('lowpass', 500 * p, 1)], 0.002);
        break;
      case 'card-unpick':
        this.burst(t, 0.022, 0.45 * g, [this.filt('highpass', 2400 * p, 0.7)], 0.001);
        break;
      case 'card-play':
        this.burst(t, 0.12, 0.55 * g, [this.filt('bandpass', 1800 * p, 0.9, t, 700 * p, 0.11)]);
        this.burst(t + 0.02, 0.1, 0.7 * g, [this.filt('lowpass', 220 * p, 1.2)], 0.003);
        break;
      case 'card-discard':
        this.burst(t, 0.09, 0.45 * g, [this.filt('bandpass', 3000 * p, 1, t, 1200 * p, 0.08)]);
        this.burst(t + 0.05, 0.09, 0.4 * g, [this.filt('bandpass', 2600 * p, 1, t + 0.05, 1000 * p, 0.08)]);
        break;
      case 'shuffle':
        for (let i = 0; i < 9; i++) this.burst(t + i * 0.035 + Math.random() * 0.01, 0.04, 0.35 * g, [this.filt('bandpass', (2000 + Math.random() * 1500) * p, 1.4)]);
        break;
      case 'tick':
        this.burst(t, 0.035, 0.55 * g, [this.filt('bandpass', 1500 * p, 9)], 0.001);
        this.burst(t, 0.012, 0.3 * g, [this.filt('highpass', 5000, 0.7)], 0.001);
        break;
      case 'mult-add':
        this.burst(t, 0.04, 0.5 * g, [this.filt('bandpass', 1100 * p, 10)], 0.001);
        this.burst(t + 0.045, 0.045, 0.55 * g, [this.filt('bandpass', 1400 * p, 10)], 0.001);
        break;
      case 'mult-x':
        this.burst(t, 0.015, 0.6 * g, [this.filt('highpass', 2500, 0.7)], 0.001);
        this.burst(t, 0.18, 0.9 * g, [this.filt('lowpass', 260 * p, 2, t, 90 * p, 0.15)], 0.002);
        this.metal(t, 420 * p, 0.25, 0.25 * g);
        break;
      case 'flame-out':
        this.burst(t, 0.35, 0.5 * g, [this.filt('lowpass', 3500 * p, 0.8, t, 180, 0.32)], 0.01);
        break;
      case 'coin':
        this.metal(t, 1500 * p, 0.28, 0.35 * g);
        this.burst(t, 0.01, 0.4 * g, [this.filt('highpass', 4000, 0.7)], 0.001);
        break;
      case 'buy':
        this.burst(t, 0.03, 0.5 * g, [this.filt('highpass', 2500 * p, 0.7)], 0.001);
        this.metal(t + 0.04, 1300 * p, 0.3, 0.3 * g);
        break;
      case 'stamp':
        this.burst(t, 0.16, 0.9 * g, [this.filt('lowpass', 170 * p, 1.5)], 0.002);
        this.burst(t, 0.05, 0.4 * g, [this.filt('bandpass', 1800 * p, 0.8)], 0.001);
        break;
      case 'gong':
        this.burst(t, 0.05, 0.6 * g, [this.filt('lowpass', 400, 1)], 0.002);
        for (const [k, ratio] of [1, 1.47, 2.09, 2.76, 3.9].entries()) {
          this.burst(t, 2.6 - k * 0.35, 0.5 * g / (k + 1), [this.filt('bandpass', 170 * p * ratio, 60)], 0.004);
        }
        break;
      case 'hell':
        this.burst(t, 1.8, 0.9 * g, [this.filt('lowpass', 140 * p, 2, t, 50, 1.6)], 0.02);
        break;
      case 'ui-tap':
        this.burst(t, 0.012, 0.35 * g, [this.filt('highpass', 5500 * p, 0.7)], 0.001);
        break;
      case 'burn': {
        // 종이 타는 소리: 낮게 부푸는 바람 소리 위에 불규칙한 탁탁 소리
        this.burst(t, 1.1, 0.45 * g, [this.filt('lowpass', 900 * p, 0.7, t, 220, 1.0)], 0.18);
        for (let i = 0; i < 16; i++) {
          const at = t + Math.pow(Math.random(), 1.6) * 1.0;
          this.burst(at, 0.006 + Math.random() * 0.012, (0.2 + Math.random() * 0.45) * g, [this.filt('highpass', (1800 + Math.random() * 3800) * p, 0.8)], 0.001);
        }
        break;
      }
      case 'whoosh':
        this.burst(t, 0.5, 0.55 * g, [this.filt('bandpass', 320 * p, 1.4, t, 2600 * p, 0.45)], 0.3);
        break;
    }
  }
}

export const sound = new SoundBank();
