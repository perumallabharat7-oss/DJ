import type { CrossfaderCurve, DeckFxState, DeckId, StemState } from '../types/dj';
import { sfxEngine } from './sfxEngine';
import { extractWaveformPeaks, renderPresetTrack } from './trackSynth';

interface DeckGraph {
  id: DeckId;
  buffer: AudioBuffer | null;
  reverseBuffer: AudioBuffer | null;
  source: AudioBufferSourceNode | null;
  isPlaying: boolean;
  isReverse: boolean;
  startCtxTime: number;
  startOffset: number;
  pausedOffset: number;
  playbackRate: number;
  loopActive: boolean;
  loopStart: number;
  loopEnd: number;

  // Stem nodes
  stemEntry: GainNode;
  stemKickFilter: BiquadFilterNode;
  stemKickGain: GainNode;
  stemBassFilter: BiquadFilterNode;
  stemBassGain: GainNode;
  stemInstFilter: BiquadFilterNode;
  stemInstGain: GainNode;
  stemVocalFilter: BiquadFilterNode;
  stemVocalGain: GainNode;
  stemHihatFilter: BiquadFilterNode;
  stemHihatGain: GainNode;
  stemSum: GainNode;

  // Channel strip nodes
  gainNode: GainNode;
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  filterLpf: BiquadFilterNode;
  filterHpf: BiquadFilterNode;

  // FX nodes
  fxDry: GainNode;
  flangerDelay: DelayNode;
  flangerLfo: OscillatorNode;
  flangerLfoGain: GainNode;
  flangerFb: GainNode;
  flangerWet: GainNode;

  reverbConvolver: ConvolverNode;
  reverbWet: GainNode;

  wahFilter: BiquadFilterNode;
  wahLfo: OscillatorNode;
  wahLfoGain: GainNode;
  wahWet: GainNode;

  fxSum: GainNode;
  channelFader: GainNode;
  crossfaderGain: GainNode;
  analyser: AnalyserNode;
  analyserData: Float32Array<ArrayBuffer>;
  pflActive: boolean;
}

export class DjAudioEngine {
  private ctx: AudioContext | null = null;
  private decks: Record<DeckId, DeckGraph> = {} as Record<DeckId, DeckGraph>;
  private masterSum: GainNode | null = null;
  private masterLow: BiquadFilterNode | null = null;
  private masterMid: BiquadFilterNode | null = null;
  private masterHigh: BiquadFilterNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private masterVolume: GainNode | null = null;
  private masterSplitter: ChannelSplitterNode | null = null;
  private masterAnalyserL: AnalyserNode | null = null;
  private masterAnalyserR: AnalyserNode | null = null;
  private masterDataL: Float32Array<ArrayBuffer> = new Float32Array(256);
  private masterDataR: Float32Array<ArrayBuffer> = new Float32Array(256);
  private masterFreqAnalyser: AnalyserNode | null = null;
  private masterFreqData: Uint8Array<ArrayBuffer> = new Uint8Array(64);
  private impulseBuffer: AudioBuffer | null = null;

  private crossfaderPos = 0;
  private crossfaderCurve: CrossfaderCurve = 'smooth';
  private recorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private trackBuffers = new Map<string, AudioBuffer>();

