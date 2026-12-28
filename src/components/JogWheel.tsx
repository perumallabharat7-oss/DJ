import React, { useEffect, useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';
import type { DeckId, DeckState } from '../types/dj';
import { audioEngine } from '../audio/audioEngine';

interface JogWheelProps {
  deck: DeckState;
  onScratchStart: (deck: DeckId) => void;
  onScratchDelta: (deck: DeckId, deltaSeconds: number, rateEstimate: number) => void;
  onScratchEnd: (deck: DeckId) => void;
  onPitchBend: (deck: DeckId, deltaPercent: number) => void;
}

export const JogWheel: React.FC<JogWheelProps> = ({
  deck,
  onScratchStart,
  onScratchDelta,
  onScratchEnd,
  onPitchBend,
}) => {
  const wheelRef = useRef<HTMLDivElement>(null);
  const [angleDeg, setAngleDeg] = useState(0);
  const [artFailed, setArtFailed] = useState(false);
  const lastDragRef = useRef<{ angle: number; time: number; mode: 'scratch' | 'bend' } | null>(null);
  const angleRef = useRef(0);

  const isBlue = deck.id === 'A';
  const accent = isBlue ? '#2997ff' : '#ef4444';
  const glow = isBlue ? 'rgba(41,151,255,0.45)' : 'rgba(239,68,68,0.45)';

  useEffect(() => {
    setArtFailed(false);
  }, [deck.track?.artwork]);

  // Smooth platter rotation locked to deck audio playback
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (deck.isLoaded && !lastDragRef.current) {
        const t = audioEngine.getCurrentTime(deck.id);
        // 33⅓ RPM = 1.8 sec per revolution
        const deg = ((t / 1.8) * 360) % 360;
        angleRef.current = deg;
        setAngleDeg(deg);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [deck.id, deck.isLoaded]);

  const getPointerAngle = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!deck.isLoaded) return;
    e.preventDefault();
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
    const radius = rect.width / 2;
    const mode: 'scratch' | 'bend' = dist > radius * 0.84 ? 'bend' : 'scratch';

    el.setPointerCapture(e.pointerId);
    lastDragRef.current = {
      angle: getPointerAngle(e.clientX, e.clientY),
      time: performance.now(),
      mode,
    };
    if (mode === 'scratch') {
      onScratchStart(deck.id);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!lastDragRef.current || !deck.isLoaded) return;
    const now = performance.now();
    const curAngle = getPointerAngle(e.clientX, e.clientY);
    let diff = curAngle - lastDragRef.current.angle;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;

    const dt = Math.max(0.008, (now - lastDragRef.current.time) / 1000);
    angleRef.current = (angleRef.current + diff + 360) % 360;
    setAngleDeg(angleRef.current);

    if (lastDragRef.current.mode === 'scratch') {
      // 360 degrees = 1.8 seconds of vinyl audio
      const deltaSeconds = (diff / 360) * 1.8;
      const rateEst = deltaSeconds / dt;
      onScratchDelta(deck.id, deltaSeconds, rateEst);
    } else {
      onPitchBend(deck.id, diff * 0.08);
    }

    lastDragRef.current = {
      angle: curAngle,
      time: now,
      mode: lastDragRef.current.mode,
    };
  };

  const handlePointerUp = () => {
    if (!lastDragRef.current) return;
    const wasScratch = lastDragRef.current.mode === 'scratch';
    lastDragRef.current = null;
    if (wasScratch) {
      onScratchEnd(deck.id);
    }
  };

  const progress = deck.duration > 0 ? deck.currentTime / deck.duration : 0;
  const ringCircumference = 2 * Math.PI * 72;

  return (
    <div className="flex flex-col items-center justify-center shrink-0">
      <div
        ref={wheelRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        title="Drag platter to scratch · Drag outer rim to pitch bend"
        className="relative w-[156px] h-[156px] rounded-full cursor-grab active:cursor-grabbing touch-none select-none flex items-center justify-center"
        style={{
          background:
            'radial-gradient(circle at center, #11151b 0%, #1c222c 54%, #2a313e 72%, #13171d 88%, #090b0e 100%)',
          boxShadow: deck.isPlaying
            ? `0 0 18px ${glow}, inset 0 2px 6px rgba(255,255,255,0.08)`
            : '0 4px 12px rgba(0,0,0,0.65), inset 0 2px 5px rgba(255,255,255,0.05)',
        }}
      >
        {/* Outer Strobe Rim Knurls */}
        <div
          className="absolute inset-0 rounded-full pointer-events-none border-2"
          style={{ borderColor: deck.isPlaying ? accent : '#343c4a' }}
        />

        {/* Progress LED ring */}
        <svg viewBox="0 0 156 156" className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
          <circle
            cx="78"
            cy="78"
            r="72"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="3"
          />
          <circle
            cx="78"
            cy="78"
            r="72"
            fill="none"
            stroke={accent}
            strokeWidth="3"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringCircumference * (1 - progress)}
            strokeLinecap="round"
          />
        </svg>

        {/* Rotating Machined Platter */}
        <div
          className="relative w-[132px] h-[132px] rounded-full flex items-center justify-center pointer-events-none"
          style={{
            transform: `rotate(${angleDeg}deg)`,
            background:
              'repeating-radial-gradient(circle at center, #181c23 0px, #181c23 2px, #212731 3px, #14181e 4px)',
            border: '1px solid #353e4c',
          }}
        >
          {/* Glowing position needle */}
          <div
            className="absolute top-[5px] left-1/2 -translate-x-1/2 w-[4px] h-[24px] rounded-full"
            style={{
              backgroundColor: accent,
              boxShadow: `0 0 8px ${accent}`,
            }}
          />

          {/* Tick notches */}
          <div className="absolute inset-2 rounded-full border border-dashed border-white/10" />

          {/* Center artwork label */}
          <div className="relative w-[62px] h-[62px] rounded-full overflow-hidden border-2 border-[#0d1015] bg-[#161a22] flex items-center justify-center shadow-lg">
            {deck.track?.artwork && !artFailed ? (
              <img
                src={deck.track.artwork}
                alt={deck.track.title}
                referrerPolicy="no-referrer"
                onError={() => setArtFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Disc3 size={28} style={{ color: accent }} />
            )}
            <div className="absolute w-3 h-3 rounded-full bg-[#0d1015] border border-[#4a5568]" />
          </div>
        </div>

        {/* Fixed readout badge */}
        <div className="pointer-events-none absolute -bottom-1 px-1.5 py-[1px] rounded bg-[#0c0f14] border border-[#2a313c] font-mono text-[8.5px] tabular-nums text-[#cfd8e6]">
          {deck.isScratching ? 'SCRATCH' : `${Math.round(angleDeg).toString().padStart(3, '0')}°`}
        </div>
      </div>
    </div>
  );
};
