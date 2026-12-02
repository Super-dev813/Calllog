import { describe, expect, it } from "vitest";
import { makeClient } from "./testkit";

const entry = {
  interviewAt: "2026-12-02T15:30:00.000Z",
  company: "Acme",
  interviewer: "Jordan Lee",
  position: "Frontend Engineer",
  format: "video",
  details: "Talked through system design.",
};

async function setup() {
  const c = makeClient();
  const admin = await c.adminCookie();
  const ben = await c.approvedUser("Ben", "ben@example.com", admin);
  const cara = await c.approvedUser("Cara", "cara@example.com", admin);
  return { c, admin, ben, cara };
}

describe("interviews", () => {
  it("creates entries stamped with the logger's name and lists them newest first", async () => {
    const { c, ben, cara } = await setup();
    const created = await c.call("POST", "/api/interviews", { cookie: ben.cookie, body: entry });
    expect(created.status).toBe(201);
    expect(created.json.interview).toMatchObject({ ...entry, userName: "Ben", userId: ben.id });

    await c.call("POST", "/api/interviews", {
      cookie: cara.cookie,
      body: { ...entry, company: "Globex", interviewAt: "2026-12-03T09:00:00.000Z" },
    });
    const list = await c.call("GET", "/api/interviews", { cookie: ben.cookie });
    expect(list.json.interviews.map((i: { company: string }) => i.company)).toEqual([
      "Globex",
      "Acme",
    ]);
  });

  it("searches case-insensitively across fields", async () => {
    const { c, ben, cara } = await setup();
    await c.call("POST", "/api/interviews", { cookie: ben.cookie, body: entry });
    await c.call("POST", "/api/interviews", {
      cookie: cara.cookie,
      body: { ...entry, company: "Globex", interviewer: "Sam", details: "Culture fit" },
    });
    const byInterviewer = await c.call("GET", "/api/interviews?q=jordan", { cookie: ben.cookie });
    expect(byInterviewer.json.interviews).toHaveLength(1);
    const byName = await c.call("GET", "/api/interviews?q=CARA", { cookie: ben.cookie });
    expect(byName.json.interviews[0].company).toBe("Globex");
  });

  it("requires an approved session", async () => {
    const { c } = await setup();
    expect((await c.call("GET", "/api/interviews")).status).toBe(401);
    await c.signup("Dee", "dee@example.com");
    expect((await c.call("POST", "/api/interviews", { body: entry })).status).toBe(401);
  });

  it("validates required fields, time and format", async () => {
    const { c, ben } = await setup();
    for (const bad of [
      { ...entry, company: "  " },
      { ...entry, interviewer: "" },
      { ...entry, details: "" },
      { ...entry, interviewAt: "yesterday" },
      { ...entry, format: "carrier pigeon" },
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
      body: { ...entry, details: "Updated" },
    });
    expect(edit.status).toBe(200);
    expect(edit.json.interview.details).toBe("Updated");
    expect(edit.json.interview.userName).toBe("Ben");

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
