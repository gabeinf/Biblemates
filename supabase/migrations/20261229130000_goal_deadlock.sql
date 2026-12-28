-- The app sends a finished goal twice at once: as the session (complete_guided_session) and as the goal (complete_daily_goal). One held the
-- player's season row and wanted the goal's, the other the other way round: Postgres ended one of them after a second, with an error,
-- and the phone sent it again later. Now whatever a player finishes waits for the same lock first, before any row.
create or replace function public.finish_in_turn() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('finish:' || new.user_id, 0));
  return new;
end $$;

drop trigger if exists finish_in_turn on public.daily_goal_completions;
create trigger finish_in_turn before insert on public.daily_goal_completions for each row execute function public.finish_in_turn();
drop trigger if exists finish_in_turn on public.guided_session_completions;
create trigger finish_in_turn before insert on public.guided_session_completions for each row execute function public.finish_in_turn();
drop trigger if exists finish_in_turn on public.reading_log;
create trigger finish_in_turn before insert on public.reading_log for each row execute function public.finish_in_turn();
drop trigger if exists finish_in_turn on public.day_completions;
create trigger finish_in_turn before insert on public.day_completions for each row execute function public.finish_in_turn();
