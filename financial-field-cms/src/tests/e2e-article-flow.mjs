// Jalankan: node e2e-article-flow.mjs
// Butuh Node 18+ (fetch bawaan). Tanpa dependency.
//
// Env (opsional, ada default):
//   BASE_URL=http://localhost:1337
//   REPORT_FILE=e2e-article-report.html
//   WRITER_A_ID, WRITER_A_PASS, WRITER_B_ID, WRITER_B_PASS,
//   CFP_ID, CFP_PASS, ADMIN_ID, ADMIN_PASS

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

const startedAt = new Date();
let passed = 0;
let failed = 0;
let currentSection = "General";
let currentEndpoint = "-";
let fatalError = null;
const results = [];

function setSection(name) {
  currentSection = name;
  console.log(`\n[${name}]`);
}

async function call(method, path, token, body) {
  currentEndpoint = `${method} ${path.split("?")[0]}`;
  const res = await fetch(`${BASE}${path}`, {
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
}

function check(name, ok, detail = "") {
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
}

function expectStatus(name, res, status) {
  check(
    name,
    res.status === status,
    `expected ${status}, got ${res.status} ${JSON.stringify(res.json?.error?.message ?? "")}`,
  );
}

async function login(user) {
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
}

async function main() {
  console.log(`Target: ${BASE}`);

  setSection("Login");
  const jwtA = await login(USERS.A);
  const jwtB = await login(USERS.B);
  const jwtCfp = await login(USERS.CFP);
  const jwtAdmin = await login(USERS.ADMIN);
  check("4 user berhasil login", true, "JWT tokens received for all accounts");

  const slug = `e2e-tips-menabung-${Date.now()}`;
  const articleData = {
    title: "E2E Tips Menabung Uang",
    slug,
    lead_text: "Artikel tes otomatis",
    article_type: "standard",
  };

  setSection("Create");
  let r = await call("POST", "/api/articles", jwtA, {
    data: {
      ...articleData,
      slug: slug + "-spoof",
      author: "dummy-id",
      review_status: "approved",
    },
  });
  expectStatus("Spoofing author/status diabaikan (200)", r, 200);
  const spoofId = r.json?.data?.documentId;
  check(
    "review_status spoof tetap draft",
    r.json?.data?.review_status === "draft",
    `Actual review_status: ${r.json?.data?.review_status}`,
  );

  r = await call("POST", "/api/articles", jwtA, { data: articleData });
  expectStatus("Writer A create artikel (200)", r, 200);
  const id = r.json?.data?.documentId;
  check(
    "review_status draft",
    r.json?.data?.review_status === "draft",
    `Actual review_status: ${r.json?.data?.review_status}`,
  );
  if (!id) throw new Error("Artikel gagal dibuat, tes dihentikan.");

  r = await call("POST", "/api/articles", jwtCfp, {
    data: { ...articleData, slug: slug + "-cfp" },
  });
  expectStatus("CFP membuat artikel (403)", r, 403);
  r = await call("POST", "/api/articles", jwtAdmin, {
    data: { ...articleData, slug: slug + "-adm" },
  });
  expectStatus("Admin membuat artikel (403)", r, 403);

  setSection("My articles");
  r = await call("GET", "/api/my-articles", jwtA);
  check(
    "Artikel muncul di my-articles Writer A",
    r.json?.data?.some((a) => a.documentId === id),
    "Found in creator article list",
  );
  check(
    "Artikel spoof tetap milik Writer A (author tidak bisa dipalsukan)",
    !!spoofId && r.json?.data?.some((a) => a.documentId === spoofId),
    "Ownership bound to authenticated creator",
  );
  r = await call("GET", "/api/my-articles", jwtB);
  check(
    "Artikel TIDAK muncul di my-articles Writer B",
    r.status === 200 && !r.json.data.some((a) => a.documentId === id),
    `status ${r.status}`,
  );
  r = await call("GET", "/api/my-articles", jwtCfp);
  expectStatus("CFP akses my-articles (403)", r, 403);

  setSection("Writer B tidak boleh menyentuh artikel A");
  r = await call("PUT", `/api/articles/${id}`, jwtB, {
    data: { title: "Dibajak B" },
  });
  expectStatus("B update artikel A (403)", r, 403);
  r = await call("POST", `/api/articles/${id}/submit`, jwtB);
  expectStatus("B submit artikel A (403)", r, 403);
  r = await call("DELETE", `/api/articles/${id}`, jwtB);
  expectStatus("B delete artikel A (403)", r, 403);

  setSection("CFP dan Admin tidak boleh mengubah/menghapus konten");
  r = await call("PUT", `/api/articles/${id}`, jwtCfp, {
    data: { title: "Diedit CFP" },
  });
  expectStatus("CFP edit konten draft (403)", r, 403);
  r = await call("PUT", `/api/articles/${id}`, jwtAdmin, {
    data: { title: "Diedit Admin" },
  });
  expectStatus("Admin edit konten draft (403)", r, 403);
  r = await call("DELETE", `/api/articles/${id}`, jwtCfp);
  expectStatus("CFP hapus artikel (403)", r, 403);
  r = await call("DELETE", `/api/articles/${id}`, jwtAdmin);
  expectStatus("Admin hapus artikel (403)", r, 403);

  setSection("Edit oleh Writer");
  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: {
      lead_text: "Lead diedit writer",
      review_status: "approved",
      author: "dummy-id",
    },
  });
  expectStatus("A edit artikel draft (200)", r, 200);
  check(
    "review_status tidak bisa diubah lewat PUT",
    r.json?.data?.review_status === "draft",
    `Actual review_status: ${r.json?.data?.review_status}`,
  );

  // Writer tidak boleh menerbitkan artikel draft lewat ?status=published
  await call("PUT", `/api/articles/${id}?status=published`, jwtA, {
    data: { lead_text: "Coba terbitkan lewat PUT" },
  });
  r = await call("GET", `/api/articles?filters[slug][$eq]=${slug}`, null);
  check(
    "Artikel draft tidak terbit lewat PUT ?status=published",
    r.status === 200 && r.json?.data?.length === 0,
    `ditemukan ${r.json?.data?.length ?? 0} di API publik`,
  );

  setSection("Submit");
  r = await call("POST", `/api/articles/${id}/submit`, jwtA);
  expectStatus("A submit artikel sendiri (200)", r, 200);
  check(
    "Status jadi pending_review",
    r.json?.data?.review_status === "pending_review",
    `Actual review_status: ${r.json?.data?.review_status}`,
  );
  r = await call("POST", `/api/articles/${id}/submit`, jwtA);
  expectStatus("A submit ulang saat pending_review (403)", r, 403);
  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { title: "Edit saat pending" },
  });
  expectStatus("A edit saat pending_review (403)", r, 403);
  r = await call("DELETE", `/api/articles/${id}`, jwtA);
  expectStatus("A hapus artikel non-draft (403)", r, 403);

  setSection("Writer tidak boleh aksi staff");
  for (const action of ["start-review", "approve", "send-back", "publish"]) {
    r = await call("POST", `/api/articles/${id}/${action}`, jwtA, {
      feedback: "x",
    });
    expectStatus(`A ${action} (403)`, r, 403);
  }

  setSection("CFP: urutan status dan hak akses");
  r = await call("POST", `/api/articles/${id}/approve`, jwtCfp);
  expectStatus("Approve sebelum start-review (400)", r, 400);
  r = await call("POST", `/api/articles/${id}/send-back`, jwtCfp, {
    feedback: "revisi",
  });
  expectStatus("Send-back sebelum start-review (400)", r, 400);
  r = await call("POST", `/api/articles/${id}/start-review`, jwtAdmin);
  expectStatus("Admin start-review (403)", r, 403);

  r = await call("POST", `/api/articles/${id}/start-review`, jwtCfp);
  expectStatus("CFP start-review (200)", r, 200);
  check(
    "Status jadi in_review",
    r.json?.data?.review_status === "in_review",
    `Actual review_status: ${r.json?.data?.review_status}`,
  );
  check(
    "reviewer terisi saat start-review",
    !!r.json?.data?.reviewer,
    r.json?.data?.reviewer
      ? "Reviewer relation present"
      : "reviewer null/tidak ada",
  );

  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { title: "Edit saat in_review" },
  });
  expectStatus("A edit saat in_review (403)", r, 403);
  r = await call("PUT", `/api/articles/${id}`, jwtCfp, {
    data: { title: "CFP edit saat in_review" },
  });
  expectStatus("CFP edit konten saat in_review (403)", r, 403);
  r = await call("POST", `/api/articles/${id}/publish`, jwtAdmin);
  expectStatus("Publish saat in_review (400)", r, 400);
  r = await call("POST", `/api/articles/${id}/publish`, jwtCfp);
  expectStatus("CFP publish (403)", r, 403);

  setSection("Send back");
  r = await call("POST", `/api/articles/${id}/send-back`, jwtCfp, {});
  expectStatus("Send-back tanpa feedback (400)", r, 400);
  r = await call("POST", `/api/articles/${id}/send-back`, jwtCfp, {
    feedback: "   ",
  });
  expectStatus("Send-back feedback kosong/spasi (400)", r, 400);
  r = await call("POST", `/api/articles/${id}/send-back`, jwtCfp, {
    feedback: "Revisi lead text",
  });
  expectStatus("CFP send-back (200)", r, 200);
  check(
    "Status revision_required",
    r.json?.data?.review_status === "revision_required",
    `Actual review_status: ${r.json?.data?.review_status}`,
  );
  check(
    "review_notes terisi",
    r.json?.data?.review_notes === "Revisi lead text",
    `Actual review_notes: ${r.json?.data?.review_notes}`,
  );

  setSection("Revisi dan submit ulang");
  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { lead_text: "Lead sudah direvisi" },
  });
  expectStatus("A edit artikel revision_required (200)", r, 200);
  r = await call("DELETE", `/api/articles/${id}`, jwtA);
  expectStatus("A hapus artikel revision_required (403)", r, 403);
  r = await call("POST", `/api/articles/${id}/submit`, jwtA);
  expectStatus("A resubmit (200)", r, 200);
  check(
    "Kembali pending_review",
    r.json?.data?.review_status === "pending_review",
    `Actual review_status: ${r.json?.data?.review_status}`,
  );

  setSection("Approve dan publish");
  r = await call("POST", `/api/articles/${id}/start-review`, jwtCfp);
  expectStatus("CFP start-review lagi (200)", r, 200);
  r = await call("POST", `/api/articles/${id}/approve`, jwtCfp, {
    notes: "OK terbit",
  });
  expectStatus("CFP approve (200)", r, 200);
  check(
    "Status approved",
    r.json?.data?.review_status === "approved",
    `Actual review_status: ${r.json?.data?.review_status}`,
  );
  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { title: "Edit setelah approved" },
  });
  expectStatus("A edit artikel approved (403)", r, 403);

  r = await call("POST", `/api/articles/${id}/publish`, jwtAdmin);
  expectStatus("Admin publish (200)", r, 200);
  check(
    "Status published",
    r.json?.data?.review_status === "published",
    `Actual review_status: ${r.json?.data?.review_status}`,
  );

  r = await call("GET", `/api/articles?filters[slug][$eq]=${slug}`, null);
  check(
    "Artikel muncul di API publik (tanpa token)",
    r.json?.data?.length === 1,
    `ditemukan ${r.json?.data?.length ?? 0}`,
  );

  setSection("Setelah terbit");
  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { title: "Edit setelah terbit" },
  });
  expectStatus("A edit artikel terbit (403)", r, 403);
  r = await call("PUT", `/api/articles/${id}?status=published`, jwtA, {
    data: { title: "Tembak published" },
  });
  expectStatus("A edit versi published langsung (403)", r, 403);
  r = await call("DELETE", `/api/articles/${id}`, jwtA);
  expectStatus("A hapus artikel terbit (403)", r, 403);

  setSection("Manajemen user oleh admin");
  const stamp = Date.now();
  const newUser = {
    email: `e2e-writer-${stamp}@example.test`,
    password: "Temp-Pass-12345",
    role: "writer",
    full_name: "E2E Writer",
  };
  r = await call("POST", "/api/manage/users", jwtA, newUser);
  expectStatus("Writer membuat user (403)", r, 403);
  r = await call("POST", "/api/manage/users", jwtCfp, newUser);
  expectStatus("CFP membuat user (403)", r, 403);

  r = await call("POST", "/api/manage/users", jwtAdmin, {
    ...newUser,
    email: `adm-${newUser.email}`,
    role: "admin",
  });
  expectStatus("Admin membuat user ber-role admin (400)", r, 400);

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

  r = await call("POST", "/api/auth/local", null, {
    identifier: newUser.email,
    password: newUser.password,
  });
  expectStatus("User baru bisa login (200)", r, 200);
  r = await call("GET", "/api/my-articles", r.json?.jwt);
  expectStatus("User baru bisa akses my-articles (200)", r, 200);

  r = await call("GET", "/api/manage/users", jwtAdmin);
  check(
    "List user memuat user baru",
    r.status === 200 && r.json?.data?.some((u) => u.id === newId),
    `status ${r.status}, id ${newId}`,
  );
  r = await call("GET", "/api/manage/users", jwtA);
  expectStatus("Writer melihat list user (403)", r, 403);
  r = await call("GET", "/api/manage/users", null);
  check(
    "List user tanpa token ditolak (401/403)",
    [401, 403].includes(r.status),
    `Actual status: ${r.status}`,
  );

  r = await call("POST", "/api/manage/users", jwtAdmin, newUser);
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
    role: "admin",
  });
  expectStatus("Admin menaikkan user ke admin (400)", r, 400);
  r = await call("PATCH", `/api/manage/users/${newId}`, jwtAdmin, {
    blocked: true,
  });
  expectStatus("Admin menonaktifkan user (200)", r, 200);
  r = await call("POST", "/api/auth/local", null, {
    identifier: newUser.email,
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

  setSection("Cleanup");
  if (spoofId) {
    r = await call("DELETE", `/api/articles/${spoofId}`, jwtA);
    console.log(
      `  info  hapus artikel spoof (draft) oleh Writer A: ${r.status}`,
    );
  }
  console.log(
    `  info  artikel terbit "${slug}" tidak bisa dihapus lewat API (sesuai PRD), hapus manual di Content Manager`,
  );
}

main()
  .catch((e) => {
    failed++;
    fatalError = e.message;
    console.error("\nERROR:", e.message);
  })
  .finally(() => {
    const finishedAt = new Date();
    const reportPath = writeHtmlReport(REPORT_FILE, {
      baseUrl: BASE,
      startedAt,
      finishedAt,
      passed,
      failed,
      fatalError,
      results,
    });
    console.log(`\nHTML report updated: ${reportPath}`);
    console.log(`Hasil: ${passed} lulus, ${failed} gagal`);
    process.exit(failed ? 1 : 0);
  });
