begin;

-- Coordinate cleanup with collectors, including concurrently running batch RPCs.
select pg_advisory_xact_lock(hashtext('public.ingest_ranked_batch'));

-- Keep the first observation of each name/rating state, including returns to earlier values.
with ordered as (
  select source_player_id, observed_at, name, rating,
    row_number() over history as position,
    lag(name) over history as previous_name,
    lag(rating) over history as previous_rating
  from public.ranked_player_snapshots
  window history as (partition by source_player_id order by observed_at)
)
delete from public.ranked_player_snapshots as snapshot using ordered
where snapshot.source_player_id = ordered.source_player_id and snapshot.observed_at = ordered.observed_at
  and ordered.position > 1 and ordered.name is not distinct from ordered.previous_name
  and ordered.rating is not distinct from ordered.previous_rating;

-- Needed only to coalesce a redundant successor after an out-of-order observation.
grant delete on public.ranked_player_snapshots to service_role;

create or replace function public.ingest_ranked_batch(p_matches jsonb, p_snapshot jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  snapshot public.ranked_player_snapshots;
  previous_snapshot public.ranked_player_snapshots;
  next_snapshot public.ranked_player_snapshots;
  snapshot_inserted boolean;
  match jsonb;
  inserted_count integer := 0;
  existing_count integer := 0;
  rejected jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_matches) is distinct from 'array' then
    raise check_violation using message = 'Ranked batch must be an array';
  end if;
  if jsonb_array_length(p_matches) > 50 then
    raise check_violation using message = 'Ranked batch exceeds 50 matches';
  end if;

  -- Batch transactions can touch overlapping matches and player IDs.
  perform pg_advisory_xact_lock(hashtext('public.ingest_ranked_batch'));

  if p_snapshot is not null and p_snapshot <> 'null'::jsonb then
    snapshot := jsonb_populate_record(null::public.ranked_player_snapshots, p_snapshot);
    insert into public.ranked_players (source_player_id) values (snapshot.source_player_id)
    on conflict (source_player_id) do nothing;

    select * into previous_snapshot from public.ranked_player_snapshots
    where source_player_id = snapshot.source_player_id and observed_at <= snapshot.observed_at
    order by observed_at desc limit 1;

    if previous_snapshot.source_player_id is null
      or previous_snapshot.name is distinct from snapshot.name
      or previous_snapshot.rating is distinct from snapshot.rating then
      insert into public.ranked_player_snapshots select snapshot.*
      on conflict (source_player_id, observed_at) do nothing returning true into snapshot_inserted;

      if snapshot_inserted then
        -- An out-of-order observation may move an existing change's first-seen time earlier.
        select * into next_snapshot from public.ranked_player_snapshots
        where source_player_id = snapshot.source_player_id and observed_at > snapshot.observed_at
        order by observed_at limit 1;

        if next_snapshot.name is not distinct from snapshot.name
          and next_snapshot.rating is not distinct from snapshot.rating then
          delete from public.ranked_player_snapshots
          where source_player_id = next_snapshot.source_player_id and observed_at = next_snapshot.observed_at;
        end if;
      end if;
    end if;
  end if;

  for match in select value from jsonb_array_elements(p_matches) loop
    begin
      if public.ingest_ranked_match(match) = 'inserted' then
        inserted_count := inserted_count + 1;
      else
        existing_count := existing_count + 1;
      end if;
    exception when integrity_constraint_violation or data_exception then
      rejected := rejected || jsonb_build_array(jsonb_build_object(
        'fingerprint', match ->> 'fingerprint', 'reason', sqlerrm
      ));
    end;
  end loop;

  return jsonb_build_object('inserted', inserted_count, 'existing', existing_count, 'rejected', rejected);
end;
$$;

commit;
