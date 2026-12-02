import { describe, expect, it, vi } from "vitest";
import { makeClient } from "./testkit";

describe("admin user management", () => {
  it("lists users and approves a pending one so they can log in", async () => {
    const c = makeClient();
    const admin = await c.adminCookie();
    const ben = await c.signup("Ben", "ben@example.com");

    const list = await c.call("GET", "/api/admin/users", { cookie: admin });
    expect(list.status).toBe(200);
    expect(list.json.users.map((u: { email: string }) => u.email)).toContain("ben@example.com");

    const ok = await c.call("POST", `/api/admin/users/${ben.json.user.id}/approve`, {
      cookie: admin,
    });
    expect(ok.json.user.status).toBe("approved");
    expect((await c.login("ben@example.com")).status).toBe(200);
  });

  it("rejects a pending user", async () => {
    const c = makeClient();
    const admin = await c.adminCookie();
    const ben = await c.signup("Ben", "ben@example.com");
    await c.call("POST", `/api/admin/users/${ben.json.user.id}/reject`, { cookie: admin });
    const res = await c.login("ben@example.com");
    expect(res.status).toBe(403);
    expect(res.json.status).toBe("rejected");
  });

  it("revoking access invalidates an existing session", async () => {
    const c = makeClient();
    const admin = await c.adminCookie();
    const ben = await c.approvedUser("Ben", "ben@example.com", admin);
    expect((await c.call("GET", "/api/me", { cookie: ben.cookie })).status).toBe(200);

    await c.call("POST", `/api/admin/users/${ben.id}/revoke`, { cookie: admin });
    expect((await c.call("GET", "/api/me", { cookie: ben.cookie })).status).toBe(401);

    // Re-approving must not revive the old session.
    await c.call("POST", `/api/admin/users/${ben.id}/approve`, { cookie: admin });
    expect((await c.call("GET", "/api/me", { cookie: ben.cookie })).status).toBe(401);
  });

  it("resets a user's password", async () => {
    const c = makeClient();
    const admin = await c.adminCookie();
    const ben = await c.approvedUser("Ben", "ben@example.com", admin);
    const res = await c.call("POST", `/api/admin/users/${ben.id}/password`, {
      cookie: admin,
      body: { password: "brand-new-pass" },
    });
    expect(res.status).toBe(200);
    expect((await c.call("GET", "/api/me", { cookie: ben.cookie })).status).toBe(401);
    expect((await c.login("ben@example.com")).status).toBe(401);
    expect((await c.login("ben@example.com", "brand-new-pass")).status).toBe(200);
  });

  it("forbids non-admins and protects the admin account", async () => {
    const c = makeClient();
    const admin = await c.adminCookie();
    const ben = await c.approvedUser("Ben", "ben@example.com", admin);
    expect((await c.call("GET", "/api/admin/users", { cookie: ben.cookie })).status).toBe(403);
    expect((await c.call("GET", "/api/admin/users")).status).toBe(401);

    const me = await c.call("GET", "/api/me", { cookie: admin });
    const self = await c.call("POST", `/api/admin/users/${me.json.user.id}/revoke`, {
      cookie: admin,
    });
    expect(self.status).toBe(400);
    const missing = await c.call("POST", "/api/admin/users/nope/approve", { cookie: admin });
    expect(missing.status).toBe(404);
  });

  it("sign-out never rewrites the account record, so it can't undo a concurrent revoke", async () => {
    const c = makeClient();
    const admin = await c.adminCookie();
    const ben = await c.approvedUser("Ben", "ben@example.com", admin);
    const set = vi.spyOn(c.store, "set");
    await c.call("POST", "/api/logout", { cookie: ben.cookie, body: {} });
    expect(set.mock.calls.map(([key]) => key)).toEqual([`sessions/${ben.id}`]);
  });

  it("saves the new password before ending sessions", async () => {
    const c = makeClient();
    const admin = await c.adminCookie();
    const ben = await c.approvedUser("Ben", "ben@example.com", admin);
    const set = vi.spyOn(c.store, "set");
    await c.call("POST", `/api/admin/users/${ben.id}/password`, {
      cookie: admin,
      body: { password: "brand-new-pass" },
    });
    expect(set.mock.calls.map(([key]) => key)).toEqual([`users/${ben.id}`, `sessions/${ben.id}`]);
  });
});
