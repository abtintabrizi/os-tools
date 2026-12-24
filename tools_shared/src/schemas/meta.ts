import { z } from "zod";

import { PlayerRank, PlayerSubrank } from "../constants/game.js";
import { Striker } from "../constants/strikers.js";

export const metaRoleSchema = z.enum(["All", "Forward", "Goalie"]);
export type MetaRole = z.infer<typeof metaRoleSchema>;

export const metaRankSchema = z.enum([
  "All",
  "Rookie",
  "Bronze",
  "Silver",
  "Gold",
  "Platinum",
  "Diamond",
  "Challenger+",
]);
export type MetaRank = z.infer<typeof metaRankSchema>;

export const metaWindowSchema = z.enum(["1d", "7d", "30d", "patch"]);
export type MetaWindow = z.infer<typeof metaWindowSchema>;

export const metaStatsRequestSchema = z.object({
  window: metaWindowSchema,
  rank: metaRankSchema,
  role: metaRoleSchema,
  character: z.string().min(1).max(80).optional(),
});
export type MetaStatsRequest = z.infer<typeof metaStatsRequestSchema>;

const count = z.number().int().nonnegative();

const metaPerformanceTotalsSchema = z.object({
  picks: count,
  goals: count,
  assists: count,
  saves: count,
  kos: count,
  mvps: count,
});
export type MetaPerformanceTotals = z.infer<typeof metaPerformanceTotalsSchema>;

export const metaCharacterStatsSchema = z.object({
  character: z.string(),
  picks: count,
  wins: count,
  pickCount: count,
  bans: count,
  performance: metaPerformanceTotalsSchema.nullish(),
});
export type MetaCharacterStats = z.infer<typeof metaCharacterStatsSchema>;

export const metaItemStatsSchema = z.object({
  item: z.string(),
  itemType: z.enum(["gear", "awakening"]),
  picks: count,
  wins: count,
  pickPositionSum: count.nullable(),
});
export type MetaItemStats = z.infer<typeof metaItemStatsSchema>;

export const metaHistoryPointSchema = z.object({
  day: z.string(),
  matches: count,
  picks: count,
  wins: count,
  pickCount: count,
  bans: count,
});
export type MetaHistoryPoint = z.infer<typeof metaHistoryPointSchema>;

export const metaHistoryDatasetSchema = z.array(
  z.object({
    rank: metaRankSchema,
    role: metaRoleSchema,
    history: z.array(metaHistoryPointSchema),
  }),
);

const metaMatchupSchema = z.object({
  opponent: z.string(),
  role: metaRoleSchema.exclude(["All"]),
  games: count.positive(),
  wins: count,
});
export type MetaMatchup = z.infer<typeof metaMatchupSchema>;

export const metaStatsSchema = z.object({
  startDay: z.string().nullable(),
  endDay: z.string().nullable(),
  patchName: z.string().nullable(),
  matches: count,
  pickDenominator: count,
  characters: z.array(metaCharacterStatsSchema),
  items: z.array(metaItemStatsSchema),
  matchups: z.array(metaMatchupSchema).optional(),
  history: z.array(metaHistoryPointSchema).optional(),
});
export type MetaStats = z.infer<typeof metaStatsSchema>;

const sourceNames = Object.values(Striker).map((striker) => {
  return striker.replace(/[.']/gu, "");
});

export const metaDatasetRequestSchema = z.object({
  character: z
    .string()
    .refine((character) => {
      return sourceNames.includes(character);
    })
    .optional(),
});
export type MetaDatasetRequest = z.infer<typeof metaDatasetRequestSchema>;

export const metaDatasetSchema = z.array(
  z.object({
    rank: metaRankSchema,
    role: metaRoleSchema,
    window: metaWindowSchema,
    stats: metaStatsSchema,
  }),
);
export type MetaDataset = z.infer<typeof metaDatasetSchema>;

export const playerDistributionSchema = z.object({
  asOf: z.string(),
  activePlayers: count,
  ratedPlayers: count,
  ranks: z.array(
    z.object({
      rank: z.enum(PlayerRank),
      players: count,
      subranks: z.array(z.object({ subrank: z.enum(PlayerSubrank), players: count })).optional(),
    }),
  ),
});
export type PlayerDistribution = z.infer<typeof playerDistributionSchema>;