  ensureContext(): AudioContext {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.impulseBuffer = this.createReverbImpulse(ctx, 2.2, 2.6);

    // Master chain
    this.masterSum = ctx.createGain();
    this.masterSum.gain.value = 1.0;

    this.masterLow = ctx.createBiquadFilter();
    this.masterLow.type = 'lowshelf';
    this.masterLow.frequency.value = 220;

    this.masterMid = ctx.createBiquadFilter();
    this.masterMid.type = 'peaking';
    this.masterMid.frequency.value = 1000;
    this.masterMid.Q.value = 0.85;

    this.masterHigh = ctx.createBiquadFilter();
    this.masterHigh.type = 'highshelf';
    this.masterHigh.frequency.value = 4200;

    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -1.5;
    this.limiter.knee.value = 6;
    this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.14;

    this.masterVolume = ctx.createGain();
    this.masterVolume.gain.value = 0.88;

    this.masterSplitter = ctx.createChannelSplitter(2);
    this.masterAnalyserL = ctx.createAnalyser();
    this.masterAnalyserR = ctx.createAnalyser();
    this.masterAnalyserL.fftSize = 256;
    this.masterAnalyserR.fftSize = 256;
    this.masterDataL = new Float32Array(this.masterAnalyserL.fftSize);
    this.masterDataR = new Float32Array(this.masterAnalyserR.fftSize);

    this.masterFreqAnalyser = ctx.createAnalyser();
    this.masterFreqAnalyser.fftSize = 128;
    this.masterFreqData = new Uint8Array(this.masterFreqAnalyser.frequencyBinCount);

    this.recordDest = ctx.createMediaStreamDestination();

    this.masterSum.connect(this.masterLow);
    this.masterLow.connect(this.masterMid);
    this.masterMid.connect(this.masterHigh);
    this.masterHigh.connect(this.limiter);
    this.limiter.connect(this.masterVolume);
    this.masterVolume.connect(ctx.destination);
    this.masterVolume.connect(this.recordDest);
    this.masterVolume.connect(this.masterFreqAnalyser);
    this.masterVolume.connect(this.masterSplitter);
    this.masterSplitter.connect(this.masterAnalyserL, 0);
    this.masterSplitter.connect(this.masterAnalyserR, 1);

    // Attach SFX sampler directly to master bus (so SFX shows on meters & gets recorded!)
    sfxEngine.attach(ctx, this.masterSum);

    // Create dual deck graphs
    this.decks.A = this.createDeckGraph(ctx, 'A');
    this.decks.B = this.createDeckGraph(ctx, 'B');
    this.applyCrossfader();

    return ctx;
  }

