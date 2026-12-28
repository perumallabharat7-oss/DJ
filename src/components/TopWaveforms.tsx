import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus, Crosshair } from 'lucide-react';
import type { DeckId, DeckState } from '../types/dj';
import { audioEngine } from '../audio/audioEngine';

interface TopWaveformsProps {
  deckA: DeckState;
  deckB: DeckState;
  onSeek: (deck: DeckId, timeSec: number) => void;
}

export const TopWaveforms: React.FC<TopWaveformsProps> = ({ deckA, deckB, onSeek }) => {
  const [zoom, setZoom] = useState(1.6); // seconds per half-screen scaled
  const canvasARef = useRef<HTMLCanvasElement>(null);
  const canvasBRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ deck: DeckId; startX: number; startTime: number } | null>(null);

  useEffect(() => {
    let raf = 0;

    const renderDeck = (canvas: HTMLCanvasElement | null, deck: DeckState, isBlue: boolean) => {
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(100, Math.floor(rect.width));
      const h = Math.max(24, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = isBlue ? '#07111d' : '#1a090b';
      ctx.fillRect(0, 0, w, h);

      // Center baseline
      const midY = h / 2;
      ctx.strokeStyle = isBlue ? 'rgba(41,151,255,0.2)' : 'rgba(239,68,68,0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();

      const liveTime = deck.isLoaded ? audioEngine.getCurrentTime(deck.id) : 0;
      const visibleSeconds = 12 / zoom;
      const pxPerSec = w / visibleSeconds;
      const startTime = liveTime - visibleSeconds * 0.5;
      const endTime = liveTime + visibleSeconds * 0.5;
      const dur = Math.max(0.01, deck.duration);
      const peaks = deck.peaks;

      // Loop region highlight
      if (deck.loop.active && deck.loop.inPoint !== null && deck.loop.outPoint !== null) {
        const lx1 = (deck.loop.inPoint - startTime) * pxPerSec;
        const lx2 = (deck.loop.outPoint - startTime) * pxPerSec;
        ctx.fillStyle = isBlue ? 'rgba(41, 151, 255, 0.16)' : 'rgba(239, 68, 68, 0.18)';
        ctx.fillRect(lx1, 0, lx2 - lx1, h);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx1, 0);
        ctx.lineTo(lx1, h);
        ctx.moveTo(lx2, 0);
        ctx.lineTo(lx2, h);
        ctx.stroke();
      }

      // Beat markers & phrase grid
      const bpm = deck.track?.bpm || 124;
      const beatDur = 60 / bpm;
      const firstBeatIndex = Math.floor((startTime - deck.beatOffset) / beatDur);
      const lastBeatIndex = Math.ceil((endTime - deck.beatOffset) / beatDur);
      for (let b = firstBeatIndex; b <= lastBeatIndex; b++) {
        if (b < 0) continue;
        const bt = deck.beatOffset + b * beatDur;
        if (bt > dur) break;
        const bx = (bt - startTime) * pxPerSec;
        const isBar = b % 4 === 0;
        const isPhrase = b % 16 === 0;

        ctx.strokeStyle = isPhrase
          ? 'rgba(255,255,255,0.45)'
          : isBar
          ? 'rgba(255,255,255,0.22)'
          : 'rgba(255,255,255,0.08)';
        ctx.lineWidth = isPhrase ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx, h);
        ctx.stroke();

        if (isBar) {
          ctx.fillStyle = 'rgba(220,230,245,0.45)';
          ctx.font = '600 9px "JetBrains Mono", monospace';
          ctx.fillText(`${Math.floor(b / 4) + 1}`, bx + 3, 10);
        }
      }

      // Waveform bars
      if (peaks.length > 0 && deck.isLoaded) {
        const barStep = 3;
        const maxBarH = h * 0.43;
        for (let x = 0; x < w; x += barStep) {
          const t = startTime + x / pxPerSec;
          if (t < 0 || t > dur) continue;
          const idx = Math.min(peaks.length - 1, Math.max(0, Math.floor((t / dur) * peaks.length)));
          const amp = peaks[idx];
          const barH = Math.max(1.5, amp * maxBarH);
          const isPast = t < liveTime;

          if (isBlue) {
            ctx.fillStyle = isPast
              ? 'rgba(41, 151, 255, 0.48)'
              : amp > 0.72
              ? '#7dd3fc'
              : '#1e90ff';
          } else {
            ctx.fillStyle = isPast
              ? 'rgba(239, 68, 68, 0.48)'
              : amp > 0.72
              ? '#fda4af'
              : '#ef4444';
          }
          ctx.fillRect(x, midY - barH, barStep - 1, barH * 2);
        }
      }

      // Hot Cue Markers
      deck.hotCues.forEach((cue) => {
        if (cue.time === null) return;
        const cx = (cue.time - startTime) * pxPerSec;
        if (cx < -10 || cx > w + 10) return;
        ctx.strokeStyle = cue.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.stroke();

        ctx.fillStyle = cue.color;
        ctx.fillRect(cx, 0, 14, 12);
        ctx.fillStyle = '#090b0f';
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.fillText(String(cue.id), cx + 4, 9);
      });

      // Fixed Center Playhead
      const playheadX = w * 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, h);
      ctx.stroke();

      // Playhead notch triangle
      ctx.fillStyle = isBlue ? '#2997ff' : '#ef4444';
      ctx.beginPath();
      ctx.moveTo(playheadX - 5, 0);
      ctx.lineTo(playheadX + 5, 0);
      ctx.lineTo(playheadX, 6);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const tick = () => {
      renderDeck(canvasARef.current, deckA, true);
      renderDeck(canvasBRef.current, deckB, false);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [deckA, deckB, zoom]);

  const handlePointerDown = (deck: DeckId) => (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      deck,
      startX: e.clientX,
      startTime: audioEngine.getCurrentTime(deck),
    };
  };

  const handlePointerMove = (deck: DeckId) => (e: React.PointerEvent) => {
    if (!dragRef.current || dragRef.current.deck !== deck) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const visibleSeconds = 12 / zoom;
    const pxPerSec = rect.width / visibleSeconds;
    const dx = e.clientX - dragRef.current.startX;
    const target = dragRef.current.startTime - dx / pxPerSec;
    onSeek(deck, target);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const calcPhase = (deck: DeckState) => {
    if (!deck.track || deck.track.bpm <= 0) return 0.5;
    const raw = (((deck.currentTime - deck.beatOffset) * (deck.track.bpm * (1 + deck.pitchPercent / 100))) / 60) % 1;
    if (!Number.isFinite(raw)) return 0.5;
    return raw < 0 ? raw + 1 : raw;
  };
  const phaseA = calcPhase(deckA);
  const phaseB = calcPhase(deckB);

  return (
    <div
      ref={containerRef}
      className="relative w-full bg-[#090b0f] border-b border-[#252b35] select-none shrink-0"
    >
      {/* Left Deck labels + Zoom controls */}
      <div className="flex items-stretch">
        <div className="w-[74px] shrink-0 bg-[#101319] border-r border-[#232933] flex flex-col justify-between py-1 px-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#2997ff]">
            <span>DECK A</span>
          </div>
          <div className="flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.3).toFixed(1)))}
              className="dj-btn rounded p-0.5 text-[#a7b3c6] hover:text-white"
              title="Zoom Out Waveform"
            >
              <Minus size={11} />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1.6)}
              className="dj-btn rounded p-0.5 text-[#a7b3c6] hover:text-white"
              title="Reset Waveform Zoom"
            >
              <Crosshair size={11} />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3.5, +(z + 0.3).toFixed(1)))}
              className="dj-btn rounded p-0.5 text-[#a7b3c6] hover:text-white"
              title="Zoom In Waveform"
            >
              <Plus size={11} />
            </button>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#ef4444]">
            <span>DECK B</span>
          </div>
        </div>

        {/* Stacked dual waveforms */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Deck A Blue Waveform */}
          <div className="relative h-[44px] border-b border-[#1f2631] cursor-ew-resize">
            <canvas
              ref={canvasARef}
              onPointerDown={handlePointerDown('A')}
              onPointerMove={handlePointerMove('A')}
              onPointerUp={handlePointerUp}
              className="w-full h-full block touch-none"
            />
            {deckA.track && (
              <div className="pointer-events-none absolute left-2 top-1 flex items-center gap-2 text-[10px] text-[#dbeafe]/90 drop-shadow">
                <span className="font-semibold truncate max-w-[200px]">{deckA.track.title}</span>
                <span className="text-[#93c5fd] font-mono tabular-nums">
                  {(deckA.track.bpm * (1 + deckA.pitchPercent / 100)).toFixed(1)} BPM
                </span>
              </div>
            )}
          </div>

          {/* Beat Phase Alignment Strip */}
          <div className="h-[7px] bg-[#06080b] flex items-center justify-center relative overflow-hidden border-b border-[#1f2631]">
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/60" />
            <div
              className="absolute top-[1px] h-[2px] w-10 rounded-full bg-[#2997ff] -translate-x-1/2"
              style={{ left: `${50 + (phaseA - 0.5) * 40}%` }}
            />
            <div
              className="absolute bottom-[1px] h-[2px] w-10 rounded-full bg-[#ef4444] -translate-x-1/2"
              style={{ left: `${50 + (phaseB - 0.5) * 40}%` }}
            />
          </div>

          {/* Deck B Red Waveform */}
          <div className="relative h-[44px] cursor-ew-resize">
            <canvas
              ref={canvasBRef}
              onPointerDown={handlePointerDown('B')}
              onPointerMove={handlePointerMove('B')}
              onPointerUp={handlePointerUp}
              className="w-full h-full block touch-none"
            />
            {deckB.track && (
              <div className="pointer-events-none absolute left-2 bottom-1 flex items-center gap-2 text-[10px] text-[#fee2e2]/90 drop-shadow">
                <span className="font-semibold truncate max-w-[200px]">{deckB.track.title}</span>
                <span className="text-[#fca5a5] font-mono tabular-nums">
                  {(deckB.track.bpm * (1 + deckB.pitchPercent / 100)).toFixed(1)} BPM
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
