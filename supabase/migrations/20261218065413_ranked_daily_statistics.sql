begin;

create table public.ranked_daily_matches (
  day date not null,
  average_tier text not null,
  matches bigint not null check (matches > 0),
  forward_slots bigint not null check (forward_slots >= 0),
  goalie_slots bigint not null check (goalie_slots >= 0),
  primary key (day, average_tier)
);

-- Role-independent counts preserve distinct match picks and bans.
create table public.ranked_daily_character_totals (
  day date not null,
  average_tier text not null,
  "character" text not null,
  picked_matches bigint not null check (picked_matches >= 0),
  picks bigint not null check (picks >= 0),
  wins bigint not null check (wins between 0 and picks),
  bans bigint not null check (bans >= 0),
  primary key (day, average_tier, "character")
);

create table public.ranked_daily_character_stats (
  day date not null,
  average_tier text not null,
  "character" text not null,
  role text not null check (role in ('Forward', 'Goalie')),
  picks bigint not null check (picks > 0),
  wins bigint not null check (wins between 0 and picks),
  primary key (day, average_tier, "character", role)
);

create table public.ranked_daily_item_stats (
  day date not null,
  average_tier text not null,
  "character" text not null,
  role text not null check (role in ('Forward', 'Goalie')),
  item_type text not null check (item_type in ('gear', 'awakening')),
  item text not null,
  picks bigint not null check (picks > 0),
  wins bigint not null check (wins between 0 and picks),
  pick_position_sum bigint,
  check ((item_type = 'gear' and pick_position_sum is null)
    or (item_type = 'awakening' and pick_position_sum >= picks and pick_position_sum is not null)),
  primary key (day, average_tier, "character", role, item_type, item)
);

alter table public.ranked_daily_matches enable row level security;
alter table public.ranked_daily_character_totals enable row level security;
alter table public.ranked_daily_character_stats enable row level security;
alter table public.ranked_daily_item_stats enable row level security;

revoke all on public.ranked_daily_matches, public.ranked_daily_character_totals,
  public.ranked_daily_character_stats, public.ranked_daily_item_stats from public, anon, authenticated, service_role;
grant select, insert, delete on public.ranked_daily_matches, public.ranked_daily_character_totals,
  public.ranked_daily_character_stats, public.ranked_daily_item_stats to service_role;

-- Rebuild a bounded UTC date range atomically. Older aggregates survive after raw history expires.
create function public.aggregate_ranked_daily_stats(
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
      player ->> 'gear' as gear, player -> 'awakenings' as awakenings
    from matches m
    cross join lateral jsonb_array_elements(public.expand_ranked_participants(m.participants)) as r(player)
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
    select day, average_tier, "character", role, count(*), count(*) filter (where won)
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

revoke all on function public.aggregate_ranked_daily_stats(date, date) from public, anon, authenticated, service_role;
grant execute on function public.aggregate_ranked_daily_stats(date, date) to service_role;

commit;