  private createReverbImpulse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
  }

  private createDeckGraph(ctx: AudioContext, id: DeckId): DeckGraph {
    const stemEntry = ctx.createGain();
    const stemSum = ctx.createGain();

    // 5 parallel frequency bands for true real-time stems isolation
    const stemKickFilter = ctx.createBiquadFilter();
    stemKickFilter.type = 'lowpass';
    stemKickFilter.frequency.value = 125;
    stemKickFilter.Q.value = 0.7;
    const stemKickGain = ctx.createGain();

    const stemBassFilter = ctx.createBiquadFilter();
    stemBassFilter.type = 'bandpass';
    stemBassFilter.frequency.value = 215;
    stemBassFilter.Q.value = 1.05;
    const stemBassGain = ctx.createGain();

    const stemInstFilter = ctx.createBiquadFilter();
    stemInstFilter.type = 'bandpass';
    stemInstFilter.frequency.value = 740;
    stemInstFilter.Q.value = 0.75;
    const stemInstGain = ctx.createGain();

    const stemVocalFilter = ctx.createBiquadFilter();
    stemVocalFilter.type = 'bandpass';
    stemVocalFilter.frequency.value = 2400;
    stemVocalFilter.Q.value = 0.9;
    const stemVocalGain = ctx.createGain();

    const stemHihatFilter = ctx.createBiquadFilter();
    stemHihatFilter.type = 'highpass';
    stemHihatFilter.frequency.value = 5200;
    stemHihatFilter.Q.value = 0.7;
    const stemHihatGain = ctx.createGain();

    stemEntry.connect(stemKickFilter).connect(stemKickGain).connect(stemSum);
    stemEntry.connect(stemBassFilter).connect(stemBassGain).connect(stemSum);
    stemEntry.connect(stemInstFilter).connect(stemInstGain).connect(stemSum);
    stemEntry.connect(stemVocalFilter).connect(stemVocalGain).connect(stemSum);
    stemEntry.connect(stemHihatFilter).connect(stemHihatGain).connect(stemSum);

    // Channel Strip: Gain -> 3-Band EQ -> Bipolar Filter (LPF/HPF)
    const gainNode = ctx.createGain();
    gainNode.gain.value = 1.0;

    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 250;

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1000;
    eqMid.Q.value = 0.85;

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 3800;

    const filterLpf = ctx.createBiquadFilter();
    filterLpf.type = 'lowpass';
    filterLpf.frequency.value = 20000;
    filterLpf.Q.value = 1.4;

    const filterHpf = ctx.createBiquadFilter();
    filterHpf.type = 'highpass';
    filterHpf.frequency.value = 20;
    filterHpf.Q.value = 1.4;

    stemSum.connect(gainNode);
    gainNode.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(filterLpf);
    filterLpf.connect(filterHpf);

    // FX Rack (parallel wet/dry)
    const fxDry = ctx.createGain();
    fxDry.gain.value = 1.0;
    const fxSum = ctx.createGain();
    fxSum.gain.value = 1.0;
    filterHpf.connect(fxDry).connect(fxSum);

    // Flanger (keep delay strictly positive for Safari/WebKit stability)
    const flangerDelay = ctx.createDelay(0.05);
    flangerDelay.delayTime.value = 0.007;
    const flangerLfo = ctx.createOscillator();
    flangerLfo.type = 'sine';
    flangerLfo.frequency.value = 0.45;
    const flangerLfoGain = ctx.createGain();
    flangerLfoGain.gain.value = 0.004;
    const flangerFb = ctx.createGain();
    flangerFb.gain.value = 0.55;
    const flangerWet = ctx.createGain();
    flangerWet.gain.value = 0;

    flangerLfo.connect(flangerLfoGain).connect(flangerDelay.delayTime);
    filterHpf.connect(flangerDelay);
    flangerDelay.connect(flangerFb).connect(flangerDelay);
    flangerDelay.connect(flangerWet).connect(fxSum);
    flangerLfo.start();

    // Reverb
    const reverbConvolver = ctx.createConvolver();
    if (this.impulseBuffer) reverbConvolver.buffer = this.impulseBuffer;
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0;
    filterHpf.connect(reverbConvolver).connect(reverbWet).connect(fxSum);

    // Wahwah (swept resonant bandpass)
    const wahFilter = ctx.createBiquadFilter();
    wahFilter.type = 'bandpass';
    wahFilter.frequency.value = 900;
    wahFilter.Q.value = 5.2;
    const wahLfo = ctx.createOscillator();
    wahLfo.type = 'triangle';
    wahLfo.frequency.value = 2.8;
    const wahLfoGain = ctx.createGain();
    wahLfoGain.gain.value = 720;
    const wahWet = ctx.createGain();
    wahWet.gain.value = 0;

    wahLfo.connect(wahLfoGain).connect(wahFilter.frequency);
    filterHpf.connect(wahFilter).connect(wahWet).connect(fxSum);
    wahLfo.start();

    // Fader + Crossfader + Analyser
    const channelFader = ctx.createGain();
    channelFader.gain.value = 0.85;
    const crossfaderGain = ctx.createGain();
    crossfaderGain.gain.value = 1.0;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    fxSum.connect(channelFader);
    channelFader.connect(analyser);
    channelFader.connect(crossfaderGain);
    crossfaderGain.connect(this.masterSum!);

    return {
      id,
      buffer: null,
      reverseBuffer: null,
      source: null,
      isPlaying: false,
      isReverse: false,
      startCtxTime: 0,
      startOffset: 0,
      pausedOffset: 0,
      playbackRate: 1,
      loopActive: false,
      loopStart: 0,
      loopEnd: 0,
      stemEntry,
      stemKickFilter,
      stemKickGain,
      stemBassFilter,
      stemBassGain,
      stemInstFilter,
      stemInstGain,
      stemVocalFilter,
      stemVocalGain,
      stemHihatFilter,
      stemHihatGain,
      stemSum,
      gainNode,
      eqLow,
      eqMid,
      eqHigh,
      filterLpf,
      filterHpf,
      fxDry,
      flangerDelay,
      flangerLfo,
      flangerLfoGain,
      flangerFb,
      flangerWet,
      reverbConvolver,
      reverbWet,
      wahFilter,
      wahLfo,
      wahLfoGain,
      wahWet,
      fxSum,
      channelFader,
      crossfaderGain,
      analyser,
      analyserData: new Float32Array(analyser.fftSize),
      pflActive: false,
    };
  }

  private getDeck(id: DeckId): DeckGraph | null {
    if (!this.ctx) this.ensureContext();
    return this.decks[id] ?? null;
  }

  async loadPresetTrack(id: DeckId, preset: string): Promise<{ duration: number; peaks: number[] }> {
    const buffer = await renderPresetTrack(preset);
    const d = this.getDeck(id);
    if (d) {
      this.stopSource(d);
      d.buffer = buffer;
      d.reverseBuffer = null;
      d.pausedOffset = 0;
      d.startOffset = 0;
      d.isPlaying = false;
      d.loopActive = false;
    }
    return {
      duration: buffer.duration,
      peaks: extractWaveformPeaks(buffer, 1200),
    };
  }

  cacheTrackBuffer(trackId: string, buffer: AudioBuffer) {
    this.trackBuffers.set(trackId, buffer);
  }

  removeTrackBuffer(trackId: string) {
    this.trackBuffers.delete(trackId);
  }

  hasTrackBuffer(trackId: string): boolean {
    return this.trackBuffers.has(trackId);
  }

  loadCachedTrack(id: DeckId, trackId: string): { duration: number; peaks: number[] } | null {
    const buffer = this.trackBuffers.get(trackId);
    if (!buffer) return null;
    const d = this.getDeck(id);
    if (d) {
      this.stopSource(d);
      d.buffer = buffer;
      d.reverseBuffer = null;
      d.pausedOffset = 0;
      d.startOffset = 0;
      d.isPlaying = false;
      d.loopActive = false;
    }
    return {
      duration: buffer.duration,
      peaks: extractWaveformPeaks(buffer, 1200),
    };
  }

  async loadAudioFile(id: DeckId, data: ArrayBuffer, trackId?: string): Promise<{ duration: number; peaks: number[] }> {
    const ctx = this.ensureContext();
    const buffer = await ctx.decodeAudioData(data.slice(0));
    if (trackId) this.trackBuffers.set(trackId, buffer);
    const d = this.getDeck(id);
    if (d) {
      this.stopSource(d);
      d.buffer = buffer;
      d.reverseBuffer = null;
      d.pausedOffset = 0;
      d.startOffset = 0;
      d.isPlaying = false;
      d.loopActive = false;
    }
    return {
      duration: buffer.duration,
      peaks: extractWaveformPeaks(buffer, 1200),
    };
  }

  async decodeSfxFile(sfxId: string, data: ArrayBuffer): Promise<void> {
    const ctx = this.ensureContext();
    const buffer = await ctx.decodeAudioData(data.slice(0));
    sfxEngine.setCustomBuffer(sfxId, buffer);
  }

  private buildReverseBuffer(ctx: AudioContext, buf: AudioBuffer): AudioBuffer {
    const rev = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const src = buf.getChannelData(c);
      const dst = rev.getChannelData(c);
      for (let i = 0; i < src.length; i++) {
        dst[i] = src[src.length - 1 - i];
      }
    }
    return rev;
  }

  private stopSource(d: DeckGraph) {
    if (d.source) {
      try {
        d.source.onended = null;
        d.source.stop();
        d.source.disconnect();
      } catch {
        // ignore
      }
      d.source = null;
    }
  }

  private startSource(d: DeckGraph, offsetSec: number) {
    const ctx = this.ctx!;
    if (!d.buffer || d.buffer.duration <= 0.02) return;
    this.stopSource(d);

    let playBuf = d.buffer;
    const safeOffset = Number.isFinite(offsetSec) ? offsetSec : 0;
    let clampedOffset = Math.max(0, Math.min(playBuf.duration - 0.01, safeOffset));

    if (d.isReverse) {
      if (!d.reverseBuffer) d.reverseBuffer = this.buildReverseBuffer(ctx, d.buffer);
      playBuf = d.reverseBuffer;
      clampedOffset = Math.max(0, Math.min(playBuf.duration - 0.01, playBuf.duration - safeOffset));
    }

    const src = ctx.createBufferSource();
    src.buffer = playBuf;
    const rate = Number.isFinite(d.playbackRate) ? d.playbackRate : 1;
    src.playbackRate.value = Math.max(0.05, Math.min(4, rate));

    if (d.loopActive && !d.isReverse && d.loopEnd > d.loopStart + 0.02) {
      const lStart = Math.max(0, Math.min(d.buffer.duration - 0.03, d.loopStart));
      const lEnd = Math.max(lStart + 0.02, Math.min(d.buffer.duration, d.loopEnd));
      src.loop = true;
      src.loopStart = lStart;
      src.loopEnd = lEnd;
      if (clampedOffset >= lEnd) {
        clampedOffset = lStart;
      }
    }

    src.connect(d.stemEntry);
    src.onended = () => {
      if (d.source === src && d.isPlaying && !src.loop) {
        d.isPlaying = false;
        d.pausedOffset = 0;
        d.source = null;
      }
    };

    d.source = src;
    d.startCtxTime = ctx.currentTime;
    d.startOffset = safeOffset;
    d.pausedOffset = safeOffset;
    d.isPlaying = true;
    try {
      src.start(0, Math.max(0, Math.min(playBuf.duration - 0.002, clampedOffset)));
    } catch {
      d.isPlaying = false;
      d.source = null;
    }
  }

  play(id: DeckId, fromOffset?: number) {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') ctx.resume();
    const d = this.getDeck(id);
    if (!d || !d.buffer) return;
    const offset = fromOffset !== undefined ? fromOffset : d.pausedOffset;
    this.startSource(d, offset);
  }

  pause(id: DeckId) {
    const d = this.decks[id];
    if (!d || !d.isPlaying) return;
    d.pausedOffset = this.getCurrentTime(id);
    this.stopSource(d);
    d.isPlaying = false;
  }

  seek(id: DeckId, timeSec: number) {
    const d = this.decks[id];
    if (!d || !d.buffer) return;
    const clamped = Math.max(0, Math.min(d.buffer.duration - 0.02, timeSec));
    d.pausedOffset = clamped;
    if (d.isPlaying) {
      this.startSource(d, clamped);
    }
  }

  getCurrentTime(id: DeckId): number {
    const d = this.decks[id];
    if (!d || !d.buffer || !this.ctx) return 0;
    if (!d.isPlaying) return d.pausedOffset;
    const elapsed = (this.ctx.currentTime - d.startCtxTime) * d.playbackRate;
    let pos = d.isReverse ? d.startOffset - elapsed : d.startOffset + elapsed;
    if (d.loopActive && !d.isReverse && d.loopEnd > d.loopStart + 0.02) {
      const len = d.loopEnd - d.loopStart;
      if (pos >= d.loopEnd) {
        pos = d.loopStart + ((pos - d.loopStart) % len);
      }
    }
    return Math.max(0, Math.min(d.buffer.duration, pos));
  }

  setPlaybackRate(id: DeckId, rate: number) {
    const d = this.decks[id];
    if (!d || !this.ctx) return;
    const clamped = Math.max(0.25, Math.min(2.5, rate));
    if (d.isPlaying) {
      d.startOffset = this.getCurrentTime(id);
      d.startCtxTime = this.ctx.currentTime;
    }
    d.playbackRate = clamped;
    if (d.source) {
      d.source.playbackRate.setTargetAtTime(clamped, this.ctx.currentTime, 0.015);
    }
  }

  setReverse(id: DeckId, reverse: boolean) {
    const d = this.decks[id];
    if (!d || d.isReverse === reverse) return;
    const pos = this.getCurrentTime(id);
    d.isReverse = reverse;
    d.pausedOffset = pos;
    if (d.isPlaying) {
      this.startSource(d, pos);
    }
  }

  scratchDelta(id: DeckId, deltaSeconds: number, rateEstimate: number) {
    const d = this.decks[id];
    if (!d || !d.buffer) return;
    const cur = this.getCurrentTime(id);
    const next = Math.max(0, Math.min(d.buffer.duration - 0.02, cur + deltaSeconds));
    d.pausedOffset = next;
    if (d.isPlaying && this.ctx) {
      const bent = Math.max(0.2, Math.min(2.6, Math.abs(rateEstimate)));
      if (d.source) {
        d.source.playbackRate.setTargetAtTime(bent, this.ctx.currentTime, 0.012);
      }
      // Re-sync playhead gently when jumping significantly
      if (Math.abs(deltaSeconds) > 0.045) {
        this.startSource(d, next);
      }
    } else if (!d.isPlaying && Math.abs(deltaSeconds) > 0.008) {
      // Audible short grain scratch when paused!
      this.playScratchGrain(d, next);
    }
  }

  private playScratchGrain(d: DeckGraph, posSec: number) {
    if (!this.ctx || !d.buffer || d.buffer.duration <= 0.08) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const safePos = Math.max(0, Math.min(d.buffer.duration - 0.06, posSec));
    const grainDur = Math.max(0.01, Math.min(0.06, d.buffer.duration - safePos));
    const grain = this.ctx.createBufferSource();
    grain.buffer = d.buffer;
    grain.playbackRate.value = 1.0 + (Math.random() - 0.5) * 0.25;
    const gg = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gg.gain.setValueAtTime(0.001, now);
    gg.gain.linearRampToValueAtTime(0.75, now + 0.008);
    gg.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.012, grainDur - 0.004));
    grain.connect(gg).connect(d.stemEntry);
    try {
      grain.start(now, safePos, grainDur);
    } catch {
      // ignore out-of-range grain
    }
  }

  setLoop(id: DeckId, active: boolean, inPoint: number | null, outPoint: number | null) {
    const d = this.decks[id];
    if (!d) return;
    d.loopActive = active && inPoint !== null && outPoint !== null && outPoint > inPoint + 0.03;
    d.loopStart = inPoint ?? 0;
    d.loopEnd = outPoint ?? 0;
    if (d.isPlaying) {
      const pos = this.getCurrentTime(id);
      this.startSource(d, pos);
    }
  }

  setChannelVolume(id: DeckId, vol: number) {
    const d = this.decks[id];
    if (!d || !this.ctx) return;
    d.channelFader.gain.setTargetAtTime(Math.max(0, Math.min(1, vol)), this.ctx.currentTime, 0.015);
  }

  setGain(id: DeckId, gain: number) {
    const d = this.decks[id];
    if (!d || !this.ctx) return;
    d.gainNode.gain.setTargetAtTime(Math.max(0, Math.min(2.2, gain)), this.ctx.currentTime, 0.015);
  }

  setEq(id: DeckId, low: number, mid: number, high: number, killLow: boolean, killMid: boolean, killHigh: boolean) {
    const d = this.decks[id];
    if (!d || !this.ctx) return;
    const t = this.ctx.currentTime;
    d.eqLow.gain.setTargetAtTime(killLow ? -42 : low, t, 0.02);
    d.eqMid.gain.setTargetAtTime(killMid ? -42 : mid, t, 0.02);
    d.eqHigh.gain.setTargetAtTime(killHigh ? -42 : high, t, 0.02);
  }

  setFilter(id: DeckId, value: number) {
    const d = this.decks[id];
    if (!d || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (value < -0.03) {
      // LPF sweep from 20kHz down to 140Hz
      const norm = 1 + value; // 0..1
      const freq = 140 * Math.pow(20000 / 140, Math.max(0, Math.min(1, norm)));
      d.filterLpf.frequency.setTargetAtTime(freq, t, 0.02);
      d.filterHpf.frequency.setTargetAtTime(20, t, 0.02);
    } else if (value > 0.03) {
      // HPF sweep from 20Hz up to 5.5kHz
      const freq = 20 * Math.pow(5500 / 20, Math.max(0, Math.min(1, value)));
      d.filterHpf.frequency.setTargetAtTime(freq, t, 0.02);
      d.filterLpf.frequency.setTargetAtTime(20000, t, 0.02);
    } else {
      d.filterLpf.frequency.setTargetAtTime(20000, t, 0.02);
      d.filterHpf.frequency.setTargetAtTime(20, t, 0.02);
    }
  }

  setStems(id: DeckId, stems: StemState) {
    const d = this.decks[id];
    if (!d || !this.ctx) return;
    const t = this.ctx.currentTime;
    d.stemKickGain.gain.setTargetAtTime(stems.kick, t, 0.02);
    d.stemBassGain.gain.setTargetAtTime(stems.bass, t, 0.02);
    d.stemInstGain.gain.setTargetAtTime(stems.instrument, t, 0.02);
    d.stemVocalGain.gain.setTargetAtTime(stems.vocal, t, 0.02);
    d.stemHihatGain.gain.setTargetAtTime(stems.hihat, t, 0.02);
  }

  setFx(id: DeckId, fx: DeckFxState) {
    const d = this.decks[id];
    if (!d || !this.ctx) return;
    const t = this.ctx.currentTime;
    d.flangerWet.gain.setTargetAtTime(fx.flangerOn ? fx.flangerDepth * 0.85 : 0, t, 0.02);
    d.reverbWet.gain.setTargetAtTime(fx.reverbOn ? fx.reverbWet * 0.72 : 0, t, 0.02);
    d.wahWet.gain.setTargetAtTime(fx.wahOn ? fx.wahDepth * 1.15 : 0, t, 0.02);
    const anyOn = fx.flangerOn || fx.reverbOn || fx.wahOn;
    d.fxDry.gain.setTargetAtTime(anyOn ? 0.88 : 1.0, t, 0.02);
  }

  setCrossfader(pos: number, curve?: CrossfaderCurve) {
    this.crossfaderPos = Math.max(-1, Math.min(1, pos));
    if (curve) this.crossfaderCurve = curve;
    this.applyCrossfader();
  }

  private applyCrossfader() {
    if (!this.ctx || !this.decks.A || !this.decks.B) return;
    const x = (this.crossfaderPos + 1) * 0.5; // 0 (full A) .. 1 (full B)
    let gainA = 1;
    let gainB = 1;

    if (this.crossfaderCurve === 'linear') {
      gainA = 1 - x;
      gainB = x;
    } else if (this.crossfaderCurve === 'sharp') {
      gainA = x < 0.85 ? 1 : Math.max(0, (1 - x) / 0.15);
      gainB = x > 0.15 ? 1 : Math.max(0, x / 0.15);
    } else {
      // Equal-power DJ crossfade curve
      gainA = Math.cos(x * Math.PI * 0.5);
      gainB = Math.sin(x * Math.PI * 0.5);
    }

    const t = this.ctx.currentTime;
    this.decks.A.crossfaderGain.gain.setTargetAtTime(gainA, t, 0.01);
    this.decks.B.crossfaderGain.gain.setTargetAtTime(gainB, t, 0.01);
  }

  setMasterVolume(vol: number) {
    if (!this.masterVolume || !this.ctx) return;
    this.masterVolume.gain.setTargetAtTime(Math.max(0, Math.min(1.2, vol)), this.ctx.currentTime, 0.015);
  }

  setMasterEq(low: number, mid: number, high: number) {
    if (!this.masterLow || !this.masterMid || !this.masterHigh || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.masterLow.gain.setTargetAtTime(low, t, 0.02);
    this.masterMid.gain.setTargetAtTime(mid, t, 0.02);
    this.masterHigh.gain.setTargetAtTime(high, t, 0.02);
  }

  setLimiter(on: boolean) {
    if (!this.limiter || !this.ctx) return;
    this.limiter.ratio.setTargetAtTime(on ? 12 : 1, this.ctx.currentTime, 0.03);
    this.limiter.threshold.setTargetAtTime(on ? -1.5 : 0, this.ctx.currentTime, 0.03);
  }

  getDeckLevel(id: DeckId): number {
    const d = this.decks[id];
    if (!d) return 0;
    d.analyser.getFloatTimeDomainData(d.analyserData);
    let sum = 0;
    for (let i = 0; i < d.analyserData.length; i++) {
      sum += d.analyserData[i] * d.analyserData[i];
    }
    return Math.min(1, Math.sqrt(sum / d.analyserData.length) * 2.4);
  }

  getMasterLevels(): { left: number; right: number } {
    if (!this.masterAnalyserL || !this.masterAnalyserR) return { left: 0, right: 0 };
    this.masterAnalyserL.getFloatTimeDomainData(this.masterDataL);
    this.masterAnalyserR.getFloatTimeDomainData(this.masterDataR);
    let sumL = 0;
    let sumR = 0;
    for (let i = 0; i < this.masterDataL.length; i++) {
      sumL += this.masterDataL[i] * this.masterDataL[i];
      sumR += this.masterDataR[i] * this.masterDataR[i];
    }
    return {
      left: Math.min(1, Math.sqrt(sumL / this.masterDataL.length) * 2.4),
      right: Math.min(1, Math.sqrt(sumR / this.masterDataR.length) * 2.4),
    };
  }

  getMasterSpectrum(): Uint8Array {
    if (!this.masterFreqAnalyser) return this.masterFreqData;
    this.masterFreqAnalyser.getByteFrequencyData(this.masterFreqData);
    return this.masterFreqData;
  }

  startRecording(): boolean {
    if (!this.recordDest) this.ensureContext();
    if (!this.recordDest || typeof MediaRecorder === 'undefined') return false;
    try {
      this.recordedChunks = [];
      const supportsOpus =
        typeof MediaRecorder.isTypeSupported === 'function' &&
        MediaRecorder.isTypeSupported('audio/webm;codecs=opus');
      this.recorder = supportsOpus
        ? new MediaRecorder(this.recordDest.stream, { mimeType: 'audio/webm;codecs=opus' })
        : new MediaRecorder(this.recordDest.stream);
      this.recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.recordedChunks.push(ev.data);
      };
      this.recorder.start(250);
      return true;
    } catch {
      return false;
    }
  }

  stopRecording(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (!this.recorder) {
        resolve(null);
        return;
      }
      const rec = this.recorder;
      rec.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: rec.mimeType || 'audio/webm' });
        this.recordedChunks = [];
        this.recorder = null;
        resolve(blob);
      };
      rec.stop();
    });
  }
}

export const audioEngine = new DjAudioEngine();
