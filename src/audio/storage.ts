import type { Playlist, Track } from '../types/dj';

const DB_NAME = 'deckpulse_pro_audio_db';
const DB_VERSION = 1;
const STORE_TRACKS = 'track_blobs';
const STORE_SFX = 'sfx_blobs';

const KEY_PLAYLISTS = 'deckpulse_playlists_v1';
const KEY_TRACKS = 'deckpulse_custom_tracks_v1';
const KEY_RATINGS = 'deckpulse_ratings_v1';

let cachedDb: IDBDatabase | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (cachedDb) return Promise.resolve(cachedDb);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS);
      }
      if (!db.objectStoreNames.contains(STORE_SFX)) {
        db.createObjectStore(STORE_SFX);
      }
    };
    req.onsuccess = () => {
      cachedDb = req.result;
      cachedDb.onclose = () => {
        cachedDb = null;
      };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioBlob(id: string, blob: Blob, kind: 'track' | 'sfx' = 'track'): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(kind === 'track' ? STORE_TRACKS : STORE_SFX, 'readwrite');
      tx.objectStore(kind === 'track' ? STORE_TRACKS : STORE_SFX).put(blob, id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function loadAudioBlob(id: string, kind: 'track' | 'sfx' = 'track'): Promise<Blob | null> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(kind === 'track' ? STORE_TRACKS : STORE_SFX, 'readonly');
      const req = tx.objectStore(kind === 'track' ? STORE_TRACKS : STORE_SFX).get(id);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteAudioBlob(id: string, kind: 'track' | 'sfx' = 'track') {
  try {
    const db = await openDb();
    return new Promise<void>((resolve) => {
      const tx = db.transaction(kind === 'track' ? STORE_TRACKS : STORE_SFX, 'readwrite');
      tx.objectStore(kind === 'track' ? STORE_TRACKS : STORE_SFX).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export function savePlaylists(playlists: Playlist[]) {
  try {
    localStorage.setItem(KEY_PLAYLISTS, JSON.stringify(playlists));
  } catch {
    // ignore quota
  }
}

export function loadPlaylists(): Playlist[] {
  try {
    const raw = localStorage.getItem(KEY_PLAYLISTS);
    if (!raw) {
      return [
        {
          id: 'pl-warmup',
          name: 'Warm-Up Deep House',
          trackIds: ['builtin-midnight-drive', 'builtin-velvet-groove', 'builtin-amber-fade'],
          createdAt: Date.now() - 86400000,
        },
        {
          id: 'pl-peak',
          name: 'Peak Hour Club Set',
          trackIds: ['builtin-crimson-pulse', 'builtin-solar-echo', 'builtin-night-transit'],
          createdAt: Date.now() - 43200000,
        },
      ];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Playlist[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomTrackMeta(tracks: Track[]) {
  try {
    localStorage.setItem(KEY_TRACKS, JSON.stringify(tracks));
  } catch {
    // ignore
  }
}

export function loadCustomTrackMeta(): Track[] {
  try {
    const raw = localStorage.getItem(KEY_TRACKS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Track[]) : [];
  } catch {
    return [];
  }
}

export function saveRatings(ratings: Record<string, number>) {
  try {
    localStorage.setItem(KEY_RATINGS, JSON.stringify(ratings));
  } catch {
    // ignore
  }
}

export function loadRatings(): Record<string, number> {
  try {
    const raw = localStorage.getItem(KEY_RATINGS);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}
