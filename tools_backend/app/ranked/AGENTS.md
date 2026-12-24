# Ranked match collector

Read the [repository guidance](../../../AGENTS.md) and [backend guidance](../../AGENTS.md) before
changing this directory. Keep the collector runnable as a standalone Node CLI. It fetches the
public [Omega Strikers stats site](https://stats.omegastrikers.gg/leaderboards) and writes directly to
Supabase. It runs independently of Express, draft rooms, and WebSockets.

## Local runs

From the repository root, use Node 24 and install the pinned workspace dependencies with
`pnpm install --frozen-lockfile`. Start with a dry run that streams the scraped data to a file.

```sh
pnpm --filter @os-tools/backend collect:ranked --dry-run --pages 1 --output ranked-matches.json
```

- `--pages` selects the final leaderboard page (1–400) and defaults to 4. `--start-page` selects
  the first page and defaults to 1. Both are inclusive. The number of distinct profiles depends on
  the rows the site returns.
- `--dry-run` skips loading Supabase credentials and creating a Supabase client. Without `--output`,
  it logs the first parsed match as a sample.
- `--output` writes a JSON object with a `batches` array and a final `summary`. Each batch contains
  `matches` and a nullable `playerSnapshot`. Repeat sightings are included so fingerprints can be
  compared. The collector streams to a temporary file and replaces the destination when the export
  finishes. Relative paths start from the directory where you launched the command.

For writes, apply the [ranked schema migration](../../../supabase/migrations/20261108014912_ranked_match_collection.sql)
and subsequent ranked storage migrations in timestamp order to the target Supabase project.
The compact-storage migration deliberately clears existing ranked matches; apply it only during
a paused collection window. Player records, snapshots, and draft tables are preserved. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in
`tools_backend/.env` or in the process environment. Process values take precedence. Keep the key
in backend environment settings and out of source files and logs. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

```sh
pnpm --filter @os-tools/backend collect:ranked --pages 1
```

Use `--pages 400` for the full leaderboard. Supabase writes are enabled when `--dry-run` is absent.

## Daily GitHub Actions run

The [GitHub Actions workflow](../../../.github/workflows/collect-ranked.yml) scrapes all 400 pages at
6 a.m. Eastern local time. It uses a standard hosted Linux runner and skips private repositories
to avoid consuming paid compute. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)

1. Apply the ranked schema migration if needed. In GitHub, go to **Settings → Secrets and variables →
   Actions** and add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as repository secrets.
2. Merge the workflow and collector into the default branch. GitHub uses that branch for scheduled runs.
3. In **Actions → Collect ranked matches**, select **Run workflow**. The manual run defaults to one
   page. Set the first and last page inputs to resume from the last recorded leaderboard page
   through page 400 after an interruption. Recollecting a page is safe because ingestion deduplicates
   matches and unchanged snapshots.

