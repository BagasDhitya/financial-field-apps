// Run: node e2e-article-flow.mjs
// Requires Node 18+ (built-in fetch). Zero dependencies.
//
// Environment variables (optional, defaults provided):
//   BASE_URL=http://localhost:1337
//   REPORT_FILE=e2e-article-report.html
//   WRITER_A_ID, WRITER_A_PASS, WRITER_B_ID, WRITER_B_PASS, CFP_ID, CFP_PASS, ADMIN_ID, ADMIN_PASS

import { writeHtmlReport } from "./report.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:1337";
const REPORT_FILE = process.env.REPORT_FILE ?? "e2e-article-report.html";

const USERS = {
  A: {
    id: process.env.WRITER_A_ID ?? "writerA",
    pass: process.env.WRITER_A_PASS ?? "password",
  },
  B: {
    id: process.env.WRITER_B_ID ?? "writerB",
    pass: process.env.WRITER_B_PASS ?? "password",
  },
  CFP: {
    id: process.env.CFP_ID ?? "cfp1",
    pass: process.env.CFP_PASS ?? "password",
  },
  ADMIN: {
    id: process.env.ADMIN_ID ?? "admin1",
    pass: process.env.ADMIN_PASS ?? "password",
  },
};

let passed = 0;
let failed = 0;
let currentSection = "General";
let fatalError = null;
const results = [];
const startedAt = new Date();

function setSection(name) {
  currentSection = name;
  console.log(`\n[${name}]`);
}

async function call(method, endpoint, token, body) {
  const res = await fetch(`${BASE}${endpoint}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  // Ignore JSON parse errors on empty or non-JSON responses
  let json = null;
  try {
    json = await res.json();
  } catch {}

  return { status: res.status, json };
}

function check(name, ok, detail = "", endpoint = "-") {
  const status = ok ? "PASS" : "FAIL";
  if (ok) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name}${detail ? "  -> " + detail : ""}`);
  }

  results.push({
    no: results.length + 1,
    section: currentSection,
    name,
    endpoint,
    status,
    detail:
      detail ||
      (ok ? "Matched expected behavior" : "Did not match expected behavior"),
  });
}

function expectStatus(name, res, expectedStatus, endpoint = "-") {
  const ok = res.status === expectedStatus;
  const detail = ok
    ? `HTTP ${res.status} OK`
    : `Expected HTTP ${expectedStatus}, got HTTP ${res.status} ${JSON.stringify(res.json?.error?.message ?? "")}`;
  check(name, ok, detail, endpoint);
}

async function login(user) {
  const res = await call("POST", "/api/auth/local", null, {
    identifier: user.id,
    password: user.pass,
  });
  if (res.status !== 200) {
    throw new Error(
      `Login failed for ${user.id}: HTTP ${res.status} ${JSON.stringify(res.json)}`,
    );
  }
  return res.json.jwt;
}

