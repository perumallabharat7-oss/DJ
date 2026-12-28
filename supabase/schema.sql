-- DeckPulse Pro — Complete Supabase PostgreSQL + Storage Schema
-- Paste this into Supabase Dashboard -> SQL Editor -> New Query -> Run

create extension if not exists "pgcrypto";

-- 1. Tracks library table
create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  title text not null,
  artist text not null default 'Unknown Artist',
  remix text not null default 'Original Mix',
  bpm numeric(5, 1) not null default 124.0,
  musical_key text not null default '8A',
  duration numeric(8, 2) not null default 0,
  rating smallint not null default 0 check (rating between 0 and 5),
  storage_path text,
  audio_url text,
  artwork_url text,
  created_at timestamptz not null default now()
);

-- 2. Playlists table
create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

-- 3. Playlist <-> Track junction table
create table if not exists public.playlist_tracks (
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  track_id uuid not null references public.tracks(id) on delete cascade,
  position integer not null default 0,
  added_at timestamptz not null default now(),
  primary key (playlist_id, track_id)
);

-- 4. Hot cues per track
create table if not exists public.hot_cues (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  slot smallint not null check (slot between 1 and 8),
  position_seconds numeric(10, 3) not null,
  label text,
  color text default '#f59e0b',
  unique (track_id, user_id, slot)
);

-- 5. Custom SFX sampler pads
create table if not exists public.custom_sfx (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  slot smallint not null,
  name text not null,
  storage_path text not null,
  audio_url text not null,
  created_at timestamptz not null default now()
);

-- 6. Storage bucket for MP3 / WAV tracks and SFX
insert into storage.buckets (id, name, public)
values ('dj-tracks', 'dj-tracks', true)
on conflict (id) do nothing;

-- 7. Enable Row Level Security
alter table public.tracks enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_tracks enable row level security;
alter table public.hot_cues enable row level security;
alter table public.custom_sfx enable row level security;

-- 8. RLS Policies (safe to re-run)
drop policy if exists "Authenticated users read tracks" on public.tracks;
create policy "Authenticated users read tracks"
  on public.tracks for select
  using (auth.role() = 'authenticated' or user_id is null);

drop policy if exists "Users manage own tracks" on public.tracks;
create policy "Users manage own tracks"
  on public.tracks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own playlists" on public.playlists;
create policy "Users manage own playlists"
  on public.playlists for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own playlist tracks" on public.playlist_tracks;
create policy "Users manage own playlist tracks"
  on public.playlist_tracks for all
  using (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "Users manage own hot cues" on public.hot_cues;
create policy "Users manage own hot cues"
  on public.hot_cues for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own custom sfx" on public.custom_sfx;
create policy "Users manage own custom sfx"
  on public.custom_sfx for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 9. Storage policies for dj-tracks bucket
drop policy if exists "Public read dj-tracks" on storage.objects;
create policy "Public read dj-tracks"
  on storage.objects for select
  using (bucket_id = 'dj-tracks');

drop policy if exists "Authenticated upload dj-tracks" on storage.objects;
create policy "Authenticated upload dj-tracks"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'dj-tracks');

drop policy if exists "Authenticated delete own dj-tracks" on storage.objects;
create policy "Authenticated delete own dj-tracks"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'dj-tracks' and owner = auth.uid());
