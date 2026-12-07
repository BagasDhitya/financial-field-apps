import fs from "node:fs";
import path from "node:path";

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&")
    .replaceAll("<", "<")
    .replaceAll(">", ">")
    .replaceAll('"', "")
    .replaceAll("'", "'");
}

function formatDateID(date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "medium",
  }).format(date);
}

function renderHtmlDocument({
  baseUrl,
  startedAt,
  finishedAt,
  passed,
  failed,
  fatalError,
  results,
}) {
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

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Laporan Pengujian E2E API CMS — Alur Editorial & Manajemen User</title>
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
        <p>Validasi Hak Akses Role (Writer, CFP, Admin), Proteksi Kepemilikan Artikel, Alur Publikasi & Manajemen User</p>
        <div class="meta">
          <span><strong>Server Target:</strong> ${escapeHtml(baseUrl)}</span>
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
        <div class="kpi-sub">Memerlukan perbaikan jika > 0</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Tingkat Keberhasilan</div>
        <div class="kpi-value">${passRate}%</div>
        <div class="kpi-sub">Kesiapan rilis alur editorial & user</div>
      </div>
    </div>

    <div class="card">
      <h2>Ringkasan Eksekutif untuk Project Manager</h2>
      <p class="exec-summary">
        Pengujian otomatis dilakukan untuk memastikan alur kerja editorial artikel serta manajemen pengguna di Strapi CMS berjalan aman sesuai pembagian peran:
        <strong>Writer</strong> hanya dapat membuat dan mengelola draf miliknya sendiri tanpa bisa memalsukan penulis atau menerbitkan artikel secara langsung,
        <strong>CFP (Reviewer)</strong> berwenang meninjau, menolak dengan catatan revisi, menyetujui, dan memublikasikan artikel ke API publik,
        dan <strong>Admin</strong> mengelola pembuatan/penonaktifan akun user tanpa eskalasi hak akses admin maupun registrasi publik liar.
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
}

export function writeHtmlReport(reportFile, payload) {
  const reportPath = path.resolve(process.cwd(), reportFile);
  const html = renderHtmlDocument(payload);

  // Always overwrite the same report file to avoid accumulating report artifacts
  fs.writeFileSync(reportPath, html, "utf8");
  return reportPath;
}
