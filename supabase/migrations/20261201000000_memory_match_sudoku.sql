-- WaschEngel Express Games: add Memory Match and Sudoku.
-- Additive only: registers the two new game ids and their score limits.
-- Existing games, players and scores are not touched. Safe to run twice.
--
-- Memory Match and Sudoku scores are recomputed on the server from the
-- player's moves (taps / finished grid) before they reach submit_game_score;
-- the limits below are an extra safety net inside the database.

insert into public.games (id, name, duration_seconds, max_score, max_points_per_second, flat_bonus, score_step) values
  ('memory_match', 'WaschEngel Memory Match',  45, 1500, 100, 1000, 10),
  ('sudoku',       'WaschEngel Sudoku',       600, 2400,   1, 2400,  5)
on conflict (id) do update set
  name = excluded.name,
  duration_seconds = excluded.duration_seconds,
  max_score = excluded.max_score,
  max_points_per_second = excluded.max_points_per_second,
  flat_bonus = excluded.flat_bonus,
  score_step = excluded.score_step;
