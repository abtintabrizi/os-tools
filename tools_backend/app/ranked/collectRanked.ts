import { randomUUID } from "node:crypto";
import { open, rename, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";

import { LoggerManager } from "../managers/loggerManager.js";
import {
  parseLeaderboard,
  parseProfile,
  type RankedMatch,
  rankedMatchForStorage,
  type RankedPlayerSnapshot,
  type RankedProfile,
  STATS_ORIGIN,
} from "./rankedSource.js";
import {
  createRankedSourceClient,
  type RankedSourceClient,
  REQUEST_SPACING_MS,
  SourcePausedError,
} from "./rankedSourceClient.js";

const logger = new LoggerManager("rankedCollector");

const MAX_BATCH_SIZE = 50;
const MATCH_LOOKBACK_MS = 48 * 60 * 60 * 1000;
const MAX_CONCURRENT_REQUESTS = 5;
const MAX_WRITE_ATTEMPTS = 4;
const WRITE_TIMEOUT_MS = 30_000;

interface RankedBatch {
  matches: RankedMatch[];
  playerSnapshot: RankedPlayerSnapshot | null;
}

interface CrawlProgress {
  profiles: number;
  leaderboardFailures: number;
  duplicateProfiles: number;
  attemptedProfiles: number;
  cards: number;
  profileFailures: number;
  profilesWithoutSnapshot: number;
  skippedCards: number;
  sourcePaused: boolean;
}

interface ProfileBatch {
  batch: RankedBatch;
  profile: RankedProfile;
  url: string;
}

interface BatchResult {
  inserted: number;
  existing: number;
  rejected: { fingerprint: string | null; reason: string }[];
}

type ReportFailure = (message: string, fields: Record<string, unknown>, level?: "WARNING" | "ERROR") => Promise<void>;

async function* getProfiles(
  getHtml: RankedSourceClient,
  startPage: number,
  pages: number,
  progress: CrawlProgress,
  reportFailure: ReportFailure,
  signal: AbortSignal,
): AsyncGenerator<RankedProfile, void> {
  const ranksByUrl = new Map<string, number>();

  for (let page = startPage; page <= pages && !progress.sourcePaused && !signal.aborted; page += 1) {
    const url = `${STATS_ORIGIN}/leaderboards${page === 1 ? "" : `?page=${page}`}`;
    logger.info("Reading ranked leaderboard page", { page, pages, url });

    let rows: RankedProfile[];

    try {
      rows = await getHtml(url, (html) => {
        return parseLeaderboard(html, url);
      });
    } catch (error) {
      if (signal.aborted) {
        return;
      }

      if (error instanceof SourcePausedError) {
        throw error;
      }

      progress.leaderboardFailures += 1;
      await reportFailure("Leaderboard page failed", { page, url, error });

      continue;
    }

    const profiles: RankedProfile[] = [];
    for (const profile of rows) {
      const firstRank = ranksByUrl.get(profile.url);

      if (firstRank !== undefined) {
        progress.duplicateProfiles += 1;
        await reportFailure("Skipped duplicate ranked profile", {
          page,
          player: profile.name,
          rank: profile.rank,
          firstRank,
          url: profile.url,
        });

        continue;
      }

      ranksByUrl.set(profile.url, profile.rank);
      profiles.push(profile);
    }

    progress.profiles = ranksByUrl.size;
    logger.info("Ranked leaderboard checkpoint", {
      page,
      pages,
      collectedProfiles: progress.profiles,
      duplicateProfiles: progress.duplicateProfiles,
    });

    yield* profiles;
  }

  if (!progress.profiles && !progress.sourcePaused && !signal.aborted) {
    throw new Error(`No ranked profiles collected from leaderboard pages ${startPage}–${pages}`);
  }
}

function createDatabaseClient(): SupabaseClient {
  config({ path: fileURLToPath(new URL("../../.env", import.meta.url)), quiet: true });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for writes");
  }

  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function* collectProfileBatches(
  getHtml: RankedSourceClient,
  profiles: AsyncIterator<RankedProfile, void>,
  progress: CrawlProgress,
  reportFailure: ReportFailure,
  signal: AbortSignal,
): AsyncGenerator<ProfileBatch, void> {
  while (!progress.sourcePaused && !signal.aborted) {
    const next = await profiles.next();

    if (next.done || progress.sourcePaused || signal.aborted) {
      return;
    }

    const profile = next.value;
    const context = { rank: profile.rank, player: profile.name, profileUrl: profile.url };
    const startedAt = performance.now();
    let url: string | null = profile.url;
    let capturedSnapshot = false;
    let cards = 0;
    let matches = 0;
    let skippedCards = 0;
    const visited = new Set<string>();

    progress.attemptedProfiles += 1;
    logger.info("Scraping ranked player profile", context);

    try {
      while (url) {
        if (visited.has(url)) {
          throw new Error("Match history pagination repeated a page");
        }

        visited.add(url);
        if (visited.size > 1) {
          logger.info("Reading additional match history page", { ...context, url, page: visited.size });
        }

        const pageUrl: string = url;
        const page = await getHtml(pageUrl, (html) => {
          const observedAt = new Date();
          const parsed = parseProfile(html, pageUrl, observedAt.toISOString());
          if (parsed.skipped.length && !parsed.matches.length) {
            throw new Error(`No readable ranked matches (${parsed.skipped[0]?.reason})`);
          }

          return { ...parsed, cutoff: observedAt.getTime() - MATCH_LOOKBACK_MS };
        });

        const recentMatches = page.matches.filter((match) => {
          return match.estimated_played_at !== null && Date.parse(match.estimated_played_at) >= page.cutoff;
        });
        const pastLookback =
          page.matches.length > 0 &&
          page.skipped.length === 0 &&
          page.matches.every((match) => {
            return match.estimated_played_at !== null && Date.parse(match.estimated_played_at) < page.cutoff;
          });

        progress.cards += page.cards;
        progress.skippedCards += page.skipped.length;
        cards += page.cards;
        matches += recentMatches.length;
        skippedCards += page.skipped.length;

        for (const skipped of page.skipped) {
          await reportFailure("Skipped ranked card", { ...context, url, ...skipped });
        }

        const snapshot = capturedSnapshot ? null : page.snapshot;
        if (snapshot) {
          capturedSnapshot = true;
        }
        if (snapshot || recentMatches.length) {
          let offset = 0;
          do {
            yield {
              profile,
              url,
              batch: {
                matches: recentMatches.slice(offset, offset + MAX_BATCH_SIZE),
                playerSnapshot: offset === 0 ? snapshot : null,
              },
            };
            offset += MAX_BATCH_SIZE;
          } while (offset < recentMatches.length);
        }

        url = pastLookback ? null : page.next;
      }

      if (!capturedSnapshot) {
        progress.profilesWithoutSnapshot += 1;
        await reportFailure("Profile has no verified player ID for a snapshot", context);
      }

      logger.info("Ranked profile checkpoint", {
        ...context,
        pages: visited.size,
        cards,
        matches,
        skippedCards,
        capturedSnapshot,
        elapsedMs: Math.round(performance.now() - startedAt),
      });
    } catch (error) {
      if (signal.aborted) {
        return;
      }

      if (error instanceof SourcePausedError) {
        throw error;
      }

      progress.profileFailures += 1;
      await reportFailure("Profile collection failed", { ...context, url, error });
    }
  }
}

async function* collectBatches(
  startPage: number,
  pages: number,
  progress: CrawlProgress,
  reportFailure: ReportFailure,
) {
  const run = new AbortController();
  const getHtml = createRankedSourceClient(run.signal);
  const profiles = getProfiles(getHtml, startPage, pages, progress, reportFailure, run.signal);
  const workers = Array.from({ length: MAX_CONCURRENT_REQUESTS }, () => {
    return collectProfileBatches(getHtml, profiles, progress, reportFailure, run.signal);
  });

  function advance(worker: (typeof workers)[number]) {
    return worker.next().then(
      (result) => {
        return { worker, result };
      },
      (error: unknown) => {
        return { worker, error };
      },
    );
  }

  const pending = new Map(
    workers.map((worker) => {
      return [worker, advance(worker)] as const;
    }),
  );

  try {
    while (pending.size) {
      const next = await Promise.race(pending.values());
      pending.delete(next.worker);

      if ("error" in next) {
        throw next.error;
      }
      if (!next.result.done) {
        yield next.result.value;
        pending.set(next.worker, advance(next.worker));
      }
    }
  } catch (error) {
    if (!(error instanceof SourcePausedError)) {
      throw error;
    }

    progress.sourcePaused = true;
    await reportFailure("Stopped ranked collection after source failures", { error }, "ERROR");
  } finally {
    run.abort();
    await Promise.allSettled(
      workers.map((worker) => {
        return worker.return();
      }),
    );
    await profiles.return();
  }
}

async function persistBatch(
  client: SupabaseClient,
  batch: RankedBatch,
  context: Record<string, unknown>,
  reportFailure: ReportFailure,
): Promise<BatchResult> {
  const payload = {
    p_matches: batch.matches.map(rankedMatchForStorage),
    p_snapshot: batch.playerSnapshot,
  };

  for (let attempt = 1; attempt <= MAX_WRITE_ATTEMPTS; attempt += 1) {
    const { data, error, status, statusText } = await client
      .rpc("ingest_ranked_batch", payload)
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    const result = data as BatchResult | null;

    if (
      !error &&
      typeof result?.inserted === "number" &&
      typeof result.existing === "number" &&
      Array.isArray(result.rejected)
    ) {
      return result;
    }

    const retryable =
      !error ||
      status === 0 ||
      status === 408 ||
      status === 429 ||
      status >= 500 ||
      ["40001", "40P01", "55P03", "57014"].includes(error.code);
    const retry = retryable && attempt < MAX_WRITE_ATTEMPTS;
    const delayMs = 2 ** attempt * 1000;
    await reportFailure(
      "Ranked batch write attempt failed",
      {
        ...context,
        attempt,
        maxAttempts: MAX_WRITE_ATTEMPTS,
        status,
        statusText,
        databaseError: error
          ? { code: error.code, message: error.message, details: error.details, hint: error.hint }
          : null,
        responseType: data === null ? "null" : typeof data,
        responseKeys: data && typeof data === "object" ? Object.keys(data) : undefined,
        matchCount: batch.matches.length,
        retryable,
        retryDelayMs: retry ? delayMs : null,
      },
      retry ? "WARNING" : "ERROR",
    );

    if (!retry) {
      throw new Error(
        `Ranked batch write failed (${error?.code || statusText || "unexpected result"}) after ${attempt} attempt(s)`,
      );
    }

    await sleep(delayMs);
  }

  throw new Error("Ranked batch write attempts exhausted");
}

async function runCollection(
  startPage: number,
  pages: number,
  dryRun: boolean,
  path: string | null,
  reportFailure: ReportFailure,
): Promise<void> {
  const startedAt = performance.now();
  const client = dryRun ? null : createDatabaseClient();

  const fingerprints = new Set<string>();
  const progress: CrawlProgress = {
    profiles: 0,
    leaderboardFailures: 0,
    duplicateProfiles: 0,
    attemptedProfiles: 0,
    cards: 0,
    profileFailures: 0,
    profilesWithoutSnapshot: 0,
    skippedCards: 0,
    sourcePaused: false,
  };
  const writes = { inserted: 0, existing: 0, writeFailures: 0 };
  let rankedSightings = 0;
  let missingIds = 0;
  let playerSnapshots = 0;
  let batchNumber = 0;

  const tempPath = path ? `${path}.${randomUUID()}.tmp` : null;
  let output = tempPath ? await open(tempPath, "wx") : null;
  let firstBatch = true;

  try {
    await output?.writeFile('{"batches":[');

    for await (const { batch, profile, url } of collectBatches(startPage, pages, progress, reportFailure)) {
      batchNumber += 1;
      const context = { batch: batchNumber, rank: profile.rank, player: profile.name, url };
      const sample = batch.matches[0];

      if (dryRun && !output && rankedSightings === 0 && sample) {
        logger.info("Sample ranked match", { match: sample });
      }

      for (const match of batch.matches) {
        fingerprints.add(match.fingerprint);
        for (const participant of match.participants) {
          if (!participant.player_id) {
            missingIds += 1;
          }
        }
      }
      rankedSightings += batch.matches.length;
      if (batch.playerSnapshot) {
        playerSnapshots += 1;
      }

      if (output) {
        await output.writeFile(`${firstBatch ? "" : ","}\n${JSON.stringify(batch, null, 2)}`);
        firstBatch = false;
      }

      let result: BatchResult | undefined;
      if (client) {
        try {
          result = await persistBatch(client, batch, context, reportFailure);
        } catch (error) {
          await reportFailure("Failed to write ranked batch", { ...context, error }, "ERROR");
          process.exitCode = 1;

          return;
        }

        writes.inserted += result.inserted;
        writes.existing += result.existing;
        writes.writeFailures += result.rejected.length;
        for (const rejected of result.rejected) {
          await reportFailure("Ranked match rejected", { ...context, ...rejected });
        }
      }

      logger.info("Ranked batch checkpoint", {
        ...context,
        matches: batch.matches.length,
        snapshot: batch.playerSnapshot !== null,
        rankedSightings,
        uniqueMatches: fingerprints.size,
        dryRun,
        ...(result && { inserted: result.inserted, existing: result.existing, rejected: result.rejected.length }),
      });
    }

    const summary = {
      dryRun,
      startPage,
      pages,
      ...progress,
      rankedSightings,
      uniqueMatches: fingerprints.size,
      duplicateSightings: rankedSightings - fingerprints.size,
      missingIds,
      playerSnapshots,
      elapsedMs: Math.round(performance.now() - startedAt),
    };

    if (output && path && tempPath) {
      await output.writeFile(`\n],"summary":${JSON.stringify(summary, null, 2)}}\n`);
      await output.close();
      output = null;
      await rename(tempPath, path);
      logger.info("Wrote ranked collection export", { path, sightings: rankedSightings });
    }
    logger.info("Ranked collection finished", { ...summary, ...writes });

    if (progress.sourcePaused || progress.profileFailures === progress.attemptedProfiles) {
      process.exitCode = 1;
    }
  } finally {
    await output?.close();
    if (tempPath) {
      await rm(tempPath, { force: true });
    }
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      "dry-run": { type: "boolean" },
      "start-page": { type: "string", default: "1" },
      pages: { type: "string", default: "4" },
      output: { type: "string" },
    },
  });
  const pages = Number(values.pages);
  const startPage = Number(values["start-page"]);

  if (!/^\d+$/u.test(values.pages) || pages < 1 || pages > 400) {
    throw new Error("--pages must be an integer from 1 to 400");
  }
  if (!/^\d+$/u.test(values["start-page"]) || startPage < 1 || startPage > pages) {
    throw new Error("--start-page must be an integer from 1 through --pages");
  }
  if (values.output !== undefined && !values.output.trim()) {
    throw new Error("--output requires a file path");
  }

  const dryRun = values["dry-run"] ?? false;
  const cwd = process.env.INIT_CWD ?? process.cwd();
  const path = values.output ? resolve(cwd, values.output) : null;
  const failurePath = resolve(cwd, "ranked-collector-errors.jsonl");

  if (path?.toLowerCase() === failurePath.toLowerCase()) {
    throw new Error("--output must use a different path from the failure log");
  }

  const failureLog = await open(failurePath, "a");
  const runId = randomUUID();
  let failureWrites = Promise.resolve();

  const reportFailure: ReportFailure = (message, fields, level = "WARNING") => {
    logger[level === "ERROR" ? "error" : "warn"](message, fields);
    const entry = { timestamp: new Date().toISOString(), runId, level, message, ...fields };
    const line = JSON.stringify(entry, (_key, value: unknown) => {
      return value instanceof Error ? { name: value.name, message: value.message, stack: value.stack } : value;
    });
    failureWrites = failureWrites.then(() => {
      return failureLog.writeFile(`${line}\n`);
    });

    return failureWrites;
  };

  logger.info("Collecting ranked history", {
    startPage,
    pages,
    dryRun,
    runId,
    maxConcurrentRequests: MAX_CONCURRENT_REQUESTS,
    requestSpacingMs: REQUEST_SPACING_MS,
    failureLog: failurePath,
  });

  try {
    await runCollection(startPage, pages, dryRun, path, reportFailure);
  } catch (error) {
    await reportFailure("Ranked collection failed", { error }, "ERROR");
    process.exitCode = 1;
  } finally {
    await failureLog.close();
  }
}

void main().catch((error: unknown) => {
  logger.error("Ranked collection failed", { error });
  process.exitCode = 1;
});
