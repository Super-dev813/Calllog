import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import { loadEnv, type Plugin } from "vite";
import { createApi } from "./api";
import { FileStore } from "./store";

async function toRequest(req: IncomingMessage, origin: string): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  const hasBody = req.method !== "GET" && req.method !== "HEAD" && chunks.length > 0;
  return new Request(new URL(req.url ?? "/", origin), {
    method: req.method,
    headers,
    body: hasBody ? Buffer.concat(chunks) : undefined,
  });
}

async function send(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  res.end(Buffer.from(await response.arrayBuffer()));
}

/** Serves /api/* from the same createApi used on Netlify, storing data as JSON files in .data/. */
export function calllogDevApi(): Plugin {
  return {
    name: "calllog-dev-api",
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, "");
      const api = createApi({
        store: new FileStore(resolve(server.config.root, ".data")),
        secret: env.SESSION_SECRET ?? "",
        adminEmail: env.ADMIN_EMAIL ?? "",
        adminSetupCode: env.ADMIN_SETUP_CODE ?? "",
      });
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();
        try {
          const origin = `http://${req.headers.host ?? "localhost"}`;
          await send(res, await api(await toRequest(req, origin)));
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
