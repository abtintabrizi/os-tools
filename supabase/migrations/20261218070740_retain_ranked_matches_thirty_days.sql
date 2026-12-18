begin;

-- Expire entire UTC days so archived daily totals are never rebuilt from a partial day.
create function public.refresh_ranked_stats_and_expire_matches()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  today_utc date := (now() at time zone 'UTC')::date;
  cutoff date := today_utc - 30;
  oldest_expired date;
  refresh_start date := today_utc - 7;
  missing_day date;
  refresh_result jsonb;
  expired_result jsonb;
  deleted_matches bigint;
begin
  -- Keep final aggregation and deletion in the same transaction as each other.
  perform pg_advisory_xact_lock(hashtext('public.ingest_ranked_batch'));

  -- Catch up missed refreshes for retained dates, even after a prolonged outage.
  with counts as (
    select (estimated_played_at at time zone 'UTC')::date as day,
      coalesce(average_tier, 'Unknown') as average_tier, count(*) as matches
    from public.ranked_matches
    where estimated_played_at >= (cutoff::timestamp at time zone 'UTC')
    group by 1, 2
  )
  select min(c.day) into missing_day
  from counts c
  left join public.ranked_daily_matches d using (day, average_tier)
  where c.matches is distinct from d.matches;

  refresh_start := greatest(cutoff, least(refresh_start, coalesce(missing_day, refresh_start)));
  refresh_result := public.aggregate_ranked_daily_stats(refresh_start, today_utc);

  select min((estimated_played_at at time zone 'UTC')::date) into oldest_expired
  from public.ranked_matches
  where estimated_played_at < (cutoff::timestamp at time zone 'UTC');

  if oldest_expired is not null then
    expired_result := public.aggregate_ranked_daily_stats(oldest_expired, cutoff - 1);

    delete from public.ranked_matches
    where estimated_played_at < (cutoff::timestamp at time zone 'UTC');
  end if;

  get diagnostics deleted_matches = row_count;

  return jsonb_build_object('cutoff_utc', cutoff, 'refresh', refresh_result,
    'expired_refresh', expired_result, 'deleted_matches',
    case when oldest_expired is null then 0 else deleted_matches end);
end;
$$;

-- Retention runs as the database owner through Cron, not through the collector API.
revoke all on function public.refresh_ranked_stats_and_expire_matches()
from public, anon, authenticated, service_role;

select cron.schedule(
  'ranked-daily-statistics',
  '0 17 * * *',
  'select public.refresh_ranked_stats_and_expire_matches();'
);

commit;
