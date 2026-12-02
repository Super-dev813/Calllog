import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { FileStore, type KvStore, MemoryStore } from "./store";

const dirs: string[] = [];
afterAll(async () => {
  for (const d of dirs) await rm(d, { recursive: true, force: true });
});

const makers: Array<[string, () => Promise<KvStore>]> = [
  ["MemoryStore", async () => new MemoryStore()],
  [
    "FileStore",
    async () => {
      const dir = await mkdtemp(join(tmpdir(), "calllog-"));
      dirs.push(dir);
      return new FileStore(dir);
    },
  ],
];

describe.each(makers)("%s", (_name, make) => {
  it("round-trips values and returns null for missing keys", async () => {
    const store = await make();
    await store.set("users/1", { name: "Ana" });
    expect(await store.get("users/1")).toEqual({ name: "Ana" });
    expect(await store.get("users/2")).toBeNull();
  });

  it("deletes keys", async () => {
    const store = await make();
    await store.set("a/1", 1);
    await store.delete("a/1");
    expect(await store.get("a/1")).toBeNull();
    await store.delete("a/missing");
  });

  it("lists only values under a prefix", async () => {
    const store = await make();
    await store.set("logs/1", { id: 1 });
    await store.set("logs/2", { id: 2 });
    await store.set("users/1", { id: "u" });
    const logs = await store.list<{ id: number }>("logs/");
    expect(logs.map((l) => l.id).sort()).toEqual([1, 2]);
  });
});
