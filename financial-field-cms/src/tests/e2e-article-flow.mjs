// Run: node e2e-article-flow.mjs
// Requires Node 18+ (built-in fetch). Zero dependencies.
//
// Environment variables (optional, defaults provided):
//   BASE_URL=http://localhost:1337
//   REPORT_FILE=e2e-article-report.html
//   WRITER_A_ID, WRITER_A_PASS, WRITER_B_ID, WRITER_B_PASS, CFP_ID, CFP_PASS

import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:1337";
const REPORT_PATH = path.resolve(
  process.cwd(),
  process.env.REPORT_FILE ?? "e2e-article-report.html",
);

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
};

let passed = 0;
let failed = 0;
let currentSection = "Umum";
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
    detail: detail || (ok ? "Sesuai ekspektasi" : "Tidak sesuai ekspektasi"),
  });
}

function expectStatus(name, res, expectedStatus, endpoint = "-") {
  const ok = res.status === expectedStatus;
  const detail = ok
    ? `HTTP ${res.status} OK`
    : `Ekspektasi HTTP ${expectedStatus}, aktual HTTP ${res.status} ${JSON.stringify(res.json?.error?.message ?? "")}`;
  check(name, ok, detail, endpoint);
}

async function login(user) {
  const res = await call("POST", "/api/auth/local", null, {
    identifier: user.id,
    password: user.pass,
  });
  if (res.status !== 200) {
    throw new Error(
      `Login gagal untuk ${user.id}: HTTP ${res.status} ${JSON.stringify(res.json)}`,
    );
  }
  return res.json.jwt;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDateID(date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "medium",
  }).format(date);
}

