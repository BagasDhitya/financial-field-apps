// Jalankan mandiri: node e2e-user-management.mjs
// Butuh Node 18+ (fetch bawaan). Tanpa dependency.

import { fileURLToPath } from "node:url";
import { writeHtmlReport } from "./report.mjs";

const DEFAULT_BASE = process.env.BASE_URL ?? "http://localhost:1337";
const DEFAULT_REPORT_FILE =
  process.env.USER_REPORT_FILE ?? "e2e-user-management-report.html";

const DEFAULT_USERS = {
  A: {
    id: process.env.WRITER_A_ID ?? "writerA",
    pass: process.env.WRITER_A_PASS ?? "password",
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

export async function runUserManagementTests({
  baseUrl = DEFAULT_BASE,
  users = DEFAULT_USERS,
  tokens = null,
} = {}) {
  const startedAt = new Date();
  let passed = 0;
  let failed = 0;
  let currentSection = "General";
  let currentEndpoint = "-";
  let fatalError = null;
  const results = [];

  const setSection = (name) => {
    currentSection = name;
    console.log(`\n[${name}]`);
  };

  const call = async (method, path, token, body) => {
    currentEndpoint = `${method} ${path.split("?")[0]}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    let json = null;
    try {
      json = await res.json();
    } catch {}
    return { status: res.status, json };
  };

  const check = (name, ok, detail = "") => {
    results.push({
      no: results.length + 1,
      section: currentSection,
      name,
      endpoint: currentEndpoint,
      status: ok ? "PASS" : "FAIL",
      detail: detail || (ok ? "OK" : "Failed"),
    });

    if (ok) {
      passed++;
      console.log(`  PASS  ${name}`);
    } else {
      failed++;
      console.log(`  FAIL  ${name}${detail ? "  -> " + detail : ""}`);
    }
  };

  const expectStatus = (name, res, status) => {
    check(
      name,
      res.status === status,
      `expected ${status}, got ${res.status} ${JSON.stringify(res.json?.error?.message ?? "")}`,
    );
  };

  const login = async (user) => {
    const res = await call("POST", "/api/auth/local", null, {
      identifier: user.id,
      password: user.pass,
    });
    if (res.status !== 200) {
      throw new Error(
        `Login gagal untuk ${user.id}: ${res.status} ${JSON.stringify(res.json)}`,
      );
    }
    return res.json.jwt;
  };

  try {
    let jwtA = tokens?.A;
    let jwtCfp = tokens?.CFP;
    let jwtAdmin = tokens?.ADMIN;

    if (!jwtA || !jwtCfp || !jwtAdmin) {
      setSection("User Management: Login");
      jwtA = await login(users.A);
      jwtCfp = await login(users.CFP);
      jwtAdmin = await login(users.ADMIN);
      check("Akun Writer, CFP, Admin berhasil login", true, "JWT tokens received");
    }

    const stamp = Date.now();
    const newUser = {
      email: `e2e-writer-${stamp}@example.test`,
      password: "Temp-Pass-12345",
      role: "writer",
      full_name: "E2E Writer",
    };

    setSection("User Management: RBAC & Proteksi Role Admin");
    let r = await call("POST", "/api/manage/users", jwtA, newUser);
    expectStatus("Writer membuat user (403)", r, 403);
    r = await call("POST", "/api/manage/users", jwtCfp, newUser);
    expectStatus("CFP membuat user (403)", r, 403);

    r = await call("POST", "/api/manage/users", jwtAdmin, {
      ...newUser,
      email: `adm-${newUser.email}`,
      role: "admin",
    });
    expectStatus("Admin membuat user ber-role admin (400)", r, 400);

    r = await call("GET", "/api/manage/users", jwtA);
    expectStatus("Writer melihat list user (403)", r, 403);
    r = await call("GET", "/api/manage/users", jwtCfp);
    expectStatus("CFP melihat list user (403)", r, 403);
    r = await call("GET", "/api/manage/users", null);
    check(
      "List user tanpa token ditolak (401/403)",
      [401, 403].includes(r.status),
      `Actual status: ${r.status}`,
    );

    setSection("User Management: Create Writer & CFP");
    r = await call("POST", "/api/manage/users", jwtAdmin, newUser);
    expectStatus("Admin membuat writer (200)", r, 200);
    const newId = r.json?.data?.id;
    check(
      "Role writer",
      r.json?.data?.role === "writer",
      `Actual role: ${r.json?.data?.role}`,
    );
    check(
      "Writer Profile terbentuk otomatis",
      !!r.json?.data?.writer_profile,
      "writer_profile relation present",
    );
    check(
      "full_name profile sesuai input",
      r.json?.data?.writer_profile?.full_name === "E2E Writer",
      `Actual full_name: ${r.json?.data?.writer_profile?.full_name}`,
    );

    const newCfp = {
      email: `e2e-cfp-${stamp}@example.test`,
      password: "Temp-Pass-12345",
      role: "cfp",
      full_name: "E2E CFP",
    };
    r = await call("POST", "/api/manage/users", jwtAdmin, newCfp);
    expectStatus("Admin membuat CFP (200)", r, 200);
    const newCfpId = r.json?.data?.id;
    check(
      "Role cfp",
      r.json?.data?.role === "cfp",
      `Actual role: ${r.json?.data?.role}`,
    );
    check(
      "Profile CFP terbentuk otomatis",
      !!r.json?.data?.writer_profile,
      "writer_profile relation present",
    );
    check(
      "full_name CFP sesuai input",
      r.json?.data?.writer_profile?.full_name === "E2E CFP",
      `Actual full_name: ${r.json?.data?.writer_profile?.full_name}`,
    );

    r = await call("POST", "/api/auth/local", null, {
      identifier: newCfp.email,
      password: newCfp.password,
    });
    expectStatus("User CFP baru bisa login (200)", r, 200);
    if (newCfpId) {
      r = await call("PATCH", `/api/manage/users/${newCfpId}`, jwtAdmin, {
        blocked: true,
      });
      expectStatus("Nonaktifkan user CFP tes (200)", r, 200);
    }

    r = await call("POST", "/api/auth/local", null, {
      identifier: newUser.email,
      password: newUser.password,
    });
    expectStatus("User writer baru bisa login (200)", r, 200);
    r = await call("GET", "/api/my-articles", r.json?.jwt);
    expectStatus("User writer baru bisa akses my-articles (200)", r, 200);

    r = await call("GET", "/api/manage/users", jwtAdmin);
    check(
      "List user memuat user baru",
      r.status === 200 && r.json?.data?.some((u) => u.id === newId),
      `status ${r.status}, id ${newId}`,
    );

    setSection("User Management: Edit Data Akun");
    const updatedEmail = `e2e-writer-updated-${stamp}@example.test`;
    r = await call("PATCH", `/api/manage/users/${newId}`, jwtAdmin, {
      full_name: "E2E Writer Updated",
      email: updatedEmail,
      role: "cfp",
    });
    expectStatus("Admin edit full_name, email, dan role user (200)", r, 200);
    check(
      "full_name terupdate",
      r.json?.data?.writer_profile?.full_name === "E2E Writer Updated",
      `Actual full_name: ${r.json?.data?.writer_profile?.full_name}`,
    );
    check(
      "email terupdate",
      r.json?.data?.email === updatedEmail,
      `Actual email: ${r.json?.data?.email}`,
    );
    check(
      "role terupdate ke cfp",
      r.json?.data?.role === "cfp",
      `Actual role: ${r.json?.data?.role}`,
    );

    r = await call("PATCH", `/api/manage/users/${newId}`, jwtAdmin, {
      role: "writer",
    });
    expectStatus("Admin kembalikan role ke writer (200)", r, 200);
    r = await call("PATCH", `/api/manage/users/${newId}`, jwtAdmin, {
      email: "bukan-email-valid",
    });
    expectStatus("Edit email tidak valid ditolak (400)", r, 400);
    r = await call("PATCH", `/api/manage/users/${newId}`, jwtAdmin, {
      email: newCfp.email,
    });
    expectStatus("Edit email duplikat ditolak (400)", r, 400);
    r = await call("PATCH", `/api/manage/users/${newId}`, jwtAdmin, {
      role: "admin",
    });
    expectStatus("Admin menaikkan user ke admin (400)", r, 400);

    setSection("User Management: Validasi Input & Default Role");
    r = await call("POST", "/api/manage/users", jwtAdmin, {
      ...newUser,
      email: updatedEmail,
    });
    expectStatus("Email duplikat ditolak (400)", r, 400);
    r = await call("POST", "/api/manage/users", jwtAdmin, {
      email: "bukan-email",
      password: "Temp-Pass-12345",
      role: "writer",
    });
    expectStatus("Email tidak valid ditolak (400)", r, 400);
    r = await call("POST", "/api/manage/users", jwtAdmin, {
      email: `pendek-${stamp}@example.test`,
      password: "123",
      role: "writer",
    });
    expectStatus("Password terlalu pendek ditolak (400)", r, 400);

    r = await call("POST", "/api/manage/users", jwtAdmin, {
      email: `default-${stamp}@example.test`,
      password: "Temp-Pass-12345",
    });
    expectStatus("Buat user tanpa role (200)", r, 200);
    check(
      "Role default writer",
      r.json?.data?.role === "writer",
      `Actual role: ${r.json?.data?.role}`,
    );
    check(
      "Profile terbentuk untuk user tanpa role eksplisit",
      !!r.json?.data?.writer_profile,
      "writer_profile relation present",
    );
    const defaultId = r.json?.data?.id;
    if (defaultId) {
      r = await call("PATCH", `/api/manage/users/${defaultId}`, jwtAdmin, {
        blocked: true,
      });
      expectStatus("Nonaktifkan user default-role (200)", r, 200);
    }

    setSection("User Management: Aktivasi & Registrasi Publik");
    r = await call("POST", "/api/auth/local/register", null, {
      username: `reg${stamp}`,
      email: `reg-${stamp}@example.test`,
      password: "Temp-Pass-12345",
    });
    check(
      "Registrasi publik ditutup",
      r.status >= 400,
      `Actual status: ${r.status}`,
    );

    r = await call("PATCH", `/api/manage/users/${newId}`, jwtAdmin, {
      blocked: true,
    });
    expectStatus("Admin menonaktifkan user (200)", r, 200);
    r = await call("POST", "/api/auth/local", null, {
      identifier: updatedEmail,
      password: newUser.password,
    });
    check(
      "User nonaktif tidak bisa login",
      r.status === 400,
      `Actual status: ${r.status}`,
    );
    console.log(
      `  info  user tes e2e-writer-${stamp} tertinggal (diblokir), hapus manual di Content Manager`,
    );
  } catch (e) {
    failed++;
    fatalError = e.message;
    console.error("\nERROR (User Management):", e.message);
  }

  const finishedAt = new Date();
  return { startedAt, finishedAt, passed, failed, fatalError, results };
}

const isMain =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMain) {
  console.log(`Target: ${DEFAULT_BASE}`);
  const summary = await runUserManagementTests();
  const reportPath = writeHtmlReport(DEFAULT_REPORT_FILE, {
    baseUrl: DEFAULT_BASE,
    ...summary,
  });
  console.log(`\nHTML report updated: ${reportPath}`);
  console.log(`Hasil User Management: ${summary.passed} lulus, ${summary.failed} gagal`);
  process.exit(summary.failed ? 1 : 0);
}
