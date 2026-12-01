-- Reward voucher checks (run after the migrations, see run-local.sh).
\set ON_ERROR_STOP 1
create or replace function pg_temp.expect_err(q text, code text) returns text language plpgsql as $$
begin
  execute q;
  raise exception 'expected % but succeeded: %', code, q;
exception when raise_exception then
  if sqlerrm <> code then raise exception 'expected % got %', code, sqlerrm; end if;
  return 'ok ' || code;
end $$;
create or replace function pg_temp.assert(ok boolean, msg text) returns text language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'assertion failed: %', msg; end if;
  return 'ok ' || msg;
end $$;

set role service_role;
create temp table r_ids as
  select (select id from public.create_player('Rita', repeat('r',64), 'rip1')) as rita,
         (select id from public.create_player('Sam', repeat('s',64), 'rip1')) as sam,
         (select id from public.create_player('Rita2', repeat('t',64), 'rip1')) as rita2;
create temp table r_sess as
  select (select session_id from public.start_game_session((select rita from r_ids), repeat('r',64), 'snake')) as low,
         (select session_id from public.start_game_session((select rita from r_ids), repeat('r',64), 'snake')) as high,
         (select session_id from public.start_game_session((select rita from r_ids), repeat('r',64), 'bubble')) as again,
         (select session_id from public.start_game_session((select sam from r_ids), repeat('s',64), 'bubble')) as sam1,
         (select session_id from public.start_game_session((select rita2 from r_ids), repeat('t',64), 'snake')) as dev;
reset role;
update public.game_sessions set started_at = now() - interval '61 seconds';
set role service_role;
create temp table r_scores as
  select (select score_id from public.submit_game_score((select low from r_sess),(select rita from r_ids),repeat('r',64),140,60)) as low,
         (select score_id from public.submit_game_score((select high from r_sess),(select rita from r_ids),repeat('r',64),150,60)) as high,
         (select score_id from public.submit_game_score((select again from r_sess),(select rita from r_ids),repeat('r',64),400,30)) as again,
         (select score_id from public.submit_game_score((select sam1 from r_sess),(select sam from r_ids),repeat('s',64),340,30)) as sam1,
         (select score_id from public.submit_game_score((select dev from r_sess),(select rita2 from r_ids),repeat('t',64),200,60)) as dev;

-- wrong token / someone else's score
select pg_temp.expect_err(format($$select public.issue_reward(%L,%L,%L,'d1','rip1')$$,(select high from r_scores),(select rita from r_ids),repeat('x',64)),'invalid_player');
select pg_temp.expect_err(format($$select public.issue_reward(%L,%L,%L,'d2','rip1')$$,(select high from r_scores),(select sam from r_ids),repeat('s',64)),'invalid_score');
-- below Level 3 (snake 140 < 150, bubble 340 < 350)
select pg_temp.assert((select status from public.issue_reward((select low from r_scores),(select rita from r_ids),repeat('r',64),'d1','rip1')) = 'not_eligible', 'snake 140 not eligible');
select pg_temp.assert((select status from public.issue_reward((select sam1 from r_scores),(select sam from r_ids),repeat('s',64),'d2','rip1')) = 'not_eligible', 'bubble 340 not eligible');
-- Level 3: wins, same score again returns the same code
create temp table r_win as select * from public.issue_reward((select high from r_scores),(select rita from r_ids),repeat('r',64),'d1','rip1');
select pg_temp.assert((select status from r_win) = 'won' and (select code from r_win) ~ '^WE-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$', 'won with valid code');
select pg_temp.assert((select code from public.issue_reward((select high from r_scores),(select rita from r_ids),repeat('r',64),'d1','rip1')) = (select code from r_win), 'idempotent');
-- second Level 3 run within 30 days: already_won with the same code, no new row
select pg_temp.assert((select status || ':' || code from public.issue_reward((select again from r_scores),(select rita from r_ids),repeat('r',64),'d1','rip1')) = 'already_won:' || (select code from r_win), 'one per player');
-- new name on the same device: already_won, but the other player's code is hidden
select pg_temp.assert((select status || ':' || coalesce(code,'hidden') from public.issue_reward((select dev from r_scores),(select rita2 from r_ids),repeat('t',64),'d1','rip1')) = 'already_won:hidden', 'one per device');
select pg_temp.assert((select count(*) from public.rewards) = 1, 'only one voucher row');
select pg_temp.assert((select count(*) from public.get_player_rewards((select rita from r_ids), repeat('r',64))) = 1, 'player sees voucher');
select pg_temp.expect_err(format($$select public.get_player_rewards(%L,%L)$$,(select rita from r_ids),repeat('x',64)),'invalid_player');

-- staff: check, redeem once, second redeem refused
select pg_temp.assert((select display_name from public.check_reward((select code from r_win))) = 'Rita', 'check shows player');
select pg_temp.assert((select status from public.redeem_reward((select code from r_win))) = 'redeemed', 'redeemed');
select pg_temp.assert((select status from public.redeem_reward((select code from r_win))) = 'already_redeemed', 'no double use');
select pg_temp.assert((select status from public.redeem_reward('WE-AAAA-AAAA')) = 'not_found', 'unknown code');
reset role;
update public.rewards set expires_at = now() - interval '1 second', redeemed_at = null;
set role service_role;
select pg_temp.assert((select status from public.redeem_reward((select code from r_win))) = 'expired', 'expired');

-- staff PIN lockout counter
select public.record_staff_pin_failure('staffip') from generate_series(1,3);
select pg_temp.assert(public.staff_pin_failures_recent('staffip') = 3, 'pin failures counted');
reset role;

set role anon;
do $$
declare q text;
begin
  foreach q in array array[
    'select * from public.rewards',
    'select * from public.reward_rules',
    'update public.rewards set redeemed_at = null',
    'select public.redeem_reward(''WE-AAAA-AAAA'')',
    'select public.check_reward(''WE-AAAA-AAAA'')',
    'select public.issue_reward(gen_random_uuid(),gen_random_uuid(),''x'',null,null)'] loop
    begin
      execute q;
      raise exception 'anon was allowed: %', q;
    exception when insufficient_privilege then
      raise notice 'ok denied: %', q;
    end;
  end loop;
end $$;
reset role;
select 'ALL REWARD CHECKS PASSED' as result;
