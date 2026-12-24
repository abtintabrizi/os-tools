begin;

-- Keep one daily row per striker/role, keyed by opponent role and source name.
create or replace function public.aggregate_ranked_daily_stats(
  p_start date default (now() at time zone 'UTC')::date - 7,
  p_end date default (now() at time zone 'UTC')::date
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  match_rows bigint;
  character_rows bigint;
  role_rows bigint;
  item_rows bigint;
  refresh_days date[];
begin
  if p_start is null or p_end is null or p_start > p_end
    or p_end > (now() at time zone 'UTC')::date then
    raise check_violation using message = 'Invalid ranked aggregation date range';
  end if;

  -- Serialize with ingestion and other refreshes to keep all tables consistent.
  perform pg_advisory_xact_lock(hashtext('public.ingest_ranked_batch'));

  -- Only rebuild dates with retained raw matches.
  select array_agg(distinct (estimated_played_at at time zone 'UTC')::date)
  into refresh_days from public.ranked_matches
  where estimated_played_at >= (p_start::timestamp at time zone 'UTC')
    and estimated_played_at < ((p_end + 1)::timestamp at time zone 'UTC');

  delete from public.ranked_daily_matchups where day = any(refresh_days);
  delete from public.ranked_daily_item_stats where day = any(refresh_days);
  delete from public.ranked_daily_character_stats where day = any(refresh_days);
  delete from public.ranked_daily_character_totals where day = any(refresh_days);
  delete from public.ranked_daily_matches where day = any(refresh_days);

  with matches as materialized (
    select fingerprint, (estimated_played_at at time zone 'UTC')::date as day,
      coalesce(average_tier, 'Unknown') as average_tier, bans, participants
    from public.ranked_matches
    where estimated_played_at >= (p_start::timestamp at time zone 'UTC')
      and estimated_played_at < ((p_end + 1)::timestamp at time zone 'UTC')
  ), roster as materialized (
    select m.fingerprint, m.day, m.average_tier, player ->> 'character' as "character",
      player ->> 'role' as role, player ->> 'team' = 'winner' as won,
      player ->> 'gear' as gear, player -> 'awakenings' as awakenings,
      (player ->> 'goals')::bigint as goals, (player ->> 'assists')::bigint as assists,
      (player ->> 'saves')::bigint as saves, (player ->> 'kos')::bigint as kos,
      (player ->> 'mvp')::boolean as mvp
    from matches m
    cross join lateral jsonb_array_elements(public.expand_ranked_participants(m.participants)) as r(player)
  ), pair_counts as (
    select a.day,a.average_tier,a."character",a.role,b.role || ':' || b."character" as opponent,
      count(distinct a.fingerprint) as games,count(distinct a.fingerprint) filter (where a.won) as wins
    from roster a join roster b on a.fingerprint=b.fingerprint and a.won <> b.won
    where a.role in ('Forward','Goalie') and a."character" <> 'None' and b."character" <> 'None' and b.role in ('Forward','Goalie')
    group by a.day,a.average_tier,a."character",a.role,b.role,b."character"
  ), matchup_insert as (
    insert into public.ranked_daily_matchups
    select day,average_tier,"character",role,jsonb_object_agg(opponent,jsonb_build_array(games,wins))
    from pair_counts group by day,average_tier,"character",role
    returning 1
  ), match_counts as (
    select day, average_tier, count(*) as matches from matches group by day, average_tier
  ), slots as (
    select day, average_tier, count(*) filter (where role = 'Forward') as forward_slots,
      count(*) filter (where role = 'Goalie') as goalie_slots
    from roster group by day, average_tier
  ), match_insert as (
    insert into public.ranked_daily_matches
    select m.day, m.average_tier, m.matches, s.forward_slots, s.goalie_slots
    from match_counts m join slots s using (day, average_tier)
    returning 1
  ), character_counts as (
    select day, average_tier, "character", count(distinct fingerprint) as picked_matches,
      count(*) as picks, count(*) filter (where won) as wins
    from roster where "character" <> 'None' group by day, average_tier, "character"
  ), ban_counts as (
    select day, average_tier, ban as "character", count(distinct fingerprint) as bans
    from matches cross join lateral jsonb_array_elements_text(bans) as b(ban)
    where ban <> 'None' group by day, average_tier, ban
  ), character_insert as (
    insert into public.ranked_daily_character_totals
    select day, average_tier, "character", coalesce(picked_matches, 0),
      coalesce(picks, 0), coalesce(wins, 0), coalesce(bans, 0)
    from character_counts full join ban_counts using (day, average_tier, "character")
    returning 1
  ), role_insert as (
    insert into public.ranked_daily_character_stats
      (day, average_tier, "character", role, picks, wins, goals, assists, saves, kos, mvps)
    select day, average_tier, "character", role, count(*), count(*) filter (where won),
      sum(goals), sum(assists), sum(saves), sum(kos), count(*) filter (where mvp)
    from roster where "character" <> 'None' and role in ('Forward', 'Goalie')
    group by day, average_tier, "character", role
    returning 1
  ), loadouts as (
    select day, average_tier, "character", role, won, 'gear'::text as item_type,
      gear as item, null::bigint as position
    from roster where gear is not null
    union all
    select day, average_tier, "character", role, won, 'awakening', item, position
    from roster cross join lateral jsonb_array_elements_text(awakenings) with ordinality as a(item, position)
  ), item_insert as (
    insert into public.ranked_daily_item_stats
    select day, average_tier, "character", role, item_type, item,
      count(*), count(*) filter (where won), sum(position)
    from loadouts where "character" <> 'None' and role in ('Forward', 'Goalie')
    group by day, average_tier, "character", role, item_type, item
    returning 1
  )
  select (select count(*) from match_insert), (select count(*) from character_insert),
    (select count(*) from role_insert), (select count(*) from item_insert)
  into match_rows, character_rows, role_rows, item_rows;

  return jsonb_build_object('start', p_start, 'end', p_end, 'match_rows', match_rows,
    'character_rows', character_rows, 'role_rows', role_rows, 'item_rows', item_rows);
end;
$$;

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
    select e.period,e.rank,s."character",s.role,sum(s.picks) as picks,sum(s.wins) as wins,
      sum(s.picks) filter (where s.mvps is not null) as performance_picks,
      sum(s.goals) as goals,sum(s.assists) as assists,sum(s.saves) as saves,sum(s.kos) as kos,sum(s.mvps) as mvps
    from public.ranked_daily_character_stats s join eligible e using(day,average_tier)
    where p_character is null or s."character" = p_character
    group by e.period,e.rank,s."character",s.role
  ), characters as (
    select t.period,t.rank,o.role,t."character",
      case when o.role='All' then t.picks else coalesce(s.picks,0) end as picks,
      case when o.role='All' then t.wins else coalesce(s.wins,0) end as wins,
      case when o.role='All' then t.picked_matches else coalesce(s.picks,0) end as "pickCount",
      t.bans,
      case when s.performance_picks > 0 then jsonb_build_object(
        'picks',s.performance_picks,'goals',s.goals,'assists',s.assists,
        'saves',s.saves,'kos',s.kos,'mvps',s.mvps
      ) end as performance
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
  ), matchup_counts as (
    select e.period,e.rank,m.role,split_part(o.key,':',1) as opponent_role,
      substr(o.key,strpos(o.key,':')+1) as opponent,
      sum((o.value->>0)::int) as games,sum((o.value->>1)::int) as wins
    from public.ranked_daily_matchups m join eligible e using(day,average_tier)
    cross join lateral jsonb_each(m.opponents) o
    where m."character"=p_character
    group by e.period,e.rank,m.role,o.key
  ), matchup_json as (
    select period,rank,role,jsonb_agg(jsonb_build_object(
      'opponent',opponent,'role',opponent_role,'games',games,'wins',wins
    ) order by opponent,opponent_role) as matchups
    from matchup_counts group by period,rank,role
  ), item_json as (
    select period,rank,role,jsonb_agg(to_jsonb(i)-'period'-'rank'-'role' order by picks desc,item) as items
    from items i group by period,rank,role
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'window',w.period,'rank',r.rank,'role',o.role,'stats',jsonb_build_object(
      'startDay',w.start_day,'endDay',w.end_day,'patchName',w.patch_name,
      'matches',coalesce(d.matches,0),'pickDenominator',coalesce(case o.role
        when 'Forward' then d.forward_slots when 'Goalie' then d.goalie_slots else d.matches end,0),
      'matchups',coalesce(m.matchups,'[]'::jsonb),
      'characters',coalesce(c.characters,'[]'::jsonb),'items',coalesce(i.items,'[]'::jsonb)
    )
  )), '[]'::jsonb)
  from windows w cross join ranks r cross join role_options o
  left join denominators d on d.period=w.period and d.rank=r.rank
  left join character_json c on c.period=w.period and c.rank=r.rank and c.role=o.role
  left join matchup_json m on m.period=w.period and m.rank=r.rank and m.role=o.role
  left join item_json i on i.period=w.period and i.rank=r.rank and i.role=o.role;
