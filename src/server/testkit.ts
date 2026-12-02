import { createApi } from "./api";
import { MemoryStore } from "./store";

export const ADMIN = { name: "Avery Admin", email: "admin@example.com", password: "admin-pass-1" };
export const SETUP_CODE = "setup-code-123";

/** Builds an in-memory API plus small helpers for tests. */
export function makeClient() {
  const store = new MemoryStore();
  const api = createApi({
    store,
    secret: "x".repeat(40),
    adminEmail: ADMIN.email,
    adminSetupCode: SETUP_CODE,
  });

  async function call(
    method: string,
    path: string,
    opts: { body?: unknown; cookie?: string; raw?: string; contentType?: string } = {},
  ) {
    const headers: Record<string, string> = {};
    if (opts.body !== undefined || opts.raw !== undefined) {
      headers["content-type"] = opts.contentType ?? "application/json";
    }
    if (opts.cookie) headers.cookie = opts.cookie;
    const res = await api(
      new Request(`http://localhost${path}`, {
        method,
        headers,
        body: opts.raw ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
      }),
    );
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    const setCookie = res.headers.get("set-cookie");
    return { status: res.status, json, cookie: setCookie ? setCookie.split(";")[0] : undefined };
  }

  async function signup(name: string, email: string, password = "password-1", setupCode?: string) {
    return call("POST", "/api/signup", { body: { name, email, password, setupCode } });
  }

  async function login(email: string, password = "password-1") {
    return call("POST", "/api/login", { body: { email, password } });
  }

  async function adminCookie(): Promise<string> {
    await signup(ADMIN.name, ADMIN.email, ADMIN.password, SETUP_CODE);
    const res = await login(ADMIN.email, ADMIN.password);
    return res.cookie as string;
  }

  /** Signs up a user, approves them as admin, logs them in. */
  async function approvedUser(name: string, email: string, admin: string) {
    const s = await signup(name, email);
    await call("POST", `/api/admin/users/${s.json.user.id}/approve`, { cookie: admin });
    const res = await login(email);
    return { id: s.json.user.id as string, cookie: res.cookie as string };
  }

  return { store, api, call, signup, login, adminCookie, approvedUser };
}
