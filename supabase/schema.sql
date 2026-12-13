-- Optional Supabase / PostgreSQL Schema + Row Level Security (RLS) for SoundCord
-- Run this in your Supabase SQL Editor if migrating from local SQLite/Prisma to Supabase.

create extension if not exists "pgcrypto";

create table if not exists public.members (
  id text primary key default encode(gen_random_bytes(12), 'hex'),
  discord_id text unique not null,
  username text not null,
  display_name text not null,
  avatar_url text not null,
  banner_color text not null default '#5865F2',
  role_label text not null default 'Member',
  favorite_platform text not null default 'stats.fm',
  bio text not null default '',
  favorite_song_youtube_id text,
  favorite_song_duration_sec integer not null default 240,
  favorite_song_clip_start integer not null default 0,
  favorite_song_clip_length integer not null default 30,
  name_font text not null default 'modern',
  name_gradient_start text,
  name_gradient_end text,
  joined_at timestamptz not null default now()
);

create table if not exists public.recaps (
  id text primary key default encode(gen_random_bytes(12), 'hex'),
  member_id text not null references public.members(id) on delete cascade,
  platform text not null check (platform in ('tunesimo', 'stats.fm', 'spotify_listening_stats')),
  timeframe text not null check (timeframe in ('weekly', 'monthly')),
  period_label text not null,
  month_year text not null,
  image_url text,
  top_artist text not null,
  top_track text not null,
  top_genre text not null,
  total_minutes integer not null default 0,
  total_streams integer not null default 0,
  top_artists_json jsonb not null default '[]'::jsonb,
  top_tracks_json jsonb not null default '[]'::jsonb,
  genres_json jsonb not null default '[]'::jsonb,
  caption text,
  raw_json jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_recaps_platform on public.recaps(platform);
create index if not exists idx_recaps_timeframe on public.recaps(timeframe);
create index if not exists idx_recaps_month_year on public.recaps(month_year);
create index if not exists idx_recaps_member_id on public.recaps(member_id);

create table if not exists public.reactions (
  id text primary key default encode(gen_random_bytes(12), 'hex'),
  recap_id text not null references public.recaps(id) on delete cascade,
  member_id text not null references public.members(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (recap_id, member_id, emoji)
);

create table if not exists public.comments (
  id text primary key default encode(gen_random_bytes(12), 'hex'),
  recap_id text not null references public.recaps(id) on delete cascade,
  member_id text not null references public.members(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

-- Privacy-safe public member view (excludes discord_id / private metadata)
create or replace view public.public_members as
  select id, username, display_name, avatar_url, banner_color, role_label, favorite_platform, bio, joined_at
  from public.members;

-- Enable Row Level Security (RLS) on all tables
alter table public.members enable row level security;
alter table public.recaps enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;

-- Public read policies for community feed
create policy "Public read recaps" on public.recaps for select using (true);
create policy "Public read reactions" on public.reactions for select using (true);
create policy "Public read comments" on public.comments for select using (true);
create policy "Members read own record" on public.members for select using (auth.uid()::text = id);

-- Strict ownership policies for mutations (member_id must match authenticated user)
create policy "Users insert own recaps" on public.recaps
  for insert with check (auth.uid()::text = member_id);
create policy "Users update own recaps" on public.recaps
  for update using (auth.uid()::text = member_id) with check (auth.uid()::text = member_id);
create policy "Users delete own recaps" on public.recaps
  for delete using (auth.uid()::text = member_id);

create policy "Users manage own reactions" on public.reactions
  for all using (auth.uid()::text = member_id) with check (auth.uid()::text = member_id);

create policy "Users insert own comments" on public.comments
  for insert with check (auth.uid()::text = member_id);
create policy "Users update own comments" on public.comments
  for update using (auth.uid()::text = member_id) with check (auth.uid()::text = member_id);
create policy "Users delete own comments" on public.comments
  for delete using (auth.uid()::text = member_id);
