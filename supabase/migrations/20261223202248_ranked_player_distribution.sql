create or replace function public.get_ranked_player_distribution()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with active as (
    select distinct slot ->> 0 as player_id
    from public.ranked_matches m
    cross join lateral jsonb_array_elements(m.participants) as roster(slot)
    where m.estimated_played_at >= now() - interval '7 days'
      and slot ->> 0 is not null
  ),
  latest as (
    select a.player_id, s.rating
    from active a
    left join lateral (
      select rating
      from public.ranked_player_snapshots s
      where s.source_player_id = a.player_id
      order by s.observed_at desc
      limit 1
    ) s on true
  ),
  brackets(rank, minimum_rating, maximum_rating, position) as (
    values
      ('Rookie', 0, 1100, 1),
      ('Bronze', 1100, 1400, 2),
      ('Silver', 1400, 1700, 3),
      ('Gold', 1700, 2000, 4),
      ('Platinum', 2000, 2300, 5),
      ('Diamond', 2300, 2600, 6),
      ('Challenger', 2600, 2900, 7),
      ('Omega', 2900, 3000, 8),
      ('Pro League', 3000, null, 9)
  ),
  counts as (
    select b.rank, b.position, count(l.rating) as players
    from brackets b
    left join latest l on l.rating >= b.minimum_rating
      and (b.maximum_rating is null or l.rating < b.maximum_rating)
    group by b.rank, b.position
  )
  select jsonb_build_object(
    'asOf', now(),
    'activePlayers', (select count(*) from latest),
    'ratedPlayers', (select count(rating) from latest),
    'ranks', (select jsonb_agg(jsonb_build_object('rank', rank, 'players', players) order by position) from counts)
  );
$$;

revoke all on function public.get_ranked_player_distribution() from public, anon, authenticated, service_role;
grant execute on function public.get_ranked_player_distribution() to service_role;
