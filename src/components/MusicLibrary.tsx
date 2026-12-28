import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  Upload,
  Star,
  Trash2,
  ArrowUpDown,
  Disc3,
} from 'lucide-react';
import type { DeckId, Track } from '../types/dj';

interface MusicLibraryProps {
  sectionTitle: string;
  tracks: Track[];
  searchQuery: string;
  deckATrackId: string | null;
  deckBTrackId: string | null;
  onSearchChange: (q: string) => void;
  onLoadDeck: (deck: DeckId, track: Track) => void;
  onUploadFiles: (files: FileList) => void;
  onDeleteTrack: (trackId: string) => void;
  onRateTrack: (trackId: string, rating: number) => void;
}

type SortKey = 'addedAt' | 'title' | 'artist' | 'remix' | 'bpm' | 'musicalKey' | 'duration' | 'rating';

function formatLength(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const MusicLibrary: React.FC<MusicLibraryProps> = ({
  sectionTitle,
  tracks,
  searchQuery,
  deckATrackId,
  deckBTrackId,
  onSearchChange,
  onLoadDeck,
  onUploadFiles,
  onDeleteTrack,
  onRateTrack,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('addedAt');
  const [sortAsc, setSortAsc] = useState(false);
  const [dragHover, setDragHover] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const sorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? tracks.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q) ||
            t.remix.toLowerCase().includes(q) ||
            t.musicalKey.toLowerCase().includes(q) ||
            String(t.bpm).includes(q)
        )
      : tracks;

    return [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      let cmp = 0;
      if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv));
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [tracks, searchQuery, sortKey, sortAsc]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragHover(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  return (
    <section
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setDragHover(true);
        }
      }}
      onDragLeave={() => setDragHover(false)}
      onDrop={handleDrop}
      className={`dj-panel relative rounded-md h-full flex flex-col min-w-0 overflow-hidden transition-colors ${
        dragHover ? 'border-[#2997ff]' : ''
      }`}
    >
      {dragHover && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#091524]/80 border-2 border-dashed border-[#2997ff] rounded-md">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Upload size={15} className="text-[#2997ff]" />
            <span>Drop MP3, WAV, OGG, M4A, or FLAC files to add songs</span>
          </div>
        </div>
      )}
      {/* Toolbar */}
      <div className="px-2.5 py-1.5 border-b border-[#222833] flex items-center justify-between gap-2 shrink-0 bg-[#14181e]">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-[11px] font-semibold text-white whitespace-nowrap">{sectionTitle}</h3>
          <span className="text-[10px] text-[#6d7a8f] font-mono tabular-nums whitespace-nowrap">
            {sorted.length} tracks
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <Search size={12} className="absolute left-2 text-[#6b788e] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search title, artist, BPM, key..."
              className="w-[210px] sm:w-[240px] pl-7 pr-2 py-1 rounded-[3px] bg-[#0b0e13] border border-[#28303e] text-[11px] text-white placeholder-[#5c687c] outline-none focus:border-[#2997ff]"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.ogg,.m4a,.flac,.aac,audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="dj-btn px-2.5 py-1 rounded-[3px] flex items-center gap-1.5 text-[10.5px] font-semibold text-[#dbeafe] hover:text-white whitespace-nowrap shrink-0"
          >
            <Upload size={11} className="text-[#2997ff]" />
            <span>Upload MP3/WAV</span>
          </button>
        </div>
      </div>

      {/* Dense Track Table */}
      <div className="flex-1 overflow-auto min-h-0">
        <table className="w-full border-collapse text-left table-fixed">
          <thead className="sticky top-0 z-10 bg-[#10141a] border-b border-[#252c38] text-[10px] font-semibold text-[#8794a8] select-none">
            <tr>
              <th className="w-[62px] px-2 py-1.5 text-center">Load</th>
              <th
                onClick={() => toggleSort('title')}
                className="w-[25%] px-2 py-1.5 cursor-pointer hover:text-white"
              >
                <span className="inline-flex items-center gap-1">
                  Title <ArrowUpDown size={9} />
                </span>
              </th>
              <th
                onClick={() => toggleSort('artist')}
                className="w-[18%] px-2 py-1.5 cursor-pointer hover:text-white"
              >
                <span className="inline-flex items-center gap-1">
                  Artist <ArrowUpDown size={9} />
                </span>
              </th>
              <th
                onClick={() => toggleSort('remix')}
                className="w-[16%] px-2 py-1.5 cursor-pointer hover:text-white"
              >
                Remix
              </th>
              <th
                onClick={() => toggleSort('bpm')}
                className="w-[64px] px-2 py-1.5 text-right cursor-pointer hover:text-white"
              >
                BPM
              </th>
              <th
                onClick={() => toggleSort('musicalKey')}
                className="w-[52px] px-2 py-1.5 text-center cursor-pointer hover:text-white"
              >
                Key
              </th>
              <th
                onClick={() => toggleSort('duration')}
                className="w-[64px] px-2 py-1.5 text-right cursor-pointer hover:text-white"
              >
                Length
              </th>
              <th
                onClick={() => toggleSort('rating')}
                className="w-[82px] px-2 py-1.5 text-center cursor-pointer hover:text-white"
              >
                Rating
              </th>
              <th className="w-[34px] px-1 py-1.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1a2029] text-[11px]">
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-[#707d92] text-[11.5px]">
                  No tracks in this view. Drop MP3/WAV files here or click Upload MP3/WAV.
                </td>
              </tr>
            ) : (
              sorted.map((track) => {
                const onA = deckATrackId === track.id;
                const onB = deckBTrackId === track.id;
                return (
                  <tr
                    key={track.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/deckpulse-track-id', track.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onDoubleClick={() => onLoadDeck(onA ? 'B' : 'A', track)}
                    className={`group transition-colors cursor-grab active:cursor-grabbing ${
                      onA
                        ? 'bg-[#2997ff]/10'
                        : onB
                        ? 'bg-[#ef4444]/10'
                        : 'hover:bg-[#1b212b]'
                    }`}
                  >
                    <td className="px-1.5 py-1 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onLoadDeck('A', track)}
                          className={`w-[20px] h-[18px] rounded-[2px] text-[9.5px] font-mono font-bold ${
                            onA
                              ? 'bg-[#2997ff] text-black'
                              : 'bg-[#1a2230] border border-[#2c3a4f] text-[#60a5fa] hover:bg-[#2997ff] hover:text-black'
                          }`}
                          title="Load into Left Deck (A)"
                        >
                          A
                        </button>
                        <button
                          type="button"
                          onClick={() => onLoadDeck('B', track)}
                          className={`w-[20px] h-[18px] rounded-[2px] text-[9.5px] font-mono font-bold ${
                            onB
                              ? 'bg-[#ef4444] text-white'
                              : 'bg-[#2a191b] border border-[#4f2c30] text-[#f87171] hover:bg-[#ef4444] hover:text-white'
                          }`}
                          title="Load into Right Deck (B)"
                        >
                          B
                        </button>
                      </div>
                    </td>

                    <td className="px-2 py-1 truncate">
                      <div className="flex items-center gap-2 min-w-0">
                        {track.artwork ? (
                          <img
                            src={track.artwork}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 rounded-[2px] object-cover shrink-0 border border-[#2a313e]"
                          />
                        ) : (
                          <Disc3 size={14} className="text-[#5c6a80] shrink-0" />
                        )}
                        <span className="truncate font-medium text-[#e6ecf5]">{track.title}</span>
                      </div>
                    </td>

                    <td className="px-2 py-1 truncate text-[#a9b5c8]">{track.artist}</td>
                    <td className="px-2 py-1 truncate text-[#7f8ca1]">{track.remix}</td>
                    <td className="px-2 py-1 text-right font-mono tabular-nums text-[#cbd5e1]">
                      {track.bpm.toFixed(1)}
                    </td>
                    <td className="px-2 py-1 text-center font-mono text-[10.5px] text-[#93c5fd]">
                      {track.musicalKey}
                    </td>
                    <td className="px-2 py-1 text-right font-mono tabular-nums text-[#94a0b2]">
                      {formatLength(track.duration)}
                    </td>
                    <td className="px-1 py-1 text-center">
                      <div className="inline-flex items-center gap-px">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => onRateTrack(track.id, star)}
                            className="p-px"
                            title={`Rate ${star} star${star > 1 ? 's' : ''}`}
                          >
                            <Star
                              size={10}
                              className={
                                star <= track.rating
                                  ? 'text-[#f59e0b] fill-[#f59e0b]'
                                  : 'text-[#3a4352]'
                              }
                            />
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="px-1 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => onDeleteTrack(track.id)}
                        className="opacity-40 group-hover:opacity-100 p-1 text-[#7f8ca1] hover:text-[#ef4444]"
                        title="Delete track"
                      >
                        <Trash2 size={11} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
