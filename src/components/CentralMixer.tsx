import React, { useEffect, useRef } from 'react';
import { Headphones, Circle, Square, ShieldCheck } from 'lucide-react';
import type {
  CrossfaderCurve,
  DeckId,
  DeckState,
  MixerState,
  MixerTab,
} from '../types/dj';
import { audioEngine } from '../audio/audioEngine';
import { RotaryKnob } from './RotaryKnob';
import { VerticalFader } from './VerticalFader';
import { VuMeter } from './VuMeter';

interface CentralMixerProps {
  deckA: DeckState;
  deckB: DeckState;
  mixer: MixerState;
  onDeckMixerChange: (id: DeckId, patch: Partial<DeckState>) => void;
  onMixerChange: (patch: Partial<MixerState>) => void;
  onToggleRecord: () => void;
  onScratchCut: (id: DeckId) => void;
}

const TABS: Array<{ id: MixerTab; label: string }> = [
  { id: 'mixer', label: 'Mixer' },
  { id: 'video', label: 'Video' },
  { id: 'scratch', label: 'Scratch' },
  { id: 'master', label: 'Master' },
];

export const CentralMixer: React.FC<CentralMixerProps> = ({
  deckA,
  deckB,
  mixer,
  onDeckMixerChange,
  onMixerChange,
  onToggleRecord,
  onScratchCut,
}) => {
  const videoCanvasRef = useRef<HTMLCanvasElement>(null);

  // Audio-reactive Video Deck visualizer when Video tab is active
  useEffect(() => {
    if (mixer.activeTab !== 'video') return;
    let raf = 0;
    const draw = () => {
      const canvas = videoCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#07090d';
          ctx.fillRect(0, 0, w, h);

          const spec = audioEngine.getMasterSpectrum();
          const mix = mixer.linkVideoCrossfader ? mixer.crossfader : mixer.videoCrossfade;
          const xNorm = (mix + 1) * 0.5;
          const lvlA = audioEngine.getDeckLevel('A');
          const lvlB = audioEngine.getDeckLevel('B');

          // Ambient dual glow crossfade
          const gradA = ctx.createRadialGradient(w * 0.25, h * 0.5, 4, w * 0.25, h * 0.5, w * 0.6);
          gradA.addColorStop(0, `rgba(41,151,255,${(1 - xNorm) * (0.28 + lvlA * 0.45)})`);
          gradA.addColorStop(1, 'transparent');
          ctx.fillStyle = gradA;
          ctx.fillRect(0, 0, w, h);

          const gradB = ctx.createRadialGradient(w * 0.75, h * 0.5, 4, w * 0.75, h * 0.5, w * 0.6);
          gradB.addColorStop(0, `rgba(239,68,68,${xNorm * (0.28 + lvlB * 0.45)})`);
          gradB.addColorStop(1, 'transparent');
          ctx.fillStyle = gradB;
          ctx.fillRect(0, 0, w, h);

          if (mixer.videoMode === 'bars') {
            const bars = 28;
            const bw = w / bars;
            for (let i = 0; i < bars; i++) {
              const v = (spec[Math.floor((i / bars) * spec.length)] || 0) / 255;
              const bh = Math.max(3, v * (h - 14));
              ctx.fillStyle = i < bars * (1 - xNorm) ? '#2997ff' : '#ef4444';
              ctx.fillRect(i * bw + 1, h - bh, bw - 2, bh);
            }
          } else if (mixer.videoMode === 'tunnel') {
            const energy = (lvlA + lvlB) * 0.5;
            const rings = 7;
            const cx = w / 2;
            const cy = h / 2;
            for (let i = 0; i < rings; i++) {
              const r = 10 + i * 16 + energy * 24;
              ctx.strokeStyle = i % 2 === 0 ? `rgba(41,151,255,${0.7 - xNorm * 0.4})` : `rgba(239,68,68,${0.3 + xNorm * 0.45})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(cx, cy, r, 0, Math.PI * 2);
              ctx.stroke();
            }
          } else {
            // Dual spectrum wave
            ctx.beginPath();
            ctx.strokeStyle = '#60a5fa';
            ctx.lineWidth = 2;
            for (let i = 0; i < spec.length; i++) {
              const x = (i / (spec.length - 1)) * w;
              const y = h * 0.5 - (spec[i] / 255) * (h * 0.42);
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.beginPath();
            ctx.strokeStyle = '#f87171';
            for (let i = 0; i < spec.length; i++) {
              const x = (i / (spec.length - 1)) * w;
              const y = h * 0.5 + (spec[i] / 255) * (h * 0.42);
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }

          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.font = '600 9px "JetBrains Mono", monospace';
          ctx.fillText(`PGM ${Math.round((1 - xNorm) * 100)}% A / ${Math.round(xNorm * 100)}% B`, 8, 13);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [mixer.activeTab, mixer.crossfader, mixer.videoCrossfade, mixer.linkVideoCrossfader, mixer.videoMode]);

  const formatRec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <section className="dj-panel rounded-md w-[262px] shrink-0 flex flex-col justify-between p-1.5 gap-1.5 h-full overflow-hidden">
      {/* Mode Tabs: Mixer, Video, Scratch, Master */}
      <div className="grid grid-cols-4 gap-1 bg-[#0b0e13] p-0.5 rounded border border-[#222832]">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onMixerChange({ activeTab: tab.id })}
            className={`py-1 rounded-[2px] text-[10px] font-semibold whitespace-nowrap transition-colors ${
              mixer.activeTab === tab.id
                ? 'bg-[#2a3342] text-white shadow-inner'
                : 'text-[#8491a6] hover:text-[#cbd5e1]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Mixer Body */}
      {mixer.activeTab === 'mixer' && (
        <div className="flex-1 flex flex-col justify-between min-h-0 gap-1.5">
          {/* Knobs Grid: Ch 1 (Blue) | Master | Ch 2 (Red) */}
          <div className="grid grid-cols-[1fr_auto_1fr] gap-1 items-start dj-recess rounded p-1.5">
            {/* CH 1 EQ */}
            <div className="flex flex-col items-center gap-1">
              <span className="text-[9px] font-mono font-bold text-[#2997ff]">CH 1</span>
              <RotaryKnob
                label="Gain"
                value={deckA.gain}
                min={0}
                max={2}
                defaultValue={1}
                size={29}
                accent="blue"
                onChange={(v) => onDeckMixerChange('A', { gain: v })}
                formatValue={(v) => `${Math.round(v * 100)}%`}
              />
              <div className="flex items-center gap-1">
                <RotaryKnob
                  label="High"
                  value={deckA.eqHigh}
                  min={-12}
                  max={12}
                  defaultValue={0}
                  bipolar
                  size={29}
                  accent="blue"
                  onChange={(v) => onDeckMixerChange('A', { eqHigh: v })}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
                />
                <button
                  type="button"
                  onClick={() => onDeckMixerChange('A', { killHigh: !deckA.killHigh })}
                  className={`w-4 h-4 rounded-[2px] text-[7.5px] font-bold ${
                    deckA.killHigh ? 'bg-[#2997ff] text-black' : 'bg-[#191f28] text-[#6d798d]'
                  }`}
                  title="Kill High"
                >
                  K
                </button>
              </div>
              <div className="flex items-center gap-1">
                <RotaryKnob
                  label="Mid"
                  value={deckA.eqMid}
                  min={-12}
                  max={12}
                  defaultValue={0}
                  bipolar
                  size={29}
                  accent="blue"
                  onChange={(v) => onDeckMixerChange('A', { eqMid: v })}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
                />
                <button
                  type="button"
                  onClick={() => onDeckMixerChange('A', { killMid: !deckA.killMid })}
                  className={`w-4 h-4 rounded-[2px] text-[7.5px] font-bold ${
                    deckA.killMid ? 'bg-[#2997ff] text-black' : 'bg-[#191f28] text-[#6d798d]'
                  }`}
                  title="Kill Mid"
                >
                  K
                </button>
              </div>
              <div className="flex items-center gap-1">
                <RotaryKnob
                  label="Bass"
                  value={deckA.eqLow}
                  min={-12}
                  max={12}
                  defaultValue={0}
                  bipolar
                  size={29}
                  accent="blue"
                  onChange={(v) => onDeckMixerChange('A', { eqLow: v })}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
                />
                <button
                  type="button"
                  onClick={() => onDeckMixerChange('A', { killLow: !deckA.killLow })}
                  className={`w-4 h-4 rounded-[2px] text-[7.5px] font-bold ${
                    deckA.killLow ? 'bg-[#2997ff] text-black' : 'bg-[#191f28] text-[#6d798d]'
                  }`}
                  title="Kill Bass"
                >
                  K
                </button>
              </div>
              <RotaryKnob
                label="Filter"
                value={deckA.filter}
                min={-1}
                max={1}
                defaultValue={0}
                bipolar
                size={29}
                accent="amber"
                onChange={(v) => onDeckMixerChange('A', { filter: v })}
                formatValue={(v) => (v < -0.04 ? 'LPF' : v > 0.04 ? 'HPF' : 'Flat')}
              />
            </div>

            {/* Center Master & HP Cue Column */}
            <div className="flex flex-col items-center justify-between gap-2 px-1 border-x border-[#1f2631] h-full py-1">
              <RotaryKnob
                label="Master"
                value={mixer.masterVolume}
                min={0}
                max={1.2}
                defaultValue={0.88}
                size={34}
                accent="neutral"
                onChange={(v) => onMixerChange({ masterVolume: v })}
                formatValue={(v) => `${Math.round(v * 100)}%`}
              />
              <RotaryKnob
                label="HP Mix"
                value={mixer.headphoneMix}
                min={0}
                max={1}
                defaultValue={0.5}
                size={29}
                accent="amber"
                onChange={(v) => onMixerChange({ headphoneMix: v })}
                formatValue={(v) => `${Math.round((1 - v) * 100)}C/${Math.round(v * 100)}M`}
              />
              {/* Dual Master Stereo VU */}
              <div className="flex items-end gap-1 mt-auto">
                <VuMeter getLevel={() => audioEngine.getMasterLevels().left} height={74} width={7} label="L" />
                <VuMeter getLevel={() => audioEngine.getMasterLevels().right} height={74} width={7} label="R" />
              </div>
            </div>

            {/* CH 2 EQ */}
            <div className="flex flex-col items-center gap-1">
              <span className="text-[9px] font-mono font-bold text-[#ef4444]">CH 2</span>
              <RotaryKnob
                label="Gain"
                value={deckB.gain}
                min={0}
                max={2}
                defaultValue={1}
                size={29}
                accent="red"
                onChange={(v) => onDeckMixerChange('B', { gain: v })}
                formatValue={(v) => `${Math.round(v * 100)}%`}
              />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onDeckMixerChange('B', { killHigh: !deckB.killHigh })}
                  className={`w-4 h-4 rounded-[2px] text-[7.5px] font-bold ${
                    deckB.killHigh ? 'bg-[#ef4444] text-white' : 'bg-[#191f28] text-[#6d798d]'
                  }`}
                  title="Kill High"
                >
                  K
                </button>
                <RotaryKnob
                  label="High"
                  value={deckB.eqHigh}
                  min={-12}
                  max={12}
                  defaultValue={0}
                  bipolar
                  size={29}
                  accent="red"
                  onChange={(v) => onDeckMixerChange('B', { eqHigh: v })}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
                />
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onDeckMixerChange('B', { killMid: !deckB.killMid })}
                  className={`w-4 h-4 rounded-[2px] text-[7.5px] font-bold ${
                    deckB.killMid ? 'bg-[#ef4444] text-white' : 'bg-[#191f28] text-[#6d798d]'
                  }`}
                  title="Kill Mid"
                >
                  K
                </button>
                <RotaryKnob
                  label="Mid"
                  value={deckB.eqMid}
                  min={-12}
                  max={12}
                  defaultValue={0}
                  bipolar
                  size={29}
                  accent="red"
                  onChange={(v) => onDeckMixerChange('B', { eqMid: v })}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
                />
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onDeckMixerChange('B', { killLow: !deckB.killLow })}
                  className={`w-4 h-4 rounded-[2px] text-[7.5px] font-bold ${
                    deckB.killLow ? 'bg-[#ef4444] text-white' : 'bg-[#191f28] text-[#6d798d]'
                  }`}
                  title="Kill Bass"
                >
                  K
                </button>
                <RotaryKnob
                  label="Bass"
                  value={deckB.eqLow}
                  min={-12}
                  max={12}
                  defaultValue={0}
                  bipolar
                  size={29}
                  accent="red"
                  onChange={(v) => onDeckMixerChange('B', { eqLow: v })}
                  formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
                />
              </div>
              <RotaryKnob
                label="Filter"
                value={deckB.filter}
                min={-1}
                max={1}
                defaultValue={0}
                bipolar
                size={29}
                accent="amber"
                onChange={(v) => onDeckMixerChange('B', { filter: v })}
                formatValue={(v) => (v < -0.04 ? 'LPF' : v > 0.04 ? 'HPF' : 'Flat')}
              />
            </div>
          </div>

          {/* Volume Faders + PFL Buttons + Deck Meters */}
          <div className="dj-recess rounded px-3 py-1.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => onDeckMixerChange('A', { pfl: !deckA.pfl })}
                  className={`px-1.5 py-0.5 rounded-[2px] flex items-center gap-1 text-[8.5px] font-bold ${
                    deckA.pfl ? 'dj-btn-amber-active' : 'dj-btn text-[#8c98ac]'
                  }`}
                  title="Deck A Headphone Monitor"
                >
                  <Headphones size={9} />
                  <span>A</span>
                </button>
                <VuMeter getLevel={() => audioEngine.getDeckLevel('A')} height={70} width={8} />
              </div>
              <VerticalFader
                value={deckA.volume}
                min={0}
                max={1}
                defaultValue={0.85}
                height={88}
                accent="blue"
                onChange={(v) => onDeckMixerChange('A', { volume: v })}
              />
            </div>

            <div className="text-[8.5px] font-mono text-[#5c687c] tracking-widest uppercase [writing-mode:vertical-rl]">
              LEVEL
            </div>

            <div className="flex items-center gap-2">
              <VerticalFader
                value={deckB.volume}
                min={0}
                max={1}
                defaultValue={0.85}
                height={88}
                accent="red"
                onChange={(v) => onDeckMixerChange('B', { volume: v })}
              />
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => onDeckMixerChange('B', { pfl: !deckB.pfl })}
                  className={`px-1.5 py-0.5 rounded-[2px] flex items-center gap-1 text-[8.5px] font-bold ${
                    deckB.pfl ? 'dj-btn-amber-active' : 'dj-btn text-[#8c98ac]'
                  }`}
                  title="Deck B Headphone Monitor"
                >
                  <Headphones size={9} />
                  <span>B</span>
                </button>
                <VuMeter getLevel={() => audioEngine.getDeckLevel('B')} height={70} width={8} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Video Tab: Live Audio-Reactive Crossfade Visualizer */}
      {mixer.activeTab === 'video' && (
        <div className="flex-1 flex flex-col gap-2 dj-recess rounded p-2 min-h-0">
          <div className="text-[10px] font-semibold text-[#b4bfd1] flex items-center justify-between">
            <span>Video Output Monitor</span>
            <button
              type="button"
              onClick={() => onMixerChange({ linkVideoCrossfader: !mixer.linkVideoCrossfader })}
              className={`px-1.5 py-0.5 rounded-[2px] text-[8.5px] font-semibold ${
                mixer.linkVideoCrossfader ? 'dj-btn-blue-active' : 'dj-btn text-[#94a0b2]'
              }`}
            >
              Link XF
            </button>
          </div>
          <canvas
            ref={videoCanvasRef}
            width={230}
            height={148}
            className="w-full h-[148px] rounded border border-[#232a35]"
          />
          <div className="grid grid-cols-3 gap-1">
            {(['spectrum', 'bars', 'tunnel'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onMixerChange({ videoMode: mode })}
                className={`py-1 rounded-[2px] text-[9.5px] capitalize font-semibold ${
                  mixer.videoMode === mode ? 'dj-btn-blue-active' : 'dj-btn text-[#9ca8bb]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
          <div className="mt-auto">
            <div className="flex justify-between text-[9px] text-[#7c899e] mb-1">
              <span>Deck A Visual</span>
              <span>Deck B Visual</span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.01}
              value={mixer.linkVideoCrossfader ? mixer.crossfader : mixer.videoCrossfade}
              onChange={(e) =>
                onMixerChange({
                  linkVideoCrossfader: false,
                  videoCrossfade: parseFloat(e.target.value),
                })
              }
              className="w-full dj-mini-slider"
            />
          </div>
        </div>
      )}

      {/* Scratch Tab */}
      {mixer.activeTab === 'scratch' && (
        <div className="flex-1 flex flex-col gap-2 dj-recess rounded p-2 min-h-0">
          <div className="text-[10px] font-semibold text-[#b4bfd1]">Crossfader Curve</div>
          <div className="grid grid-cols-3 gap-1">
            {(['smooth', 'linear', 'sharp'] as CrossfaderCurve[]).map((curve) => (
              <button
                key={curve}
                type="button"
                onClick={() => onMixerChange({ crossfaderCurve: curve })}
                className={`py-1.5 rounded-[2px] text-[9.5px] capitalize font-semibold ${
                  mixer.crossfaderCurve === curve ? 'dj-btn-amber-active' : 'dj-btn text-[#9ca8bb]'
                }`}
              >
                {curve}
              </button>
            ))}
          </div>

          <div className="text-[10px] font-semibold text-[#b4bfd1] mt-1">Instant Cut & Hamster</div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onMixerChange({ crossfader: -1 })}
              className="py-2 rounded-[3px] dj-btn-blue-active text-[10px] font-bold"
            >
              CUT TO A
            </button>
            <button
              type="button"
              onClick={() => onMixerChange({ crossfader: 1 })}
              className="py-2 rounded-[3px] dj-btn-red-active text-[10px] font-bold"
            >
              CUT TO B
            </button>
            <button
              type="button"
              onClick={() => onScratchCut('A')}
              className="py-2 rounded-[3px] dj-btn text-[10px] font-semibold text-[#7cc4ff]"
            >
              Transform A
            </button>
            <button
              type="button"
              onClick={() => onScratchCut('B')}
              className="py-2 rounded-[3px] dj-btn text-[10px] font-semibold text-[#fca5a5]"
            >
              Transform B
            </button>
          </div>

          <div className="mt-auto grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onDeckMixerChange('A', { slipMode: !deckA.slipMode })}
              className={`py-1.5 rounded-[2px] text-[9.5px] font-semibold ${
                deckA.slipMode ? 'dj-btn-blue-active' : 'dj-btn text-[#94a0b2]'
              }`}
            >
              Slip A: {deckA.slipMode ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => onDeckMixerChange('B', { slipMode: !deckB.slipMode })}
              className={`py-1.5 rounded-[2px] text-[9.5px] font-semibold ${
                deckB.slipMode ? 'dj-btn-red-active' : 'dj-btn text-[#94a0b2]'
              }`}
            >
              Slip B: {deckB.slipMode ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      )}

      {/* Master Tab: 3-Band Master EQ, Limiter, Live Mix Recording */}
      {mixer.activeTab === 'master' && (
        <div className="flex-1 flex flex-col justify-between gap-2 dj-recess rounded p-2 min-h-0">
          <div>
            <div className="text-[10px] font-semibold text-[#b4bfd1] mb-1.5">Master Output EQ</div>
            <div className="flex items-center justify-around">
              <RotaryKnob
                label="Low"
                value={mixer.masterEqLow}
                min={-12}
                max={12}
                defaultValue={0}
                bipolar
                size={34}
                onChange={(v) => onMixerChange({ masterEqLow: v })}
                formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
              />
              <RotaryKnob
                label="Mid"
                value={mixer.masterEqMid}
                min={-12}
                max={12}
                defaultValue={0}
                bipolar
                size={34}
                onChange={(v) => onMixerChange({ masterEqMid: v })}
                formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
              />
              <RotaryKnob
                label="High"
                value={mixer.masterEqHigh}
                min={-12}
                max={12}
                defaultValue={0}
                bipolar
                size={34}
                onChange={(v) => onMixerChange({ masterEqHigh: v })}
                formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onMixerChange({ limiterOn: !mixer.limiterOn })}
            className={`w-full py-1.5 rounded-[3px] flex items-center justify-center gap-1.5 text-[10px] font-semibold ${
              mixer.limiterOn ? 'dj-btn-emerald-active' : 'dj-btn text-[#9ca8bb]'
            }`}
          >
            <ShieldCheck size={12} />
            <span>Master Limiter: {mixer.limiterOn ? 'ON' : 'OFF'}</span>
          </button>

          <div className="border-t border-[#222833] pt-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-semibold text-[#b4bfd1]">Mix Recorder</span>
              <span className="font-mono text-[10px] tabular-nums text-[#94a0b2]">
                {formatRec(mixer.recordDuration)}
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleRecord}
              className={`w-full py-2 rounded-[3px] flex items-center justify-center gap-1.5 text-[10.5px] font-bold ${
                mixer.isRecording ? 'dj-btn-red-active' : 'dj-btn text-white'
              }`}
            >
              {mixer.isRecording ? (
                <>
                  <Square size={11} fill="currentColor" />
                  <span>Stop & Download Mix</span>
                </>
              ) : (
                <>
                  <Circle size={11} className="text-[#ef4444]" fill="currentColor" />
                  <span>Record Live Set</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Horizontal Crossfader */}
      <div className="dj-recess rounded px-2.5 pt-1.5 pb-2 flex flex-col gap-1 shrink-0">
        <div className="flex items-center justify-between text-[9px] font-mono">
          <span className="text-[#2997ff] font-bold">A</span>
          <button
            type="button"
            onClick={() => onMixerChange({ crossfader: 0 })}
            className="text-[#808ea3] hover:text-white tracking-wide"
            title="Center Crossfader"
          >
            XF ({mixer.crossfaderCurve})
          </button>
          <span className="text-[#ef4444] font-bold">B</span>
        </div>
        <div className="relative flex items-center">
          <input
            type="range"
            min={-1}
            max={1}
            step={0.01}
            value={mixer.crossfader}
            onChange={(e) => onMixerChange({ crossfader: parseFloat(e.target.value) })}
            onDoubleClick={() => onMixerChange({ crossfader: 0 })}
            aria-label="Crossfader"
            className="dj-crossfader w-full"
          />
        </div>
      </div>
    </section>
  );
};
