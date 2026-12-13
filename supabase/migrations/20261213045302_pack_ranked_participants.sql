begin;

-- The collector remains paused, and the compact table has no retained matches.
alter table public.ranked_matches drop column source_player_id;
alter table public.ranked_player_snapshots drop column tier;
alter table public.ranked_matches reset (toast_tuple_target);
alter table public.ranked_matches alter column participants set storage extended;

-- Each slot: [player_id, character, goals, assists, saves, kos, mvp, role, level, gear, awakenings].
-- Slots 0..2 won; slots 3..5 lost. Gear and awakenings reference ranked_loadout_items.id.
create function public.pack_ranked_participants(p_participants jsonb)
returns jsonb
language sql
immutable strict
security invoker
set search_path = ''
as $$
  select jsonb_agg(jsonb_build_array(
    player -> 'player_id', player -> 'character', player -> 'goals', player -> 'assists',
    player -> 'saves', player -> 'kos', player -> 'mvp', player -> 'role', player -> 'level',
    player -> 'gear', player -> 'awakenings'
  ) order by position)
  from jsonb_array_elements(p_participants) with ordinality as roster(player, position);
$$;

create function public.expand_ranked_participants(p_participants jsonb)
returns jsonb
language sql
immutable strict
security invoker
set search_path = ''
as $$
  select jsonb_agg(jsonb_build_object(
    'team', case when position <= 3 then 'winner' else 'loser' end,
    'player_id', player -> 0, 'character', player -> 1, 'goals', player -> 2, 'assists', player -> 3,
    'saves', player -> 4, 'kos', player -> 5, 'mvp', player -> 6, 'role', player -> 7, 'level', player -> 8,
    'gear', player -> 9, 'awakenings', player -> 10
  ) order by position)
  from jsonb_array_elements(p_participants) with ordinality as roster(player, position);
$$;

comment on column public.ranked_matches.participants is
  'Packed v1: six arrays [player_id, character, goals, assists, saves, kos, mvp, role, level, gear item ID, ordered awakening item IDs]. First three winners. Use expand_ranked_participants for named fields.';
comment on column public.ranked_matches.fingerprint is
  '32-byte SHA-256 digest of the v1 collector fingerprint. Display with v1: concatenated with encode(fingerprint, hex).';

create or replace function public.ingest_ranked_match(p_match jsonb)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  incoming public.ranked_matches := jsonb_populate_record(null::public.ranked_matches, p_match - 'fingerprint');
  previous public.ranked_matches;
  participant jsonb;
  previous_player jsonb;
  next_player jsonb;
  prior_key jsonb;
  merged jsonb := '[]'::jsonb;
  slot integer;
  compact jsonb := '[]'::jsonb;
  awakening_ids jsonb;
  inserted boolean;
  -- These fields describe a participant independently of their identity or optional loadout details.
  core_fields text[] := array['team', 'character', 'goals', 'assists', 'saves', 'kos'];
