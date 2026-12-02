import { getStore, type Store } from "@netlify/blobs";
import type { KvStore } from "./store";

/** Netlify Blobs-backed store used in production. Strong consistency so reads see fresh writes. */
export class BlobStore implements KvStore {
  private readonly store: Store;

  constructor(name: string) {
    this.store = getStore({ name, consistency: "strong" });
  }

  async get<T>(key: string): Promise<T | null> {
    return ((await this.store.get(key, { type: "json" })) as T | null) ?? null;
  }

  async set(key: string, value: unknown): Promise<void> {
    await this.store.setJSON(key, value);
  }

  async delete(key: string): Promise<void> {
    await this.store.delete(key);
  }

  async list<T>(prefix: string): Promise<T[]> {
    const { blobs } = await this.store.list({ prefix });
    const values = await Promise.all(blobs.map((b) => this.get<T>(b.key)));
    return values.filter((v) => v !== null) as T[];
  }
}