GitHub may delay scheduled runs and disables public schedules after 60 days without repository
activity. Enable one scheduler for the collector to avoid duplicate scrapes.
[GitHub scheduling](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

For failure emails, enable **Email** and **Only notify for failed workflows** under **System → Actions**
in GitHub notification settings. GitHub sends scheduled run notifications to the account responsible
for the schedule. [GitHub Actions notification settings](https://github.com/settings/notifications) ·
[Scheduled run notifications](https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs)

## Collection and failure handling

- [`collectRanked.ts`](collectRanked.ts) streams leaderboard entries into five profile workers.
  It deduplicates by published profile URL and logs the first and repeated ranks for a duplicate.
  A profile worker follows same-profile history links and rejects pagination loops.
  It exports and writes matches with estimated play times within 48 hours of the page fetch.
  It skips matches with unknown play times and stops following older pages once a page contains
  ranked matches that all predate the window and no unreadable ranked cards.
- [`rankedSourceClient.ts`](rankedSourceClient.ts) shares a single request queue across leaderboard
  and profile fetches. It spaces request starts by at least one second and allows up to three
  attempts for transient failures. Preserve the shared pacing and `Retry-After` handling. A long
  `Retry-After` or a final HTTP 429 stops the crawl.
- The source client tracks the last 20 completed HTTP attempts across all workers, including
  retries. Once at least 10 attempts have finished, a failure rate above 30% stops the crawl.
  Transport errors, unsuccessful HTTP statuses, unexpected content types, and unparseable pages
  count as failures. A profile whose ranked cards all fail validation is also a failed page.
  The collector logs the stop at `ERROR` level with the failure and attempt counts, then exits
  nonzero so GitHub marks the job failed.
- [`rankedSource.ts`](rankedSource.ts) parses server-rendered HTML with Cheerio. It collects only
  `Ranked` cards with identifiable teams and complete character and goals/assists/saves/KOs data
  for all six slots. The profile owner's slot can also be identified from a `Normal` card to
  establish the snapshot's player ID. Coverage ends where the source's visible history ends.
- Keep writes sequential in batches of at most 50 matches plus an optional profile snapshot.
  Workers hold the current history page and yield batches as they are consumed. Across the run,
  retain the profile URL index for deduplication and match fingerprints for summary counts.
  Send repeat match sightings to Supabase so later profiles can supply missing IDs. Retry transient
  batch RPC failures and malformed responses up to four total attempts with 2, 4, and 8 second
  backoff and a 30-second timeout per attempt. Log status, error details, response shape and attempt
  counts. Permanent errors and exhausted retries stop collection with a nonzero exit.

The collector logs profile rank, name, and URL, then checkpoints for leaderboard pages, profiles,
and batches. Skipped work goes to the console and `ranked-collector-errors.jsonl` in the launch
directory. Check `leaderboardFailures`, `profileFailures`, `profilesWithoutSnapshot`, `skippedCards`,
and `writeFailures` in the final log. Partial failures can exit successfully. A source pause,
no readable profiles, an unrecoverable batch RPC failure, or a fatal error exits nonzero. Previously
committed batches survive an interrupted run. Resume with `--start-page <page> --pages 400`, replaying
the last page read to cover any unfinished workers. Leaderboard positions can change between runs.

## Stored data and invariants

| Table                     | Contents                                                                                                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ranked_matches`          | One row per fingerprint with map, duration in seconds, bans, average tier, observation time, estimated play time, and six packed participant arrays in JSONB.                          |
| `ranked_players`          | One row per verified source player ID.                                                                                                                                                 |
| `ranked_player_snapshots` | One observation per player and observation time, with profile name, current LP (`rating`). Only name or rating changes add a snapshot; consecutive unchanged observations are skipped. |

- Store the three winners first and the three losers second. Each participant has character,
  goals, assists, saves, KOs, MVP, role and level when available, gear, awakenings in source order,
  and a nullable `player_id`. Keep gear separate when the first loadout icon identifies known gear.
- RPC inputs and dry-run exports retain named participant objects and `{name, asset}` loadouts.
  Stored participants use fixed slots: `[player_id, character, goals, assists, saves, kos, mvp,
role, level, gear, awakenings]`. Gear is a nullable string key; awakenings are ordered string keys.
  The collector uses existing `Awakening` enum values from `@os-tools/shared` and its gear names.
  Source-only items use `asset:<filename>` (or `name:<label>` without an asset); never collapse
  distinct Unknown Training icons or discard them. No database item dictionary is needed.
  Use `public.expand_ranked_participants(participants)` to restore named fields before queries.
  Never change these positions without a migration. Profile provenance is not stored on matches.
- Snapshots are a change history: preserve the first observation of each consecutive name/rating
  state, using null-safe rating comparisons. The RPC serializes writes and handles out-of-order
  observations without losing later returns to previous values.
- Read IDs from `/get_username/<id>` links in roster slots. Match the profile owner's slot using
  its highlight or a unique character and stat line before attaching the name and rating.
  Leave unknown IDs null and keep name and rating observations in snapshots. For historical
  display, use the latest snapshot at or before `estimated_played_at`, when available.
- Derive `estimated_played_at` by subtracting the rounded age label from the UTC page observation
  time. Leave it null when the age cannot be parsed. The first available estimate is kept on repeat
  sightings. The source's card ID is local to the profile and the source provides no verified
  global match ID, exact match time, or region.
- The `v1:` fingerprint is a SHA-256 hash of the normalized map, duration in seconds, and sorted
  character and G/A/S/K tuples grouped by winning and losing teams. Preserve these inputs so the
  same match hashes identically across player views and renames. The RPC accepts the `v1:`
  string and stores only its 32-byte digest; display it with `'v1:' || encode(fingerprint, 'hex')`.
- Write through `ingest_ranked_batch`, which validates matches and coordinates concurrent writes
  in Supabase. It reports individual rejected matches while committing valid entries in the batch.
  A repeat sighting can fill missing participant IDs, estimated play time, or average tier.
  Keep the stored gameplay and only enrich participant IDs when the slot can be identified
  unambiguously. Keep RLS enabled and the ingestion RPC restricted to the server-side role.

## Verifying changes

Prefer stable table structure, field labels, and published links over cosmetic class names.
Accept equivalent presentation formats such as ranks with optional `#` and durations written as
`12m 34s` or `12:34`. Preserve complete six-player validation and the existing fingerprint inputs.

For selector or fingerprint changes, dry-run a small sample and compare it with the source.
Verify ranked filtering, loadout order, nullable IDs, and identical fingerprints for a shared match
seen from opposing profiles. For persistence changes, use a disposable Supabase project to check
repeated and concurrent ingestion, ID enrichment, and snapshot history. Confirm that expanding
`participants` with `jsonb_array_elements(public.expand_ranked_participants(participants))`
yields six rows per match. Check code identifiers, unknown-item preservation, and awakening order round trips as well. Follow the backend guide for
formatting, lint, typecheck, and build after code changes.

For example, count characters using the expanded participant objects:

```sql
select player ->> 'character' as character, count(*) as picks
from public.ranked_matches m
cross join lateral jsonb_array_elements(public.expand_ranked_participants(m.participants)) as roster(player)
group by player ->> 'character';
```

Loadout strings resolve directly against code definitions. Unknown source keys remain available
for future mappings. Do not use enum array positions as persisted IDs.
Player snapshots deliberately omit tier text: keep source player ID, name, numeric rating, and
observation time. No match-level source player ID or profile URL is retained.

## Daily statistics

The database function `public.aggregate_ranked_daily_stats(p_start, p_end)` rebuilds daily totals
by estimated UTC play date and original average match tier (including subdivisions). Both dates
are inclusive; the default refreshes today and the preceding seven days to accommodate late
collection. Supabase Cron calls `public.refresh_ranked_stats_and_expire_matches()` every day at
17:00 UTC. Today's totals are partial. The aggregation function
serializes with ingestion and atomically replaces totals for dates with retained raw matches.
Dates outside the refresh range and dates with no retained raw matches keep their historical totals.

- `ranked_daily_matches`: match counts and actual Forward and Goalie slot counts per date and rank.
- `ranked_daily_character_totals`: role-independent pick appearances, distinct picked matches,
  wins and bans per character, date and rank. Use distinct picked matches / matches for overall
  character pick rate; ban rate uses bans / matches.
- `ranked_daily_character_stats`: picks and wins per character and role. Divide role picks by
  total matches for the Meta page's pick rate. Only Forward and Goalie are stored here.
- `ranked_daily_item_stats`: picks, wins and sum of one-based awakening pick positions per character,
  role, item type and item key. Gear positions are null. Item pick rate uses the corresponding
  character/role picks as its denominator; average awakening pick position uses item picks.

Sum counts before calculating rates for longer windows or grouped ranks. Exclude the source's
`None` character placeholder; missing or unrecognized roles contribute to role-independent totals
only. All aggregate tables and the aggregation function are restricted to the service role.

The Cron function refreshes recent dates and catches up on retained days whose match counts differ
from their aggregates. It then aggregates entire expired UTC days and deletes their raw matches in
the same transaction. The cutoff is UTC today minus 30 days, retaining 30 full days plus today.
Failures roll back both aggregation and deletion. The Cron function is database-owner-only and
uses the same advisory lock as ingestion. Undated matches cannot be safely expired; the collector
already skips them. Do not manually reintroduce historical matches for expired dates without a
complete backfill of those days, because the historical aggregates must remain complete.

`ranked_patches` records patch names and UTC start dates. The initial period starts on December
14, 2026, the first date in the retained data. Add a row for each new patch. The service-role-only
`ranked_patch_periods` view derives an exclusive end date from the next patch and identifies the
current period using UTC. Filter daily aggregates by `day >= starts_on` and
`(ends_before is null or day < ends_before)` to calculate patch totals even after raw matches expire.
Patch boundaries have day precision because the retained statistics are daily totals.

The Meta page loads all 96 rank, role, and period combinations in one overview request through
`meta/getDataset`. Selecting a character loads its gear and awakening combinations in a separate
request. The service-role-only `public.get_ranked_meta_dataset` query combines exact rank
subdivisions at read time, uses the latest aggregated UTC date for 1/7/30-day windows, and uses the
patch calendar for patch totals. Rolling windows never begin before the current patch start.
The latest day can be partial.

The backend caches the overview and each character dataset in process memory. It coalesces
concurrent requests and checks the single-row `ranked_meta_revision` table at most once per minute
when requests arrive. Successful aggregate writes and patch-calendar changes bump that revision
in their transaction; a new revision invalidates the cache. The browser keeps datasets in memory
and refreshes the visible page at most every five minutes. Changing filters requires no API request.
On backend restarts, the cache is rebuilt lazily. Keep service-role credentials on the backend.

Meta loadout tables use role-specific gear from the shared Gear enum. The collector and backend
resolve the Heavy Handed and Quick Reflexes source asset aliases; historical item counts with
legacy aliases are combined before serving the cache. Awakening positions reflect the source
chronology and are not displayed as draft pick positions. Striker details also request daily
patch history from `get_ranked_meta_patch_history` and cache it with the character dataset.

The `meta/getPlayerDistribution` endpoint uses the service-role-only
`public.get_ranked_player_distribution()` query. It deduplicates identified participants in the
last seven days of recorded ranked matches, then joins their latest player snapshots. The
distribution excludes null ratings and returns both the rated and identified player counts.
Player ranks are individual brackets; do not group Challenger, Omega and Pro League here.
The source LP progression places Bronze at 1,100, Silver at 1,400, Gold at 1,700, Platinum at
2,000, Diamond at 2,300, Challenger at 2,600, Omega at 2,900, and estimates Pro League at 3,000.
The backend caches this read in memory and invalidates it with the overview and character datasets
when the existing `ranked_meta_revision` changes after aggregation or a patch-calendar update.
