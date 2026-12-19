begin;

-- All rolling windows are bounded by the current patch start.
create or replace function public.get_ranked_meta_dataset(p_character text default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with most_recent as (
    select max(day) as last_day from public.ranked_daily_matches
  ), patch as (
    select starts_on, name from public.ranked_patch_periods where is_current
  ), windows as (
    select w.period, greatest(w.start_day, patch.starts_on) as start_day, least(last_day, (now() at time zone 'UTC')::date) as end_day,
      patch.name as patch_name
    from most_recent left join patch on true
    cross join lateral (values ('1d',last_day),('7d',last_day-6),
      ('30d',last_day-29),('patch',patch.starts_on)) w(period,start_day)
  ), ranks as (
    select unnest(array['All','Rookie','Bronze','Silver','Gold','Platinum','Diamond','Challenger+']) as rank
  ), role_options as (
    select unnest(array['All','Forward','Goalie']) as role
  ), eligible as materialized (
    select w.period, r.rank, d.*
    from public.ranked_daily_matches d join windows w on d.day between w.start_day and w.end_day
    cross join lateral (select regexp_replace(d.average_tier,'^(Low|Mid|High) ','') as tier) t
    cross join lateral (values ('All'),(case when t.tier in ('Challenger','Omega','Pro League')
      then 'Challenger+' else t.tier end)) r(rank)
    where r.rank in (select rank from ranks) and (r.rank <> 'All' or t.tier <> 'All')
  ), denominators as (
    select period,rank,sum(matches) as matches,sum(forward_slots) as forward_slots,
      sum(goalie_slots) as goalie_slots from eligible group by period,rank
  ), totals as (
    select e.period,e.rank,t."character",sum(t.picked_matches) as picked_matches,
      sum(t.picks) as picks,sum(t.wins) as wins,sum(t.bans) as bans
    from public.ranked_daily_character_totals t join eligible e using(day,average_tier)
    where p_character is null or t."character" = p_character
    group by e.period,e.rank,t."character"
  ), role_counts as (
    select e.period,e.rank,s."character",s.role,sum(s.picks) as picks,sum(s.wins) as wins
    from public.ranked_daily_character_stats s join eligible e using(day,average_tier)
    where p_character is null or s."character" = p_character
    group by e.period,e.rank,s."character",s.role
  ), characters as (
    select t.period,t.rank,o.role,t."character",
      case when o.role='All' then t.picks else coalesce(s.picks,0) end as picks,
      case when o.role='All' then t.wins else coalesce(s.wins,0) end as wins,
      case when o.role='All' then t.picked_matches else coalesce(s.picks,0) end as "pickCount",
      t.bans
    from totals t cross join role_options o
    left join role_counts s on s.period=t.period and s.rank=t.rank
      and s."character"=t."character" and s.role=o.role
  ), character_json as (
    select period,rank,role,jsonb_agg(to_jsonb(c)-'period'-'rank'-'role' order by c."character") as characters
    from characters c group by period,rank,role
  ), items as (
    select e.period,e.rank,r.role,i.item,i.item_type as "itemType",sum(i.picks) as picks,
      sum(i.wins) as wins,sum(i.pick_position_sum) as "pickPositionSum"
    from public.ranked_daily_item_stats i join eligible e using(day,average_tier)
    cross join lateral (values ('All'),(i.role)) r(role)
    where i."character"=p_character
    group by e.period,e.rank,r.role,i.item,i.item_type
  ), item_json as (
    select period,rank,role,jsonb_agg(to_jsonb(i)-'period'-'rank'-'role' order by picks desc,item) as items
    from items i group by period,rank,role
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'window',w.period,'rank',r.rank,'role',o.role,'stats',jsonb_build_object(
      'startDay',w.start_day,'endDay',w.end_day,'patchName',w.patch_name,
      'matches',coalesce(d.matches,0),'pickDenominator',coalesce(case o.role
        when 'Forward' then d.forward_slots when 'Goalie' then d.goalie_slots else d.matches end,0),
      'characters',coalesce(c.characters,'[]'::jsonb),'items',coalesce(i.items,'[]'::jsonb)
    )
  )), '[]'::jsonb)
  from windows w cross join ranks r cross join role_options o
  left join denominators d on d.period=w.period and d.rank=r.rank
  left join character_json c on c.period=w.period and c.rank=r.rank and c.role=o.role
  left join item_json i on i.period=w.period and i.rank=r.rank and i.role=o.role;
$$;

create or replace function public.get_ranked_meta_stats(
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
    select greatest(case p_window
      when 'patch' then patch.starts_on
      when '1d' then last_day
      when '7d' then last_day - 6
      when '30d' then last_day - 29
    end, patch.starts_on) as start_day,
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

update public.ranked_meta_revision set revision = revision + 1 where singleton;

commit;