function generateHtmlReport(finishedAt) {
  const total = passed + failed;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
  const durationMs = finishedAt.getTime() - startedAt.getTime();
  const overallPass = failed === 0 && total > 0 && !fatalError;

  const sections = [...new Set(results.map((r) => r.section))];
  const rowsHtml = results
    .map(
      (r) => `
      <tr>
        <td class="num">${r.no}</td>
        <td><span class="tag">${escapeHtml(r.section)}</span></td>
        <td class="case-name">${escapeHtml(r.name)}</td>
        <td class="mono">${escapeHtml(r.endpoint)}</td>
        <td>
          <span class="badge ${r.status === "PASS" ? "badge-pass" : "badge-fail"}">
            ${r.status === "PASS" ? "LULUS" : "GAGAL"}
          </span>
        </td>
        <td class="detail">${escapeHtml(r.detail)}</td>
      </tr>`,
    )
    .join("");

  const sectionSummaryHtml = sections
    .map((sec) => {
      const items = results.filter((r) => r.section === sec);
      const secPass = items.filter((r) => r.status === "PASS").length;
      const secFail = items.length - secPass;
      return `
        <div class="module-item">
          <div>
            <div class="module-title">${escapeHtml(sec)}</div>
            <div class="module-sub">${secPass} dari ${items.length} skenario lulus</div>
          </div>
          <span class="badge ${secFail === 0 ? "badge-pass" : "badge-fail"}">
            ${secFail === 0 ? "AMAN" : `${secFail} GAGAL`}
          </span>
        </div>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Laporan Pengujian E2E API CMS — Alur Editorial Artikel</title>
  <style>
    :root {
      --bg: #f8fafc;
      --card: #ffffff;
      --text: #0f172a;
      --muted: #475569;
      --border: #e2e8f0;
      --pass-bg: #dcfce7;
      --pass-text: #166534;
      --fail-bg: #fee2e2;
      --fail-text: #991b1b;
      --accent: #1e293b;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    .container {
      max-width: 1120px;
      margin: 0 auto;
    }
    .header {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 24px 28px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;
    }
    .header h1 {
      margin: 0 0 6px 0;
      font-size: 22px;
      font-weight: 700;
    }
    .header p {
      margin: 0;
      color: var(--muted);
      font-size: 14px;
    }
    .meta {
      margin-top: 12px;
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
      font-size: 13px;
      color: var(--muted);
    }
    .meta strong { color: var(--text); }
    .status-pill {
      padding: 8px 16px;
      border-radius: 999px;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 0.02em;
    }
    .status-ok { background: var(--pass-bg); color: var(--pass-text); }
    .status-err { background: var(--fail-bg); color: var(--fail-text); }
    .grid-kpi {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }
    .kpi {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 18px 20px;
    }
    .kpi-label {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
      font-weight: 600;
    }
    .kpi-value {
      font-size: 28px;
      font-weight: 700;
      margin-top: 6px;
    }
    .kpi-sub {
      font-size: 12px;
      color: var(--muted);
      margin-top: 4px;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 22px 24px;
      margin-bottom: 20px;
    }
    .card h2 {
      margin: 0 0 14px 0;
      font-size: 16px;
      font-weight: 700;
    }
    .exec-summary {
      font-size: 14px;
      color: var(--muted);
      margin: 0;
    }
    .module-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 12px;
    }
    .module-item {
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .module-title {
      font-weight: 600;
      font-size: 14px;
    }
    .module-sub {
      font-size: 12px;
      color: var(--muted);
    }
    .table-wrap {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;
    }
    th {
      text-align: left;
      background: #f1f5f9;
      color: var(--accent);
      font-weight: 600;
      padding: 10px 12px;
      border-bottom: 1px solid var(--border);
      white-space: nowrap;
    }
    td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
    }
    tr:last-child td { border-bottom: none; }
    .num { width: 42px; color: var(--muted); }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      color: #334155;
      white-space: nowrap;
    }
    .tag {
      display: inline-block;
      background: #f1f5f9;
      color: #334155;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 500;
      white-space: nowrap;
    }
    .badge {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
      white-space: nowrap;
    }
    .badge-pass { background: var(--pass-bg); color: var(--pass-text); }
    .badge-fail { background: var(--fail-bg); color: var(--fail-text); }
    .detail { color: var(--muted); font-size: 13px; }
    .error-box {
      background: var(--fail-bg);
      color: var(--fail-text);
      padding: 12px 16px;
      border-radius: 8px;
      font-size: 13.5px;
      margin-bottom: 20px;
      font-weight: 500;
    }
    .footer {
      text-align: center;
      font-size: 12px;
      color: var(--muted);
      margin-top: 24px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <h1>Laporan Pengujian End-to-End (E2E) API CMS</h1>
        <p>Validasi Hak Akses Role (Writer &amp; CFP), Proteksi Kepemilikan Artikel, dan Alur Publikasi</p>
        <div class="meta">
          <span><strong>Server Target:</strong> ${escapeHtml(BASE)}</span>
          <span><strong>Waktu Eksekusi:</strong> ${escapeHtml(formatDateID(finishedAt))}</span>
          <span><strong>Durasi:</strong> ${durationMs} ms</span>
        </div>
      </div>
      <div class="status-pill ${overallPass ? "status-ok" : "status-err"}">
        ${overallPass ? "SELURUH PENGUJIAN LULUS" : "TERDAPAT PENGUJIAN GAGAL"}
      </div>
    </div>

    ${fatalError ? `<div class="error-box"><strong>Error Eksekusi:</strong> ${escapeHtml(fatalError)}</div>` : ""}

    <div class="grid-kpi">
      <div class="kpi">
        <div class="kpi-label">Total Skenario</div>
        <div class="kpi-value">${total}</div>
        <div class="kpi-sub">Titik pengujian otomatis</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Lulus (Passed)</div>
        <div class="kpi-value" style="color: var(--pass-text);">${passed}</div>
        <div class="kpi-sub">Berjalan sesuai aturan bisnis</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Gagal (Failed)</div>
        <div class="kpi-value" style="color: ${failed > 0 ? "var(--fail-text)" : "var(--text)"};">${failed}</div>
        <div class="kpi-sub">Memerlukan perbaikan jika &gt; 0</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Tingkat Keberhasilan</div>
        <div class="kpi-value">${passRate}%</div>
        <div class="kpi-sub">Kesiapan rilis alur editorial</div>
      </div>
    </div>

    <div class="card">
      <h2>Ringkasan Eksekutif untuk Project Manager</h2>
      <p class="exec-summary">
        Pengujian otomatis dilakukan untuk memastikan alur kerja editorial artikel di Strapi CMS berjalan aman sesuai pembagian peran:
        <strong>Writer</strong> hanya dapat membuat dan mengelola draf miliknya sendiri tanpa bisa memalsukan penulis atau menerbitkan artikel secara langsung,
        sementara <strong>CFP (Reviewer)</strong> memiliki wewenang penuh untuk meninjau, menolak dengan catatan revisi, menyetujui, dan memublikasikan artikel ke API publik.
        Hasil eksekusi terakhir menunjukkan <strong>${passed} dari ${total} skenario (${passRate}%)</strong> lulus verifikasi.
      </p>
    </div>

    <div class="card">
      <h2>Ringkasan per Tahapan Pengujian</h2>
      <div class="module-grid">
        ${sectionSummaryHtml || '<div class="module-sub">Belum ada data tahapan pengujian.</div>'}
      </div>
    </div>

    <div class="card">
      <h2>Rincian Hasil Pengujian</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Tahapan</th>
              <th>Skenario Pengujian</th>
              <th>Endpoint</th>
              <th>Status</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="6" style="text-align:center;color:#64748b;">Tidak ada hasil pengujian yang tercatat.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div class="footer">
      Laporan ini diperbarui secara otomatis (overwrite) setiap kali skrip <code>e2e-article-flow.mjs</code> dijalankan.
    </div>
  </div>
</body>
</html>`;

  // Selalu menimpa (overwrite) file yang sama tanpa membuat file baru
  fs.writeFileSync(REPORT_PATH, html, "utf8");
  console.log(`\nLaporan HTML diperbarui: ${REPORT_PATH}`);
}

async function main() {
  console.log(`Target: ${BASE}`);

  setSection("Autentikasi & Login");
  const jwtA = await login(USERS.A);
  const jwtB = await login(USERS.B);
  const jwtCfp = await login(USERS.CFP);
  check(
    "Ketiga akun (Writer A, Writer B, CFP) berhasil login",
    true,
    "Token JWT diterima untuk semua akun uji",
    "POST /api/auth/local",
  );

  const slug = `e2e-saving-tips-${Date.now()}`;
  const articleData = {
    title: "E2E Money Saving Tips",
    slug,
    lead_text: "Automated test article",
    article_type: "standard",
  };

  setSection("Pembuatan Artikel & Proteksi Spoofing");
  let r = await call("POST", "/api/articles", jwtA, {
    data: {
      ...articleData,
      slug: slug + "-spoof",
      author: "dummy-id",
      review_status: "approved",
    },
  });
  expectStatus(
    "Pemalsuan author & status pada payload diabaikan server",
    r,
    200,
    "POST /api/articles",
  );
  const spoofId = r.json?.data?.documentId;
  check(
    "Status artikel spoof tetap dipaksa menjadi draft",
    r.json?.data?.review_status === "draft",
    `review_status aktual: ${r.json?.data?.review_status}`,
    "POST /api/articles",
  );

  r = await call("POST", "/api/articles", jwtA, { data: articleData });
  expectStatus(
    "Writer A berhasil membuat artikel baru",
    r,
    200,
    "POST /api/articles",
  );
  const id = r.json?.data?.documentId;
  check(
    "Status awal artikel baru otomatis draft",
    r.json?.data?.review_status === "draft",
    `review_status aktual: ${r.json?.data?.review_status}`,
    "POST /api/articles",
  );
  if (!id) throw new Error("Artikel gagal dibuat, pengujian dihentikan.");

  setSection("Isolasi Daftar Artikel (My Articles)");
  r = await call("GET", "/api/my-articles", jwtA);
  check(
    "Artikel muncul di daftar my-articles milik Writer A",
    r.json?.data?.some((a) => a.documentId === id),
    "Artikel ditemukan pada daftar milik pembuat",
    "GET /api/my-articles",
  );
  check(
    "Artikel hasil spoof tetap tercatat milik Writer A",
    !!spoofId && r.json?.data?.some((a) => a.documentId === spoofId),
    "Kepemilikan tetap terikat ke akun pembuat",
    "GET /api/my-articles",
  );
  r = await call("GET", "/api/my-articles", jwtB);
  check(
    "Artikel Writer A tidak muncul di my-articles Writer B",
    !r.json?.data?.some((a) => a.documentId === id),
    "Isolasi daftar artikel antar-penulis terjaga",
    "GET /api/my-articles",
  );

  setSection("Proteksi Kepemilikan Antar-Writer");
  r = await call("PUT", `/api/articles/${id}`, jwtB, {
    data: { title: "Hijacked by B" },
  });
  expectStatus(
    "Writer B ditolak saat mengubah artikel Writer A",
    r,
    403,
    "PUT /api/articles/:id",
  );
  r = await call("POST", `/api/articles/${id}/submit`, jwtB);
  expectStatus(
    "Writer B ditolak saat mengirim (submit) artikel Writer A",
    r,
    403,
    "POST /api/articles/:id/submit",
  );
  r = await call("DELETE", `/api/articles/${id}`, jwtB);
  expectStatus(
    "Writer B ditolak saat menghapus artikel Writer A",
    r,
    403,
    "DELETE /api/articles/:id",
  );

  setSection("Pengajuan Review (Submit) & Kunci Edit");
  r = await call("POST", `/api/articles/${id}/submit`, jwtA);
  expectStatus(
    "Writer A berhasil mengajukan artikel untuk direview",
    r,
    200,
    "POST /api/articles/:id/submit",
  );
  check(
    "Status artikel berubah menjadi in_review",
    r.json?.data?.review_status === "in_review",
    `review_status aktual: ${r.json?.data?.review_status}`,
    "POST /api/articles/:id/submit",
  );

  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { title: "Edit while in_review" },
  });
  expectStatus(
    "Writer A ditolak mengedit artikel saat berstatus in_review",
    r,
    403,
    "PUT /api/articles/:id",
  );

  setSection("Pembatasan Wewenang Review & Publish bagi Writer");
  r = await call("POST", `/api/articles/${id}/publish`, jwtA);
  expectStatus(
    "Writer A ditolak memublikasikan artikel secara mandiri",
    r,
    403,
    "POST /api/articles/:id/publish",
  );
  r = await call("POST", `/api/articles/${id}/review`, jwtA, {
    decision: "approved",
    notes: "self",
  });
  expectStatus(
    "Writer A ditolak menyetujui (review) artikelnya sendiri",
    r,
    403,
    "POST /api/articles/:id/review",
  );

  setSection("Proses Review & Penolakan oleh CFP");
  r = await call("POST", `/api/articles/${id}/publish`, jwtCfp);
  expectStatus(
    "Publish ditolak jika artikel belum berstatus approved",
    r,
    400,
    "POST /api/articles/:id/publish",
  );

  r = await call("POST", `/api/articles/${id}/review`, jwtCfp, {
    decision: "rejected",
    notes: "Revise lead text",
  });
  expectStatus(
    "CFP berhasil menolak (reject) artikel dengan catatan revisi",
    r,
    200,
    "POST /api/articles/:id/review",
  );
  check(
    "Status artikel berubah menjadi rejected",
    r.json?.data?.review_status === "rejected",
    `review_status aktual: ${r.json?.data?.review_status}`,
    "POST /api/articles/:id/review",
  );
  check(
    "Catatan revisi (review_notes) tersimpan",
    r.json?.data?.review_notes === "Revise lead text",
    `review_notes: ${r.json?.data?.review_notes}`,
    "POST /api/articles/:id/review",
  );
  check(
    "Profil reviewer (CFP) otomatis tercatat pada artikel",
    !!r.json?.data?.reviewer,
    "Relasi reviewer terisi",
    "POST /api/articles/:id/review",
  );

  setSection("Revisi & Pengajuan Ulang oleh Writer");
  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { lead_text: "Revised lead text" },
  });
  expectStatus(
    "Writer A dapat mengedit kembali artikel yang berstatus rejected",
    r,
    200,
    "PUT /api/articles/:id",
  );
  r = await call("POST", `/api/articles/${id}/submit`, jwtA);
  expectStatus(
    "Writer A berhasil mengajukan ulang artikel hasil revisi",
    r,
    200,
    "POST /api/articles/:id/submit",
  );
  check(
    "Status artikel kembali menjadi in_review",
    r.json?.data?.review_status === "in_review",
    `review_status aktual: ${r.json?.data?.review_status}`,
    "POST /api/articles/:id/submit",
  );

  setSection("Persetujuan (Approve) & Publikasi");
  r = await call("POST", `/api/articles/${id}/review`, jwtCfp, {
    decision: "approved",
    notes: "Approved for publication",
  });
  expectStatus(
    "CFP menyetujui (approve) artikel",
    r,
    200,
    "POST /api/articles/:id/review",
  );
  r = await call("POST", `/api/articles/${id}/publish`, jwtCfp);
  expectStatus(
    "CFP memublikasikan artikel",
    r,
    200,
    "POST /api/articles/:id/publish",
  );

  r = await call("GET", `/api/articles?filters[slug][$eq]=${slug}`, null);
  check(
    "Artikel terbit dapat diakses melalui API publik tanpa token",
    r.json?.data?.length === 1,
    `Jumlah artikel ditemukan: ${r.json?.data?.length ?? 0}`,
    "GET /api/articles",
  );

  setSection("Proteksi Artikel Setelah Terbit");
  r = await call("PUT", `/api/articles/${id}`, jwtA, {
    data: { title: "Edit after publish" },
  });
  expectStatus(
    "Writer A ditolak mengedit artikel yang sudah terbit",
    r,
    403,
    "PUT /api/articles/:id",
  );
  r = await call("PUT", `/api/articles/${id}?status=published`, jwtA, {
    data: { title: "Target published directly" },
  });
  expectStatus(
    "Writer A ditolak mengubah versi published secara langsung",
    r,
    403,
    "PUT /api/articles/:id?status=published",
  );

  setSection("Pembersihan Data Uji (Cleanup)");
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
    generateHtmlReport(new Date());
    console.log(`\nResult: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