begin
  if p_match ->> 'fingerprint' is null or p_match ->> 'fingerprint' !~ '^v1:[0-9a-f]{64}$' then
    raise check_violation using message = 'Invalid ranked fingerprint';
  end if;
  incoming.fingerprint := decode(substr(p_match ->> 'fingerprint', 4), 'hex');

  perform pg_advisory_xact_lock(hashtext('public.ingest_ranked_batch'));

  if jsonb_typeof(incoming.participants) is distinct from 'array' then
    raise check_violation using message = 'Ranked participants must be an array';
  end if;
  if jsonb_array_length(incoming.participants) <> 6 then
    raise check_violation using message = 'Ranked match must have six participants';
  end if;

  for slot in 0..5 loop
    participant := incoming.participants -> slot;
    if jsonb_typeof(participant) is distinct from 'object'
      or participant ->> 'team' is distinct from (case when slot < 3 then 'winner' else 'loser' end)
      or jsonb_typeof(participant -> 'character') is distinct from 'string'
      or btrim(participant ->> 'character') = ''
      or jsonb_typeof(participant -> 'mvp') is distinct from 'boolean'
      or jsonb_typeof(participant -> 'awakenings') is distinct from 'array'
      or coalesce(jsonb_typeof(participant -> 'gear'), 'null') not in ('null', 'object')
      or coalesce(jsonb_typeof(participant -> 'role'), 'null') not in ('null', 'string')
      or (participant ->> 'level' is not null and (
        jsonb_typeof(participant -> 'level') <> 'number' or participant ->> 'level' !~ '^\d+$'
      ))
      or (participant ->> 'player_id' is not null and (
        jsonb_typeof(participant -> 'player_id') <> 'string' or participant ->> 'player_id' !~ '^[0-9a-f]{24}$'
      )) then
      raise check_violation using message = 'Invalid ranked participant';
    end if;
    if exists (
      select 1 from unnest(core_fields[3:6]) as stats(stat)
      where jsonb_typeof(participant -> stat) is distinct from 'number' or participant ->> stat !~ '^\d+$'
    ) then
      raise check_violation using message = 'Invalid ranked participant stats';
    end if;
    if exists (
      select 1
      from jsonb_array_elements((participant -> 'awakenings') || jsonb_build_array(participant -> 'gear')) as items(item)
      where item <> 'null'::jsonb and (
        jsonb_typeof(item) <> 'object'
        or coalesce(jsonb_typeof(item -> 'name'), 'null') not in ('null', 'string')
        or coalesce(jsonb_typeof(item -> 'asset'), 'null') not in ('null', 'string')
        or coalesce(nullif(item ->> 'name', ''), nullif(item ->> 'asset', '')) is null
      )
    ) then
      raise check_violation using message = 'Invalid ranked participant loadout';
    end if;
  end loop;

  if exists (
    select 1 from jsonb_array_elements(incoming.participants) as roster(player)
    where player ->> 'player_id' is not null group by player ->> 'player_id' having count(*) > 1
  ) then
    raise check_violation using message = 'Repeated player ID in ranked roster';
  end if;

  -- Intern loadouts after validation; never cache the dictionary in the crawler.
  for slot in 0..5 loop
    participant := incoming.participants -> slot;
    if exists (select 1 from jsonb_array_elements(participant -> 'awakenings') as a(item) where item = 'null'::jsonb) then
      raise check_violation using message = 'Null ranked awakening';
    end if;

    select coalesce(jsonb_agg(public.ranked_loadout_item_id(item) order by position), '[]'::jsonb)
    into awakening_ids
    from jsonb_array_elements(participant -> 'awakenings') with ordinality as a(item, position);

    compact := compact || jsonb_build_array(participant || jsonb_build_object(
      'gear', public.ranked_loadout_item_id(participant -> 'gear'), 'awakenings', awakening_ids
    ));
  end loop;
  incoming.participants := compact;

  insert into public.ranked_players (source_player_id)
  select id from (
    select player ->> 'player_id' as id from jsonb_array_elements(incoming.participants) as roster(player)
  ) as ids where id is not null order by id
  on conflict (source_player_id) do nothing;

  incoming.participants := public.pack_ranked_participants(incoming.participants);
  insert into public.ranked_matches select incoming.*
  on conflict (fingerprint) do nothing returning true into inserted;

  incoming.participants := public.expand_ranked_participants(incoming.participants);

  if inserted then
    merged := incoming.participants;
  else
    select * into strict previous from public.ranked_matches where fingerprint = incoming.fingerprint for update;
    previous.participants := public.expand_ranked_participants(previous.participants);
    if lower(previous.map) <> lower(incoming.map) or previous.duration_seconds <> incoming.duration_seconds then
      raise check_violation using message = 'Ranked fingerprint conflicts with stored match metadata';
    end if;

    for slot in 0..5 loop
      previous_player := previous.participants -> slot;
      next_player := incoming.participants -> slot;
      select jsonb_object_agg(field, previous_player -> field) into prior_key from unnest(core_fields) as fields(field);

      if not next_player @> prior_key then
        raise check_violation using message = 'Ranked fingerprint conflicts with stored roster stats';
      end if;

      if (select count(*) from jsonb_array_elements(previous.participants) as roster(player) where player @> prior_key) > 1 then
        -- Equal tuples may trade positions between views. Only a known ID can disambiguate them.
        select player into next_player from jsonb_array_elements(incoming.participants) as roster(player)
        where player @> prior_key and player ->> 'player_id' = previous_player ->> 'player_id';
      end if;

      if previous_player ->> 'player_id' is not null and next_player ->> 'player_id' is not null
        and previous_player ->> 'player_id' <> next_player ->> 'player_id' then
        raise check_violation using message = 'Ranked fingerprint conflicts with a stored participant ID';
      end if;

      merged := merged || jsonb_build_array(previous_player || jsonb_build_object(
        'player_id', coalesce(previous_player ->> 'player_id', next_player ->> 'player_id')
      ));
    end loop;

    if exists (
      select 1 from jsonb_array_elements(merged) as roster(player)
      where player ->> 'player_id' is not null group by player ->> 'player_id' having count(*) > 1
    ) then
      raise check_violation using message = 'Ranked participant enrichment would repeat a player ID';
    end if;

    update public.ranked_matches set
      estimated_played_at = coalesce(previous.estimated_played_at, incoming.estimated_played_at),
      average_tier = coalesce(previous.average_tier, incoming.average_tier),
      participants = public.pack_ranked_participants(merged)
    where fingerprint = incoming.fingerprint and (
      merged is distinct from previous.participants
      or (previous.estimated_played_at is null and incoming.estimated_played_at is not null)
      or (previous.average_tier is null and incoming.average_tier is not null)
    );
  end if;

  return case when inserted then 'inserted' else 'existing' end;
end;
$$;

revoke all on function public.pack_ranked_participants(jsonb), public.expand_ranked_participants(jsonb)
from public, anon, authenticated, service_role;
grant execute on function public.pack_ranked_participants(jsonb), public.expand_ranked_participants(jsonb) to service_role;

commit;
