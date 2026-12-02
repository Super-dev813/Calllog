import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** Minimal JSON key-value store. Keys look like "users/<id>". */
export interface KvStore {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  list<T>(prefix: string): Promise<T[]>;
}

export class MemoryStore implements KvStore {
  private data = new Map<string, string>();

  async get<T>(key: string): Promise<T | null> {
    const raw = this.data.get(key);
    return raw === undefined ? null : (JSON.parse(raw) as T);
  }

  async set(key: string, value: unknown): Promise<void> {
    this.data.set(key, JSON.stringify(value));
  }

  async delete(key: string): Promise<void> {
    this.data.delete(key);
  }

  async list<T>(prefix: string): Promise<T[]> {
    return [...this.data.entries()]
      .filter(([key]) => key.startsWith(prefix))
      .map(([, raw]) => JSON.parse(raw) as T);
  }
}

/** One JSON file per key, used for local development. */
export class FileStore implements KvStore {
  constructor(private readonly dir: string) {}

  private file(key: string): string {
    return join(this.dir, `${encodeURIComponent(key)}.json`);
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      return JSON.parse(await readFile(this.file(key), "utf8")) as T;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async set(key: string, value: unknown): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    await writeFile(this.file(key), JSON.stringify(value, null, 2));
  }

  async delete(key: string): Promise<void> {
    await rm(this.file(key), { force: true });
  }

  async list<T>(prefix: string): Promise<T[]> {
    let names: string[];
    try {
      names = await readdir(this.dir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
    const keys = names
      .filter((n) => n.endsWith(".json"))
      .map((n) => decodeURIComponent(n.slice(0, -".json".length)))
      .filter((k) => k.startsWith(prefix));
    const values = await Promise.all(keys.map((k) => this.get<T>(k)));
    return values.filter((v): v is Awaited<T> => v !== null) as T[];
  }
}
