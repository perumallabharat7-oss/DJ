import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Upload, X, FolderOpen } from 'lucide-react';
import type {
  BrowserSection,
  DeckFxState,
  DeckId,
  DeckState,
  HotCue,
  MixerState,
  Playlist,
  SfxPad,
  StemState,
  Track,
} from './types/dj';
import { BUILTIN_TRACKS } from './audio/trackSynth';
import { audioEngine } from './audio/audioEngine';
import { sfxEngine } from './audio/sfxEngine';
import {
  deleteAudioBlob,
  loadAudioBlob,
  loadCustomTrackMeta,
  loadPlaylists,
  loadRatings,
  saveAudioBlob,
  saveCustomTrackMeta,
  savePlaylists,
  saveRatings,
} from './audio/storage';
import { TopWaveforms } from './components/TopWaveforms';
import { DeckPanel } from './components/DeckPanel';
import { CentralMixer } from './components/CentralMixer';
import { BrowserSidebar } from './components/BrowserSidebar';
import { MusicLibrary } from './components/MusicLibrary';
import { FxSamplerPanel } from './components/FxSamplerPanel';

const CUE_COLORS = [
  '#f59e0b',
  '#22c55e',
  '#38bdf8',
  '#ec4899',
  '#a78bfa',
  '#fb923c',
  '#14b8a6',
  '#facc15',
];

function createDefaultHotCues(): HotCue[] {
  return CUE_COLORS.map((color, idx) => ({
    id: idx + 1,
    time: null,
    label: `Cue ${idx + 1}`,
    color,
  }));
}

function createInitialDeck(id: DeckId): DeckState {
  return {
    id,
    track: null,
    isPlaying: false,
    isLoaded: false,
    isLoading: false,
    currentTime: 0,
    duration: 0,
    cuePoint: 0,
    pitchPercent: 0,
    pitchRange: 8,
    keyLock: true,
    syncActive: false,
    volume: 0.85,
    gain: 1.0,
    eqHigh: 0,
    eqMid: 0,
    eqLow: 0,
    killHigh: false,
    killMid: false,
    killLow: false,
    filter: 0,
    pfl: false,
    loop: {
      active: false,
      inPoint: null,
      outPoint: null,
      beats: null,
    },
    hotCues: createDefaultHotCues(),
    stems: {
      vocal: 1,
      instrument: 1,
      bass: 1,
      kick: 1,
      hihat: 1,
    },
    fx: {
      flangerOn: false,
      flangerDepth: 0.55,
      reverbOn: false,
      reverbWet: 0.45,
      wahOn: false,
      wahDepth: 0.5,
    },
    peaks: [],
    waveformLoaded: false,
    isScratching: false,
    slipMode: false,
    reverse: false,
    beatOffset: 0,
  };
}

const INITIAL_MIXER: MixerState = {
  activeTab: 'mixer',
  crossfader: 0,
  crossfaderCurve: 'smooth',
  masterVolume: 0.88,
  headphoneMix: 0.5,
  masterEqHigh: 0,
  masterEqMid: 0,
  masterEqLow: 0,
  limiterOn: true,
  isRecording: false,
  recordDuration: 0,
  videoMode: 'spectrum',
  videoCrossfade: 0,
  linkVideoCrossfader: true,
};

const INITIAL_SFX_PADS: SfxPad[] = [
  { id: 'sfx-airhorn', name: 'Air Horn', kind: 'builtin', builtinType: 'airhorn', color: '#f59e0b', hasAudio: true },
  { id: 'sfx-siren', name: 'Siren', kind: 'builtin', builtinType: 'siren', color: '#ef4444', hasAudio: true },
  { id: 'sfx-explosion', name: 'Explosion', kind: 'builtin', builtinType: 'explosion', color: '#fb923c', hasAudio: true },
  { id: 'sfx-applause', name: 'Applause', kind: 'builtin', builtinType: 'applause', color: '#22c55e', hasAudio: true },
  { id: 'sfx-laugh', name: 'Laugh', kind: 'builtin', builtinType: 'laugh', color: '#38bdf8', hasAudio: true },
  { id: 'sfx-scratch', name: 'Scratch', kind: 'builtin', builtinType: 'scratch', color: '#a855f7', hasAudio: true },
  { id: 'sfx-custom-1', name: 'Custom 1', kind: 'custom', color: '#2997ff', hasAudio: false },
  { id: 'sfx-custom-2', name: 'Custom 2', kind: 'custom', color: '#ef4444', hasAudio: false },
];

const SECTION_LABELS: Record<string, string> = {
  local: 'Local Music',
  music: 'Music',
  videos: 'Videos',
  desktop: 'Desktop',
  crates: 'Crates',
  itunes: 'iTunes',
  drives: 'Drives',
  recordbox: 'RecordBox',
  online: 'Online Music',
  soundcloud: 'SoundCloud',
  tidal: 'TIDAL',
  offline: 'Offline Cache',
};

const DEFAULT_KEYS = ['8A', '4A', '11B', '6A', '9B', '5A', '2A', '7B'];

function estimateBpmFromName(name: string): number {
  const match = name.match(/\b(8\d|9\d|1[0-7]\d)\b/);
  if (match) return parseInt(match[1], 10);
  return 124;
}

