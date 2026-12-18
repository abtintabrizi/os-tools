begin;

create extension if not exists pg_cron;

-- Run once daily at 17:00 UTC (12:00 Eastern standard time).
select cron.schedule(
  'ranked-daily-statistics',
  '0 17 * * *',
  'select public.aggregate_ranked_daily_stats();'
);

commit;
