begin;

create function public.get_ranked_meta_patch_history(p_character text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with eligible as materialized (
    select d.*, r.rank
    from public.ranked_daily_matches d
    join public.ranked_patch_periods p on p.is_current and d.day >= p.starts_on
      and (p.ends_before is null or d.day < p.ends_before)
    cross join lateral (
      select regexp_replace(d.average_tier, '^(Low|Mid|High) ', '') as tier
    ) t
    cross join lateral (values ('All'), (case
      when t.tier in ('Challenger','Omega','Pro League') then 'Challenger+' else t.tier end)) r(rank)
    where r.rank in ('All','Rookie','Bronze','Silver','Gold','Platinum','Diamond','Challenger+')
      and d.day <= (now() at time zone 'UTC')::date
  ), denominators as (
    select day, rank, sum(matches) as matches from eligible group by day, rank
  ), totals as (
    select e.day, e.rank, sum(t.picks) as picks, sum(t.wins) as wins,
      sum(t.picked_matches) as picked_matches, sum(t.bans) as bans
    from eligible e join public.ranked_daily_character_totals t using (day, average_tier)
    where t."character" = p_character group by e.day, e.rank
  ), roles as (
    select e.day, e.rank, s.role, sum(s.picks) as picks, sum(s.wins) as wins
    from eligible e join public.ranked_daily_character_stats s using (day, average_tier)
    where s."character" = p_character group by e.day,e.rank,s.role
  ), series as (
    select d.day,d.rank,o.role,d.matches,
      coalesce(case when o.role='All' then t.picks else r.picks end,0) as picks,
      coalesce(case when o.role='All' then t.wins else r.wins end,0) as wins,
      coalesce(case when o.role='All' then t.picked_matches else r.picks end,0) as "pickCount",
      coalesce(t.bans,0) as bans
    from denominators d cross join (values ('All'),('Forward'),('Goalie')) o(role)
    left join totals t using(day,rank)
    left join roles r on r.day=d.day and r.rank=d.rank and r.role=o.role
  ), grouped as (
    select rank,role,jsonb_agg(to_jsonb(s)-'rank'-'role' order by day) as history
    from series s group by rank,role
  )
  select coalesce(jsonb_agg(to_jsonb(g)), '[]'::jsonb) from grouped g;
$$;

revoke all on function public.get_ranked_meta_patch_history(text) from public, anon, authenticated, service_role;
grant execute on function public.get_ranked_meta_patch_history(text) to service_role;

-- Force any running backend to refresh its in-memory datasets.
update public.ranked_meta_revision set revision = revision + 1 where singleton;

commit;