$$;

-- Populate only matchups, preserving the existing daily summaries.
select pg_advisory_xact_lock(hashtext('public.ingest_ranked_batch'));
-- Require full coverage before replacing pooled counts. Older summaries cannot be split.
do $$
begin
  if exists (
    select day,average_tier,"character",role,key,sum((value->>0)::int),sum((value->>1)::int)
    from public.ranked_daily_matchups cross join lateral jsonb_each(opponents)
    group by day,average_tier,"character",role,key
    except
    select (m.estimated_played_at at time zone 'UTC')::date,coalesce(m.average_tier,'Unknown'),
      a->>'character',a->>'role',b->>'character',count(distinct m.fingerprint),
      count(distinct m.fingerprint) filter(where a->>'team'='winner')
    from public.ranked_matches m
    cross join lateral jsonb_array_elements(public.expand_ranked_participants(m.participants)) pa(a)
    cross join lateral jsonb_array_elements(public.expand_ranked_participants(m.participants)) pb(b)
    where a->>'team' <> b->>'team' and b->>'role' in ('Forward','Goalie')
    group by 1,2,3,4,5
  ) then
    raise exception 'Retained matches do not cover existing matchups';
  end if;
end;
$$;

delete from public.ranked_daily_matchups;
with roster as materialized (
  select m.fingerprint,(m.estimated_played_at at time zone 'UTC')::date as day,
    coalesce(m.average_tier,'Unknown') as average_tier, player ->> 'character' as "character",
    player ->> 'role' as role, player ->> 'team' = 'winner' as won
  from public.ranked_matches m
  cross join lateral jsonb_array_elements(public.expand_ranked_participants(m.participants)) as r(player)
  where m.estimated_played_at < (((now() at time zone 'UTC')::date + 1)::timestamp at time zone 'UTC')
  ), pair_counts as (
    select a.day,a.average_tier,a."character",a.role,b.role || ':' || b."character" as opponent,
      count(distinct a.fingerprint) as games,count(distinct a.fingerprint) filter (where a.won) as wins
    from roster a join roster b on a.fingerprint=b.fingerprint and a.won <> b.won
    where a.role in ('Forward','Goalie') and a."character" <> 'None' and b."character" <> 'None' and b.role in ('Forward','Goalie')
    group by a.day,a.average_tier,a."character",a.role,b.role,b."character"
  ), matchup_insert as (
    insert into public.ranked_daily_matchups
    select day,average_tier,"character",role,jsonb_object_agg(opponent,jsonb_build_array(games,wins))
    from pair_counts group by day,average_tier,"character",role
    returning 1
)
select count(*) from matchup_insert;

update public.ranked_meta_revision set revision=revision+1 where singleton;
commit;
