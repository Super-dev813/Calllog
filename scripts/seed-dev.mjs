// Fills a running local dev server (pnpm dev) with demo accounts and interviews.
// Usage: node --env-file=.env scripts/seed-dev.mjs [baseUrl]
// Demo logins (local dev only): admin = ADMIN_EMAIL / "admin-pass-1"; ben@example.com and cara@example.com / "password-1".
const base = process.argv[2] ?? "http://localhost:6200";
const { ADMIN_EMAIL, ADMIN_SETUP_CODE } = process.env;
if (!ADMIN_EMAIL || !ADMIN_SETUP_CODE) throw new Error("Run with --env-file=.env");

async function call(method, path, body, cookie) {
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, cookie: res.headers.get("set-cookie")?.split(";")[0] };
}

async function signIn(email, password, name, setupCode) {
  await call("POST", "/api/signup", { name, email, password, setupCode });
  return call("POST", "/api/login", { email, password });
}

const admin = await signIn(ADMIN_EMAIL, "admin-pass-1", "Avery Admin", ADMIN_SETUP_CODE);
if (!admin.cookie) throw new Error(`Admin sign-in failed: ${JSON.stringify(admin.json)}`);

const { json } = await call("GET", "/api/admin/users", undefined, admin.cookie);
const people = {};
for (const [name, email] of [
  ["Ben Ortiz", "ben@example.com"],
  ["Cara Singh", "cara@example.com"],
]) {
  let user = json.users.find((u) => u.email === email);
  if (!user)
    user = (await call("POST", "/api/signup", { name, email, password: "password-1" })).json.user;
  if (user.status !== "approved")
    await call("POST", `/api/admin/users/${user.id}/approve`, {}, admin.cookie);
  people[email] = (await call("POST", "/api/login", { email, password: "password-1" })).cookie;
}
await call("POST", "/api/signup", {
  name: "Dee Park",
  email: "dee@example.com",
  password: "password-1",
});

const existing = await call("GET", "/api/interviews", undefined, admin.cookie);
if (existing.json.interviews.length === 0) {
  const at = (daysAgo, h, m) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const entries = [
    [
      people["ben@example.com"],
      {
        interviewAt: at(0, 10, 30),
        company: "Northwind",
        interviewer: "Priya Shah",
        position: "Product Designer",
        format: "video",
        details:
          "Portfolio walkthrough. They liked the onboarding case study and asked about research methods.\nNext: take-home brief by Friday.",
      },
    ],
    [
      people["cara@example.com"],
      {
        interviewAt: at(0, 9, 0),
        company: "Lumen Health",
        interviewer: "Marcus Bell",
        position: "Frontend Engineer",
        format: "phone",
        details:
          "Recruiter screen. Salary range shared, team is 6 engineers. Technical round next week.",
      },
    ],
    [
      admin.cookie,
      {
        interviewAt: at(1, 15, 45),
        company: "Fieldnote",
        interviewer: "Hana Kim",
        position: "Engineering Manager",
        format: "in-person",
        details: "Onsite loop, four sessions. Strong rapport with the CTO.",
      },
    ],
    [
      people["ben@example.com"],
      {
        interviewAt: at(4, 13, 15),
        company: "Acme Robotics",
        interviewer: "Jordan Lee",
        position: "",
        format: "video",
        details: "Intro chat about the robotics platform team.",
      },
    ],
  ];
  for (const [cookie, body] of entries) await call("POST", "/api/interviews", body, cookie);
}
console.log("Seeded demo data at", base);
