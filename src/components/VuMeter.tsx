import React, { useEffect, useRef } from 'react';

interface VuMeterProps {
  getLevel: () => number;
  height?: number;
  width?: number;
  segments?: number;
  label?: string;
}

export const VuMeter: React.FC<VuMeterProps> = ({
  getLevel,
  height = 108,
  width = 8,
  segments = 16,
  label,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const peakRef = useRef(0);
  const holdRef = useRef(0);
  const smoothRef = useRef(0);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const raw = Math.max(0, Math.min(1, getLevel()));
          smoothRef.current = raw > smoothRef.current ? raw : smoothRef.current * 0.84;

          if (smoothRef.current >= peakRef.current) {
            peakRef.current = smoothRef.current;
            holdRef.current = 24;
          } else if (holdRef.current > 0) {
            holdRef.current--;
          } else {
            peakRef.current = Math.max(0, peakRef.current - 0.025);
          }

          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const gap = 2;
          const segH = (canvas.height - gap * (segments - 1)) / segments;
          const litCount = Math.round(smoothRef.current * segments);
          const peakIdx = Math.min(segments - 1, Math.floor(peakRef.current * segments));

          for (let i = 0; i < segments; i++) {
            const y = canvas.height - (i + 1) * segH - i * gap;
            const ratio = i / segments;
            const isLit = i < litCount;
            const isPeak = peakRef.current > 0.06 && i === peakIdx;

            let colorLit = '#22c55e';
            let colorDim = '#102418';
            if (ratio >= 0.82) {
              colorLit = '#ef4444';
              colorDim = '#2a1214';
            } else if (ratio >= 0.62) {
              colorLit = '#f59e0b';
              colorDim = '#2b200e';
            }

            ctx.fillStyle = isLit || isPeak ? colorLit : colorDim;
            ctx.fillRect(0, y, canvas.width, segH);
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [getLevel, segments]);

  return (
    <div className="flex flex-col items-center">
      <div className="p-[2px] rounded-[2px] bg-[#07090c] border border-[#1d232d]">
        <canvas ref={canvasRef} width={width} height={height} className="block" />
      </div>
      {label && (
        <span className="mt-0.5 text-[8.5px] font-mono text-[#7a8699] leading-none">
          {label}
        </span>
      )}
    </div>
  );
};
