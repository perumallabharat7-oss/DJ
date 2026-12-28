import type { Track } from '../types/dj';

const ART_MIDNIGHT = '/src/assets/images/album_midnight_drive_1798461143780.jpg';
const ART_CRIMSON = '/src/assets/images/album_crimson_pulse_1798461143573.jpg';
const ART_SOLAR = '/src/assets/images/album_solar_echo_1798461143991.jpg';
const ART_SUB = '/src/assets/images/album_sub_circuit_1798461143357.jpg';
const ART_VELVET = '/src/assets/images/album_velvet_groove_1798461145125.jpg';

export const BUILTIN_TRACKS: Track[] = [
  {
    id: 'builtin-midnight-drive',
    title: 'Midnight Horizon',
    artist: 'Kova & Soren',
    remix: 'Extended Club Mix',
    bpm: 124,
    musicalKey: '8A',
    duration: 46.45,
    rating: 5,
    artwork: ART_MIDNIGHT,
    source: 'local',
    category: 'House',
    genre: 'Deep House',
    synthPreset: 'house',
    addedAt: 1735000000001,
  },
  {
    id: 'builtin-crimson-pulse',
    title: 'Crimson Sector',
    artist: 'Rennik',
    remix: 'Warehouse Dub',
    bpm: 128,
    musicalKey: '4A',
    duration: 45.0,
    rating: 5,
    artwork: ART_CRIMSON,
    source: 'local',
    category: 'Techno',
    genre: 'Peak Techno',
    synthPreset: 'techno',
    addedAt: 1735000000002,
  },
  {
    id: 'builtin-solar-echo',
    title: 'Solaris Drift',
    artist: 'Elena Vos',
    remix: 'Sunrise Rework',
    bpm: 132,
    musicalKey: '11B',
    duration: 43.64,
    rating: 4,
    artwork: ART_SOLAR,
    source: 'online',
    category: 'Trance',
    genre: 'Melodic Trance',
    synthPreset: 'trance',
    addedAt: 1735000000003,
  },
  {
    id: 'builtin-sub-circuit',
    title: 'Subroutine Nine',
    artist: 'Darek',
    remix: 'VIP Edit',
    bpm: 140,
    musicalKey: '6A',
    duration: 41.14,
    rating: 4,
    artwork: ART_SUB,
    source: 'local',
    category: 'Bass',
    genre: 'Breakbeat',
    synthPreset: 'dnb',
    addedAt: 1735000000004,
  },
  {
    id: 'builtin-velvet-groove',
    title: 'Velvet Voltage',
    artist: 'Marco Bellini',
    remix: 'Nu-Disco Edit',
    bpm: 120,
    musicalKey: '9B',
    duration: 48.0,
    rating: 5,
    artwork: ART_VELVET,
    source: 'local',
    category: 'Disco',
    genre: 'Nu-Disco',
    synthPreset: 'disco',
    addedAt: 1735000000005,
  },
  {
    id: 'builtin-night-transit',
    title: 'Harbor Lights',
    artist: 'Tala & Finch',
    remix: 'Original Mix',
    bpm: 126,
    musicalKey: '8A',
    duration: 45.71,
    rating: 4,
    artwork: ART_MIDNIGHT,
    source: 'online',
    category: 'House',
    genre: 'Tech House',
    synthPreset: 'techhouse',
    addedAt: 1735000000006,
  },
  {
    id: 'builtin-iron-echo',
    title: 'Iron Corridor',
    artist: 'Sable Unit',
    remix: 'Berlin Tool',
    bpm: 130,
    musicalKey: '4A',
    duration: 44.31,
    rating: 3,
    artwork: ART_CRIMSON,
    source: 'local',
    category: 'Techno',
    genre: 'Minimal Techno',
    synthPreset: 'minimal',
    addedAt: 1735000000007,
  },
  {
    id: 'builtin-amber-fade',
    title: 'Amber Sequence',
    artist: 'Nadia Cole',
    remix: 'Afterhours Mix',
    bpm: 118,
    musicalKey: '5A',
    duration: 48.81,
    rating: 4,
    artwork: ART_SOLAR,
    source: 'online',
    category: 'House',
    genre: 'Deep Dub',
    synthPreset: 'deepdub',
    addedAt: 1735000000008,
  },
];

