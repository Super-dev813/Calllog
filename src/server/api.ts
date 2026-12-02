import {
  FORMATS,
  type Interview,
  type InterviewFormat,
  type InterviewInput,
  type PublicUser,
} from "../shared/types";
import { createToken, hashPassword, newId, readToken, safeEqual, verifyPassword } from "./crypto";
import type { KvStore } from "./store";

export interface ApiDeps {
  store: KvStore;
  /** Signs session cookies; must be at least 32 characters. */
  secret: string;
  /** The one email address that becomes the admin. */
  adminEmail: string;
  /** Secret code required when signing up with adminEmail. Without it, no admin can be created. */
  adminSetupCode?: string;
  now?: () => number;
}

interface StoredUser extends PublicUser {
  passwordHash: string;
}

const COOKIE = "calllog_session";
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const MIN_PASSWORD = 8;
const MAX_TEXT = 5000;

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

function toPublic(user: StoredUser): PublicUser {
  const { passwordHash: _hash, ...rest } = user;
  return rest;
}

function text(value: unknown, field: string, { required = true, max = 200 } = {}): string {
  const v = typeof value === "string" ? value.trim() : "";
  if (required && !v) throw new HttpError(400, `${field} is required.`);
  if (v.length > max) throw new HttpError(400, `${field} is too long.`);
  return v;
}

function password(value: unknown): string {
  if (typeof value !== "string" || value.length < MIN_PASSWORD) {
    throw new HttpError(400, `Password must be at least ${MIN_PASSWORD} characters.`);
  }
  return value;
}

function parseInterview(body: Record<string, unknown>): InterviewInput {
  const at = typeof body.interviewAt === "string" ? new Date(body.interviewAt) : null;
  if (!at || Number.isNaN(at.getTime())) throw new HttpError(400, "Interview time is invalid.");
  const format = (body.format ?? "") as InterviewFormat;
  if (!FORMATS.includes(format)) throw new HttpError(400, "Format is invalid.");
  return {
    interviewAt: at.toISOString(),
    company: text(body.company, "Company"),
    interviewer: text(body.interviewer, "Interviewer"),
    position: text(body.position, "Position", { required: false }),
    format,
    details: text(body.details, "Details", { max: MAX_TEXT }),
  };
}

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

