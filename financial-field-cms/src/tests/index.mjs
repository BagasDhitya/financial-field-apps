// Jalankan seluruh suite E2E & generate HTML report gabungan:
//   node index.mjs
//
// Env (opsional, ada default):
//   BASE_URL=http://localhost:1337
//   REPORT_FILE=e2e-cms-report.html
//   WRITER_A_ID, WRITER_A_PASS, WRITER_B_ID, WRITER_B_PASS,
//   CFP_ID, CFP_PASS, ADMIN_ID, ADMIN_PASS

import { writeHtmlReport } from "./report.mjs";
import { runArticleFlowTests } from "./e2e-article-flow.mjs";
import { runUserManagementTests } from "./e2e-user-management.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:1337";
const REPORT_FILE = process.env.REPORT_FILE ?? "e2e-cms-report.html";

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

async function login(user) {
  const res = await fetch(`${BASE}/api/auth/local`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: user.id, password: user.pass }),
  });
  const json = await res.json().catch(() => null);
  if (res.status !== 200 || !json?.jwt) {
    throw new Error(
      `Login gagal untuk ${user.id}: ${res.status} ${JSON.stringify(json)}`,
    );
  }
  return json.jwt;
}

async function main() {
  const startedAt = new Date();
  console.log(`Target: ${BASE}`);
  console.log("\n[Login Awal]");

  const tokens = {
    A: await login(USERS.A),
    B: await login(USERS.B),
    CFP: await login(USERS.CFP),
    ADMIN: await login(USERS.ADMIN),
  };
  console.log("  PASS  4 user berhasil login");

  const loginResult = [
    {
      no: 1,
      section: "Login",
      name: "4 user berhasil login",
      endpoint: "POST /api/auth/local",
      status: "PASS",
      detail: "JWT tokens received for all accounts",
    },
  ];

  const articleSummary = await runArticleFlowTests({
    baseUrl: BASE,
    users: USERS,
    tokens,
  });

  const userSummary = await runUserManagementTests({
    baseUrl: BASE,
    users: USERS,
    tokens,
  });

  const combinedResults = [
    ...loginResult,
    ...articleSummary.results,
    ...userSummary.results,
  ].map((item, idx) => ({
    ...item,
    no: idx + 1,
  }));

  const passed = 1 + articleSummary.passed + userSummary.passed;
  const failed = articleSummary.failed + userSummary.failed;
  const fatalError =
    [articleSummary.fatalError, userSummary.fatalError]
      .filter(Boolean)
      .join(" | ") || null;

  const finishedAt = new Date();
  const reportPath = writeHtmlReport(REPORT_FILE, {
    baseUrl: BASE,
    startedAt,
    finishedAt,
    passed,
    failed,
    fatalError,
    results: combinedResults,
  });

  console.log(`\n========================================`);
  console.log(`HTML report gabungan: ${reportPath}`);
  console.log(`Total Hasil: ${passed} lulus, ${failed} gagal`);
  console.log(`========================================`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error("\nFATAL ERROR:", e.message);
  process.exit(1);
});
