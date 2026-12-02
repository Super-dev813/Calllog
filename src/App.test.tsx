// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { Interview, PublicUser } from "./shared/types";

const ben: PublicUser = {
  id: "u1",
  name: "Ben",
  email: "ben@example.com",
  role: "user",
  status: "approved",
  createdAt: "2026-12-01T00:00:00.000Z",
};

const interview: Interview = {
  id: "i1",
  userId: "u1",
  interviewAt: "2026-12-02T15:30:00.000Z",
  name: "Ben",
  withName: "Jordan Lee",
  country: "Canada",
  details: "Talked through the role and the team.",
  etc: "Second round next Tuesday.",
  createdAt: "2026-12-02T16:00:00.000Z",
  updatedAt: "2026-12-02T16:00:00.000Z",
};

type Route = (url: string, init?: RequestInit) => [number, unknown] | undefined;

function mockFetch(route: Route) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const [status, body] = route(String(input), init) ?? [404, { error: "Not found." }];
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("shows the sign-in form when signed out", async () => {
    mockFetch((url) => (url.endsWith("/api/me") ? [401, { error: "Please sign in." }] : undefined));
    render(<App />);
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByLabelText("Email")).toBeTruthy();
  });

  it("explains that a pending account is waiting for approval", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/me")) return [401, { error: "Please sign in." }];
      if (url.endsWith("/api/login")) {
        return [
          403,
          { error: "Your account is waiting for the admin's approval.", status: "pending" },
        ];
      }
      return undefined;
    });
    render(<App />);
    await userEvent.type(await screen.findByLabelText("Email"), "ben@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "password-1");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/waiting for the admin/i)).toBeTruthy();
  });

  it("lists the team's interviews for a signed-in user", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/me")) return [200, { user: ben }];
      if (url.includes("/api/interviews")) return [200, { interviews: [interview] }];
      return undefined;
    });
    render(<App />);
    expect(await screen.findByText("Jordan Lee")).toBeTruthy();
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(["Time", "Name", "Interview with", "Country", "Details", "ETC"]);
    const cells = screen.getAllByRole("cell").map((c) => c.textContent);
    expect(cells.slice(1, 6)).toEqual([
      "Ben",
      "Jordan Lee",
      "🇨🇦 Canada",
      "Talked through the role and the team.",
      "Second round next Tuesday.",
    ]);
    expect(screen.getByRole("button", { name: "Log interview" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: /People/ })).toBeNull();
  });
});
