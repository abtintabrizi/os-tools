begin;

-- Patch boundaries are UTC dates because historical statistics are aggregated by day.
create table public.ranked_patches (
  starts_on date primary key,
  name text not null check (btrim(name) <> '')
);

alter table public.ranked_patches enable row level security;
revoke all on public.ranked_patches from public, anon, authenticated, service_role;
grant select, insert, update on public.ranked_patches to service_role;

-- The initial period begins on the first date of the retained statistics dataset.
insert into public.ranked_patches (starts_on, name)
values (date '2026-12-14', 'Initial collection');

create view public.ranked_patch_periods
with (security_invoker = true)
as
with periods as (
  select starts_on, name, lead(starts_on) over (order by starts_on) as ends_before
  from public.ranked_patches
)
select starts_on, name, ends_before,
  starts_on <= (now() at time zone 'UTC')::date
    and (ends_before is null or (now() at time zone 'UTC')::date < ends_before) as is_current
from periods;

revoke all on public.ranked_patch_periods from public, anon, authenticated, service_role;
grant select on public.ranked_patch_periods to service_role;

commit;
