import { type MetaDataset, type MetaDatasetRequest, metaDatasetSchema } from "@os-tools/shared";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export class MetaManager {
  private readonly client: SupabaseClient;
  private readonly cache = new Map<string, Promise<MetaDataset>>();
  private revision: number | null = null;
  private revisionCheckedAt = 0;
  private checkingRevision: Promise<void> | null = null;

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
    const { data, error } = await this.client.rpc("get_ranked_meta_dataset", {
      p_character: character ?? null,
    });

    if (error) {
      throw new Error(`Failed to load ranked statistics: ${error.message}`);
    }

    return metaDatasetSchema.parse(data);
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
}
