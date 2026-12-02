import { describe, expect, it } from "vitest";
import { createApi } from "./api";
import { MemoryStore } from "./store";
import { ADMIN, makeClient, SETUP_CODE } from "./testkit";

describe("sign-up and login", () => {
  it("creates new accounts as pending users", async () => {
    const c = makeClient();
    const res = await c.signup("Ben", "ben@example.com");
    expect(res.status).toBe(201);
    expect(res.json.user).toMatchObject({ name: "Ben", role: "user", status: "pending" });
    expect(res.json.user.passwordHash).toBeUndefined();
  });

  it("makes the ADMIN_EMAIL account an approved admin when the setup code matches", async () => {
    const c = makeClient();
    const res = await c.signup(ADMIN.name, "  ADMIN@Example.com ", ADMIN.password, SETUP_CODE);
    expect(res.json.user).toMatchObject({ role: "admin", status: "approved" });
  });

  it("refuses the admin email without the right setup code", async () => {
    const c = makeClient();
    const missing = await c.signup(ADMIN.name, ADMIN.email, ADMIN.password);
    expect(missing.status).toBe(403);
    expect(missing.json.needsSetupCode).toBe(true);
    const wrong = await c.signup(ADMIN.name, ADMIN.email, ADMIN.password, "guess");
    expect(wrong.status).toBe(403);
    expect((await c.login(ADMIN.email, ADMIN.password)).status).toBe(401);
  });

  it("refuses the admin email entirely when no setup code is configured", async () => {
    const api = createApi({
      store: new MemoryStore(),
      secret: "x".repeat(40),
      adminEmail: ADMIN.email,
    });
    const res = await api(
      new Request("http://localhost/api/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...ADMIN, setupCode: "" }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("rejects duplicate emails regardless of case and spaces", async () => {
    const c = makeClient();
    await c.signup("Ben", "ben@example.com");
    const res = await c.signup("Ben 2", " Ben@EXAMPLE.com");
    expect(res.status).toBe(409);
  });

  it("validates sign-up fields", async () => {
    const c = makeClient();
    expect((await c.signup("Ben", "ben@example.com", "short")).status).toBe(400);
    expect((await c.signup("", "ben@example.com")).status).toBe(400);
    expect((await c.signup("Ben", "not-an-email")).status).toBe(400);
  });

  it("refuses login while pending and with a wrong password", async () => {
    const c = makeClient();
    await c.signup("Ben", "ben@example.com");
    const pending = await c.login("ben@example.com");
    expect(pending.status).toBe(403);
    expect(pending.json.status).toBe("pending");
    expect(pending.cookie).toBeUndefined();

    await c.adminCookie();
    expect((await c.login(ADMIN.email, "wrong-pass")).status).toBe(401);
    expect((await c.login("nobody@example.com")).status).toBe(401);
  });

  it("logs in approved users and returns them from /me", async () => {
    const c = makeClient();
    const cookie = await c.adminCookie();
    expect(cookie).toMatch(/^calllog_session=/);
    const me = await c.call("GET", "/api/me", { cookie });
    expect(me.status).toBe(200);
    expect(me.json.user.email).toBe(ADMIN.email);
  });

  it("returns 401 for missing, tampered or garbage cookies", async () => {
    const c = makeClient();
    const cookie = await c.adminCookie();
    expect((await c.call("GET", "/api/me")).status).toBe(401);
    expect((await c.call("GET", "/api/me", { cookie: `${cookie}x` })).status).toBe(401);
    expect((await c.call("GET", "/api/me", { cookie: "calllog_session=%%%" })).status).toBe(401);
  });

  it("clears the cookie on logout and ends that session server-side", async () => {
    const c = makeClient();
    const cookie = await c.adminCookie();
    const res = await c.call("POST", "/api/logout", { cookie, body: {} });
    expect(res.status).toBe(200);
    expect(res.cookie).toBe("calllog_session=");
    expect((await c.call("GET", "/api/me", { cookie })).status).toBe(401);
  });

  it("requires JSON for writes and handles bad JSON", async () => {
    const c = makeClient();
    const form = await c.call("POST", "/api/signup", { raw: "a=b", contentType: "text/plain" });
    expect(form.status).toBe(415);
    const bad = await c.call("POST", "/api/signup", { raw: "{nope" });
    expect(bad.status).toBe(400);
  });

  it("fails clearly without a session secret", async () => {
    const api = createApi({ store: new MemoryStore(), secret: "", adminEmail: ADMIN.email });
    const res = await api(new Request("http://localhost/api/me"));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/SESSION_SECRET/);
  });

  it("returns 404 for unknown routes", async () => {
    const c = makeClient();
    expect((await c.call("GET", "/api/nope")).status).toBe(404);
  });
});
