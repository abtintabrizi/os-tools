-- Compact rows can fall below PostgreSQL's default 2 KB compression threshold.
-- Compress sooner and prefer inline JSON to avoid TOAST chunk/index overhead.
alter table public.ranked_matches set (toast_tuple_target = 1024);
alter table public.ranked_matches alter column participants set storage main;
