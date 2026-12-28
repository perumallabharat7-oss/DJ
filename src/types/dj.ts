export type DeckId = 'A' | 'B';

export interface HotCue {
  id: number;
  time: number | null;
  label: string;
  color: string;
}

export interface LoopState {
  active: boolean;
  inPoint: number | null;
  outPoint: number | null;
  beats: number | null;
}

export interface StemState {
  vocal: number;      // 0..1 (0 muted, 1 full)
  instrument: number; // 0..1
  bass: number;       // 0..1
  kick: number;       // 0..1
  hihat: number;      // 0..1
}

export interface DeckFxState {
  flangerOn: boolean;
  flangerDepth: number; // 0..1
  reverbOn: boolean;
  reverbWet: number; // 0..1
  wahOn: boolean;
  wahDepth: number; // 0..1
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  remix: string;
  bpm: number;
  musicalKey: string;
  duration: number;
  rating: number; // 0..5
  artwork: string;
  source: 'local' | 'uploaded' | 'online';
  category: string;
  genre: string;
  synthPreset?: string;
  fileName?: string;
  mimeType?: string;
  hasCustomBuffer?: boolean;
  addedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}

export interface DeckState {
  id: DeckId;
  track: Track | null;
  isPlaying: boolean;
  isLoaded: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  cuePoint: number;
  pitchPercent: number; // -pitchRange..+pitchRange
  pitchRange: number;   // 8, 16, 50
  keyLock: boolean;
  syncActive: boolean;
  volume: number;       // 0..1
  gain: number;         // 0..2 (1 = 0dB)
  eqHigh: number;       // -12..+12 dB
  eqMid: number;        // -12..+12 dB
  eqLow: number;        // -12..+12 dB
  killHigh: boolean;
  killMid: boolean;
  killLow: boolean;
  filter: number;       // -1 (LPF) .. 0 (flat) .. +1 (HPF)
  pfl: boolean;         // Headphone cue monitoring
  loop: LoopState;
  hotCues: HotCue[];
  stems: StemState;
  fx: DeckFxState;
  peaks: number[];
  waveformLoaded: boolean;
  isScratching: boolean;
  slipMode: boolean;
  reverse: boolean;
  beatOffset: number;   // seconds to first beat
}

export type CrossfaderCurve = 'smooth' | 'linear' | 'sharp';
export type MixerTab = 'mixer' | 'video' | 'scratch' | 'master';

export interface MixerState {
  activeTab: MixerTab;
  crossfader: number;       // -1 (full A) .. 0 (center) .. +1 (full B)
  crossfaderCurve: CrossfaderCurve;
  masterVolume: number;     // 0..1
  headphoneMix: number;     // 0 (CUE) .. 1 (MASTER)
  masterEqHigh: number;     // -12..+12 dB
  masterEqMid: number;      // -12..+12 dB
  masterEqLow: number;      // -12..+12 dB
  limiterOn: boolean;
  isRecording: boolean;
  recordDuration: number;
  videoMode: 'spectrum' | 'tunnel' | 'bars';
  videoCrossfade: number;   // -1..1
  linkVideoCrossfader: boolean;
}

export interface SfxPad {
  id: string;
  name: string;
  kind: 'builtin' | 'custom';
  builtinType?: 'airhorn' | 'siren' | 'explosion' | 'applause' | 'laugh' | 'scratch';
  color: string;
  hasAudio: boolean;
}

export type BrowserSection =
  | 'local'
  | 'music'
  | 'videos'
  | 'desktop'
  | 'crates'
  | 'itunes'
  | 'drives'
  | 'recordbox'
  | 'online'
  | 'soundcloud'
  | 'tidal'
  | 'offline';
