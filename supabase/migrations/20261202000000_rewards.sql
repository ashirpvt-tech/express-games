-- WaschEngel Express Games: Level 3 reward vouchers (€5 off the next wash).
-- Additive only: creates new tables and functions. Existing games, players and
-- scores are not changed. Safe to run twice.
--
-- Flow: after submit_game_score has accepted (and, for Memory/Sudoku, the
-- server has recomputed) a score, the Next.js server calls issue_reward with
-- that score id. The database checks the score itself against reward_rules,
-- so a voucher is never issued for a score the browser merely claims.
-- Staff look up and redeem codes through check_reward / redeem_reward; a code
-- can only be redeemed once.
--
-- Rules (change the constants in issue_reward if needed):
--   * one voucher per player and per device every 30 days
--   * at most 15 vouchers per IP address (salted hash) per 24 hours
--   * vouchers are valid for 30 days

-- ---------------------------------------------------------------------------
-- Minimum verified score per game that counts as "Level 3 reached"
-- (mirrors REWARD_MIN_SCORE in src/lib/levels.ts)
-- ---------------------------------------------------------------------------
create table if not exists public.reward_rules (
  game_id    text primary key references public.games (id),
  min_score  integer not null check (min_score > 0)
);

insert into public.reward_rules (game_id, min_score) values
  ('memory_match', 600),
  ('sudoku',         1),
  ('snake',        150),
  ('bubble',       350),
  ('interior',     600)
on conflict (game_id) do update set min_score = excluded.min_score;

-- ---------------------------------------------------------------------------
-- Vouchers
-- ---------------------------------------------------------------------------
create table if not exists public.rewards (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique check (code ~ '^WE-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$'),
  player_id    uuid not null references public.players (id) on delete cascade,
  score_id     uuid not null unique references public.game_scores (id) on delete cascade,
  game_id      text not null references public.games (id),
  score        integer not null,
  amount_eur   integer not null default 5 check (amount_eur > 0),
  device_hash  text,             -- sha256 of a random id in an httpOnly cookie
  client_hash  text,             -- salted hash of the IP, only for limits
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  redeemed_at  timestamptz
);
create index if not exists rewards_player_created_idx on public.rewards (player_id, created_at desc);
create index if not exists rewards_device_created_idx on public.rewards (device_hash, created_at desc);
create index if not exists rewards_client_created_idx on public.rewards (client_hash, created_at desc);

-- Failed staff PIN attempts (lockout against guessing)
create table if not exists public.staff_pin_failures (
  id           bigint generated always as identity primary key,
  client_hash  text not null,
  created_at   timestamptz not null default now()
);
create index if not exists staff_pin_failures_client_idx on public.staff_pin_failures (client_hash, created_at desc);

alter table public.reward_rules        enable row level security;
alter table public.rewards             enable row level security;
alter table public.staff_pin_failures  enable row level security;
revoke all on public.reward_rules, public.rewards, public.staff_pin_failures from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Code generator: WE-XXXX-XXXX from 32 unambiguous characters
-- ---------------------------------------------------------------------------
create or replace function public._new_reward_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  -- gen_random_uuid() is cryptographically random; skip the version/variant bytes 6-9
  b bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  idx constant integer[] := array[0, 1, 2, 3, 4, 5, 10, 11];
  i integer;
  s text := '';
begin
  foreach i in array idx loop
    s := s || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
  end loop;
  return 'WE-' || substr(s, 1, 4) || '-' || substr(s, 5, 4);
end;
$$;

-- ---------------------------------------------------------------------------
-- issue_reward: called by the server right after a score was saved.
-- status: won | already_won (returns the existing active voucher, if any)
--         | not_eligible | limit_reached
-- ---------------------------------------------------------------------------
create or replace function public.issue_reward(
  p_score_id uuid, p_player_id uuid, p_token_hash text, p_device_hash text, p_client_hash text)
