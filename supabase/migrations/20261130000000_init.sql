-- WaschEngel Express Games: initial schema
-- Tables: games (rules), players, game_sessions (anti-cheat), game_scores
-- All writes go through SECURITY DEFINER functions that only the service role
-- (used by the Next.js server) may execute. The browser never writes directly.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Game rules (used by the anti-cheat checks)
-- ---------------------------------------------------------------------------
create table if not exists public.games (
  id                     text primary key,
  name                   text not null,
  duration_seconds       integer not null check (duration_seconds between 10 and 600),
  max_score              integer not null check (max_score > 0),
  max_points_per_second  numeric not null check (max_points_per_second > 0),
  flat_bonus             integer not null default 0 check (flat_bonus >= 0),
  score_step             integer not null default 1 check (score_step > 0)
);

insert into public.games (id, name, duration_seconds, max_score, max_points_per_second, flat_bonus, score_step) values
  ('snake',    'WaschEngel Snake',             60, 1800,  30,  20, 10),
  ('bubble',   'Bubble Pop Challenge',         30, 1800,  60,   0,  5),
  ('interior', 'Interior Cleaning Challenge',  45, 1500, 100, 900,  1)
on conflict (id) do update set
  name = excluded.name,
  duration_seconds = excluded.duration_seconds,
  max_score = excluded.max_score,
  max_points_per_second = excluded.max_points_per_second,
  flat_bonus = excluded.flat_bonus,
  score_step = excluded.score_step;

-- ---------------------------------------------------------------------------
-- Players (no accounts: a display name plus a secret device token)
-- ---------------------------------------------------------------------------
create table if not exists public.players (
  id            uuid primary key default gen_random_uuid(),
  display_name  text not null check (char_length(display_name) between 2 and 20),
  token_hash    text not null,              -- sha256 of the secret kept on the player's phone
  client_hash   text,                       -- salted hash of the IP, only for rate limiting
  created_at    timestamptz not null default now()
);
create index if not exists players_client_created_idx on public.players (client_hash, created_at desc);

-- ---------------------------------------------------------------------------
-- Game sessions: issued by the server when a game starts
-- ---------------------------------------------------------------------------
create table if not exists public.game_sessions (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references public.players (id) on delete cascade,
  game_id       text not null references public.games (id),
  started_at    timestamptz not null default now(),
  submitted_at  timestamptz
);
create index if not exists game_sessions_player_started_idx on public.game_sessions (player_id, started_at desc);

-- ---------------------------------------------------------------------------
-- Scores: one row per completed attempt (history is never overwritten)
-- ---------------------------------------------------------------------------
create table if not exists public.game_scores (
  id                uuid primary key default gen_random_uuid(),
  player_id         uuid not null references public.players (id) on delete cascade,
  game_id           text not null references public.games (id),
  session_id        uuid unique references public.game_sessions (id) on delete set null,
  score             integer not null check (score >= 0),
  duration_seconds  integer not null check (duration_seconds between 0 and 600),
  created_at        timestamptz not null default now()
);
create index if not exists game_scores_game_score_idx   on public.game_scores (game_id, score desc, created_at asc);
create index if not exists game_scores_game_created_idx on public.game_scores (game_id, created_at desc);
create index if not exists game_scores_player_game_idx  on public.game_scores (player_id, game_id, score desc);

-- ---------------------------------------------------------------------------
-- Row Level Security: lock everything down. No direct table access for
-- anon/authenticated. Reads/writes happen through the functions below.
-- ---------------------------------------------------------------------------
alter table public.games          enable row level security;
alter table public.players        enable row level security;
alter table public.game_sessions  enable row level security;
alter table public.game_scores    enable row level security;

drop policy if exists "games are public" on public.games;
create policy "games are public" on public.games for select to anon, authenticated using (true);