async function main() {
  console.log(`Target: ${BASE}`);

  setSection("Authentication & Login");
  const jwtA = await login(USERS.A);
  const jwtB = await login(USERS.B);
  const jwtCfp = await login(USERS.CFP);
  const jwtAdmin = await login(USERS.ADMIN);
  check(
    "All four test accounts (Writer A, Writer B, CFP, Admin) logged in",
    true,
    "JWT tokens received for all accounts",
    "POST /api/auth/local",
  );

  const slug = `e2e-saving-tips-${Date.now()}`;
  const articleData = {
    title: "E2E Money Saving Tips",
    slug,
    lead_text: "Automated test article",
    article_type: "standard",
  };

  setSection("Article Creation & Spoofing Protection");
  let r = await call("POST", "/api/articles", jwtA, {
    data: {
      ...articleData,
      slug: slug + "-spoof",
      author: "dummy-id",
      review_status: "approved",
    },
  });
  expectStatus(
    "Server ignores spoofed author and review_status on create",
    r,
    200,
    "POST /api/articles",
  );
  const spoofId = r.json?.data?.documentId;
  check(
    "Spoofed article still starts as draft",
    r.json?.data?.review_status === "draft",
    `Actual review_status: ${r.json?.data?.review_status}`,
    "POST /api/articles",
  );

  r = await call("POST", "/api/articles", jwtA, { data: articleData });
  expectStatus("Writer A creates an article", r, 200, "POST /api/articles");
  const id = r.json?.data?.documentId;
  check(
    "New article defaults to draft",
    r.json?.data?.review_status === "draft",
    `Actual review_status: ${r.json?.data?.review_status}`,
    "POST /api/articles",
  );
  if (!id) throw new Error("Article creation failed; aborting test run.");

  setSection("My Articles Isolation");
  r = await call("GET", "/api/my-articles", jwtA);
  check(
    "Created article appears in Writer A's my-articles",
    r.json?.data?.some((a) => a.documentId === id),
    "Found in creator's article list",
    "GET /api/my-articles",
  );
  check(
    "Spoofed article still belongs to Writer A",
    !!spoofId && r.json?.data?.some((a) => a.documentId === spoofId),
    "Ownership remains bound to authenticated creator",
    "GET /api/my-articles",
  );
  r = await call("GET", "/api/my-articles", jwtB);
  check(
    "Writer A's article does not appear in Writer B's my-articles",
    !r.json?.data?.some((a) => a.documentId === id),
    "Cross-author list isolation verified",
    "GET /api/my-articles",
  );

  setSection("Cross-Writer Ownership Protection");
  r = await call("PUT", `/api/articles/${id}`, jwtB, {
    data: { title: "Hijacked by B" },
  });
  expectStatus(
    "Writer B cannot update Writer A's article",
    r,
    403,
    "PUT /api/articles/:id",
  );
  r = await call("POST", `/api/articles/${id}/submit`, jwtB);
  expectStatus(
    "Writer B cannot submit Writer A's article",
    r,
    403,
    "POST /api/articles/:id/submit",
  );
  r = await call("DELETE", `/api/articles/${id}`, jwtB);
  expectStatus(
    "Writer B cannot delete Writer A's article",
    r,
    403,
    "DELETE /api/articles/:id",
  );

  setSection("Submit & Edit Lock");
  r = await call("POST", `/api/articles/${id}/submit`, jwtA);
  expectStatus(
    "Writer A submits own article for review",
    r,
    200,
    "POST /api/articles/:id/submit",
  );
  check(
    "Article status transitions to in_review",
    r.json?.data?.review_status === "in_review",
    `Actual review_status: ${r.json?.data?.review_status}`,
    "POST /api/articles/:id/submit",
  );

  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { title: "Edit while in_review" },
  });
  expectStatus(
    "Writer A cannot edit article while in_review",
    r,
    403,
    "PUT /api/articles/:id",
  );

  setSection("Writer Review & Publish Restrictions");
  r = await call("POST", `/api/articles/${id}/publish`, jwtA);
  expectStatus(
    "Writer A cannot publish article",
    r,
    403,
    "POST /api/articles/:id/publish",
  );
  r = await call("POST", `/api/articles/${id}/review`, jwtA, {
    decision: "approved",
    notes: "self",
  });
  expectStatus(
    "Writer A cannot review own article",
    r,
    403,
    "POST /api/articles/:id/review",
  );

  setSection("CFP Review & Rejection");
  r = await call("POST", `/api/articles/${id}/publish`, jwtCfp);
  expectStatus(
    "CFP cannot publish before article is approved",
    r,
    400,
    "POST /api/articles/:id/publish",
  );

  r = await call("POST", `/api/articles/${id}/review`, jwtCfp, {
    decision: "rejected",
    notes: "Revise lead text",
  });
  expectStatus(
    "CFP rejects article with revision notes",
    r,
    200,
    "POST /api/articles/:id/review",
  );
  check(
    "Article status transitions to rejected",
    r.json?.data?.review_status === "rejected",
    `Actual review_status: ${r.json?.data?.review_status}`,
    "POST /api/articles/:id/review",
  );
  check(
    "Revision notes (review_notes) are saved",
    r.json?.data?.review_notes === "Revise lead text",
    `Actual review_notes: ${r.json?.data?.review_notes}`,
    "POST /api/articles/:id/review",
  );
  check(
    "Reviewer relation is populated",
    !!r.json?.data?.reviewer,
    "Reviewer relation present",
    "POST /api/articles/:id/review",
  );

  setSection("Revision & Resubmission");
  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { lead_text: "Revised lead text" },
  });
  expectStatus(
    "Writer A can edit rejected article",
    r,
    200,
    "PUT /api/articles/:id",
  );
  r = await call("POST", `/api/articles/${id}/submit`, jwtA);
  expectStatus(
    "Writer A resubmits revised article",
    r,
    200,
    "POST /api/articles/:id/submit",
  );
  check(
    "Article status returns to in_review",
    r.json?.data?.review_status === "in_review",
    `Actual review_status: ${r.json?.data?.review_status}`,
    "POST /api/articles/:id/submit",
  );

  setSection("Approval & Publishing");
  r = await call("POST", `/api/articles/${id}/review`, jwtCfp, {
    decision: "approved",
    notes: "Approved for publication",
  });
  expectStatus("CFP approves article", r, 200, "POST /api/articles/:id/review");
  r = await call("POST", `/api/articles/${id}/publish`, jwtCfp);
  expectStatus(
    "CFP publishes article",
    r,
    200,
    "POST /api/articles/:id/publish",
  );

  r = await call("GET", `/api/articles?filters[slug][$eq]=${slug}`, null);
  check(
    "Published article is accessible on public API without token",
    r.json?.data?.length === 1,
    `Articles found: ${r.json?.data?.length ?? 0}`,
    "GET /api/articles",
  );

  setSection("Post-Publish Edit Protection");
  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { title: "Edit after publish" },
  });
  expectStatus(
    "Writer A cannot edit published article",
    r,
    403,
    "PUT /api/articles/:id",
  );
  r = await call("PUT", `/api/articles/${id}?status=published`, jwtA, {
    data: { title: "Target published directly" },
  });
  expectStatus(
    "Writer A cannot edit published version directly",
    r,
    403,
    "PUT /api/articles/:id?status=published",
  );

  setSection("Admin User Management");
  const stamp = Date.now();
  const newUser = {
    email: `e2e-writer-${stamp}@example.test`,
    password: "Temp-Pass-12345",
    role: "writer",
    full_name: "E2E Writer",
  };

  r = await call("POST", "/api/manage/users", jwtA, newUser);
  expectStatus("Writer cannot create user", r, 403, "POST /api/manage/users");
  r = await call("POST", "/api/manage/users", jwtCfp, newUser);
  expectStatus("CFP cannot create user", r, 403, "POST /api/manage/users");

  r = await call("POST", "/api/manage/users", jwtAdmin, {
    ...newUser,
    email: `adm-${newUser.email}`,
    role: "admin",
  });
  expectStatus(
    "Admin cannot create a user with admin role",
    r,
    400,
    "POST /api/manage/users",
  );

  r = await call("POST", "/api/manage/users", jwtAdmin, {
    ...newUser,
    email: "bukan-email",
  });
  expectStatus(
    "Invalid email format is rejected",
    r,
    400,
    "POST /api/manage/users",
  );
  r = await call("POST", "/api/manage/users", jwtAdmin, {
    ...newUser,
    password: "123",
  });
  expectStatus("Short password is rejected", r, 400, "POST /api/manage/users");

  r = await call("POST", "/api/manage/users", jwtAdmin, newUser);
  expectStatus("Admin creates a writer user", r, 200, "POST /api/manage/users");
  check(
    "Username is derived from email prefix",
    !!r.json?.data?.username?.startsWith("e2e-writer-"),
    `Actual username: ${r.json?.data?.username}`,
    "POST /api/manage/users",
  );

  let r2 = await call("POST", "/api/manage/users", jwtAdmin, newUser);
  expectStatus(
    "Duplicate email is rejected",
    r2,
    400,
    "POST /api/manage/users",
  );
  r2 = await call("POST", "/api/manage/users", jwtAdmin, {
    ...newUser,
    email: newUser.email.toUpperCase(),
  });
  expectStatus(
    "Duplicate email with different casing is rejected",
    r2,
    400,
    "POST /api/manage/users",
  );

  const newId = r.json?.data?.id;
  const createdUsername = r.json?.data?.username;
  check(
    "Assigned role is writer",
    r.json?.data?.role === "writer",
    `Actual role: ${r.json?.data?.role}`,
    "POST /api/manage/users",
  );
  check(
    "Writer profile is created automatically",
    !!r.json?.data?.writer_profile,
    "writer_profile relation present",
    "POST /api/manage/users",
  );
  check(
    "Profile full_name matches request input",
    r.json?.data?.writer_profile?.full_name === "E2E Writer",
    `Actual full_name: ${r.json?.data?.writer_profile?.full_name}`,
    "POST /api/manage/users",
  );

  r = await call("POST", "/api/auth/local", null, {
    identifier: newUser.email,
    password: newUser.password,
  });
  expectStatus("Newly created user can log in", r, 200, "POST /api/auth/local");
  r = await call("GET", "/api/my-articles", r.json?.jwt);
  expectStatus(
    "Newly created user can access /api/my-articles",
    r,
    200,
    "GET /api/my-articles",
  );

  r = await call("GET", "/api/manage/users", jwtAdmin);
  check(
    "Admin user list includes newly created user",
    r.status === 200 && r.json?.data?.some((u) => u.id === newId),
    `Status ${r.status}, id ${newId}`,
    "GET /api/manage/users",
  );
  r = await call("GET", "/api/manage/users", jwtA);
  expectStatus("Writer cannot view user list", r, 403, "GET /api/manage/users");
  r = await call("GET", "/api/manage/users", null);
  check(
    "Unauthenticated request to user list is rejected (401/403)",
    [401, 403].includes(r.status),
    `Actual status: ${r.status}`,
    "GET /api/manage/users",
  );

  r = await call("POST", "/api/manage/users", jwtAdmin, {
    email: `default-${stamp}@example.test`,
    password: "Temp-Pass-12345",
  });
  expectStatus(
    "Admin creates user without explicit role",
    r,
    200,
    "POST /api/manage/users",
  );
  check(
    "Default role falls back to writer",
    r.json?.data?.role === "writer",
    `Actual role: ${r.json?.data?.role}`,
    "POST /api/manage/users",
  );
  check(
    "Profile is created for default-role user",
    !!r.json?.data?.writer_profile,
    "writer_profile relation present",
    "POST /api/manage/users",
  );
  const defaultId = r.json?.data?.id;
  if (defaultId) {
    r = await call("PATCH", `/api/manage/users/${defaultId}`, jwtAdmin, {
      blocked: true,
    });
    expectStatus(
      "Admin blocks default-role user",
      r,
      200,
      "PATCH /api/manage/users/:id",
    );
  }

  r = await call("POST", "/api/auth/local/register", null, {
    username: `reg${stamp}`,
    email: `reg-${stamp}@example.test`,
    password: "Temp-Pass-12345",
  });
  check(
    "Public registration endpoint is disabled",
    r.status >= 400,
    `Actual status: ${r.status} (public sign-up may still be enabled if < 400)`,
    "POST /api/auth/local/register",
  );

  r = await call("PATCH", `/api/manage/users/${newId}`, jwtAdmin, {
    role: "admin",
  });
  expectStatus(
    "Admin cannot promote user to admin role",
    r,
    400,
    "PATCH /api/manage/users/:id",
  );
  r = await call("PATCH", `/api/manage/users/${newId}`, jwtAdmin, {
    blocked: true,
  });
  expectStatus("Admin blocks test user", r, 200, "PATCH /api/manage/users/:id");
  r = await call("POST", "/api/auth/local", null, {
    identifier: newUser.email,
    password: newUser.password,
  });
  check(
    "Blocked user cannot log in",
    r.status === 400,
    `Actual status: ${r.status}`,
    "POST /api/auth/local",
  );
  console.log(
    `  info  test user ${createdUsername} remains blocked; remove manually in Content Manager if needed`,
  );

  setSection("Cleanup");
  r = await call("DELETE", `/api/articles/${id}`, jwtCfp);
  console.log(
    `  info  delete test article by CFP: ${r.status}${r.status >= 400 ? " (delete manually in Content Manager)" : ""}`,
  );
  if (spoofId) {
    r = await call("DELETE", `/api/articles/${spoofId}`, jwtCfp);
    console.log(
      `  info  delete spoofed article by CFP: ${r.status}${r.status >= 400 ? " (delete manually in Content Manager)" : ""}`,
    );
  }
}

main()
  .catch((e) => {
    failed++;
    fatalError = e.message;
    console.error("\nERROR:", e.message);
  })
  .finally(() => {
    const writtenPath = writeHtmlReport(REPORT_FILE, {
      baseUrl: BASE,
      startedAt,
      finishedAt: new Date(),
      passed,
      failed,
      fatalError,
      results,
    });
    console.log(`\nHTML report updated: ${writtenPath}`);
    console.log(`Result: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
