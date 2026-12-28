import React, { useState } from 'react';
import {
  Folder,
  Music,
  Video,
  Monitor,
  Box,
  Disc,
  HardDrive,
  Library,
  Globe,
  Cloud,
  Radio,
  WifiOff,
  ListMusic,
  Plus,
  Trash2,
} from 'lucide-react';
import type { BrowserSection, Playlist } from '../types/dj';

interface BrowserSidebarProps {
  activeSection: BrowserSection | string; // string for `playlist:<id>`
  playlists: Playlist[];
  trackCounts: Record<string, number>;
  onSelect: (section: BrowserSection | string) => void;
  onCreatePlaylist: (name: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onDropTrackToPlaylist: (playlistId: string, trackId: string) => void;
}

const TREE_ITEMS: Array<{ id: BrowserSection; label: string; icon: React.ReactNode }> = [
  { id: 'local', label: 'Local Music', icon: <Folder size={13} /> },
  { id: 'music', label: 'Music', icon: <Music size={13} /> },
  { id: 'videos', label: 'Videos', icon: <Video size={13} /> },
  { id: 'desktop', label: 'Desktop', icon: <Monitor size={13} /> },
  { id: 'crates', label: 'Crates', icon: <Box size={13} /> },
  { id: 'itunes', label: 'iTunes', icon: <Disc size={13} /> },
  { id: 'drives', label: 'Drives', icon: <HardDrive size={13} /> },
  { id: 'recordbox', label: 'RecordBox', icon: <Library size={13} /> },
  { id: 'online', label: 'Online Music', icon: <Globe size={13} /> },
  { id: 'soundcloud', label: 'SoundCloud', icon: <Cloud size={13} /> },
  { id: 'tidal', label: 'TIDAL', icon: <Radio size={13} /> },
  { id: 'offline', label: 'Offline Cache', icon: <WifiOff size={13} /> },
];

export const BrowserSidebar: React.FC<BrowserSidebarProps> = ({
  activeSection,
  playlists,
  trackCounts,
  onSelect,
  onCreatePlaylist,
  onDeletePlaylist,
  onDropTrackToPlaylist,
}) => {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [hoverPlaylist, setHoverPlaylist] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed) {
      onCreatePlaylist(trimmed);
      setNewName('');
      setCreating(false);
    }
  };

  return (
    <aside className="dj-panel rounded-md h-full flex flex-col min-w-0 overflow-hidden select-none">
      <div className="px-2.5 py-1.5 border-b border-[#222833] text-[10.5px] font-semibold text-[#9aa7bc] tracking-wide flex items-center justify-between shrink-0">
        <span>Browser</span>
        <span className="font-mono text-[9.5px] text-[#667388] tabular-nums">
          {trackCounts.local ?? 0}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto py-1 px-1 space-y-0.5">
        {TREE_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-[3px] text-[11px] text-left transition-colors ${
                isActive
                  ? 'bg-[#1f334b] text-[#7cc4ff] font-semibold'
                  : 'text-[#b1bccf] hover:bg-[#1e242e] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className={isActive ? 'text-[#2997ff]' : 'text-[#738096]'}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </span>
              {trackCounts[item.id] > 0 && (
                <span className="font-mono text-[9px] text-[#667388] tabular-nums">
                  {trackCounts[item.id]}
                </span>
              )}
            </button>
          );
        })}

        {/* Playlists Section */}
        <div className="pt-2 mt-1.5 border-t border-[#222833]">
          <div className="flex items-center justify-between px-2 pb-1">
            <span className="text-[10px] font-semibold text-[#8c99ae] flex items-center gap-1.5">
              <ListMusic size={11} />
              <span>Playlists</span>
            </span>
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="p-0.5 rounded hover:bg-[#242b36] text-[#8d9ab0] hover:text-white"
              title="Create New Playlist"
            >
              <Plus size={12} />
            </button>
          </div>

          {creating && (
            <form onSubmit={handleSubmit} className="px-1.5 pb-1.5 flex gap-1">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Playlist name..."
                autoFocus
                className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-[#0c0f14] border border-[#2c3442] text-[10.5px] text-white outline-none focus:border-[#2997ff]"
              />
              <button
                type="submit"
                className="px-1.5 py-0.5 rounded bg-[#1d6fd6] text-[9.5px] font-semibold text-white"
              >
                Add
              </button>
            </form>
          )}

          {playlists.map((pl) => {
            const key = `playlist:${pl.id}`;
            const isActive = activeSection === key;
            const isDrop = hoverPlaylist === pl.id;
            return (
              <div
                key={pl.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setHoverPlaylist(pl.id);
                }}
                onDragLeave={() => setHoverPlaylist(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setHoverPlaylist(null);
                  const trackId = e.dataTransfer.getData('text/deckpulse-track-id');
                  if (trackId) onDropTrackToPlaylist(pl.id, trackId);
                }}
                className={`group flex items-center justify-between gap-1 px-2 py-1 rounded-[3px] text-[11px] transition-colors ${
                  isDrop
                    ? 'bg-[#2997ff]/25 border border-[#2997ff]'
                    : isActive
                    ? 'bg-[#1f334b] text-[#7cc4ff] font-semibold'
                    : 'text-[#b1bccf] hover:bg-[#1e242e] hover:text-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(key)}
                  className="flex-1 flex items-center justify-between gap-1 min-w-0 text-left"
                >
                  <span className="truncate">{pl.name}</span>
                  <span className="font-mono text-[9px] text-[#667388] tabular-nums">
                    {pl.trackIds.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePlaylist(pl.id)}
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-[#758298] hover:text-[#ef4444] transition-opacity"
                  title="Delete playlist"
                >
                  <Trash2 size={10} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
