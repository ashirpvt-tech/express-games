-- Run against a scratch database after applying migrations (see README).
-- Exercises validation, anti-cheat and leaderboard functions as service_role.
\set ON_ERROR_STOP 1
set role service_role;
create temp table t_ids as
  select (select id from public.create_player('Alex M.', repeat('a',64), 'ip1')) as alex,
         (select id from public.create_player('Jörg Müller', repeat('b',64), 'ip1')) as joerg;
reset role;
-- helper to assert an expected error
create or replace function pg_temp.expect_err(q text, code text) returns text language plpgsql as $$
begin
  execute q;
  raise exception 'expected % but succeeded: %', code, q;
exception when raise_exception then
  if sqlerrm <> code then raise exception 'expected % got %', code, sqlerrm; end if;
  return 'ok ' || code;
end $$;
set role service_role;
select pg_temp.expect_err($$select public.create_player('<script>', repeat('c',64), 'ip2')$$, 'invalid_name');
select pg_temp.expect_err($$select public.create_player('A', repeat('c',64), 'ip2')$$, 'invalid_name');
select pg_temp.expect_err(format($$select public.start_game_session(%L, %L, 'snake')$$, (select alex from t_ids), repeat('x',64)), 'invalid_player');
select pg_temp.expect_err(format($$select public.start_game_session(%L, %L, 'tetris')$$, (select alex from t_ids), repeat('a',64)), 'invalid_game');

-- Alex plays snake; pretend 60s have passed
create temp table t_s1 as select session_id from public.start_game_session((select alex from t_ids), repeat('a',64), 'snake');
reset role;
update public.game_sessions set started_at = now() - interval '61 seconds' where id = (select session_id from t_s1);
set role service_role;
select pg_temp.expect_err(format($$select public.submit_game_score(%L,%L,%L,1805,60)$$, (select session_id from t_s1),(select alex from t_ids),repeat('a',64)), 'invalid_score');
select pg_temp.expect_err(format($$select public.submit_game_score(%L,%L,%L,125,60)$$, (select session_id from t_s1),(select alex from t_ids),repeat('a',64)), 'invalid_score');
select pg_temp.expect_err(format($$select public.submit_game_score(%L,%L,%L,120,60)$$, (select session_id from t_s1),(select joerg from t_ids),repeat('b',64)), 'invalid_session');
select 'ok submit' from public.submit_game_score((select session_id from t_s1),(select alex from t_ids),repeat('a',64),320,60);
select pg_temp.expect_err(format($$select public.submit_game_score(%L,%L,%L,320,60)$$, (select session_id from t_s1),(select alex from t_ids),repeat('a',64)), 'session_used');

-- Joerg submits immediately with a huge score: implausible / duration lie
create temp table t_s2 as select session_id from public.start_game_session((select joerg from t_ids), repeat('b',64), 'bubble');
select pg_temp.expect_err(format($$select public.submit_game_score(%L,%L,%L,500,30)$$, (select session_id from t_s2),(select joerg from t_ids),repeat('b',64)), 'invalid_duration');
select pg_temp.expect_err(format($$select public.submit_game_score(%L,%L,%L,500,2)$$, (select session_id from t_s2),(select joerg from t_ids),repeat('b',64)), 'implausible_score');
reset role;
update public.game_sessions set started_at = now() - interval '31 seconds' where id = (select session_id from t_s2);
set role service_role;
select 'ok bubble' from public.submit_game_score((select session_id from t_s2),(select joerg from t_ids),repeat('b',64),450,30);

-- Second Alex snake attempt (lower) must not overwrite the best; Joerg snake higher
create temp table t_s3 as select session_id from public.start_game_session((select alex from t_ids), repeat('a',64), 'snake');
create temp table t_s4 as select session_id from public.start_game_session((select joerg from t_ids), repeat('b',64), 'snake');
reset role;
update public.game_sessions set started_at = now() - interval '61 seconds' where id in ((select session_id from t_s3),(select session_id from t_s4));
set role service_role;
select 'ok' from public.submit_game_score((select session_id from t_s3),(select alex from t_ids),repeat('a',64),100,60);
select 'ok' from public.submit_game_score((select session_id from t_s4),(select joerg from t_ids),repeat('b',64),400,60);

select * from public.get_leaderboard('snake','all',10);
select * from public.get_leaderboard('snake','week',10);
select * from public.get_player_best('snake',(select alex from t_ids),'all');
select count(*) as alex_snake_attempts from public.game_scores where player_id=(select alex from t_ids) and game_id='snake';

-- rate limit: 8 sessions per minute
select pg_temp.expect_err(format($$select public.start_game_session(%L,%L,'snake') from generate_series(1,10)$$,(select alex from t_ids),repeat('a',64)),'rate_limited');
reset role;

-- New games (Memory Match, Sudoku): registered with their own limits
set role service_role;
create temp table t_m1 as select session_id from public.start_game_session((select alex from t_ids), repeat('a',64), 'memory_match');
create temp table t_m2 as select session_id from public.start_game_session((select joerg from t_ids), repeat('b',64), 'sudoku');
reset role;
update public.game_sessions set started_at = now() - interval '25 seconds' where id = (select session_id from t_m1);
update public.game_sessions set started_at = now() - interval '200 seconds' where id = (select session_id from t_m2);
set role service_role;
select pg_temp.expect_err(format($$select public.submit_game_score(%L,%L,%L,1505,20)$$, (select session_id from t_m1),(select alex from t_ids),repeat('a',64)), 'invalid_score');
select pg_temp.expect_err(format($$select public.submit_game_score(%L,%L,%L,2410,190)$$, (select session_id from t_m2),(select joerg from t_ids),repeat('b',64)), 'invalid_score');
select pg_temp.expect_err(format($$select public.submit_game_score(%L,%L,%L,1000,46)$$, (select session_id from t_m1),(select alex from t_ids),repeat('a',64)), 'invalid_duration');
select 'ok memory' from public.submit_game_score((select session_id from t_m1),(select alex from t_ids),repeat('a',64),1180,20);
select 'ok sudoku' from public.submit_game_score((select session_id from t_m2),(select joerg from t_ids),repeat('b',64),1215,190);
select * from public.get_leaderboard('memory_match','all',10);
select * from public.get_leaderboard('sudoku','week',10);
reset role;

-- anon must not touch tables or write functions
set role anon;
do $$
declare q text;
begin
  foreach q in array array[
    'select * from public.players',
    'select * from public.game_scores',
    'insert into public.game_scores(player_id,game_id,score,duration_seconds) values (gen_random_uuid(),''snake'',999,1)',
    'select public.submit_game_score(gen_random_uuid(),gen_random_uuid(),''x'',1,1)',
    'select * from public.get_leaderboard(''snake'',''all'',10)'] loop
    begin
      execute q;
      raise exception 'anon was allowed: %', q;
    exception when insufficient_privilege then
      raise notice 'ok denied: %', q;
    end;
  end loop;
end $$;
reset role;
select 'ALL DB CHECKS PASSED' as result;
