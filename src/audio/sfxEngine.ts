export type BuiltinSfxType =
  | 'airhorn'
  | 'siren'
  | 'explosion'
  | 'applause'
  | 'laugh'
  | 'scratch';

export class SfxEngine {
  private ctx: AudioContext | null = null;
  private output: AudioNode | null = null;
  private gainNode: GainNode | null = null;
  private customBuffers = new Map<string, AudioBuffer>();
  private activeNodes: AudioScheduledSourceNode[] = [];
  private volume = 0.8;

  attach(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.output = destination;
    this.gainNode = ctx.createGain();
    this.gainNode.gain.value = this.volume;
    this.gainNode.connect(destination);
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setCustomBuffer(id: string, buffer: AudioBuffer) {
    this.customBuffers.set(id, buffer);
  }

  hasCustomBuffer(id: string): boolean {
    return this.customBuffers.has(id);
  }

  stopAll() {
    this.activeNodes.forEach((node) => {
      try {
        node.stop();
      } catch {
        // already stopped
      }
    });
    this.activeNodes = [];
  }

  private track(node: AudioScheduledSourceNode) {
    this.activeNodes.push(node);
    node.onended = () => {
      this.activeNodes = this.activeNodes.filter((n) => n !== node);
    };
  }

  private makeNoise(duration: number): AudioBuffer {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  playCustom(id: string) {
    if (!this.ctx || !this.gainNode) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const buf = this.customBuffers.get(id);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.gainNode);
    this.track(src);
    src.start();
  }

  playBuiltin(type: BuiltinSfxType) {
    if (!this.ctx || !this.gainNode || !this.output) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const now = this.ctx.currentTime;

    if (type === 'airhorn') {
      // Classic triple-burst stadium DJ air horn
      const freqs = [349.23, 440, 523.25, 698.46, 353];
      [0, 0.22, 0.44].forEach((offset, idx) => {
        const len = idx === 2 ? 0.58 : 0.16;
        const g = this.ctx!.createGain();
        const f = this.ctx!.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 2800;
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.2, now + offset + 0.015);
        g.gain.setValueAtTime(0.18, now + offset + len - 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + len);
        f.connect(g);
        g.connect(this.gainNode!);
        freqs.forEach((hz) => {
          const osc = this.ctx!.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(hz, now + offset);
          osc.frequency.linearRampToValueAtTime(hz * 0.992, now + offset + len);
          osc.connect(f);
          this.track(osc);
          osc.start(now + offset);
          osc.stop(now + offset + len + 0.02);
        });
      });
      return;
    }

    if (type === 'siren') {
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(860, now);
      lfo.type = 'sine';
      lfo.frequency.value = 2.6;
      lfoGain.gain.value = 340;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.04);
      g.gain.setValueAtTime(0.26, now + 1.55);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.gainNode);
      this.track(osc);
      this.track(lfo);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 1.9);
      lfo.stop(now + 1.9);
      return;
    }

    if (type === 'explosion') {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.makeNoise(1.6);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, now);
      lp.frequency.exponentialRampToValueAtTime(90, now + 1.3);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.95, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
      noise.connect(lp);
      lp.connect(ng);
      ng.connect(this.gainNode);

      const boom = this.ctx.createOscillator();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(110, now);
      boom.frequency.exponentialRampToValueAtTime(28, now + 0.75);
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.85, now);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
      boom.connect(bg);
      bg.connect(this.gainNode);

      this.track(noise);
      this.track(boom);
      noise.start(now);
      boom.start(now);
      noise.stop(now + 1.5);
      boom.stop(now + 0.9);
      return;
    }

    if (type === 'applause') {
      const buf = this.makeNoise(2.1);
      for (let i = 0; i < 6; i++) {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1100 + i * 280;
        bp.Q.value = 1.4;
        const g = this.ctx.createGain();
        const t = now + i * 0.03;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.12);
        // Quick clap modulation
        for (let c = 0; c < 12; c++) {
          const ct = t + 0.14 + c * (0.11 + (i % 3) * 0.025);
          g.gain.linearRampToValueAtTime(0.04, ct);
          g.gain.linearRampToValueAtTime(0.11 + (c % 2) * 0.03, ct + 0.035);
        }
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.95);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.gainNode);
        this.track(src);
        src.start(t);
        src.stop(t + 2.0);
      }
      return;
    }

    if (type === 'laugh') {
      // Rhythmic formant-filtered "ha-ha-ha-ha" vocal crowd hit
      [0, 0.19, 0.37, 0.56, 0.74].forEach((off, i) => {
        const t = now + off;
        const osc = this.ctx!.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(290 - i * 16, t);
        osc.frequency.exponentialRampToValueAtTime(195 - i * 12, t + 0.13);
        const f1 = this.ctx!.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.value = 780;
        f1.Q.value = 3.2;
        const g = this.ctx!.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.26, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        osc.connect(f1);
        f1.connect(g);
        g.connect(this.gainNode!);
        this.track(osc);
        osc.start(t);
        osc.stop(t + 0.16);
      });
      return;
    }

    if (type === 'scratch') {
      // Classic baby/chirp vinyl scratch burst
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 2.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.01);
      g.gain.setValueAtTime(0.28, now + 0.62);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.27);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.36);
      osc.frequency.exponentialRampToValueAtTime(1150, now + 0.44);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.56);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.68);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.gainNode);
      this.track(osc);
      osc.start(now);
      osc.stop(now + 0.72);
    }
  }
}

export const sfxEngine = new SfxEngine();
