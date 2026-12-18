begin;

create function public.get_ranked_meta_stats(
  p_window text,
  p_rank text,
  p_role text,
  p_character text default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with most_recent as (
    select max(day) as last_day from public.ranked_daily_matches
  ), patch as (
    select starts_on, name, ends_before from public.ranked_patch_periods where is_current
  ), bounds as (
    select case p_window
      when 'patch' then patch.starts_on
      when '1d' then last_day
      when '7d' then last_day - 6
      when '30d' then last_day - 29
    end as start_day,
    least(last_day, (now() at time zone 'UTC')::date) as end_day,
    patch.name as patch_name
    from most_recent left join patch on true
  ), eligible as materialized (
    select d.* from public.ranked_daily_matches d cross join bounds
    where d.day between start_day and end_day
      and (p_rank = 'All' or regexp_replace(d.average_tier, '^(Low|Mid|High) ', '') = p_rank
        or (p_rank = 'Challenger+' and regexp_replace(d.average_tier, '^(Low|Mid|High) ', '') in ('Challenger','Omega','Pro League')))
  ), denominators as (
    select coalesce(sum(matches),0) as matches,
      coalesce(sum(case p_role when 'Forward' then forward_slots when 'Goalie' then goalie_slots else matches end),0) as pick_denominator
    from eligible
  ), totals as (
    select t."character", sum(t.picked_matches) as picked_matches,
      sum(t.picks) as picks, sum(t.wins) as wins, sum(t.bans) as bans
    from public.ranked_daily_character_totals t join eligible using (day, average_tier)
    group by t."character"
  ), roles as (
    select s."character", sum(s.picks) as picks, sum(s.wins) as wins
    from public.ranked_daily_character_stats s join eligible using (day, average_tier)
    where s.role = p_role group by s."character"
  ), characters as (
    select t."character" as "character",
      case when p_role = 'All' then t.picks else coalesce(r.picks,0) end as picks,
      case when p_role = 'All' then t.wins else coalesce(r.wins,0) end as wins,
      case when p_role = 'All' then t.picked_matches else coalesce(r.picks,0) end as "pickCount",
      t.bans
    from totals t left join roles r using ("character")
  ), items as (
    select i.item, i.item_type as "itemType", sum(i.picks) as picks, sum(i.wins) as wins,
      sum(i.pick_position_sum) as "pickPositionSum"
    from public.ranked_daily_item_stats i join eligible using (day, average_tier)
    where i."character" = p_character and (p_role = 'All' or i.role = p_role)
    group by i.item, i.item_type
  )
  select jsonb_build_object(
    'startDay', bounds.start_day, 'endDay', bounds.end_day, 'patchName', bounds.patch_name,
    'matches', denominators.matches, 'pickDenominator', denominators.pick_denominator,
    'characters', coalesce((select jsonb_agg(to_jsonb(c) order by c."character") from characters c), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.picks desc, i.item) from items i), '[]'::jsonb)
  )
  from bounds cross join denominators;
$$;

revoke all on function public.get_ranked_meta_stats(text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.get_ranked_meta_stats(text,text,text,text) to service_role;

commit;
