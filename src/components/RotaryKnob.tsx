import React, { useRef } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  onChange: (val: number) => void;
  accent?: 'blue' | 'red' | 'amber' | 'neutral';
  size?: number;
  bipolar?: boolean;
  unit?: string;
  disabled?: boolean;
  formatValue?: (val: number) => string;
}

const ACCENT_COLORS = {
  blue: '#2997ff',
  red: '#ef4444',
  amber: '#f59e0b',
  neutral: '#cbd5e1',
};

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  onChange,
  accent = 'neutral',
  size = 36,
  bipolar = false,
  disabled = false,
  formatValue,
}) => {
  const dragStartRef = useRef<{ y: number; val: number } | null>(null);
  const norm = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const startAngle = -135;
  const endAngle = 135;
  const angle = startAngle + norm * (endAngle - startAngle);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (disabled) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = { y: e.clientY, val: value };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current || disabled) return;
    const dy = dragStartRef.current.y - e.clientY;
    const range = max - min;
    const sensitivity = e.shiftKey ? 450 : 140;
    const next = Math.max(min, Math.min(max, dragStartRef.current.val + (dy / sensitivity) * range));
    onChange(next);
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleDoubleClick = () => {
    if (!disabled) onChange(defaultValue);
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (disabled) return;
    e.preventDefault();
    const step = (max - min) * 0.04 * (e.deltaY < 0 ? 1 : -1);
    onChange(Math.max(min, Math.min(max, value + step)));
  };

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;
  const strokeColor = ACCENT_COLORS[accent];

  const polar = (angDeg: number) => {
    const rad = ((angDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const describeArc = (a1: number, a2: number) => {
    if (Math.abs(a2 - a1) < 1) return '';
    const p1 = polar(Math.min(a1, a2));
    const p2 = polar(Math.max(a1, a2));
    const large = Math.abs(a2 - a1) > 180 ? 1 : 0;
    return `M ${p1.x} ${p1.y} A ${r} ${r} 0 ${large} 1 ${p2.x} ${p2.y}`;
  };

  const trackPath = describeArc(startAngle, endAngle);
  const valuePath = bipolar ? describeArc(0, angle) : describeArc(startAngle, angle);
  const readout = formatValue ? formatValue(value) : `${Math.round(value * 100) / 100}`;

  return (
    <div
      className={`flex flex-col items-center select-none ${disabled ? 'opacity-45' : ''}`}
      title={`${label}: ${readout} (Double-click to reset)`}
    >
      <div
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 100) / 100}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        style={{ width: size, height: size }}
        className="relative cursor-ns-resize touch-none flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2997ff]"
      >
        <svg width={size} height={size} className="overflow-visible pointer-events-none">
          <path d={trackPath} fill="none" stroke="#242a34" strokeWidth={2.5} strokeLinecap="round" />
          {valuePath && (
            <path d={valuePath} fill="none" stroke={strokeColor} strokeWidth={2.5} strokeLinecap="round" />
          )}
        </svg>
        <div
          className="absolute rounded-full border border-[#3a4250] bg-gradient-to-b from-[#2f3641] to-[#171b22] shadow-[0_2px_4px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.12)]"
          style={{
            width: size - 11,
            height: size - 11,
            transform: `rotate(${angle}deg)`,
          }}
        >
          <span
            className="absolute left-1/2 -translate-x-1/2 rounded-full"
            style={{
              top: 2,
              width: 2.5,
              height: 6,
              backgroundColor: strokeColor,
            }}
          />
        </div>
      </div>
      <span className="mt-0.5 text-[9.5px] font-medium tracking-wide text-[#94a0b2] leading-none whitespace-nowrap">
        {label}
      </span>
    </div>
  );
};