export default function App() {
  const [ratings, setRatings] = useState<Record<string, number>>(() => loadRatings());
  const [customTracks, setCustomTracks] = useState<Track[]>(() => loadCustomTrackMeta());
  const [deletedBuiltinIds, setDeletedBuiltinIds] = useState<string[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>(() => loadPlaylists());
  const [activeSection, setActiveSection] = useState<BrowserSection | string>('local');
  const [searchQuery, setSearchQuery] = useState('');

  const [deckA, setDeckA] = useState<DeckState>(() => createInitialDeck('A'));
  const [deckB, setDeckB] = useState<DeckState>(() => createInitialDeck('B'));
  const [mixer, setMixer] = useState<MixerState>(INITIAL_MIXER);
  const [sfxPads, setSfxPads] = useState<SfxPad[]>(INITIAL_SFX_PADS);
  const [sfxVolume, setSfxVolume] = useState(0.8);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<{
    message: string;
    kind: 'ok' | 'error';
    track?: Track;
  } | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Resizable panel split state
  const [libraryHeight, setLibraryHeight] = useState(235);
  const [sidebarWidth, setSidebarWidth] = useState(178);
  const [samplerWidth, setSamplerWidth] = useState(212);

  const globalFileRef = useRef<HTMLInputElement>(null);
  const deckARef = useRef(deckA);
  const deckBRef = useRef(deckB);
  const mixerRef = useRef(mixer);
  const recTimerRef = useRef<number | null>(null);
  const bootLoadedRef = useRef(false);
  const splitDragRef = useRef<{ type: 'h' | 'left' | 'right'; startPos: number; startSize: number } | null>(null);

  deckARef.current = deckA;
  deckBRef.current = deckB;
  mixerRef.current = mixer;

  // Persist playlists, custom tracks, ratings
  useEffect(() => {
    savePlaylists(playlists);
  }, [playlists]);

  useEffect(() => {
    saveCustomTrackMeta(customTracks);
  }, [customTracks]);

  useEffect(() => {
    saveRatings(ratings);
  }, [ratings]);

  const allTracks = useMemo<Track[]>(() => {
    const builtins = BUILTIN_TRACKS.filter((t) => !deletedBuiltinIds.includes(t.id));
    return [...customTracks, ...builtins].map((t) => ({
      ...t,
      rating: ratings[t.id] ?? t.rating,
    }));
  }, [customTracks, deletedBuiltinIds, ratings]);

  const filteredTracks = useMemo<Track[]>(() => {
    if (activeSection.startsWith('playlist:')) {
      const plId = activeSection.slice('playlist:'.length);
      const pl = playlists.find((p) => p.id === plId);
      if (!pl) return [];
      const set = new Set(pl.trackIds);
      return allTracks.filter((t) => set.has(t.id));
    }
    switch (activeSection) {
      case 'online':
      case 'soundcloud':
      case 'tidal':
        return allTracks.filter((t) => t.source === 'online');
      case 'offline':
        return allTracks.filter((t) => t.source === 'uploaded' || t.source === 'local');
      case 'crates':
        return allTracks.filter((t) => t.rating >= 4);
      case 'desktop':
        return allTracks.filter((t) => t.source === 'uploaded');
      case 'recordbox':
        return [...allTracks].sort((a, b) => a.bpm - b.bpm);
      case 'itunes':
      case 'music':
      case 'drives':
      case 'local':
      case 'videos':
      default:
        return allTracks;
    }
  }, [allTracks, activeSection, playlists]);

  const sectionTitle = useMemo(() => {
    if (activeSection.startsWith('playlist:')) {
      const pl = playlists.find((p) => p.id === activeSection.slice('playlist:'.length));
      return pl ? pl.name : 'Playlist';
    }
    return SECTION_LABELS[activeSection] || 'Local Music';
  }, [activeSection, playlists]);

  const trackCounts = useMemo<Record<string, number>>(() => {
    const online = allTracks.filter((t) => t.source === 'online').length;
    const uploaded = allTracks.filter((t) => t.source === 'uploaded').length;
    const crates = allTracks.filter((t) => t.rating >= 4).length;
    return {
      local: allTracks.length,
      music: allTracks.length,
      online,
      soundcloud: online,
      tidal: online,
      desktop: uploaded,
      crates,
      offline: allTracks.length - online,
    };
  }, [allTracks]);

  const setDeckState = useCallback((id: DeckId, updater: (prev: DeckState) => DeckState) => {
    if (id === 'A') setDeckA(updater);
    else setDeckB(updater);
  }, []);

  const showNotice = useCallback((notice: { message: string; kind: 'ok' | 'error'; track?: Track }) => {
    setUploadNotice(notice);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setUploadNotice(null), 5500);
  }, []);

  const loadTrackIntoDeck = useCallback(
    async (id: DeckId, track: Track) => {
      setDeckState(id, (prev) => ({
        ...prev,
        track,
        isLoading: true,
        isPlaying: false,
        syncActive: false,
        currentTime: 0,
        cuePoint: 0,
        pitchPercent: 0,
        reverse: false,
        loop: { active: false, inPoint: null, outPoint: null, beats: null },
        hotCues: createDefaultHotCues(),
        stems: { vocal: 1, instrument: 1, bass: 1, kick: 1, hihat: 1 },
      }));

      try {
        let result: { duration: number; peaks: number[] };
        if (track.source === 'uploaded' && track.hasCustomBuffer) {
          const cached = audioEngine.loadCachedTrack(id, track.id);
          if (cached) {
            result = cached;
          } else {
            const blob = await loadAudioBlob(track.id, 'track');
            if (!blob) throw new Error('Audio file no longer found in browser storage. Please re-upload it.');
            const ab = await blob.arrayBuffer();
            result = await audioEngine.loadAudioFile(id, ab, track.id);
          }
        } else {
          result = await audioEngine.loadPresetTrack(id, track.synthPreset || 'house');
        }

        // Apply current deck mixer params
        const d = id === 'A' ? deckARef.current : deckBRef.current;
        audioEngine.setPlaybackRate(id, 1);
        audioEngine.setChannelVolume(id, d.volume);
        audioEngine.setGain(id, d.gain);
        audioEngine.setEq(id, d.eqLow, d.eqMid, d.eqHigh, d.killLow, d.killMid, d.killHigh);
        audioEngine.setFilter(id, d.filter);
        audioEngine.setStems(id, { vocal: 1, instrument: 1, bass: 1, kick: 1, hihat: 1 });
        audioEngine.setFx(id, d.fx);

        setDeckState(id, (prev) => ({
          ...prev,
          isLoaded: true,
          isLoading: false,
          duration: result.duration,
          peaks: result.peaks,
          waveformLoaded: true,
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Failed to load "${track.title}"`;
        showNotice({ message: msg, kind: 'error' });
        setDeckState(id, (prev) => ({
          ...prev,
          isLoading: false,
          isLoaded: false,
        }));
      }
    },
    [setDeckState, showNotice]
  );

  // Restore custom SFX from IndexedDB and preload default tracks into Deck A & Deck B
  useEffect(() => {
    if (bootLoadedRef.current) return;
    bootLoadedRef.current = true;
    loadTrackIntoDeck('A', BUILTIN_TRACKS[0]);
    loadTrackIntoDeck('B', BUILTIN_TRACKS[1]);

    // Check if custom SFX exist in IndexedDB
    (['sfx-custom-1', 'sfx-custom-2'] as const).forEach(async (padId) => {
      const blob = await loadAudioBlob(padId, 'sfx');
      if (blob) {
        try {
          const ab = await blob.arrayBuffer();
          await audioEngine.decodeSfxFile(padId, ab);
          setSfxPads((prev) =>
            prev.map((p) => (p.id === padId ? { ...p, hasAudio: true } : p))
          );
        } catch {
          // ignore
        }
      }
    });
  }, [loadTrackIntoDeck]);

  // Smooth playhead time sync loop (~15Hz React updates; canvases draw at 60fps directly!)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const a = deckARef.current;
      const b = deckBRef.current;
      if (a.isPlaying) {
        const t = audioEngine.getCurrentTime('A');
        setDeckA((prev) => ({
          ...prev,
          currentTime: t,
          isPlaying: t < prev.duration - 0.05 || prev.loop.active,
        }));
      }
      if (b.isPlaying) {
        const t = audioEngine.getCurrentTime('B');
        setDeckB((prev) => ({
          ...prev,
          currentTime: t,
          isPlaying: t < prev.duration - 0.05 || prev.loop.active,
        }));
      }
    }, 65);
    return () => window.clearInterval(timer);
  }, []);

  // Resizable panel pointer handlers
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = splitDragRef.current;
      if (!drag) return;
      if (drag.type === 'h') {
        const delta = drag.startPos - e.clientY;
        setLibraryHeight(Math.max(150, Math.min(440, drag.startSize + delta)));
      } else if (drag.type === 'left') {
        const delta = e.clientX - drag.startPos;
        setSidebarWidth(Math.max(130, Math.min(280, drag.startSize + delta)));
      } else {
        const delta = drag.startPos - e.clientX;
        setSamplerWidth(Math.max(160, Math.min(320, drag.startSize + delta)));
      }
    };
    const onUp = () => {
      splitDragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Deck handlers
  const handlePlayPause = useCallback(
    (id: DeckId) => {
      audioEngine.ensureContext();
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      if (!d.isLoaded) return;
      if (d.isPlaying) {
        audioEngine.pause(id);
        setDeckState(id, (p) => ({ ...p, isPlaying: false }));
      } else {
        audioEngine.play(id);
        setDeckState(id, (p) => ({ ...p, isPlaying: true }));
      }
    },
    [setDeckState]
  );

  const handlePauseOnly = useCallback(
    (id: DeckId) => {
      audioEngine.pause(id);
      setDeckState(id, (p) => ({ ...p, isPlaying: false }));
    },
    [setDeckState]
  );

  const handleCue = useCallback(
    (id: DeckId) => {
      audioEngine.ensureContext();
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      if (!d.isLoaded) return;
      if (d.isPlaying) {
        audioEngine.pause(id);
        audioEngine.seek(id, d.cuePoint);
        setDeckState(id, (p) => ({ ...p, isPlaying: false, currentTime: d.cuePoint }));
      } else {
        const cur = audioEngine.getCurrentTime(id);
        setDeckState(id, (p) => ({ ...p, cuePoint: cur }));
      }
    },
    [setDeckState]
  );

  const handleSeek = useCallback(
    (id: DeckId, timeSec: number) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      if (!d.isLoaded || d.duration <= 0.02 || !Number.isFinite(timeSec)) return;
      const clamped = Math.max(0, Math.min(d.duration - 0.02, timeSec));
      audioEngine.seek(id, clamped);
      setDeckState(id, (p) => ({ ...p, currentTime: clamped }));
    },
    [setDeckState]
  );

  const handlePitchChange = useCallback(
    (id: DeckId, percent: number) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      const clamped = Math.max(-d.pitchRange, Math.min(d.pitchRange, percent));
      audioEngine.setPlaybackRate(id, 1 + clamped / 100);
      setDeckState(id, (p) => ({ ...p, pitchPercent: clamped, syncActive: false }));
    },
    [setDeckState]
  );

  const handlePitchBend = useCallback(
    (id: DeckId, deltaPercent: number) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      handlePitchChange(id, d.pitchPercent + deltaPercent);
    },
    [handlePitchChange]
  );

  const handlePitchRangeCycle = useCallback(
    (id: DeckId) => {
      setDeckState(id, (p) => {
        const nextRange = p.pitchRange === 8 ? 16 : p.pitchRange === 16 ? 50 : 8;
        const clamped = Math.max(-nextRange, Math.min(nextRange, p.pitchPercent));
        return { ...p, pitchRange: nextRange, pitchPercent: clamped };
      });
    },
    [setDeckState]
  );

  const handleSync = useCallback(
    (id: DeckId) => {
      const src = id === 'A' ? deckARef.current : deckBRef.current;
      const target = id === 'A' ? deckBRef.current : deckARef.current;
      if (!src.track || !target.track || src.track.bpm <= 0 || target.track.bpm <= 0) return;
      const targetLiveBpm = target.track.bpm * (1 + target.pitchPercent / 100);
      const neededPercent = ((targetLiveBpm / src.track.bpm) - 1) * 100;
      if (!Number.isFinite(neededPercent)) return;
      const nextRange = Math.abs(neededPercent) > src.pitchRange ? (Math.abs(neededPercent) > 16 ? 50 : 16) : src.pitchRange;
      const clamped = Math.max(-nextRange, Math.min(nextRange, neededPercent));
      audioEngine.setPlaybackRate(id, 1 + clamped / 100);
      setDeckState(id, (p) => ({
        ...p,
        pitchRange: nextRange,
        pitchPercent: clamped,
        syncActive: true,
      }));
    },
    [setDeckState]
  );

  const handleKeyLockToggle = useCallback(
    (id: DeckId) => {
      setDeckState(id, (p) => ({ ...p, keyLock: !p.keyLock }));
    },
    [setDeckState]
  );

  const handleReverseToggle = useCallback(
    (id: DeckId) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      const next = !d.reverse;
      audioEngine.setReverse(id, next);
      setDeckState(id, (p) => ({ ...p, reverse: next }));
    },
    [setDeckState]
  );

  const handleHotCueTrigger = useCallback(
    (id: DeckId, cueId: number) => {
      audioEngine.ensureContext();
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      if (!d.isLoaded) return;
      const cue = d.hotCues.find((c) => c.id === cueId);
      if (!cue) return;
      if (cue.time === null) {
        const now = audioEngine.getCurrentTime(id);
        setDeckState(id, (p) => ({
          ...p,
          hotCues: p.hotCues.map((c) => (c.id === cueId ? { ...c, time: now } : c)),
        }));
      } else {
        audioEngine.seek(id, cue.time);
        setDeckState(id, (p) => ({ ...p, currentTime: cue.time! }));
      }
    },
    [setDeckState]
  );

  const handleHotCueClear = useCallback(
    (id: DeckId, cueId: number) => {
      setDeckState(id, (p) => ({
        ...p,
        hotCues: p.hotCues.map((c) => (c.id === cueId ? { ...c, time: null } : c)),
      }));
    },
    [setDeckState]
  );

  const handleLoopToggle = useCallback(
    (id: DeckId, beats: number) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      if (!d.isLoaded || !d.track) return;
      if (d.loop.active && d.loop.beats === beats) {
        audioEngine.setLoop(id, false, null, null);
        setDeckState(id, (p) => ({
          ...p,
          loop: { active: false, inPoint: null, outPoint: null, beats: null },
        }));
      } else {
        const cur = audioEngine.getCurrentTime(id);
        const beatDur = 60 / d.track.bpm;
        const len = beatDur * beats;
        const inPt = Math.max(0, Math.min(d.duration - 0.1, cur));
        const outPt = Math.min(d.duration - 0.02, inPt + len);
        audioEngine.setLoop(id, true, inPt, outPt);
        setDeckState(id, (p) => ({
          ...p,
          loop: { active: true, inPoint: inPt, outPoint: outPt, beats },
        }));
      }
    },
    [setDeckState]
  );

  const handleLoopIn = useCallback(
    (id: DeckId) => {
      const inPt = audioEngine.getCurrentTime(id);
      setDeckState(id, (p) => ({ ...p, loop: { ...p.loop, inPoint: inPt } }));
    },
    [setDeckState]
  );

  const handleLoopOut = useCallback(
    (id: DeckId) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      const outPt = audioEngine.getCurrentTime(id);
      const inPt = d.loop.inPoint ?? Math.max(0, outPt - 2);
      if (outPt > inPt + 0.05) {
        audioEngine.setLoop(id, true, inPt, outPt);
        setDeckState(id, (p) => ({
          ...p,
          loop: { active: true, inPoint: inPt, outPoint: outPt, beats: null },
        }));
      }
    },
    [setDeckState]
  );

  const handleLoopExit = useCallback(
    (id: DeckId) => {
      audioEngine.setLoop(id, false, null, null);
      setDeckState(id, (p) => ({
        ...p,
        loop: { active: false, inPoint: null, outPoint: null, beats: null },
      }));
    },
    [setDeckState]
  );

  const handleStemToggle = useCallback(
    (id: DeckId, stem: keyof StemState) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      const next: StemState = { ...d.stems, [stem]: d.stems[stem] >= 0.5 ? 0 : 1 };
      audioEngine.setStems(id, next);
      setDeckState(id, (p) => ({ ...p, stems: next }));
    },
    [setDeckState]
  );

  const handleStemSoloAll = useCallback(
    (id: DeckId) => {
      const allOn: StemState = { vocal: 1, instrument: 1, bass: 1, kick: 1, hihat: 1 };
      audioEngine.setStems(id, allOn);
      setDeckState(id, (p) => ({ ...p, stems: allOn }));
    },
    [setDeckState]
  );

  const handleFxUpdate = useCallback(
    (id: DeckId, patch: Partial<DeckFxState>) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      const next = { ...d.fx, ...patch };
      audioEngine.setFx(id, next);
      setDeckState(id, (p) => ({ ...p, fx: next }));
    },
    [setDeckState]
  );

  const handleScratchStart = useCallback(
    (id: DeckId) => {
      audioEngine.ensureContext();
      setDeckState(id, (p) => ({ ...p, isScratching: true }));
    },
    [setDeckState]
  );

  const handleScratchDelta = useCallback((id: DeckId, deltaSeconds: number, rateEstimate: number) => {
    audioEngine.scratchDelta(id, deltaSeconds, rateEstimate);
  }, []);

  const handleScratchEnd = useCallback(
    (id: DeckId) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      audioEngine.setPlaybackRate(id, 1 + d.pitchPercent / 100);
      setDeckState(id, (p) => ({
        ...p,
        isScratching: false,
        currentTime: audioEngine.getCurrentTime(id),
      }));
    },
    [setDeckState]
  );

  const handleDeckMixerChange = useCallback(
    (id: DeckId, patch: Partial<DeckState>) => {
      const d = id === 'A' ? deckARef.current : deckBRef.current;
      const next = { ...d, ...patch };
      if (patch.volume !== undefined) audioEngine.setChannelVolume(id, next.volume);
      if (patch.gain !== undefined) audioEngine.setGain(id, next.gain);
      if (
        patch.eqLow !== undefined ||
        patch.eqMid !== undefined ||
        patch.eqHigh !== undefined ||
        patch.killLow !== undefined ||
        patch.killMid !== undefined ||
        patch.killHigh !== undefined
      ) {
        audioEngine.setEq(id, next.eqLow, next.eqMid, next.eqHigh, next.killLow, next.killMid, next.killHigh);
      }
      if (patch.filter !== undefined) audioEngine.setFilter(id, next.filter);
      setDeckState(id, (p) => ({ ...p, ...patch }));
    },
    [setDeckState]
  );

  const handleMixerChange = useCallback((patch: Partial<MixerState>) => {
    const m = mixerRef.current;
    const next = { ...m, ...patch };
    if (patch.crossfader !== undefined || patch.crossfaderCurve !== undefined) {
      audioEngine.setCrossfader(next.crossfader, next.crossfaderCurve);
    }
    if (patch.masterVolume !== undefined) {
      audioEngine.setMasterVolume(next.masterVolume);
    }
    if (
      patch.masterEqLow !== undefined ||
      patch.masterEqMid !== undefined ||
      patch.masterEqHigh !== undefined
    ) {
      audioEngine.setMasterEq(next.masterEqLow, next.masterEqMid, next.masterEqHigh);
    }
    if (patch.limiterOn !== undefined) {
      audioEngine.setLimiter(next.limiterOn);
    }
    setMixer(next);
  }, []);

  const handleToggleRecord = useCallback(async () => {
    audioEngine.ensureContext();
    if (mixerRef.current.isRecording) {
      if (recTimerRef.current) {
        window.clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      const blob = await audioEngine.stopRecording();
      setMixer((m) => ({ ...m, isRecording: false, recordDuration: 0 }));
      if (blob && blob.size > 0) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `deckpulse-mix-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
    } else {
      const ok = audioEngine.startRecording();
      if (ok) {
        setMixer((m) => ({ ...m, isRecording: true, recordDuration: 0 }));
        recTimerRef.current = window.setInterval(() => {
          setMixer((m) => ({ ...m, recordDuration: m.recordDuration + 1 }));
        }, 1000);
      }
    }
  }, []);

  const handleScratchCut = useCallback((id: DeckId) => {
    const startXf = mixerRef.current.crossfader;
    const cutSide = id === 'A' ? 1 : -1;
    const openSide = id === 'A' ? -1 : 1;
    let step = 0;
    const iv = window.setInterval(() => {
      const val = step % 2 === 0 ? cutSide : openSide;
      audioEngine.setCrossfader(val);
      setMixer((m) => ({ ...m, crossfader: val }));
      step++;
      if (step >= 6) {
        window.clearInterval(iv);
        audioEngine.setCrossfader(startXf);
        setMixer((m) => ({ ...m, crossfader: startXf }));
      }
    }, 90);
  }, []);

  // Upload MP3/WAV/OGG/M4A/FLAC/AAC files into library (and optionally load immediately into a deck)
  const importAudioFiles = useCallback(
    async (files: FileList | File[], loadInto?: DeckId) => {
      const ctx = audioEngine.ensureContext();
      const fileArr = Array.from(files);
      let importedCount = 0;
      let lastTrack: Track | undefined;

      for (const file of fileArr) {
        if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(file.name)) {
          showNotice({ message: `Skipped "${file.name}" — unsupported file format.`, kind: 'error' });
          continue;
        }
        const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        try {
          const ab = await file.arrayBuffer();
          const decoded = await ctx.decodeAudioData(ab.slice(0));
          audioEngine.cacheTrackBuffer(id, decoded);
          await saveAudioBlob(id, file, 'track');

          const cleanName = file.name.replace(/\.[^/.]+$/, '');
          const parts = cleanName.split(/\s*[-–]\s*/);
          const artist = parts.length > 1 ? parts[0].trim() : 'Uploaded Track';
          const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName;
          const ext = file.name.split('.').pop()?.toUpperCase() || 'AUDIO';

          const newTrack: Track = {
            id,
            title,
            artist,
            remix: `${ext} Upload`,
            bpm: estimateBpmFromName(cleanName),
            musicalKey: DEFAULT_KEYS[Math.floor(Math.random() * DEFAULT_KEYS.length)],
            duration: decoded.duration,
            rating: 4,
            artwork: BUILTIN_TRACKS[Math.floor(Math.random() * 5)].artwork,
            source: 'uploaded',
            category: 'Local',
            genre: 'Imported',
            fileName: file.name,
            mimeType: file.type,
            hasCustomBuffer: true,
            addedAt: Date.now(),
          };

          setCustomTracks((prev) => [newTrack, ...prev]);
          lastTrack = newTrack;
          importedCount++;
          if (loadInto) {
            await loadTrackIntoDeck(loadInto, newTrack);
          }
        } catch {
          showNotice({
            message: `Could not decode "${file.name}". Try MP3 or WAV.`,
            kind: 'error',
          });
        }
      }

      if (importedCount > 0 && lastTrack) {
        if (!loadInto) {
          setActiveSection('local');
        }
        showNotice({
          message: loadInto
            ? `Loaded "${lastTrack.title}" into Deck ${loadInto}`
            : importedCount === 1
            ? `Uploaded "${lastTrack.title}" to Songs`
            : `Uploaded ${importedCount} songs to library`,
          kind: 'ok',
          track: loadInto ? undefined : lastTrack,
        });
      }
    },
    [loadTrackIntoDeck, showNotice]
  );

  const handleDeleteTrack = useCallback((trackId: string) => {
    if (trackId.startsWith('upload-')) {
      audioEngine.removeTrackBuffer(trackId);
      setCustomTracks((prev) => prev.filter((t) => t.id !== trackId));
      deleteAudioBlob(trackId, 'track');
    } else {
      setDeletedBuiltinIds((prev) => [...prev, trackId]);
    }
    setPlaylists((prev) =>
      prev.map((pl) => ({ ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }))
    );
  }, []);

  const handleRateTrack = useCallback((trackId: string, rating: number) => {
    setRatings((prev) => ({ ...prev, [trackId]: rating }));
  }, []);

  const handleCreatePlaylist = useCallback((name: string) => {
    const id = `pl-${Date.now()}`;
    setPlaylists((prev) => [...prev, { id, name, trackIds: [], createdAt: Date.now() }]);
    setActiveSection(`playlist:${id}`);
  }, []);

  const handleDeletePlaylist = useCallback(
    (playlistId: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      if (activeSection === `playlist:${playlistId}`) {
        setActiveSection('local');
      }
    },
    [activeSection]
  );

  const handleDropTrackToPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId && !pl.trackIds.includes(trackId)
          ? { ...pl, trackIds: [...pl.trackIds, trackId] }
          : pl
      )
    );
  }, []);

  const handleDropTrackIdOnDeck = useCallback(
    (deckId: DeckId, trackId: string) => {
      const found = allTracks.find((t) => t.id === trackId);
      if (found) loadTrackIntoDeck(deckId, found);
    },
    [allTracks, loadTrackIntoDeck]
  );

  const handleTriggerPad = useCallback((pad: SfxPad) => {
    audioEngine.ensureContext();
    if (pad.kind === 'builtin' && pad.builtinType) {
      sfxEngine.playBuiltin(pad.builtinType);
    } else if (pad.kind === 'custom' && pad.hasAudio) {
      sfxEngine.playCustom(pad.id);
    }
  }, []);

  const handleUploadCustomSfx = useCallback(async (padId: string, file: File) => {
    try {
      const ab = await file.arrayBuffer();
      await audioEngine.decodeSfxFile(padId, ab);
      await saveAudioBlob(padId, file, 'sfx');
      const shortName = file.name.replace(/\.[^/.]+$/, '').slice(0, 14);
      setSfxPads((prev) =>
        prev.map((p) => (p.id === padId ? { ...p, name: shortName, hasAudio: true } : p))
      );
    } catch {
      // ignore invalid file
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'q' || e.key === 'Q') handlePlayPause('A');
      else if (e.key === 'a' || e.key === 'A') handleCue('A');
      else if (e.key === 'p' || e.key === 'P') handlePlayPause('B');
      else if (e.key === ';') handleCue('B');
      else if (e.key === 'ArrowLeft') handleMixerChange({ crossfader: Math.max(-1, mixerRef.current.crossfader - 0.1) });
      else if (e.key === 'ArrowRight') handleMixerChange({ crossfader: Math.min(1, mixerRef.current.crossfader + 0.1) });
      else if (['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        const pad = sfxPads[parseInt(e.key, 10) - 1];
        if (pad) handleTriggerPad(pad);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlayPause, handleCue, handleMixerChange, handleTriggerPad, sfxPads]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#090b0e] text-[#e5e9ef] overflow-hidden">
      {/* Slim Hardware Top Toolbar */}
      <header className="h-[36px] shrink-0 bg-[#101318] border-b border-[#222833] px-3 flex items-center justify-between gap-4 select-none">
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <span className="font-display text-[17px] font-bold tracking-wider text-white leading-none">
            DeckPulse Pro
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-5 text-[11px] font-medium text-[#8d99ae]">
          <button
            type="button"
            onClick={() => handleMixerChange({ activeTab: 'mixer' })}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Mixer
          </button>
          <button
            type="button"
            onClick={() => handleMixerChange({ activeTab: 'video' })}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Video
          </button>
          <button
            type="button"
            onClick={() => handleMixerChange({ activeTab: 'scratch' })}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Scratch
          </button>
          <button
            type="button"
            onClick={() => handleMixerChange({ activeTab: 'master' })}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Master
          </button>
          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            className="flex items-center gap-1 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Keyboard size={12} />
            <span>Keys</span>
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={globalFileRef}
            type="file"
            accept=".mp3,.wav,.ogg,.m4a,.flac,.aac,audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                importAudioFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => globalFileRef.current?.click()}
            className="dj-btn px-2.5 py-1 rounded-[3px] flex items-center gap-1.5 text-[11px] font-semibold text-white whitespace-nowrap shrink-0"
          >
            <Upload size={12} className="text-[#2997ff]" />
            <span>Import Audio</span>
          </button>
        </div>
      </header>

      {/* 1. Top Stacked Dual Waveforms (Blue A + Red B) */}
      <TopWaveforms deckA={deckA} deckB={deckB} onSeek={handleSeek} />

      {/* 2. Dual Decks + Central Mixer */}
      <div className="flex-1 min-h-0 min-w-0 flex gap-1.5 p-1.5 overflow-x-auto overflow-y-hidden">
        <div className="flex-1 min-w-[430px] h-full">
          <DeckPanel
            deck={deckA}
            onPlayPause={handlePlayPause}
            onPauseOnly={handlePauseOnly}
            onCue={handleCue}
            onSync={handleSync}
            onSeek={handleSeek}
            onPitchChange={handlePitchChange}
            onPitchRangeCycle={handlePitchRangeCycle}
            onKeyLockToggle={handleKeyLockToggle}
            onReverseToggle={handleReverseToggle}
            onHotCueTrigger={handleHotCueTrigger}
            onHotCueClear={handleHotCueClear}
            onLoopToggle={handleLoopToggle}
            onLoopIn={handleLoopIn}
            onLoopOut={handleLoopOut}
            onLoopExit={handleLoopExit}
            onStemToggle={handleStemToggle}
            onStemSoloAll={handleStemSoloAll}
            onFxUpdate={handleFxUpdate}
            onScratchStart={handleScratchStart}
            onScratchDelta={handleScratchDelta}
            onScratchEnd={handleScratchEnd}
            onPitchBend={handlePitchBend}
            onDropTrackId={handleDropTrackIdOnDeck}
            onDropAudioFile={(id, file) => importAudioFiles([file], id)}
          />
        </div>

        <CentralMixer
          deckA={deckA}
          deckB={deckB}
          mixer={mixer}
          onDeckMixerChange={handleDeckMixerChange}
          onMixerChange={handleMixerChange}
          onToggleRecord={handleToggleRecord}
          onScratchCut={handleScratchCut}
        />

        <div className="flex-1 min-w-[430px] h-full">
          <DeckPanel
            deck={deckB}
            onPlayPause={handlePlayPause}
            onPauseOnly={handlePauseOnly}
            onCue={handleCue}
            onSync={handleSync}
            onSeek={handleSeek}
            onPitchChange={handlePitchChange}
            onPitchRangeCycle={handlePitchRangeCycle}
            onKeyLockToggle={handleKeyLockToggle}
            onReverseToggle={handleReverseToggle}
            onHotCueTrigger={handleHotCueTrigger}
            onHotCueClear={handleHotCueClear}
            onLoopToggle={handleLoopToggle}
            onLoopIn={handleLoopIn}
            onLoopOut={handleLoopOut}
            onLoopExit={handleLoopExit}
            onStemToggle={handleStemToggle}
            onStemSoloAll={handleStemSoloAll}
            onFxUpdate={handleFxUpdate}
            onScratchStart={handleScratchStart}
            onScratchDelta={handleScratchDelta}
            onScratchEnd={handleScratchEnd}
            onPitchBend={handlePitchBend}
            onDropTrackId={handleDropTrackIdOnDeck}
            onDropAudioFile={(id, file) => importAudioFiles([file], id)}
          />
        </div>
      </div>

      {/* Horizontal Resize Splitter */}
      <div
        role="separator"
        aria-orientation="horizontal"
        onPointerDown={(e) => {
          splitDragRef.current = { type: 'h', startPos: e.clientY, startSize: libraryHeight };
        }}
        className="h-[5px] shrink-0 bg-[#0d1014] hover:bg-[#2997ff]/50 cursor-row-resize flex items-center justify-center transition-colors"
        title="Drag to resize library panel"
      >
        <div className="w-10 h-[2px] rounded-full bg-[#2e3645]" />
      </div>

      {/* 3. Bottom Browser + Music Library + FX Sampler */}
      <div
        style={{ height: libraryHeight }}
        className="shrink-0 flex items-stretch gap-0 px-1.5 pb-1.5 min-w-0 overflow-hidden"
      >
        {/* Left Music Browser */}
        <div style={{ width: sidebarWidth }} className="shrink-0 h-full min-w-0">
          <BrowserSidebar
            activeSection={activeSection}
            playlists={playlists}
            trackCounts={trackCounts}
            onSelect={setActiveSection}
            onCreatePlaylist={handleCreatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onDropTrackToPlaylist={handleDropTrackToPlaylist}
          />
        </div>

        {/* Vertical Left Splitter */}
        <div
          role="separator"
          aria-orientation="vertical"
          onPointerDown={(e) => {
            splitDragRef.current = { type: 'left', startPos: e.clientX, startSize: sidebarWidth };
          }}
          className="w-[6px] shrink-0 cursor-col-resize hover:bg-[#2997ff]/40 transition-colors rounded"
        />

        {/* Center Music Library */}
        <div className="flex-1 min-w-0 h-full">
          <MusicLibrary
            sectionTitle={sectionTitle}
            tracks={filteredTracks}
            searchQuery={searchQuery}
            deckATrackId={deckA.track?.id ?? null}
            deckBTrackId={deckB.track?.id ?? null}
            onSearchChange={setSearchQuery}
            onLoadDeck={loadTrackIntoDeck}
            onUploadFiles={(files) => importAudioFiles(files)}
            onDeleteTrack={handleDeleteTrack}
            onRateTrack={handleRateTrack}
          />
        </div>

        {/* Vertical Right Splitter */}
        <div
          role="separator"
          aria-orientation="vertical"
          onPointerDown={(e) => {
            splitDragRef.current = { type: 'right', startPos: e.clientX, startSize: samplerWidth };
          }}
          className="w-[6px] shrink-0 cursor-col-resize hover:bg-[#ef4444]/40 transition-colors rounded"
        />

        {/* Right Audio FX Sampler */}
        <div style={{ width: samplerWidth }} className="shrink-0 h-full min-w-0">
          <FxSamplerPanel
            pads={sfxPads}
            volume={sfxVolume}
            onVolumeChange={(v) => {
              setSfxVolume(v);
              sfxEngine.setVolume(v);
            }}
            onTriggerPad={handleTriggerPad}
            onUploadCustomSfx={handleUploadCustomSfx}
            onStopAll={() => sfxEngine.stopAll()}
          />
        </div>
      </div>

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[2px]"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            className="dj-panel rounded-md w-[360px] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#252c38] pb-2 mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FolderOpen size={15} className="text-[#2997ff]" />
                <span>Keyboard Shortcuts</span>
              </div>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="text-[#8a97ab] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-1.5 text-[12px]">
              {[
                ['Q / A', 'Deck A Play / Cue'],
                ['P / ;', 'Deck B Play / Cue'],
                ['← / →', 'Crossfader Nudge'],
                ['1 – 6', 'Trigger SFX Sampler Pads'],
                ['Double-click knob/fader', 'Reset to default value'],
                ['Drag platter', 'Vinyl scratch playback'],
                ['Drag outer wheel rim', 'Temporary pitch bend'],
                ['Right-click hot cue', 'Clear stored cue point'],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between py-1 border-b border-[#1c222c]">
                  <span className="font-mono text-[11px] text-[#7cc4ff]">{key}</span>
                  <span className="text-[#cbd5e1]">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Upload notification toast */}
      {uploadNotice && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-md border shadow-2xl flex items-center gap-3 text-[11.5px] ${
            uploadNotice.kind === 'error'
              ? 'bg-[#2a1215] border-[#ef4444]/70 text-[#fecaca]'
              : 'bg-[#121c2a] border-[#2997ff]/70 text-[#e0f2fe]'
          }`}
        >
          <span className="truncate max-w-[300px]">{uploadNotice.message}</span>
          {uploadNotice.track && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  loadTrackIntoDeck('A', uploadNotice.track!);
                  setUploadNotice(null);
                }}
                className="px-2 py-0.5 rounded-[2px] bg-[#2997ff] text-black font-mono text-[10px] font-bold hover:brightness-110"
              >
                Load A
              </button>
              <button
                type="button"
                onClick={() => {
                  loadTrackIntoDeck('B', uploadNotice.track!);
                  setUploadNotice(null);
                }}
                className="px-2 py-0.5 rounded-[2px] bg-[#ef4444] text-white font-mono text-[10px] font-bold hover:brightness-110"
              >
                Load B
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setUploadNotice(null)}
            className="text-current opacity-70 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