export function createApi(deps: ApiDeps): (req: Request) => Promise<Response> {
  const { store } = deps;
  const now = deps.now ?? Date.now;
  const adminEmail = normalizeEmail(deps.adminEmail ?? "");

  const userKey = (id: string) => `users/${id}`;
  const emailKey = (email: string) => `emails/${email}`;
  const interviewKey = (id: string) => `interviews/${id}`;
  /**
   * Session version per user, kept apart from the account record so ending sessions never
   * rewrites (and can't race with) profile or status changes. Tokens with an older version stop working.
   */
  const sessionKey = (id: string) => `sessions/${id}`;
  const sessionVersion = async (id: string) =>
    (await store.get<{ v: number }>(sessionKey(id)))?.v ?? 0;
  const endSessions = async (id: string) => {
    await store.set(sessionKey(id), { v: (await sessionVersion(id)) + 1 });
  };

  function sessionCookie(req: Request, value: string, maxAgeSec: number): string {
    const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
    return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
  }

  async function currentUser(req: Request): Promise<StoredUser> {
    const token = readCookie(req, COOKIE);
    const session = token ? readToken(token, deps.secret, now()) : null;
    const user = session ? await store.get<StoredUser>(userKey(session.userId)) : null;
    if (user?.status !== "approved" || (await sessionVersion(user.id)) !== session?.version) {
      throw new HttpError(401, "Please sign in.");
    }
    return user;
  }

  async function requireAdmin(req: Request): Promise<StoredUser> {
    const user = await currentUser(req);
    if (user.role !== "admin") throw new HttpError(403, "Only the admin can do that.");
    return user;
  }

  async function readBody(req: Request): Promise<Record<string, unknown>> {
    if (!(req.headers.get("content-type") ?? "").includes("application/json")) {
      throw new HttpError(415, "Send JSON.");
    }
    try {
      const body = await req.json();
      return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    } catch {
      throw new HttpError(400, "Request body is not valid JSON.");
    }
  }

  async function signup(req: Request): Promise<Response> {
    const body = await readBody(req);
    const name = text(body.name, "Name", { max: 100 });
    const email = normalizeEmail(text(body.email, "Email", { max: 200 }));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Email is invalid.");
    const pw = password(body.password);
    if (await store.get(emailKey(email))) {
      throw new HttpError(409, "An account with this email already exists.");
    }
    const isAdmin = adminEmail !== "" && email === adminEmail;
    if (isAdmin) {
      const code = typeof body.setupCode === "string" ? body.setupCode.trim() : "";
      const expected = deps.adminSetupCode?.trim() ?? "";
      if (!expected || !code || !safeEqual(code, expected)) {
        throw new HttpError(
          403,
          "This email is reserved for the admin. Enter the admin setup code.",
          {
            needsSetupCode: true,
          },
        );
      }
    }
    const user: StoredUser = {
      id: newId(),
      name,
      email,
      role: isAdmin ? "admin" : "user",
      status: isAdmin ? "approved" : "pending",
      createdAt: new Date(now()).toISOString(),
      passwordHash: await hashPassword(pw),
    };
    await store.set(userKey(user.id), user);
    await store.set(emailKey(email), { id: user.id });
    return json(201, { user: toPublic(user) });
  }

  async function login(req: Request): Promise<Response> {
    const body = await readBody(req);
    const email = normalizeEmail(typeof body.email === "string" ? body.email : "");
    const pw = typeof body.password === "string" ? body.password : "";
    const ref = email ? await store.get<{ id: string }>(emailKey(email)) : null;
    const user = ref ? await store.get<StoredUser>(userKey(ref.id)) : null;
    if (!user || !(await verifyPassword(pw, user.passwordHash))) {
      throw new HttpError(401, "Email or password is incorrect.");
    }
    if (user.status === "pending") {
      throw new HttpError(403, "Your account is waiting for the admin's approval.", {
        status: "pending",
      });
    }
    if (user.status === "rejected") {
      throw new HttpError(403, "Your account doesn't have access. Contact the admin.", {
        status: "rejected",
      });
    }
    const token = createToken(
      user.id,
      await sessionVersion(user.id),
      now() + SESSION_MS,
      deps.secret,
    );
    return json(
      200,
      { user: toPublic(user) },
      { "set-cookie": sessionCookie(req, token, SESSION_MS / 1000) },
    );
  }

  /** Ends every session for the signed-in user (if any) and clears the cookie. */
  async function logout(req: Request): Promise<Response> {
    const user = await currentUser(req).catch(() => null);
    if (user) await endSessions(user.id);
    return json(200, { ok: true }, { "set-cookie": sessionCookie(req, "", 0) });
  }

  async function adminAction(req: Request, id: string, action: string): Promise<Response> {
    const admin = await requireAdmin(req);
    const user = await store.get<StoredUser>(userKey(id));
    if (!user) throw new HttpError(404, "User not found.");
    if (user.id === admin.id) throw new HttpError(400, "You can't change your own account here.");
    let endExistingSessions = false;
    if (action === "approve") {
      user.status = "approved";
    } else if (action === "reject" || action === "revoke") {
      user.status = "rejected";
      endExistingSessions = true;
    } else if (action === "password") {
      user.passwordHash = await hashPassword(password((await readBody(req)).password));
      endExistingSessions = true;
    } else {
      throw new HttpError(404, "Not found.");
    }
    // Save the new status or password first, then end sessions, so no session can be
    // issued against the old credentials after the version bump.
    await store.set(userKey(user.id), user);
    if (endExistingSessions) await endSessions(user.id);
    return json(200, { user: toPublic(user) });
  }

  async function listInterviews(req: Request): Promise<Response> {
    await currentUser(req);
    const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toLowerCase();
    let items = await store.list<Interview>("interviews/");
    if (q) {
      items = items.filter((i) =>
        [i.company, i.interviewer, i.position, i.userName, i.details]
          .join("\n")
          .toLowerCase()
          .includes(q),
      );
    }
    items.sort((a, b) => b.interviewAt.localeCompare(a.interviewAt));
    return json(200, { interviews: items });
  }

  async function createInterview(req: Request): Promise<Response> {
    const user = await currentUser(req);
    const input = parseInterview(await readBody(req));
    const stamp = new Date(now()).toISOString();
    const interview: Interview = {
      ...input,
      id: newId(),
      userId: user.id,
      userName: user.name,
      createdAt: stamp,
      updatedAt: stamp,
    };
    await store.set(interviewKey(interview.id), interview);
    return json(201, { interview });
  }

  async function changeInterview(req: Request, id: string): Promise<Response> {
    const user = await currentUser(req);
    const existing = await store.get<Interview>(interviewKey(id));
    if (!existing) throw new HttpError(404, "Interview not found.");
    const isOwner = existing.userId === user.id;
    if (req.method === "DELETE") {
      if (!isOwner && user.role !== "admin")
        throw new HttpError(403, "You can only delete your own entries.");
      await store.delete(interviewKey(id));
      return json(200, { ok: true });
    }
    if (!isOwner) throw new HttpError(403, "You can only edit your own entries.");
    const updated: Interview = {
      ...existing,
      ...parseInterview(await readBody(req)),
      updatedAt: new Date(now()).toISOString(),
    };
    await store.set(interviewKey(id), updated);
    return json(200, { interview: updated });
  }

  async function route(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname.replace(/\/+$/, "");
    const m = req.method;
    if (m === "POST" && path === "/api/signup") return signup(req);
    if (m === "POST" && path === "/api/login") return login(req);
    if (m === "POST" && path === "/api/logout") return logout(req);
    if (m === "GET" && path === "/api/me")
      return json(200, { user: toPublic(await currentUser(req)) });
    if (m === "GET" && path === "/api/admin/users") {
      await requireAdmin(req);
      const users = await store.list<StoredUser>("users/");
      users.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return json(200, { users: users.map(toPublic) });
    }
    const adminMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/([a-z]+)$/);
    if (m === "POST" && adminMatch)
      return adminAction(req, adminMatch[1] as string, adminMatch[2] as string);
    if (path === "/api/interviews") {
      if (m === "GET") return listInterviews(req);
      if (m === "POST") return createInterview(req);
    }
    const itemMatch = path.match(/^\/api\/interviews\/([^/]+)$/);
    if (itemMatch && (m === "PUT" || m === "DELETE"))
      return changeInterview(req, itemMatch[1] as string);
    throw new HttpError(404, "Not found.");
  }

  return async (req) => {
    if (!deps.secret || deps.secret.length < 32) {
      return json(500, { error: "Server is not configured: set SESSION_SECRET (32+ characters)." });
    }
    try {
      return await route(req);
    } catch (error) {
      if (error instanceof HttpError)
        return json(error.status, { error: error.message, ...error.extra });
      console.error(error);
      return json(500, { error: "Something went wrong. Please try again." });
    }
  };
}