interface SynthConfig {
  bpm: number;
  rootMidi: number;
  scale: number[];
  bassPattern: number[];
  leadPattern: number[];
  chordProg: number[][];
  style: 'house' | 'techno' | 'trance' | 'dnb' | 'disco' | 'techhouse' | 'minimal' | 'deepdub';
}

const CONFIGS: Record<string, SynthConfig> = {
  house: {
    bpm: 124,
    rootMidi: 45, // A2
    scale: [0, 3, 5, 7, 10, 12],
    bassPattern: [0, -1, 0, 3, -1, 0, 5, -1, 0, -1, 3, -1, 7, 5, 3, -1],
    leadPattern: [12, -1, 15, -1, 17, -1, 15, 12, -1, 10, 12, -1, 19, -1, 17, 15],
    chordProg: [[0, 3, 7, 10], [-2, 2, 5, 9], [-4, 0, 3, 7], [-5, -2, 2, 7]],
    style: 'house',
  },
  techno: {
    bpm: 128,
    rootMidi: 41, // F2
    scale: [0, 1, 3, 5, 7, 8, 10],
    bassPattern: [0, 0, -1, 0, 0, 7, 0, -1, 0, 0, 3, 0, 0, 5, -1, 0],
    leadPattern: [-1, 12, -1, -1, 15, -1, 12, -1, 19, -1, -1, 15, 12, -1, 10, -1],
    chordProg: [[0, 7, 12], [0, 7, 12], [3, 10, 15], [1, 8, 13]],
    style: 'techno',
  },
  trance: {
    bpm: 132,
    rootMidi: 50, // D3
    scale: [0, 2, 4, 7, 9, 11, 12],
    bassPattern: [0, 0, 12, 0, 0, 12, 0, 12, 7, 7, 19, 7, 5, 5, 17, 5],
    leadPattern: [12, 16, 19, 24, 19, 16, 14, 19, 16, 12, 11, 14, 19, 16, 14, 12],
    chordProg: [[0, 4, 7, 11], [7, 11, 14, 19], [9, 12, 16, 19], [5, 9, 12, 16]],
    style: 'trance',
  },
  dnb: {
    bpm: 140,
    rootMidi: 43, // G2
    scale: [0, 3, 5, 7, 10],
    bassPattern: [0, -1, -1, 7, -1, 0, 3, -1, -1, 5, -1, 0, 7, -1, 3, -1],
    leadPattern: [12, -1, 15, 17, -1, 19, -1, 15, 12, -1, 10, -1, 15, -1, 12, -1],
    chordProg: [[0, 3, 7], [-2, 2, 5], [-5, 0, 3], [-4, 0, 5]],
    style: 'dnb',
  },
  disco: {
    bpm: 120,
    rootMidi: 48, // C3
    scale: [0, 2, 4, 7, 9, 12],
    bassPattern: [0, 12, 0, 7, 0, 12, 9, 7, 5, 17, 5, 12, 7, 19, 9, 7],
    leadPattern: [12, 16, -1, 19, 16, -1, 14, 12, -1, 16, 19, 21, 19, -1, 16, 14],
    chordProg: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]],
    style: 'disco',
  },
  techhouse: {
    bpm: 126,
    rootMidi: 45, // A2
    scale: [0, 3, 5, 7, 10],
    bassPattern: [0, -1, 0, -1, 3, -1, 0, 7, -1, 0, -1, 5, 3, -1, 0, -1],
    leadPattern: [12, -1, -1, 15, -1, 12, -1, -1, 19, -1, 17, -1, 15, -1, 12, -1],
    chordProg: [[0, 3, 7], [0, 3, 7], [5, 8, 12], [7, 10, 14]],
    style: 'techhouse',
  },
  minimal: {
    bpm: 130,
    rootMidi: 41, // F2
    scale: [0, 2, 3, 7, 10],
    bassPattern: [0, -1, -1, 0, -1, 7, -1, 0, -1, -1, 3, -1, 0, -1, 5, -1],
    leadPattern: [-1, -1, 19, -1, -1, 15, -1, -1, 12, -1, -1, 17, -1, 15, -1, -1],
    chordProg: [[0, 7], [0, 7], [3, 10], [5, 12]],
    style: 'minimal',
  },
  deepdub: {
    bpm: 118,
    rootMidi: 44, // Ab2
    scale: [0, 3, 5, 7, 10],
    bassPattern: [0, -1, -1, 3, -1, -1, 5, -1, 0, -1, 7, -1, -1, 5, 3, -1],
    leadPattern: [12, -1, -1, 15, -1, -1, 19, -1, 17, -1, -1, 15, -1, -1, 12, -1],
    chordProg: [[0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14], [7, 10, 14, 17]],
    style: 'deepdub',
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const bufferCache = new Map<string, AudioBuffer>();

export async function renderPresetTrack(
  preset: string,
  sampleRate = 44100
): Promise<AudioBuffer> {
  const cached = bufferCache.get(preset);
  if (cached) return cached;

  const cfg = CONFIGS[preset] ?? CONFIGS.house;
  const totalBars = 24;
  const beatsPerBar = 4;
  const beatDur = 60 / cfg.bpm;
  const totalBeats = totalBars * beatsPerBar;
  const duration = totalBeats * beatDur;
  const frameCount = Math.floor(sampleRate * duration);

  const offline = new OfflineAudioContext(2, frameCount, sampleRate);

  // Create noise buffer once for percussion
  const noiseBuffer = offline.createBuffer(1, Math.max(1, Math.floor(sampleRate * 0.5)), sampleRate);
  const nd = noiseBuffer.getChannelData(0);
  let seed = 1337 + preset.length * 73;
  for (let i = 0; i < nd.length; i++) {
    seed = (seed * 16807) % 2147483647;
    nd[i] = (seed / 1073741824) - 1;
  }

  const master = offline.createGain();
  master.gain.value = 0.78;
  master.connect(offline.destination);

  const stepDur = beatDur / 4;

  // Schedule 24 bars with realistic intro/build/drop/break/outro structure
  for (let bar = 0; bar < totalBars; bar++) {
    const barTime = bar * beatsPerBar * beatDur;
    const isIntro = bar < 4;
    const isBreak = bar >= 12 && bar < 16;
    const isDrop = (bar >= 4 && bar < 12) || (bar >= 16 && bar < 22);
    const isOutro = bar >= 22;

    const chord = cfg.chordProg[bar % cfg.chordProg.length];

    // Warm chord pad / stabs (instrument stem)
    if (!isOutro) {
      const stabTimes =
        cfg.style === 'trance'
          ? [0, 2 * beatDur]
          : cfg.style === 'disco'
          ? [0, 1.5 * beatDur, 2.5 * beatDur]
          : [0];
      for (const st of stabTimes) {
        const t = barTime + st;
        const padGain = offline.createGain();
        const padFilter = offline.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(isBreak ? 1600 : isDrop ? 2400 : 950, t);
        padFilter.frequency.exponentialRampToValueAtTime(600, t + beatDur * 1.8);
        padGain.gain.setValueAtTime(0.0001, t);
        padGain.gain.linearRampToValueAtTime(isBreak ? 0.085 : 0.06, t + 0.04);
        padGain.gain.exponentialRampToValueAtTime(0.0001, t + beatDur * 1.9);

        padFilter.connect(padGain);
        padGain.connect(master);

        chord.forEach((semi, ci) => {
          const osc = offline.createOscillator();
          osc.type = ci % 2 === 0 ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(midiToFreq(cfg.rootMidi + 12 + semi), t);
          osc.detune.setValueAtTime((ci - 1.5) * 6, t);
          osc.connect(padFilter);
          osc.start(t);
          osc.stop(t + beatDur * 2.0);
        });
      }
    }

    for (let step = 0; step < 16; step++) {
      const t = barTime + step * stepDur;

      // Kick drum (punchy sub + click transient)
      const kickHit =
        cfg.style === 'dnb'
          ? step === 0 || step === 10
          : step % 4 === 0;
      if (kickHit && !isBreak) {
        const osc = offline.createOscillator();
        const kg = offline.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(cfg.style === 'techno' ? 165 : 145, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
        kg.gain.setValueAtTime(0.001, t);
        kg.gain.linearRampToValueAtTime(isIntro || isOutro ? 0.58 : 0.72, t + 0.006);
        kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(kg);
        kg.connect(master);
        osc.start(t);
        osc.stop(t + 0.3);
      }

      // Snare / Clap on 2 and 4
      const snareHit =
        cfg.style === 'dnb'
          ? step === 4 || step === 12
          : (step === 4 || step === 12) && !isIntro;
      if (snareHit && !isBreak) {
        const src = offline.createBufferSource();
        src.buffer = noiseBuffer;
        const bp = offline.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850;
        bp.Q.value = 1.1;
        const sg = offline.createGain();
        sg.gain.setValueAtTime(0.22, t);
        sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        src.connect(bp);
        bp.connect(sg);
        sg.connect(master);
        src.start(t);
        src.stop(t + 0.15);
      }

      // Hi-hats (bright high-frequency stem)
      const hatHit =
        cfg.style === 'dnb'
          ? step % 2 === 0 || step === 7 || step === 15
          : step % 2 === 0 || (isDrop && step % 4 === 2);
      if (hatHit) {
        const isOpen = step % 4 === 2 && (isDrop || cfg.style === 'house');
        const src = offline.createBufferSource();
        src.buffer = noiseBuffer;
        const hp = offline.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = isOpen ? 6800 : 8800;
        const hg = offline.createGain();
        const peak = isOpen ? (isBreak ? 0.08 : 0.15) : step % 4 === 0 ? 0.04 : 0.08;
        hg.gain.setValueAtTime(peak, t);
        hg.gain.exponentialRampToValueAtTime(0.0001, t + (isOpen ? 0.13 : 0.04));
        src.connect(hp);
        hp.connect(hg);
        hg.connect(master);
        src.start(t);
        src.stop(t + (isOpen ? 0.14 : 0.05));
      }

      // Bassline (low-mid stem)
      const bassNote = cfg.bassPattern[(step + (bar % 2 === 1 ? 0 : 0)) % 16];
      if (bassNote >= 0 && !isBreak && !isOutro) {
        const bo = offline.createOscillator();
        bo.type = cfg.style === 'house' || cfg.style === 'deepdub' ? 'triangle' : 'sawtooth';
        const bf = offline.createBiquadFilter();
        bf.type = 'lowpass';
        bf.frequency.setValueAtTime(isDrop ? 520 : 320, t);
        bf.frequency.exponentialRampToValueAtTime(140, t + stepDur * 1.4);
        const bg = offline.createGain();
        bg.gain.setValueAtTime(0.001, t);
        bg.gain.linearRampToValueAtTime(isIntro ? 0.18 : 0.28, t + 0.01);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.6);
        bo.frequency.setValueAtTime(midiToFreq(cfg.rootMidi + bassNote - 12), t);
        bo.connect(bf);
        bf.connect(bg);
        bg.connect(master);
        bo.start(t);
        bo.stop(t + stepDur * 1.7);
      }

      // Lead melody / vocal-range formant synth hook (vocal stem target!)
      const leadNote = cfg.leadPattern[step % 16];
      if (leadNote >= 0 && (isDrop || isBreak)) {
        const lo = offline.createOscillator();
        lo.type = cfg.style === 'trance' ? 'sawtooth' : 'square';
        const lf = offline.createBiquadFilter();
        lf.type = 'bandpass';
        lf.frequency.setValueAtTime(isBreak ? 1600 : 2100, t);
        lf.Q.value = 1.6;
        const lg = offline.createGain();
        const amp = isBreak ? 0.09 : 0.11;
        lg.gain.setValueAtTime(0.001, t);
        lg.gain.linearRampToValueAtTime(amp, t + 0.012);
        lg.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.75);
        lo.frequency.setValueAtTime(midiToFreq(cfg.rootMidi + leadNote + (bar % 8 >= 4 ? 12 : 0)), t);
        lo.connect(lf);
        lf.connect(lg);
        lg.connect(master);
        lo.start(t);
        lo.stop(t + stepDur * 1.85);
      }
    }
  }

  const rendered = await offline.startRendering();
  bufferCache.set(preset, rendered);
  return rendered;
}

export function extractWaveformPeaks(buffer: AudioBuffer, bars = 1200): number[] {
  if (!buffer || buffer.length === 0) return new Array(bars).fill(0);
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const blockSize = Math.max(1, Math.floor(ch0.length / bars));
  const peaks: number[] = new Array(bars);
  let maxPeak = 0.001;

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    let sum = 0;
    const step = Math.max(1, Math.floor(blockSize / 64));
    let count = 0;
    for (let j = start; j < start + blockSize && j < ch0.length; j += step) {
      const v = Math.abs((ch0[j] + ch1[j]) * 0.5);
      if (v > sum) sum = v;
      count++;
    }
    const peak = count > 0 ? sum : 0;
    peaks[i] = peak;
    if (peak > maxPeak) maxPeak = peak;
  }

  for (let i = 0; i < bars; i++) {
    peaks[i] = Math.min(1, peaks[i] / maxPeak);
  }
  return peaks;
}
