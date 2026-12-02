import type { Config } from "@netlify/functions";
import { createApi } from "../../src/server/api";
import { BlobStore } from "../../src/server/blobStore";

let handler: ((req: Request) => Promise<Response>) | undefined;

export default async (req: Request): Promise<Response> => {
  handler ??= createApi({
    store: new BlobStore("calllog"),
    secret: process.env.SESSION_SECRET ?? "",
    adminEmail: process.env.ADMIN_EMAIL ?? "",
    adminSetupCode: process.env.ADMIN_SETUP_CODE ?? "",
  });
  return handler(req);
};

export const config: Config = { path: "/api/*" };
