import React, { useRef } from 'react';

interface VerticalFaderProps {
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  onChange: (val: number) => void;
  accent?: 'blue' | 'red' | 'neutral';
  height?: number;
  inverted?: boolean; // true: top=min, bottom=max (like DJ pitch fader!)
  label?: string;
  readout?: string;
}

export const VerticalFader: React.FC<VerticalFaderProps> = ({
  value,
  min,
  max,
  defaultValue,
  onChange,
  accent = 'neutral',
  height = 108,
  inverted = false,
  label,
  readout,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const norm = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const thumbPct = inverted ? norm * 100 : (1 - norm) * 100;

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const usable = Math.max(1, rect.height - 18);
    const raw = (clientY - (rect.top + 9)) / usable;
    const clamped = Math.max(0, Math.min(1, raw));
    const finalNorm = inverted ? clamped : 1 - clamped;
    onChange(min + finalNorm * (max - min));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateFromClientY(e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    updateFromClientY(e.clientY);
  };

  const onPointerUp = () => {
    draggingRef.current = false;
  };

  const accentLine =
    accent === 'blue' ? '#2997ff' : accent === 'red' ? '#ef4444' : '#e2e8f0';

  return (
    <div className="flex flex-col items-center select-none">
      {label && (
        <span className="text-[9px] font-medium text-[#8b96a8] mb-1 leading-none whitespace-nowrap">
          {label}
        </span>
      )}
      <div
        ref={trackRef}
        role="slider"
        aria-orientation="vertical"
        aria-label={label || 'Fader'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 100) / 100}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onDoubleClick={() => onChange(defaultValue)}
        style={{ height }}
        className="relative w-7 cursor-ns-resize touch-none flex items-center justify-center rounded bg-[#0c0f13] border border-[#222832]"
        title="Drag to adjust · Double-click to reset"
      >
        {/* Tick marks */}
        <div className="absolute inset-y-2 inset-x-0.5 flex flex-col justify-between pointer-events-none">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="flex justify-between items-center">
              <span
                className={`h-px ${
                  i === 4 ? 'w-2 bg-[#7a869a]' : 'w-1 bg-[#2e3643]'
                }`}
              />
              <span
                className={`h-px ${
                  i === 4 ? 'w-2 bg-[#7a869a]' : 'w-1 bg-[#2e3643]'
                }`}
              />
            </div>
          ))}
        </div>

        {/* Center slot */}
        <div className="w-[3px] h-[calc(100%-16px)] rounded-full bg-[#050608] border border-[#1d222b] relative overflow-hidden">
          {!inverted && (
            <div
              className="absolute bottom-0 inset-x-0 opacity-55"
              style={{
                height: `${norm * 100}%`,
                backgroundColor: accentLine,
              }}
            />
          )}
        </div>

        {/* Fader cap */}
        <div
          className="absolute left-0.5 right-0.5 h-[16px] -translate-y-1/2 rounded-[2px] border border-[#12161c] shadow-[0_2px_5px_rgba(0,0,0,0.85)] flex items-center justify-center pointer-events-none"
          style={{
            top: `calc(9px + ${thumbPct * ((height - 18) / height)}%)`,
            background:
              'linear-gradient(180deg, #cfd6e0 0%, #98a2b3 25%, #3f4754 50%, #98a2b3 75%, #cfd6e0 100%)',
          }}
        >
          <span
            className="w-full h-[2px]"
            style={{ backgroundColor: accentLine }}
          />
        </div>
      </div>
      {readout !== undefined && (
        <span className="mt-1 font-mono text-[9.5px] tabular-nums text-[#a6b2c5] leading-none whitespace-nowrap">
          {readout}
        </span>
      )}
    </div>
  );
};
