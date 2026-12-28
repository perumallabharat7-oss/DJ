# DeckPulse Pro — Dual-Deck DJ Mixing Workstation

A full-featured professional dual-deck DJ mixing workstation built with **React + TypeScript + Vite + Web Audio API** for live zero-latency audio playback and mixing in the browser, paired with optional **Python FastAPI** and **Supabase** companion backend files for cloud storage and playlists.

## Included Features
- **Top Dual Scrolling Waveforms**: Blue (Deck A) and Red (Deck B) live zoomed waveforms with beatgrid lines, phrase ticks, hot cues, loop overlays, beat-phase alignment bar, drag scrubbing, and zoom controls.
- **Dual Independent DJ Decks**: Title, artist, album art, live BPM & Key, elapsed/remaining time, overview seek waveform, machined-metal **Jog Wheel** with real-time vinyl scratching and rim pitch bend, pitch fader (`±8%` / `±16%` / `±50%`), **Play/Pause/Cue/Sync/Keylock/Reverse**, 8 **Hot Cues**, **Auto Loop** (`¼`–`8`, IN/OUT/EXIT), **Deck FX** (Flanger, Reverb, Wahwah), and real-time **Stems Isolation** (Vocal, Instrument, Bass, Kick, HiHat).
- **Central Mixer**: `Mixer`, `Video` (live audio-reactive visualizer crossfade), `Scratch` (curve selector & instant cut), and `Master` (3-band Master EQ, limiter, live `.webm` mix recorder) tabs; dual channel strips (Gain, High/Mid/Bass with Kill switches, Filter LPF/HPF, Headphone PFL cue, Volume fader, real-time LED VU meters); horizontal **Crossfader**.
- **Music Browser & Library**: Resizable left navigation (`Local Music`, `Music`, `Videos`, `Desktop`, `Crates`, `iTunes`, `Drives`, `RecordBox`, `Online Music`, `SoundCloud`, `TIDAL`, `Offline Cache`, `Playlists`), dense sortable library table, live search, MP3/WAV upload & IndexedDB persistence, drag-and-drop to decks or playlists, ratings, and deletion.
- **Audio FX Sampler**: Real-time synthesized **Air Horn**, **Siren**, **Explosion**, **Applause**, **Laugh**, **Scratch**, plus 2 uploadable custom SFX slots.
- **Preloaded Playable Tracks**: 8 studio-synthesized electronic tracks so both decks play real music immediately on load with no external URL dependencies.

## Run in VS Code

### 1. Frontend (Live DJ Workstation)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

### 2. Optional FastAPI + Supabase Backend
1. Create a Supabase project and run `supabase/schema.sql` in the SQL Editor.
2. Create a storage bucket named `dj-tracks`.
3. Configure environment variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).
4. Start FastAPI:
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit: DeckPulse Pro DJ mixing workstation"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## Keyboard Shortcuts
- `Q` / `A`: Deck A Play / Cue
- `P` / `;`: Deck B Play / Cue
- `←` / `→`: Crossfader nudge
- `1` – `6`: Trigger SFX sampler pads
- Double-click any knob or fader to reset to default
- Right-click any hot cue pad to clear it
