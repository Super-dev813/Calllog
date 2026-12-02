import type { Interview, InterviewInput, PublicUser } from "./shared/types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly accountStatus?: string,
    readonly needsSetupCode = false,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    status?: string;
    needsSetupCode?: boolean;
  };
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.error ?? "Something went wrong.",
      data.status,
      data.needsSetupCode === true,
    );
  }
  return data as T;
}

export const api = {
  me: () => request<{ user: PublicUser }>("GET", "/api/me"),
  login: (email: string, password: string) =>
    request<{ user: PublicUser }>("POST", "/api/login", { email, password }),
  signup: (name: string, email: string, password: string, setupCode?: string) =>
    request<{ user: PublicUser }>("POST", "/api/signup", { name, email, password, setupCode }),
  logout: () => request<{ ok: true }>("POST", "/api/logout", {}),

  interviews: (q = "") =>
    request<{ interviews: Interview[] }>(
      "GET",
      `/api/interviews${q ? `?q=${encodeURIComponent(q)}` : ""}`,
    ),
  createInterview: (input: InterviewInput) =>
    request<{ interview: Interview }>("POST", "/api/interviews", input),
  updateInterview: (id: string, input: InterviewInput) =>
    request<{ interview: Interview }>("PUT", `/api/interviews/${id}`, input),
  deleteInterview: (id: string) => request<{ ok: true }>("DELETE", `/api/interviews/${id}`),

  users: () => request<{ users: PublicUser[] }>("GET", "/api/admin/users"),
  userAction: (id: string, action: "approve" | "reject" | "revoke") =>
    request<{ user: PublicUser }>("POST", `/api/admin/users/${id}/${action}`, {}),
  resetPassword: (id: string, password: string) =>
    request<{ user: PublicUser }>("POST", `/api/admin/users/${id}/password`, { password }),
};