returns table (status text, code text, game_id text, created_at timestamptz, expires_at timestamptz, redeemed_at timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
declare
  cooldown   constant interval := interval '30 days';
  valid_for  constant interval := interval '30 days';
  ip_per_day constant integer  := 15;
  v_score    public.game_scores%rowtype;
  v_min      integer;
  v_reward   public.rewards%rowtype;
  v_code     text;
begin
  perform public._check_player(p_player_id, p_token_hash);

  select * into v_score from public.game_scores gs where gs.id = p_score_id;
  if not found or v_score.player_id <> p_player_id then
    raise exception 'invalid_score' using errcode = 'P0001';
  end if;
  if v_score.created_at < now() - interval '15 minutes' then
    raise exception 'session_expired' using errcode = 'P0001';
  end if;

  select rr.min_score into v_min from public.reward_rules rr where rr.game_id = v_score.game_id;
  if v_min is null or v_score.score < v_min then
    return query select 'not_eligible'::text, null::text, v_score.game_id, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  -- serialise per player and per device so two quick requests can't both win
  perform pg_advisory_xact_lock(hashtext('reward:p:' || p_player_id::text));
  if p_device_hash is not null then
    perform pg_advisory_xact_lock(hashtext('reward:d:' || p_device_hash));
  end if;

  -- same score asked twice: return the same voucher
  select * into v_reward from public.rewards r where r.score_id = p_score_id;
  if found then
    return query select 'won'::text, v_reward.code, v_reward.game_id, v_reward.created_at, v_reward.expires_at, v_reward.redeemed_at;
    return;
  end if;

  -- one voucher per player / device per cooldown period
  select * into v_reward from public.rewards r
   where r.created_at > now() - cooldown
     and (r.player_id = p_player_id or (p_device_hash is not null and r.device_hash = p_device_hash))
   order by r.created_at desc limit 1;
  if found then
    return query select 'already_won'::text,
      case when r2.player_id = p_player_id then r2.code end,  -- only show the code to its owner
      r2.game_id, r2.created_at, r2.expires_at, r2.redeemed_at
      from public.rewards r2 where r2.id = v_reward.id;
    return;
  end if;

  if p_client_hash is not null and (
       select count(*) from public.rewards r
        where r.client_hash = p_client_hash and r.created_at > now() - interval '24 hours') >= ip_per_day then
    return query select 'limit_reached'::text, null::text, v_score.game_id, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  for attempt in 1..10 loop
    v_code := public._new_reward_code();
    begin
      insert into public.rewards as r (code, player_id, score_id, game_id, score, device_hash, client_hash, expires_at)
      values (v_code, p_player_id, p_score_id, v_score.game_id, v_score.score, p_device_hash, p_client_hash, now() + valid_for)
      returning * into v_reward;
      return query select 'won'::text, v_reward.code, v_reward.game_id, v_reward.created_at, v_reward.expires_at, v_reward.redeemed_at;
      return;
    exception when unique_violation then
      -- code collision (or the same score raced in): try again / return it
      select * into v_reward from public.rewards r where r.score_id = p_score_id;
      if found then
        return query select 'won'::text, v_reward.code, v_reward.game_id, v_reward.created_at, v_reward.expires_at, v_reward.redeemed_at;
        return;
      end if;
    end;
  end loop;
  raise exception 'db_error' using errcode = 'P0001';
end;
$$;

-- ---------------------------------------------------------------------------
-- get_player_rewards: the player's own vouchers (newest first)
-- ---------------------------------------------------------------------------
create or replace function public.get_player_rewards(p_player_id uuid, p_token_hash text)
returns table (code text, game_id text, score integer, amount_eur integer, created_at timestamptz, expires_at timestamptz, redeemed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._check_player(p_player_id, p_token_hash);
  return query
    select r.code, r.game_id, r.score, r.amount_eur, r.created_at, r.expires_at, r.redeemed_at
    from public.rewards r
    where r.player_id = p_player_id
    order by r.created_at desc
    limit 10;
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff: look up / redeem a code. The Next.js server checks the staff PIN.
-- redeem status: redeemed | already_redeemed | expired | not_found
-- ---------------------------------------------------------------------------
create or replace function public.check_reward(p_code text)
returns table (code text, game_id text, display_name text, score integer, amount_eur integer,
               created_at timestamptz, expires_at timestamptz, redeemed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.code, r.game_id, p.display_name, r.score, r.amount_eur, r.created_at, r.expires_at, r.redeemed_at
  from public.rewards r join public.players p on p.id = r.player_id
  where r.code = p_code;
$$;

create or replace function public.redeem_reward(p_code text)
returns table (status text, code text, game_id text, display_name text, score integer, amount_eur integer,
               created_at timestamptz, expires_at timestamptz, redeemed_at timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_reward public.rewards%rowtype;
  v_status text;
begin
  -- atomic: only one request can flip redeemed_at from null
  update public.rewards r set redeemed_at = now()
   where r.code = p_code and r.redeemed_at is null and r.expires_at > now()
  returning * into v_reward;
  if found then
    v_status := 'redeemed';
  else
    select * into v_reward from public.rewards r where r.code = p_code;
    if not found then
      return query select 'not_found'::text, p_code, null::text, null::text, null::integer, null::integer,
                          null::timestamptz, null::timestamptz, null::timestamptz;
      return;
    end if;
    v_status := case when v_reward.redeemed_at is not null then 'already_redeemed' else 'expired' end;
  end if;
  return query
    select v_status, v_reward.code, v_reward.game_id, p.display_name, v_reward.score, v_reward.amount_eur,
           v_reward.created_at, v_reward.expires_at, v_reward.redeemed_at
    from public.players p where p.id = v_reward.player_id;
end;
$$;

-- Staff PIN lockout: count recent failures / record one
create or replace function public.staff_pin_failures_recent(p_client_hash text)
returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.staff_pin_failures f
  where f.client_hash = p_client_hash and f.created_at > now() - interval '15 minutes';
$$;

create or replace function public.record_staff_pin_failure(p_client_hash text)
returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.staff_pin_failures f where f.created_at < now() - interval '1 day';
  insert into public.staff_pin_failures (client_hash) values (p_client_hash);
$$;

-- ---------------------------------------------------------------------------
-- Privileges: only the server (service_role)
-- ---------------------------------------------------------------------------
revoke all on function public._new_reward_code() from public, anon, authenticated;
revoke all on function public.issue_reward(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.get_player_rewards(uuid, text) from public, anon, authenticated;
revoke all on function public.check_reward(text) from public, anon, authenticated;
revoke all on function public.redeem_reward(text) from public, anon, authenticated;
revoke all on function public.staff_pin_failures_recent(text) from public, anon, authenticated;
revoke all on function public.record_staff_pin_failure(text) from public, anon, authenticated;

grant execute on function public._new_reward_code() to service_role;
grant execute on function public.issue_reward(uuid, uuid, text, text, text) to service_role;
grant execute on function public.get_player_rewards(uuid, text) to service_role;
grant execute on function public.check_reward(text) to service_role;
grant execute on function public.redeem_reward(text) to service_role;
grant execute on function public.staff_pin_failures_recent(text) to service_role;
grant execute on function public.record_staff_pin_failure(text) to service_role;
grant select, insert, update, delete on public.reward_rules, public.rewards, public.staff_pin_failures to service_role;