revoke all on public.players, public.game_sessions, public.game_scores from anon, authenticated;
revoke insert, update, delete on public.games from anon, authenticated;
grant select on public.games to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public._week_start() returns timestamptz
language sql stable set search_path = '' as $$
  select (date_trunc('week', now() at time zone 'Europe/Berlin')) at time zone 'Europe/Berlin';
$$;

create or replace function public._check_player(p_player_id uuid, p_token_hash text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.players where id = p_player_id and token_hash = p_token_hash) then
    raise exception 'invalid_player' using errcode = 'P0001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- create_player: validates the name and rate limits per client
-- ---------------------------------------------------------------------------
create or replace function public.create_player(p_display_name text, p_token_hash text, p_client_hash text)
returns table (id uuid, display_name text, created_at timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_display_name, '')), '\s+', ' ', 'g');
begin
  if char_length(v_name) < 2 or char_length(v_name) > 20
     or v_name !~ '^[[:alnum:]ÄÖÜäöüßÀ-ÿ][[:alnum:]ÄÖÜäöüßÀ-ÿ .''_-]*$' then
    raise exception 'invalid_name' using errcode = 'P0001';
  end if;
  if p_token_hash is null or char_length(p_token_hash) <> 64 then
    raise exception 'invalid_token' using errcode = 'P0001';
  end if;
  if p_client_hash is not null and (
       select count(*) from public.players pl
       where pl.client_hash = p_client_hash and pl.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  return query
    insert into public.players as pl (display_name, token_hash, client_hash)
    values (v_name, p_token_hash, p_client_hash)
    returning pl.id, pl.display_name, pl.created_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- start_game_session: issues a session with a trusted server start time
-- ---------------------------------------------------------------------------
create or replace function public.start_game_session(p_player_id uuid, p_token_hash text, p_game_id text)
returns table (session_id uuid, started_at timestamptz, duration_seconds integer)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_game public.games%rowtype;
begin
  perform public._check_player(p_player_id, p_token_hash);
  select * into v_game from public.games g where g.id = p_game_id;
  if not found then
    raise exception 'invalid_game' using errcode = 'P0001';
  end if;
  if (select count(*) from public.game_sessions s
      where s.player_id = p_player_id and s.started_at > now() - interval '1 minute') >= 8 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  return query
    insert into public.game_sessions as s (player_id, game_id)
    values (p_player_id, p_game_id)
    returning s.id, s.started_at, v_game.duration_seconds;
end;
$$;

-- ---------------------------------------------------------------------------
-- submit_game_score: the trusted anti-cheat gate. Every attempt is inserted.
-- ---------------------------------------------------------------------------
create or replace function public.submit_game_score(
  p_session_id uuid, p_player_id uuid, p_token_hash text, p_score integer, p_duration_seconds integer)
returns table (score_id uuid, game_id text, score integer, created_at timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_session public.game_sessions%rowtype;
  v_game    public.games%rowtype;
  v_elapsed numeric;
  v_effective numeric;
  v_cap numeric;
begin
  perform public._check_player(p_player_id, p_token_hash);

  select * into v_session from public.game_sessions s where s.id = p_session_id for update;
  if not found or v_session.player_id <> p_player_id then
    raise exception 'invalid_session' using errcode = 'P0001';
  end if;
  if v_session.submitted_at is not null then
    raise exception 'session_used' using errcode = 'P0001';
  end if;

  select * into v_game from public.games g where g.id = v_session.game_id;
  v_elapsed := extract(epoch from (now() - v_session.started_at));

  if v_elapsed > 900 then
    raise exception 'session_expired' using errcode = 'P0001';
  end if;
  if p_score is null or p_score < 0 or p_score > v_game.max_score
     or p_score % v_game.score_step <> 0 then
    raise exception 'invalid_score' using errcode = 'P0001';
  end if;
  if p_duration_seconds is null or p_duration_seconds < 0
     or p_duration_seconds > v_game.duration_seconds + 1
     or p_duration_seconds > v_elapsed + 3 then
    raise exception 'invalid_duration' using errcode = 'P0001';
  end if;

  -- Score must be achievable in the time actually played (server clock).
  v_effective := least(p_duration_seconds, v_elapsed + 2);
  v_cap := least(v_game.max_score, v_game.max_points_per_second * v_effective + v_game.flat_bonus);
  if p_score > v_cap then
    raise exception 'implausible_score' using errcode = 'P0001';
  end if;

  update public.game_sessions s set submitted_at = now() where s.id = p_session_id;

  return query
    insert into public.game_scores as gs (player_id, game_id, session_id, score, duration_seconds)
    values (p_player_id, v_session.game_id, p_session_id, p_score, p_duration_seconds)
    returning gs.id, gs.game_id, gs.score, gs.created_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- Leaderboards: best score per player (ties: who got there first)
-- p_period: 'week' (since Monday 00:00 Berlin time) or 'all'
-- ---------------------------------------------------------------------------
create or replace function public.get_leaderboard(p_game_id text, p_period text default 'all', p_limit integer default 10)
returns table (rank bigint, player_id uuid, display_name text, best_score integer, achieved_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with best as (
    select distinct on (gs.player_id) gs.player_id, gs.score, gs.created_at
    from public.game_scores gs
    where gs.game_id = p_game_id
      and (p_period <> 'week' or gs.created_at >= public._week_start())
    order by gs.player_id, gs.score desc, gs.created_at asc
  )
  select row_number() over (order by b.score desc, b.created_at asc) as rank,
         b.player_id, p.display_name, b.score, b.created_at
  from best b join public.players p on p.id = b.player_id
  order by b.score desc, b.created_at asc
  limit least(greatest(coalesce(p_limit, 10), 1), 100);
$$;

create or replace function public.get_player_best(p_game_id text, p_player_id uuid, p_period text default 'all')
returns table (rank bigint, best_score integer, achieved_at timestamptz, attempts bigint)
language sql stable security definer set search_path = '' as $$
  with scoped as (
    select gs.* from public.game_scores gs
    where gs.game_id = p_game_id
      and (p_period <> 'week' or gs.created_at >= public._week_start())
  ),
  mine as (
    select s.score, s.created_at from scoped s
    where s.player_id = p_player_id
    order by s.score desc, s.created_at asc limit 1
  ),
  best as (
    select distinct on (s.player_id) s.player_id, s.score, s.created_at
    from scoped s order by s.player_id, s.score desc, s.created_at asc
  )
  select (select count(*) + 1 from best b
           where b.score > m.score or (b.score = m.score and b.created_at < m.created_at)) as rank,
         m.score, m.created_at,
         (select count(*) from scoped s where s.player_id = p_player_id) as attempts
  from mine m;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges: writes only for the server (service_role)
-- ---------------------------------------------------------------------------
revoke all on function public._week_start() from public, anon, authenticated;
revoke all on function public._check_player(uuid, text) from public, anon, authenticated;
revoke all on function public.create_player(text, text, text) from public, anon, authenticated;
revoke all on function public.start_game_session(uuid, text, text) from public, anon, authenticated;
revoke all on function public.submit_game_score(uuid, uuid, text, integer, integer) from public, anon, authenticated;
revoke all on function public.get_leaderboard(text, text, integer) from public, anon, authenticated;
revoke all on function public.get_player_best(text, uuid, text) from public, anon, authenticated;

grant execute on function public._week_start() to service_role;
grant execute on function public.create_player(text, text, text) to service_role;
grant execute on function public.start_game_session(uuid, text, text) to service_role;
grant execute on function public.submit_game_score(uuid, uuid, text, integer, integer) to service_role;
grant execute on function public.get_leaderboard(text, text, integer) to service_role;
grant execute on function public.get_player_best(text, uuid, text) to service_role;
grant select, insert, update, delete on public.players, public.game_sessions, public.game_scores, public.games to service_role;
