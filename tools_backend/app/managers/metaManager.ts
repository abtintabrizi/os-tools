import {
  awakeningFromSourceAsset,
  type MetaDataset,
  type MetaDatasetRequest,
  metaDatasetSchema,
  metaHistoryDatasetSchema,
  type MetaItemStats,
  type PlayerDistribution,
  playerDistributionSchema,
} from "@os-tools/shared";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const PLAYER_DISTRIBUTION_CACHE_MS = 5 * 60 * 1000;

export class MetaManager {
  private readonly client: SupabaseClient;
  private readonly cache = new Map<string, Promise<MetaDataset>>();
  private revision: number | null = null;
  private revisionCheckedAt = 0;
  private checkingRevision: Promise<void> | null = null;
  private playerDistribution: { request: Promise<PlayerDistribution>; expiresAt: number } | null = null;

  public constructor(client?: SupabaseClient) {
    if (client) {
      this.client = client;
      return;
    }

    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
    }

    this.client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  private async checkRevision() {
    if (Date.now() - this.revisionCheckedAt < 60_000) {
      return;
    }

    if (!this.checkingRevision) {
      this.checkingRevision = this.readRevision();
    }

    const request = this.checkingRevision;
    try {
      await request;
    } finally {
      if (this.checkingRevision === request) {
        this.checkingRevision = null;
      }
    }
  }

  private async readRevision() {
    const { data, error } = await this.client
      .from("ranked_meta_revision")
      .select("revision")
      .eq("singleton", true)
      .single();
    if (error || typeof data?.revision !== "number") {
      throw new Error(`Failed to check ranked statistics revision: ${error?.message ?? "Invalid revision"}`);
    }

    if (data.revision !== this.revision) {
      this.cache.clear();
      this.revision = data.revision;
    }
    this.revisionCheckedAt = Date.now();
  }

  private async loadDataset(character?: string) {
    const [overview, history] = await Promise.all([
      this.client.rpc("get_ranked_meta_dataset", { p_character: character ?? null }),
      character ? this.client.rpc("get_ranked_meta_patch_history", { p_character: character }) : null,
    ]);

    if (overview.error || history?.error) {
      throw new Error(`Failed to load ranked statistics: ${overview.error?.message ?? history?.error?.message}`);
    }

    const dataset = metaDatasetSchema.parse(overview.data);
    const historyEntries = history ? metaHistoryDatasetSchema.parse(history.data) : [];
    for (const entry of dataset) {
      const items = new Map<string, MetaItemStats>();
      for (const item of entry.stats.items) {
        const name = item.itemType === "awakening" ? (awakeningFromSourceAsset(item.item) ?? item.item) : item.item;
        const key = JSON.stringify([item.itemType, name]);
        const previous = items.get(key);
        if (previous) {
          previous.picks += item.picks;
          previous.wins += item.wins;
          if (item.pickPositionSum !== null) {
            previous.pickPositionSum = (previous.pickPositionSum ?? 0) + item.pickPositionSum;
          }
        } else {
          items.set(key, { ...item, item: name });
        }
      }
      entry.stats.items = [...items.values()];
      if (character && entry.window === "patch") {
        entry.stats.history =
          historyEntries.find((series) => {
            return series.rank === entry.rank && series.role === entry.role;
          })?.history ?? [];
      }
    }

    return dataset;
  }

  public async getDataset({ character }: MetaDatasetRequest) {
    await this.checkRevision();

    const key = character ?? "";
    const cached = this.cache.get(key);
    if (cached) {
      return cached;
    }

    const request = this.loadDataset(character);
    this.cache.set(key, request);

    try {
      return await request;
    } catch (error) {
      if (this.cache.get(key) === request) {
        this.cache.delete(key);
      }
      throw error;
    }
  }

  private async loadPlayerDistribution(): Promise<PlayerDistribution> {
    const { data, error } = await this.client.rpc("get_ranked_player_distribution");
    if (error) {
      throw new Error(`Failed to load player distribution: ${error.message}`);
    }

    return playerDistributionSchema.parse(data);
  }

  public async getPlayerDistribution(): Promise<PlayerDistribution> {
    if (this.playerDistribution && Date.now() < this.playerDistribution.expiresAt) {
      return this.playerDistribution.request;
    }

    const request = this.loadPlayerDistribution();
    this.playerDistribution = { request, expiresAt: Date.now() + PLAYER_DISTRIBUTION_CACHE_MS };

    try {
      return await request;
    } catch (error) {
      if (this.playerDistribution?.request === request) {
        this.playerDistribution = null;
      }
      throw error;
    }
  }
}
