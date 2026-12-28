import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Lock,
  Disc3,
  Upload,
} from 'lucide-react';
import type { DeckFxState, DeckId, DeckState, StemState } from '../types/dj';
import { JogWheel } from './JogWheel';
import { VerticalFader } from './VerticalFader';
import { RotaryKnob } from './RotaryKnob';

interface DeckPanelProps {
  deck: DeckState;
  onPlayPause: (id: DeckId) => void;
  onPauseOnly: (id: DeckId) => void;
  onCue: (id: DeckId) => void;
  onSync: (id: DeckId) => void;
  onSeek: (id: DeckId, timeSec: number) => void;
  onPitchChange: (id: DeckId, percent: number) => void;
  onPitchRangeCycle: (id: DeckId) => void;
  onKeyLockToggle: (id: DeckId) => void;
  onReverseToggle: (id: DeckId) => void;
  onHotCueTrigger: (id: DeckId, cueId: number) => void;
  onHotCueClear: (id: DeckId, cueId: number) => void;
  onLoopToggle: (id: DeckId, beats: number) => void;
  onLoopIn: (id: DeckId) => void;
  onLoopOut: (id: DeckId) => void;
  onLoopExit: (id: DeckId) => void;
  onStemToggle: (id: DeckId, stem: keyof StemState) => void;
  onStemSoloAll: (id: DeckId) => void;
  onFxUpdate: (id: DeckId, patch: Partial<DeckFxState>) => void;
  onScratchStart: (id: DeckId) => void;
  onScratchDelta: (id: DeckId, deltaSeconds: number, rateEstimate: number) => void;
  onScratchEnd: (id: DeckId) => void;
  onPitchBend: (id: DeckId, deltaPercent: number) => void;
  onDropTrackId: (id: DeckId, trackId: string) => void;
  onDropAudioFile: (id: DeckId, file: File) => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

const LOOP_SIZES = [0.25, 0.5, 1, 2, 4, 8];

export const DeckPanel: React.FC<DeckPanelProps> = ({
  deck,
  onPlayPause,
  onPauseOnly,
  onCue,
  onSync,
  onSeek,
  onPitchChange,
  onPitchRangeCycle,
  onKeyLockToggle,
  onReverseToggle,
  onHotCueTrigger,
  onHotCueClear,
  onLoopToggle,
  onLoopIn,
  onLoopOut,
  onLoopExit,
  onStemToggle,
  onStemSoloAll,
  onFxUpdate,
  onScratchStart,
  onScratchDelta,
  onScratchEnd,
  onPitchBend,
  onDropTrackId,
  onDropAudioFile,
}) => {
  const isBlue = deck.id === 'A';
  const accentHex = isBlue ? '#2997ff' : '#ef4444';
  const accentText = isBlue ? 'text-[#53aeff]' : 'text-[#f87171]';
  const activeBtnClass = isBlue ? 'dj-btn-blue-active' : 'dj-btn-red-active';
  const overviewCanvasRef = useRef<HTMLCanvasElement>(null);
  const deckFileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [artFailed, setArtFailed] = useState(false);

  useEffect(() => {
    setArtFailed(false);
  }, [deck.track?.artwork]);

  // Draw full-track overview waveform strip
  useEffect(() => {
    const canvas = overviewCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(100, Math.floor(rect.width));
    const h = Math.max(20, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = isBlue ? '#07111d' : '#19080a';
    ctx.fillRect(0, 0, w, h);

    const peaks = deck.peaks;
    const dur = Math.max(0.01, deck.duration);
    const playX = (deck.currentTime / dur) * w;

    if (peaks.length > 0 && deck.isLoaded) {
      const midY = h / 2;
      for (let x = 0; x < w; x += 2) {
        const idx = Math.min(peaks.length - 1, Math.floor((x / w) * peaks.length));
        const amp = peaks[idx];
        const barH = Math.max(1, amp * (h * 0.44));
        const isPast = x < playX;
        if (isBlue) {
          ctx.fillStyle = isPast ? 'rgba(41,151,255,0.42)' : '#2997ff';
        } else {
          ctx.fillStyle = isPast ? 'rgba(239,68,68,0.42)' : '#ef4444';
        }
        ctx.fillRect(x, midY - barH, 1.5, barH * 2);
      }
    }

    // Loop highlight
    if (deck.loop.active && deck.loop.inPoint !== null && deck.loop.outPoint !== null) {
      const lx1 = (deck.loop.inPoint / dur) * w;
      const lx2 = (deck.loop.outPoint / dur) * w;
      ctx.fillStyle = 'rgba(245,158,11,0.22)';
      ctx.fillRect(lx1, 0, Math.max(2, lx2 - lx1), h);
    }

    // Cue pins
    deck.hotCues.forEach((cue) => {
      if (cue.time === null) return;
      const cx = (cue.time / dur) * w;
      ctx.fillStyle = cue.color;
      ctx.fillRect(cx - 1, 0, 2, h);
    });

    // Playhead line
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.max(0, playX - 1), 0, 2, h);
    ctx.restore();
  }, [deck.peaks, deck.currentTime, deck.duration, deck.isLoaded, deck.loop, deck.hotCues, isBlue]);

  const handleOverviewSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!deck.isLoaded) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(deck.id, pct * deck.duration);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const trackId = e.dataTransfer.getData('text/deckpulse-track-id');
    if (trackId) {
      onDropTrackId(deck.id, trackId);
      return;
    }
    const file = e.dataTransfer.files?.[0];
    if (
      file &&
      (file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(file.name))
    ) {
      onDropAudioFile(deck.id, file);
    }
  };

  const liveBpm = deck.track ? deck.track.bpm * (1 + deck.pitchPercent / 100) : 0;
  const remaining = Math.max(0, deck.duration - deck.currentTime);

  const stemItems: Array<{ key: keyof StemState; label: string }> = [
    { key: 'vocal', label: 'Vocal' },
    { key: 'instrument', label: 'Instr' },
    { key: 'bass', label: 'Bass' },
    { key: 'kick', label: 'Kick' },
    { key: 'hihat', label: 'HiHat' },
  ];

  const anyStemMuted = stemItems.some((s) => deck.stems[s.key] < 0.5);

  return (
    <section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`dj-panel relative rounded-md flex flex-col justify-between p-2 gap-1.5 min-w-0 h-full overflow-hidden transition-colors ${
        dragOver ? (isBlue ? 'border-[#2997ff] bg-[#0f1d2e]' : 'border-[#ef4444] bg-[#2a1014]') : ''
      }`}
    >
      {/* Drag-and-drop overlay */}
      {dragOver && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-[1px]">
          <div
            className="flex items-center gap-2 px-4 py-2 rounded border text-xs font-semibold text-white"
            style={{ borderColor: accentHex, backgroundColor: isBlue ? '#0d223b' : '#331116' }}
          >
            <Upload size={14} />
            <span>Drop to Load into Deck {deck.id}</span>
          </div>
        </div>
      )}

      {/* Deck Header: Artwork, Title/Artist, BPM, Key, Elapsed/Remaining */}
      <div className="dj-recess rounded px-2 py-1.5 flex items-center gap-2 min-w-0">
        <div
          className="w-[42px] h-[42px] rounded-[3px] overflow-hidden shrink-0 border flex items-center justify-center bg-[#151a22]"
          style={{ borderColor: isBlue ? '#1f4e82' : '#712128' }}
        >
          {deck.track?.artwork && !artFailed ? (
            <img
              src={deck.track.artwork}
              alt={deck.track.title}
              referrerPolicy="no-referrer"
              onError={() => setArtFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <Disc3 size={20} style={{ color: accentHex }} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className={`font-display text-sm font-bold tracking-wide shrink-0 ${accentText}`}>
              {deck.id}
            </span>
            <h2 className="text-[13px] font-semibold text-white truncate leading-tight">
              {deck.isLoading ? 'Decoding audio...' : deck.track ? deck.track.title : 'Empty Deck'}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 text-[10.5px] text-[#8d99ad] truncate leading-tight mt-0.5">
            <span className="truncate">{deck.track?.artist || 'Drag a track or click load'}</span>
            {deck.track?.remix && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate text-[#69758a]">{deck.track.remix}</span>
              </>
            )}
          </div>
        </div>

        {/* Right telemetry: Key + BPM + Time */}
        <div className="flex items-center gap-2.5 shrink-0 border-l border-[#232a35] pl-2.5">
          <div className="flex flex-col items-end">
            <span className="text-[9px] text-[#788497] leading-none">KEY</span>
            <span className="font-mono text-[12px] font-bold text-[#e2e8f0] tabular-nums leading-tight mt-0.5">
              {deck.track?.musicalKey || '--'}
            </span>
          </div>
          <div className="flex flex-col items-end min-w-[54px]">
            <span className="text-[9px] text-[#788497] leading-none">BPM</span>
            <span
              className="font-mono text-[16px] font-bold tabular-nums leading-none mt-0.5"
              style={{ color: accentHex }}
            >
              {deck.track ? liveBpm.toFixed(1) : '000.0'}
            </span>
          </div>
          <div className="flex flex-col items-end min-w-[56px]">
            <span className="font-mono text-[11px] font-semibold text-white tabular-nums leading-tight">
              {formatTime(deck.currentTime)}
            </span>
            <span className="font-mono text-[9.5px] text-[#8c98ac] tabular-nums leading-tight">
              -{formatTime(remaining)}
            </span>
          </div>
          <input
            ref={deckFileRef}
            type="file"
            accept=".mp3,.wav,.ogg,.m4a,.flac,.aac,audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onDropAudioFile(deck.id, file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => deckFileRef.current?.click()}
            className="dj-btn w-7 h-7 rounded-[3px] flex items-center justify-center shrink-0 hover:text-white"
            title={`Upload song file directly into Deck ${deck.id}`}
          >
            <Upload size={12} style={{ color: accentHex }} />
          </button>
        </div>
      </div>

      {/* Overview mini waveform */}
      <div className="relative h-[30px] rounded-[3px] overflow-hidden border border-[#232933] cursor-pointer">
        <canvas
          ref={overviewCanvasRef}
          onClick={handleOverviewSeek}
          className="w-full h-full block"
        />
      </div>

      {/* Center Section: Jog Wheel + Pitch Fader + Side FX Controls */}
      <div className="flex items-center justify-between gap-2 flex-1 min-h-0 px-0.5">
        {/* Left side (Deck A) or Right side (Deck B)FX Rack */}
        <div
          className={`flex flex-col justify-between gap-1 w-[132px] shrink-0 h-full py-0.5 ${
            isBlue ? 'order-1' : 'order-3'
          }`}
        >
          {/* FX Rack: Flanger, Reverb, Wahwah */}
          <div className="dj-recess rounded p-1.5 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-[9.5px] font-semibold text-[#94a0b2] tracking-wide">
                Deck FX
              </span>
              <span className="text-[8.5px] text-[#616d80]">Wet/Depth</span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <div className="flex flex-col items-center gap-0.5">
                <RotaryKnob
                  label="Flang"
                  value={deck.fx.flangerDepth}
                  min={0}
                  max={1}
                  defaultValue={0.55}
                  size={30}
                  accent={isBlue ? 'blue' : 'red'}
                  onChange={(v) => onFxUpdate(deck.id, { flangerDepth: v })}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                />
                <button
                  type="button"
                  onClick={() => onFxUpdate(deck.id, { flangerOn: !deck.fx.flangerOn })}
                  className={`w-9 py-0.5 rounded-[2px] text-[8.5px] font-bold ${
                    deck.fx.flangerOn ? activeBtnClass : 'dj-btn text-[#8d99ad]'
                  }`}
                >
                  {deck.fx.flangerOn ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <RotaryKnob
                  label="Reverb"
                  value={deck.fx.reverbWet}
                  min={0}
                  max={1}
                  defaultValue={0.45}
                  size={30}
                  accent={isBlue ? 'blue' : 'red'}
                  onChange={(v) => onFxUpdate(deck.id, { reverbWet: v })}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                />
                <button
                  type="button"
                  onClick={() => onFxUpdate(deck.id, { reverbOn: !deck.fx.reverbOn })}
                  className={`w-9 py-0.5 rounded-[2px] text-[8.5px] font-bold ${
                    deck.fx.reverbOn ? activeBtnClass : 'dj-btn text-[#8d99ad]'
                  }`}
                >
                  {deck.fx.reverbOn ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <RotaryKnob
                  label="Wah"
                  value={deck.fx.wahDepth}
                  min={0}
                  max={1}
                  defaultValue={0.5}
                  size={30}
                  accent={isBlue ? 'blue' : 'red'}
                  onChange={(v) => onFxUpdate(deck.id, { wahDepth: v })}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                />
                <button
                  type="button"
                  onClick={() => onFxUpdate(deck.id, { wahOn: !deck.fx.wahOn })}
                  className={`w-9 py-0.5 rounded-[2px] text-[8.5px] font-bold ${
                    deck.fx.wahOn ? activeBtnClass : 'dj-btn text-[#8d99ad]'
                  }`}
                >
                  {deck.fx.wahOn ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>

          {/* Stems Controls: Vocal, Instrument, Bass, Kick, HiHat */}
          <div className="dj-recess rounded p-1.5 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-[9.5px] font-semibold text-[#94a0b2] tracking-wide">
                Stems
              </span>
              <button
                type="button"
                onClick={() => onStemSoloAll(deck.id)}
                className="text-[8.5px] text-[#7c899e] hover:text-white underline-offset-2 hover:underline"
              >
                {anyStemMuted ? 'All On' : 'Reset'}
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {stemItems.map((item) => {
                const active = deck.stems[item.key] >= 0.5;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onStemToggle(deck.id, item.key)}
                    title={`Toggle ${item.label} stem`}
                    className={`py-1.5 rounded-[2px] text-[8.5px] font-semibold leading-none whitespace-nowrap ${
                      active
                        ? activeBtnClass
                        : 'bg-[#12161c] border border-[#252c38] text-[#5e697d]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center Jog Wheel */}
        <div className="order-2 flex items-center justify-center flex-1 min-w-0">
          <JogWheel
            deck={deck}
            onScratchStart={onScratchStart}
            onScratchDelta={onScratchDelta}
            onScratchEnd={onScratchEnd}
            onPitchBend={onPitchBend}
          />
        </div>

        {/* Pitch Fader column */}
        <div
          className={`flex flex-col items-center justify-between gap-1 shrink-0 py-0.5 ${
            isBlue ? 'order-3' : 'order-1'
          }`}
        >
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onPitchRangeCycle(deck.id)}
              className="dj-btn px-1.5 py-0.5 rounded-[2px] font-mono text-[8.5px] text-[#b4bfd1] hover:text-white whitespace-nowrap"
              title="Cycle Pitch Range"
            >
              ±{deck.pitchRange}%
            </button>
            <button
              type="button"
              onClick={() => onPitchChange(deck.id, 0)}
              className="dj-btn px-1 py-0.5 rounded-[2px] text-[8.5px] text-[#94a0b2] hover:text-white"
              title="Reset Pitch to 0%"
            >
              0
            </button>
          </div>

          <VerticalFader
            value={deck.pitchPercent}
            min={-deck.pitchRange}
            max={deck.pitchRange}
            defaultValue={0}
            inverted
            height={112}
            accent={isBlue ? 'blue' : 'red'}
            onChange={(val) => onPitchChange(deck.id, val)}
            readout={`${deck.pitchPercent >= 0 ? '+' : ''}${deck.pitchPercent.toFixed(1)}%`}
          />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPitchBend(deck.id, -0.5)}
              className="dj-btn w-6 py-0.5 rounded-[2px] font-mono text-[10px] text-[#b6c2d4] hover:text-white"
              title="Nudge Slower"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => onPitchBend(deck.id, 0.5)}
              className="dj-btn w-6 py-0.5 rounded-[2px] font-mono text-[10px] text-[#b6c2d4] hover:text-white"
              title="Nudge Faster"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Hot Cues + Auto Loop Bank */}
      <div className="grid grid-cols-2 gap-1.5">
        {/* Hot Cues 1-8 */}
        <div className="dj-recess rounded p-1">
          <div className="flex items-center justify-between mb-1 px-0.5">
            <span className="text-[9px] font-semibold text-[#8d99ad]">Hot Cues</span>
            <span className="text-[8px] text-[#5e6a7e]">Right-click clear</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {deck.hotCues.map((cue) => {
              const isSet = cue.time !== null;
              return (
                <button
                  key={cue.id}
                  type="button"
                  onClick={() => onHotCueTrigger(deck.id, cue.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onHotCueClear(deck.id, cue.id);
                  }}
                  title={
                    isSet
                      ? `Jump to Cue ${cue.id} (${formatTime(cue.time!)}) · Right-click to clear`
                      : `Set Cue ${cue.id}`
                  }
                  className="py-1 rounded-[2px] text-[9.5px] font-mono font-bold border transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: isSet ? cue.color : '#171c24',
                    borderColor: isSet ? cue.color : '#28303d',
                    color: isSet ? '#090b0e' : '#7b879a',
                  }}
                >
                  {cue.id}
                </button>
              );
            })}
          </div>
        </div>

        {/* Loop Controls */}
        <div className="dj-recess rounded p-1">
          <div className="flex items-center justify-between mb-1 px-0.5">
            <span className="text-[9px] font-semibold text-[#8d99ad]">Auto Loop</span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onLoopIn(deck.id)}
                className="px-1 py-px rounded-[2px] bg-[#1a2029] border border-[#2d3544] text-[8px] font-mono text-[#cbd5e1] hover:text-white"
              >
                IN
              </button>
              <button
                type="button"
                onClick={() => onLoopOut(deck.id)}
                className="px-1 py-px rounded-[2px] bg-[#1a2029] border border-[#2d3544] text-[8px] font-mono text-[#cbd5e1] hover:text-white"
              >
                OUT
              </button>
              <button
                type="button"
                onClick={() => onLoopExit(deck.id)}
                className={`px-1 py-px rounded-[2px] text-[8px] font-mono border ${
                  deck.loop.active
                    ? 'bg-[#d97706] border-[#fbbf24] text-black font-bold'
                    : 'bg-[#1a2029] border-[#2d3544] text-[#8491a6]'
                }`}
              >
                EXIT
              </button>
            </div>
          </div>
          <div className="grid grid-cols-6 gap-1">
            {LOOP_SIZES.map((beats) => {
              const label = beats === 0.25 ? '¼' : beats === 0.5 ? '½' : String(beats);
              const isAct = deck.loop.active && deck.loop.beats === beats;
              return (
                <button
                  key={beats}
                  type="button"
                  onClick={() => onLoopToggle(deck.id, beats)}
                  className={`py-1 rounded-[2px] font-mono text-[9.5px] font-semibold whitespace-nowrap ${
                    isAct ? 'dj-btn-amber-active' : 'dj-btn text-[#b0bccf]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Transport Row: Play, Pause, Cue, Sync, Keylock, Reverse */}
      <div className="flex items-center gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => onPlayPause(deck.id)}
          disabled={!deck.isLoaded}
          className={`flex-1 h-[34px] rounded-[3px] flex items-center justify-center gap-1.5 text-[11px] font-bold tracking-wide disabled:opacity-40 whitespace-nowrap ${
            deck.isPlaying ? 'dj-btn-emerald-active' : 'dj-btn text-white hover:border-[#4ade80]/60'
          }`}
          title={`Play Deck ${deck.id}`}
        >
          <Play size={13} fill={deck.isPlaying ? 'currentColor' : 'none'} />
          <span>PLAY</span>
        </button>

        <button
          type="button"
          onClick={() => onPauseOnly(deck.id)}
          disabled={!deck.isLoaded}
          className="h-[34px] px-2.5 rounded-[3px] dj-btn flex items-center justify-center gap-1 text-[10.5px] font-semibold text-[#cbd5e1] disabled:opacity-40 whitespace-nowrap"
          title={`Pause Deck ${deck.id}`}
        >
          <Pause size={12} />
          <span>PAUSE</span>
        </button>

        <button
          type="button"
          onClick={() => onCue(deck.id)}
          disabled={!deck.isLoaded}
          className="h-[34px] px-3 rounded-[3px] dj-btn text-[11px] font-bold tracking-wide text-[#fbbf24] hover:border-[#fbbf24]/70 disabled:opacity-40 whitespace-nowrap"
          title="Jump to Cue / Set Cue"
        >
          CUE
        </button>

        <button
          type="button"
          onClick={() => onSync(deck.id)}
          disabled={!deck.isLoaded}
          className={`h-[34px] px-3 rounded-[3px] text-[11px] font-bold tracking-wide disabled:opacity-40 whitespace-nowrap ${
            deck.syncActive ? activeBtnClass : 'dj-btn text-[#cbd5e1]'
          }`}
          title="Sync BPM to opposite deck"
        >
          SYNC
        </button>

        <button
          type="button"
          onClick={() => onKeyLockToggle(deck.id)}
          className={`h-[34px] px-2 rounded-[3px] flex items-center justify-center ${
            deck.keyLock ? activeBtnClass : 'dj-btn text-[#8f9bb0]'
          }`}
          title="Key Lock (Master Tempo)"
        >
          <Lock size={12} />
        </button>

        <button
          type="button"
          onClick={() => onReverseToggle(deck.id)}
          className={`h-[34px] px-2 rounded-[3px] flex items-center justify-center ${
            deck.reverse ? 'dj-btn-amber-active' : 'dj-btn text-[#8f9bb0]'
          }`}
          title="Reverse Play"
        >
          <RotateCcw size={12} />
        </button>
      </div>
    </section>
  );
};
