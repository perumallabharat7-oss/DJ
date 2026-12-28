import React, { useRef, useState } from 'react';
import { Volume2, Upload, Square } from 'lucide-react';
import type { SfxPad } from '../types/dj';

interface FxSamplerPanelProps {
  pads: SfxPad[];
  volume: number;
  onVolumeChange: (vol: number) => void;
  onTriggerPad: (pad: SfxPad) => void;
  onUploadCustomSfx: (padId: string, file: File) => void;
  onStopAll: () => void;
}

export const FxSamplerPanel: React.FC<FxSamplerPanelProps> = ({
  pads,
  volume,
  onVolumeChange,
  onTriggerPad,
  onUploadCustomSfx,
  onStopAll,
}) => {
  const [activePadId, setActivePadId] = useState<string | null>(null);
  const uploadTargetRef = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const trigger = (pad: SfxPad) => {
    setActivePadId(pad.id);
    onTriggerPad(pad);
    window.setTimeout(() => {
      setActivePadId((cur) => (cur === pad.id ? null : cur));
    }, 240);
  };

  return (
    <aside className="dj-panel rounded-md h-full flex flex-col min-w-0 overflow-hidden select-none">
      <div className="px-2.5 py-1.5 border-b border-[#222833] flex items-center justify-between shrink-0 bg-[#14181e]">
        <span className="text-[10.5px] font-semibold text-[#e2e8f0] tracking-wide">
          Audio FX Sampler
        </span>
        <button
          type="button"
          onClick={onStopAll}
          className="dj-btn px-1.5 py-0.5 rounded-[2px] flex items-center gap-1 text-[9px] font-semibold text-[#fca5a5] hover:text-white"
          title="Stop all active sound effects"
        >
          <Square size={8} fill="currentColor" />
          <span>Stop</span>
        </button>
      </div>

      {/* Sampler volume */}
      <div className="px-2.5 py-1.5 border-b border-[#1d232d] flex items-center gap-2 shrink-0">
        <Volume2 size={12} className="text-[#8d99ad] shrink-0" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          aria-label="Sampler Volume"
          className="dj-mini-slider flex-1"
        />
        <span className="font-mono text-[9.5px] tabular-nums text-[#94a0b2] w-7 text-right">
          {Math.round(volume * 100)}%
        </span>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".mp3,.wav,.ogg,.m4a,audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const targetId = uploadTargetRef.current;
          if (file && targetId) {
            onUploadCustomSfx(targetId, file);
          }
          e.target.value = '';
        }}
      />

      {/* Pads Grid */}
      <div className="flex-1 overflow-y-auto p-2 grid grid-cols-2 gap-1.5 content-start">
        {pads.map((pad) => {
          const isFlashing = activePadId === pad.id;
          const isCustomEmpty = pad.kind === 'custom' && !pad.hasAudio;
          return (
            <div key={pad.id} className="relative group">
              <button
                type="button"
                onClick={() => {
                  if (isCustomEmpty) {
                    uploadTargetRef.current = pad.id;
                    fileRef.current?.click();
                  } else {
                    trigger(pad);
                  }
                }}
                className="w-full h-[46px] rounded-[3px] px-1.5 flex flex-col items-center justify-center gap-0.5 border text-center transition-all active:scale-[0.97]"
                style={{
                  background: isFlashing
                    ? pad.color
                    : isCustomEmpty
                    ? '#12161c'
                    : 'linear-gradient(180deg, #212732 0%, #161b23 100%)',
                  borderColor: isFlashing ? '#ffffff' : isCustomEmpty ? '#262e3a' : pad.color,
                  boxShadow: isFlashing ? `0 0 12px ${pad.color}` : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                }}
              >
                <span
                  className="text-[10.5px] font-bold leading-tight truncate max-w-full"
                  style={{ color: isFlashing ? '#090b0f' : isCustomEmpty ? '#7d8a9f' : '#eef2f7' }}
                >
                  {pad.name}
                </span>
                <span
                  className="text-[8.5px] font-mono leading-none"
                  style={{ color: isFlashing ? '#090b0f' : isCustomEmpty ? '#596579' : pad.color }}
                >
                  {isCustomEmpty ? 'Upload' : pad.kind === 'custom' ? 'Custom' : 'Trigger'}
                </span>
              </button>

              {pad.kind === 'custom' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    uploadTargetRef.current = pad.id;
                    fileRef.current?.click();
                  }}
                  className="absolute top-1 right-1 p-0.5 rounded bg-black/60 text-[#9ca8bb] hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Replace custom SFX audio"
                >
                  <Upload size={9} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
};
