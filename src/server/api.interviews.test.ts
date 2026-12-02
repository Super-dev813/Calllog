import { describe, expect, it } from "vitest";
import { makeClient } from "./testkit";

const entry = {
  interviewAt: "2026-12-02T15:30:00.000Z",
  name: "Ben",
  withName: "Jordan Lee",
  country: "Canada",
  details: "Talked through the role and the team. They asked about my last project.",
  etc: "Second round next Tuesday. Bring the portfolio.",
};

async function setup() {
  const c = makeClient();
  const admin = await c.adminCookie();
  const ben = await c.approvedUser("Ben", "ben@example.com", admin);
  const cara = await c.approvedUser("Cara", "cara@example.com", admin);
  return { c, admin, ben, cara };
}

describe("interviews", () => {
  it("saves time, name, interview with, country, details and etc, and lists newest first", async () => {
    const { c, ben, cara } = await setup();
    const created = await c.call("POST", "/api/interviews", { cookie: ben.cookie, body: entry });
    expect(created.status).toBe(201);
    expect(created.json.interview).toMatchObject({ ...entry, userId: ben.id });
    expect(Object.keys(created.json.interview).sort()).toEqual(
      [
        "country",
        "createdAt",
        "details",
        "etc",
        "id",
        "interviewAt",
        "name",
        "updatedAt",
        "userId",
        "withName",
      ].sort(),
    );

    await c.call("POST", "/api/interviews", {
      cookie: cara.cookie,
      body: { ...entry, name: "Cara", interviewAt: "2026-12-03T09:00:00.000Z" },
    });
    const list = await c.call("GET", "/api/interviews", { cookie: ben.cookie });
    expect(list.json.interviews.map((i: { name: string }) => i.name)).toEqual(["Cara", "Ben"]);
  });

  it("allows an empty country and etc", async () => {
    const { c, ben } = await setup();
    const res = await c.call("POST", "/api/interviews", {
      cookie: ben.cookie,
      body: { ...entry, country: "", etc: "" },
    });
    expect(res.status).toBe(201);
    expect(res.json.interview).toMatchObject({ country: "", etc: "" });
  });

  it("searches case-insensitively across every field", async () => {
    const { c, ben, cara } = await setup();
    await c.call("POST", "/api/interviews", { cookie: ben.cookie, body: entry });
    await c.call("POST", "/api/interviews", {
      cookie: cara.cookie,
      body: { ...entry, name: "Cara", withName: "Sam", details: "Culture fit", etc: "Offer soon" },
    });
    const q = async (term: string) =>
      (await c.call("GET", `/api/interviews?q=${term}`, { cookie: ben.cookie })).json.interviews;
    expect(await q("jordan")).toHaveLength(1);
    expect((await q("CARA"))[0].withName).toBe("Sam");
    expect((await q("offer"))[0].name).toBe("Cara");
    expect((await q("portfolio"))[0].name).toBe("Ben");
    expect((await q("canada"))[0].name).toBe("Ben");
  });

  it("requires an approved session", async () => {
    const { c } = await setup();
    expect((await c.call("GET", "/api/interviews")).status).toBe(401);
    expect((await c.call("POST", "/api/interviews", { body: entry })).status).toBe(401);
  });

  it("validates time, name, interview with and details", async () => {
    const { c, ben } = await setup();
    for (const bad of [
      { ...entry, interviewAt: "yesterday" },
      { ...entry, name: "  " },
      { ...entry, withName: "" },
      { ...entry, details: "" },
    ]) {
      const res = await c.call("POST", "/api/interviews", { cookie: ben.cookie, body: bad });
      expect(res.status).toBe(400);
      expect(typeof res.json.error).toBe("string");
    }
  });

  it("lets owners edit and delete, blocks others, and lets the admin delete", async () => {
    const { c, admin, ben, cara } = await setup();
    const { json } = await c.call("POST", "/api/interviews", { cookie: ben.cookie, body: entry });
    const id = json.interview.id;

    const edit = await c.call("PUT", `/api/interviews/${id}`, {
      cookie: ben.cookie,
      body: { ...entry, etc: "Updated" },
    });
    expect(edit.status).toBe(200);
    expect(edit.json.interview.etc).toBe("Updated");
    expect(edit.json.interview.userId).toBe(ben.id);

    const caraBody = { cookie: cara.cookie, body: entry };
    expect((await c.call("PUT", `/api/interviews/${id}`, caraBody)).status).toBe(403);
    expect((await c.call("DELETE", `/api/interviews/${id}`, { cookie: cara.cookie })).status).toBe(
      403,
    );
    const adminEdit = await c.call("PUT", `/api/interviews/${id}`, { cookie: admin, body: entry });
    expect(adminEdit.status).toBe(403);

    expect((await c.call("DELETE", `/api/interviews/${id}`, { cookie: admin })).status).toBe(200);
    expect((await c.call("DELETE", `/api/interviews/${id}`, { cookie: admin })).status).toBe(404);
  });
});
