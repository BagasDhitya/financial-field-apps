// Jalankan mandiri: node e2e-article-flow.mjs
// Butuh Node 18+ (fetch bawaan). Tanpa dependency.

import { fileURLToPath } from "node:url";
import { writeHtmlReport } from "./report.mjs";

const DEFAULT_BASE = process.env.BASE_URL ?? "http://localhost:1337";
const DEFAULT_REPORT_FILE =
  process.env.ARTICLE_REPORT_FILE ?? "e2e-article-report.html";

const DEFAULT_USERS = {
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

export async function runArticleFlowTests({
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
    let jwtB = tokens?.B;
    let jwtCfp = tokens?.CFP;
    let jwtAdmin = tokens?.ADMIN;

    if (!jwtA || !jwtB || !jwtCfp || !jwtAdmin) {
      setSection("Artikel: Login");
      jwtA = await login(users.A);
      jwtB = await login(users.B);
      jwtCfp = await login(users.CFP);
      jwtAdmin = await login(users.ADMIN);
      check(
        "4 user berhasil login",
        true,
        "JWT tokens received for all accounts",
      );
    }

    const slug = `e2e-tips-menabung-${Date.now()}`;
    const articleData = {
      title: "E2E Tips Menabung Uang",
      slug,
      lead_text: "Artikel tes otomatis",
      article_type: "standard",
    };

    setSection("Artikel: Create");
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

    r = await call("POST", "/api/articles", jwtA, {
      data: {
        title: "   ",
        slug: slug + "-notitle",
        lead_text: "Draf tanpa judul",
        article_type: "standard",
      },
    });
    const noTitleId = r.json?.data?.documentId;
    check(
      "Create draf dengan judul kosong/spasi diizinkan (200)",
      r.status === 200 && !!noTitleId,
      `status ${r.status}`,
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

    setSection("Artikel: My articles");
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

    setSection("Artikel: Proteksi Kepemilikan Writer B");
    r = await call("PUT", `/api/articles/${id}`, jwtB, {
      data: { title: "Dibajak B" },
    });
    expectStatus("B update artikel A (403)", r, 403);
    r = await call("POST", `/api/articles/${id}/submit`, jwtB);
    expectStatus("B submit artikel A (403)", r, 403);
    r = await call("DELETE", `/api/articles/${id}`, jwtB);
    expectStatus("B delete artikel A (403)", r, 403);

    setSection("Artikel: CFP & Admin Read-Only Konten");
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

    setSection("Artikel: Edit oleh Writer");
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

    await call("PUT", `/api/articles/${id}?status=published`, jwtA, {
      data: { lead_text: "Coba terbitkan lewat PUT" },
    });
    r = await call("GET", `/api/articles?filters[slug][$eq]=${slug}`, null);
    check(
      "Artikel draft tidak terbit lewat PUT ?status=published",
      r.status === 200 && r.json?.data?.length === 0,
      `ditemukan ${r.json?.data?.length ?? 0} di API publik`,
    );

    setSection("Artikel: Submit");
    if (noTitleId) {
      r = await call("POST", `/api/articles/${noTitleId}/submit`, jwtA);
      expectStatus("Submit artikel dengan judul kosong ditolak (400)", r, 400);
    }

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

    setSection("Artikel: Writer Dilarang Aksi Staff");
    for (const action of ["start-review", "approve", "send-back", "publish"]) {
      r = await call("POST", `/api/articles/${id}/${action}`, jwtA, {
        feedback: "x",
      });
      expectStatus(`A ${action} (403)`, r, 403);
    }

    setSection("Artikel: CFP Urutan Status & Hak Akses");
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
      data: { title: "CFP edit konten saat in_review" },
    });
    expectStatus("CFP edit konten saat in_review (403)", r, 403);
    r = await call("POST", `/api/articles/${id}/publish`, jwtAdmin);
    expectStatus("Publish saat in_review (400)", r, 400);
    r = await call("POST", `/api/articles/${id}/publish`, jwtCfp);
    expectStatus("CFP publish (403)", r, 403);

    setSection("Artikel: Send Back");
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

    setSection("Artikel: Revisi & Submit Ulang");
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

    setSection("Artikel: Approve & Publish");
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

    setSection("Artikel: Riwayat Review Terstruktur");
    const myRes = await call("GET", "/api/my-articles", jwtA);
    const targetArticle = myRes.json?.data?.find((a) => a.documentId === id);
    const history = targetArticle?.review_history;
    check(
      "review_history tersimpan sebagai array terstruktur",
      Array.isArray(history) && history.length >= 7,
      `Actual entries: ${Array.isArray(history) ? history.length : typeof history}`,
    );
    if (Array.isArray(history)) {
      const actions = history.map((h) => h.action);
      const expectedSeq = [
        "submitted",
        "review_started",
        "sent_back",
        "resubmitted",
        "review_started",
        "approved",
        "published",
      ];
      check(
        "Urutan aksi review_history sesuai alur editorial",
        JSON.stringify(actions.slice(0, expectedSeq.length)) ===
          JSON.stringify(expectedSeq),
        `Actual actions: ${actions.join(" -> ")}`,
      );
      const sentBackEntry = history.find((h) => h.action === "sent_back");
      check(
        "Entri sent_back menyimpan comment, actor_role, dan occurred_at",
        !!sentBackEntry &&
          sentBackEntry.comment === "Revisi lead text" &&
          Boolean(sentBackEntry.actor_role) &&
          Boolean(sentBackEntry.occurred_at),
        `comment: ${sentBackEntry?.comment}, role: ${sentBackEntry?.actor_role}`,
      );
      const approveEntry = history.find((h) => h.action === "approved");
      check(
        "Entri approved menyimpan comment catatan persetujuan",
        !!approveEntry && approveEntry.comment === "OK terbit",
        `comment: ${approveEntry?.comment}`,
      );
    }
    const pubCheck = await call(
      "GET",
      `/api/articles?filters[slug][$eq]=${slug}`,
      null,
    );
    const pubItem = pubCheck.json?.data?.[0];
    check(
      "review_history dan review_notes tidak bocor di API publik",
      !!pubItem &&
        pubItem.review_history === undefined &&
        pubItem.review_notes === undefined,
      `review_history: ${pubItem?.review_history}, review_notes: ${pubItem?.review_notes}`,
    );

    setSection("Artikel: Aktivitas & Insight Konten");
    const insightContent = [
      {
        type: "heading",
        level: 1,
        children: [{ type: "text", text: "Judul Utama H1" }],
      },
      {
        type: "heading",
        level: 2,
        children: [{ type: "text", text: "Bab Pertama" }],
      },
      {
        type: "paragraph",
        children: [
          {
            type: "text",
            text: "Ini adalah paragraf contoh dengan delapan kata.",
          },
        ],
      },
      {
        type: "heading",
        level: 3,
        children: [{ type: "text", text: "Sub Bab Detail" }],
      },
      {
        type: "heading",
        level: 2,
        children: [{ type: "text", text: "Bab Pertama" }],
      },
    ];

    r = await call("POST", "/api/articles", jwtA, {
      data: {
        title: `E2E Insight Artikel ${Date.now()}`,
        slug: `${slug}-insight`,
        lead_text: "Tes hitung kata dan heading",
        article_type: "standard",
        content: insightContent,
      },
    });
    const insightDocId = r.json?.data?.documentId;
    check(
      "Writer A membuat draf terstruktur H2/H3 (200)",
      r.status === 200 && !!insightDocId,
      `status ${r.status}`,
    );

    r = await call("GET", "/api/my-activities", null);
    check(
      "Akses /api/my-activities tanpa token ditolak (401/403)",
      r.status === 401 || r.status === 403,
      `Actual status: ${r.status}`,
    );

    r = await call("GET", "/api/my-activities", jwtCfp);
    expectStatus("CFP ditolak akses /api/my-activities (403)", r, 403);

    r = await call("GET", "/api/my-activities", jwtAdmin);
    expectStatus("Admin ditolak akses /api/my-activities (403)", r, 403);

    r = await call("GET", "/api/my-activities?includeInsights=true", jwtA);
    expectStatus("Writer A mengakses /api/my-activities (200)", r, 200);
    const actDataA = r.json?.data ?? {};
    const activitiesA = Array.isArray(actDataA.activities)
      ? actDataA.activities
      : [];
    const insightsA = Array.isArray(actDataA.articleInsights)
      ? actDataA.articleInsights
      : [];
    const targetInsight = insightsA.find(
      (item) => item.documentId === insightDocId,
    );

    check(
      "Summary status memuat jumlah artikel published Writer A",
      typeof actDataA.summary?.published === "number" &&
        actDataA.summary.published >= 1,
      `published count: ${actDataA.summary?.published}`,
    );
    check(
      "Activities diurutkan dari yang terbaru (published paling atas)",
      activitiesA.length >= 7 && activitiesA[0]?.action === "published",
      `total activities: ${activitiesA.length}, latest: ${activitiesA[0]?.action}`,
    );
    check(
      "wordCount menghitung total kata dari Blocks dengan akurat",
      targetInsight?.wordCount === 17,
      `expected 17, got ${targetInsight?.wordCount}`,
    );

    const extractedHeadings = Array.isArray(targetInsight?.headings)
      ? targetInsight.headings
      : [];
    check(
      "Ekstraksi heading hanya mengambil H2/H3 dan membuat anchorId unik",
      extractedHeadings.length === 3 &&
        extractedHeadings[0]?.level === 2 &&
        extractedHeadings[0]?.anchorId === "bab-pertama" &&
        extractedHeadings[1]?.level === 3 &&
        extractedHeadings[1]?.anchorId === "sub-bab-detail" &&
        extractedHeadings[2]?.level === 2 &&
        extractedHeadings[2]?.anchorId === "bab-pertama-2",
      `headings: ${JSON.stringify(extractedHeadings.map((h) => ({ level: h.level, id: h.anchorId })))}`,
    );

    const sourceRefText =
      "Laporan Tahunan OJK 2026 - https://example.test/ojk-2026";
    r = await call("PUT", `/api/articles/${insightDocId}`, jwtA, {
      data: {
        source_reference: sourceRefText,
      },
    });
    expectStatus("Writer A menyimpan source_reference pada draf (200)", r, 200);

    r = await call("GET", "/api/my-activities?includeInsights=true", jwtA);
    const updatedInsight = (r.json?.data?.articleInsights ?? []).find(
      (item) => item.documentId === insightDocId,
    );
    check(
      "source_reference terbaca di insight artikel Writer A",
      updatedInsight?.hasSourceReference === true &&
        updatedInsight?.sourceReference === sourceRefText,
      `sourceReference: ${updatedInsight?.sourceReference}`,
    );

    r = await call("GET", "/api/my-activities?includeInsights=true", jwtB);
    const writerBLeaked = (r.json?.data?.articleInsights ?? []).some(
      (item) => item.documentId === insightDocId,
    );
    check(
      "Artikel Writer A tidak muncul di /api/my-activities Writer B",
      r.status === 200 && !writerBLeaked,
      `status ${r.status}, leaked: ${writerBLeaked}`,
    );

    r = await call("GET", "/api/review-activities", jwtCfp);
    check(
      "CFP mengakses /api/review-activities (200)",
      r.status === 200 && r.json?.data?.role === "cfp",
      `status ${r.status}`,
    );
    r = await call("GET", "/api/review-activities", jwtA);
    expectStatus("Writer ditolak akses /api/review-activities (403)", r, 403);
    r = await call("GET", "/api/review-activities", jwtAdmin);
    expectStatus("Admin ditolak akses /api/review-activities (403)", r, 403);

    r = await call("GET", "/api/publication-activities", jwtAdmin);
    check(
      "Admin mengakses /api/publication-activities (200)",
      r.status === 200 && r.json?.data?.role === "admin",
      `status ${r.status}`,
    );
    r = await call("GET", "/api/publication-activities", jwtA);
    expectStatus(
      "Writer ditolak akses /api/publication-activities (403)",
      r,
      403,
    );
    r = await call("GET", "/api/publication-activities", jwtCfp);
    expectStatus("CFP ditolak akses /api/publication-activities (403)", r, 403);

    setSection("Artikel: Kategori & Properti Admin");
    let catArticleId = null;
    let catRes = await call("GET", "/api/categories", jwtA);
    let rawCats = Array.isArray(catRes.json?.data) ? catRes.json.data : [];

    if (!rawCats.length && jwtAdmin) {
      const adminCatRes = await call("GET", "/api/categories", jwtAdmin);
      if (Array.isArray(adminCatRes.json?.data)) {
        rawCats = adminCatRes.json.data;
      }
    }

    const catIds = rawCats.map((c) => c?.documentId ?? c?.id).filter(Boolean);

    check(
      "Kategori tersedia untuk pengujian taksonomi artikel",
      catIds.length >= 1,
      `found categories: ${catIds.length}`,
    );

    if (catIds.length >= 1) {
      const firstCat = catIds[0];
      const secondCat = catIds[1] ?? catIds[0];
      const originalTitle = "Artikel Uji Kategori & Properti Admin";
      const originalContent = [
        {
          type: "paragraph",
          children: [
            {
              type: "text",
              text: "Isi utama artikel sebelum diubah admin.",
            },
          ],
        },
      ];

      r = await call("POST", "/api/articles", jwtA, {
        data: {
          title: originalTitle,
          slug: `${slug}-category`,
          lead_text: "Lead text awal",
          content: originalContent,
          categories: [firstCat],
          primary_category: firstCat,
        },
      });
      expectStatus("Writer A membuat draf dengan kategori (200)", r, 200);

      catArticleId = r.json?.data?.documentId;
      const createdCats = Array.isArray(r.json?.data?.categories)
        ? r.json.data.categories.map((c) => c?.documentId ?? c?.id)
        : [];
      const createdPrimary =
        r.json?.data?.primary_category?.documentId ??
        r.json?.data?.primary_category?.id ??
        r.json?.data?.primary_category;

      check(
        "categories & primary_category tersimpan saat Writer membuat draf",
        Boolean(catArticleId) &&
          createdCats.includes(firstCat) &&
          createdPrimary === firstCat,
        `primary: ${createdPrimary}, categories: ${JSON.stringify(createdCats)}`,
      );

      if (catArticleId) {
        r = await call("PUT", `/api/articles/${catArticleId}`, jwtA, {
          data: {
            categories: [firstCat, secondCat],
            primary_category: secondCat,
          },
        });
        expectStatus("Writer A mengedit kategori draf miliknya (200)", r, 200);

        r = await call(
          "PATCH",
          `/api/articles/${catArticleId}/publication-properties`,
          jwtA,
          { data: { primary_category: firstCat } },
        );
        expectStatus(
          "Writer A ditolak mengubah properti publikasi Admin (403)",
          r,
          403,
        );

        r = await call(
          "PATCH",
          `/api/articles/${catArticleId}/publication-properties`,
          jwtCfp,
          { data: { primary_category: firstCat } },
        );
        expectStatus(
          "CFP ditolak mengubah properti publikasi Admin (403)",
          r,
          403,
        );

        r = await call(
          "PATCH",
          `/api/articles/${catArticleId}/publication-properties`,
          jwtAdmin,
          { data: {} },
        );
        expectStatus("Update properti publikasi kosong ditolak (400)", r, 400);

        r = await call(
          "PATCH",
          `/api/articles/${catArticleId}/publication-properties`,
          jwtAdmin,
          {
            data: {
              title: "Judul Spoof Oleh Admin",
              categories: [firstCat],
              primary_category: firstCat,
            },
          },
        );
        expectStatus(
          "Admin mengubah kategori lewat endpoint khusus (200)",
          r,
          200,
        );

        const updatedPrimary =
          r.json?.data?.primary_category?.documentId ??
          r.json?.data?.primary_category?.id ??
          r.json?.data?.primary_category;
        const updatedTitle = r.json?.data?.title;

        check(
          "Primary category terupdate dan title artikel tidak ikut berubah",
          updatedPrimary === firstCat && updatedTitle === originalTitle,
          `title: "${updatedTitle}", primary_category: ${updatedPrimary}`,
        );
      }
    }

    setSection("Artikel: SEO, Tanggal Editorial & Related Articles");
    {
      const seoTitle = "Panduan Lengkap SEO Artikel 2026";
      const metaDesc = "Ringkasan strategi SEO dan jadwal tayang editorial.";
      const customSlug = `e2e-seo-slug-${Date.now()}`;
      const postDateIso = "2026-12-08T10:00:00.000Z";
      const revisionDateIso = "2026-12-08T12:00:00.000Z";
      const latestCheckIso = "2026-12-08T14:00:00.000Z";

      r = await call(
        "PATCH",
        `/api/articles/${catArticleId}/publication-properties`,
        jwtAdmin,
        {
          data: {
            slug: customSlug,
            seo_title: seoTitle,
            meta_description: metaDesc,
            page_type: "seo_page",
            post_date: postDateIso,
            revision_date: revisionDateIso,
            latest_check_date: latestCheckIso,
          },
        },
      );
      expectStatus(
        "Admin mengupdate properti SEO, slug & tanggal editorial (200)",
        r,
        200,
      );
      check(
        "Field SEO & tanggal editorial tersimpan dengan benar",
        r.json?.data?.seo_title === seoTitle &&
          r.json?.data?.meta_description === metaDesc &&
          r.json?.data?.page_type === "seo_page" &&
          r.json?.data?.slug === customSlug &&
          Boolean(r.json?.data?.post_date),
        `page_type: ${r.json?.data?.page_type}, slug: ${r.json?.data?.slug}`,
      );

      r = await call(
        "PATCH",
        `/api/articles/${catArticleId}/publication-properties`,
        jwtAdmin,
        {
          data: { slug },
        },
      );
      expectStatus("Slug duplikat secara global ditolak (400)", r, 400);

      r = await call(
        "PATCH",
        `/api/articles/${catArticleId}/publication-properties`,
        jwtAdmin,
        {
          data: { related_articles: [insightDocId] },
        },
      );
      expectStatus(
        "Related article yang belum published ditolak (400)",
        r,
        400,
      );

      const pubListRes = await call(
        "GET",
        "/api/articles?pagination[pageSize]=10",
        null,
      );
      const publishedDocs = Array.isArray(pubListRes.json?.data)
        ? pubListRes.json.data.map((item) => item?.documentId).filter(Boolean)
        : [];
      const basePublishedId = publishedDocs[0] ?? id;

      if (basePublishedId) {
        const tooManyRelated = Array.from({ length: 8 }, (_, idx) =>
          idx === 0 ? basePublishedId : `${basePublishedId}-extra-${idx}`,
        );
        r = await call(
          "PATCH",
          `/api/articles/${catArticleId}/publication-properties`,
          jwtAdmin,
          {
            data: { related_articles: tooManyRelated },
          },
        );
        expectStatus(
          "Related articles lebih dari 7 item ditolak (400)",
          r,
          400,
        );

        r = await call(
          "PATCH",
          `/api/articles/${catArticleId}/publication-properties`,
          jwtAdmin,
          {
            data: { related_articles: [basePublishedId] },
          },
        );
        expectStatus(
          "Related article berstatus published diterima (200)",
          r,
          200,
        );
      }
    }

    setSection("Artikel: Scheduled & Impromptu Publication");
    {
      const schedSlug = `e2e-sched-${Date.now()}`;
      const schedRes = await call("POST", "/api/articles", jwtA, {
        data: {
          title: "Artikel Uji Scheduled & Impromptu",
          slug: schedSlug,
          lead_text: "Tes penjadwalan publikasi",
          article_type: "standard",
        },
      });
      const schedDocId = schedRes.json?.data?.documentId;
      check(
        "Writer A membuat draf untuk tes scheduled publication (200)",
        schedRes.status === 200 && Boolean(schedDocId),
        `status ${schedRes.status}`,
      );

      if (schedDocId) {
        await call("POST", `/api/articles/${schedDocId}/submit`, jwtA);
        await call("POST", `/api/articles/${schedDocId}/start-review`, jwtCfp);
        await call("POST", `/api/articles/${schedDocId}/approve`, jwtCfp, {
          notes: "Siap dijadwalkan",
        });

        const futureDate = new Date(Date.now() + 60 * 60 * 1000).toISOString();
        r = await call("POST", `/api/articles/${schedDocId}/schedule`, jwtA, {
          scheduled_at: futureDate,
        });
        expectStatus("Writer ditolak menjadwalkan artikel (403)", r, 403);

        const pastDate = new Date(Date.now() - 60 * 60 * 1000).toISOString();
        r = await call(
          "POST",
          `/api/articles/${schedDocId}/schedule`,
          jwtAdmin,
          { scheduled_at: pastDate },
        );
        expectStatus("scheduled_at di masa lalu ditolak (400)", r, 400);

        r = await call(
          "POST",
          `/api/articles/${schedDocId}/schedule`,
          jwtAdmin,
          { scheduled_at: futureDate },
        );
        expectStatus("Admin menjadwalkan artikel approved (200)", r, 200);
        check(
          "Status artikel berubah menjadi scheduled",
          r.json?.data?.review_status === "scheduled",
          `Actual review_status: ${r.json?.data?.review_status}`,
        );

        r = await call("POST", `/api/articles/${schedDocId}/publish`, jwtAdmin);
        expectStatus(
          "Admin melakukan impromptu publish dari status scheduled (200)",
          r,
          200,
        );
        check(
          "Status artikel berubah menjadi published setelah impromptu publish",
          r.json?.data?.review_status === "published",
          `Actual review_status: ${r.json?.data?.review_status}`,
        );
      }
    }

    setSection("Artikel: Archive & Riwayat Arsip");
    {
      const archSlug = `e2e-archive-${Date.now()}`;
      const archRes = await call("POST", "/api/articles", jwtA, {
        data: {
          title: "Artikel Uji Archive Admin",
          slug: archSlug,
          lead_text: "Tes arsip artikel sebelum terbit",
          article_type: "standard",
        },
      });
      const archDocId = archRes.json?.data?.documentId;
      check(
        "Writer A membuat draf untuk tes archive (200)",
        archRes.status === 200 && Boolean(archDocId),
        `status ${archRes.status}`,
      );

      if (archDocId) {
        await call("POST", `/api/articles/${archDocId}/submit`, jwtA);
        await call("POST", `/api/articles/${archDocId}/start-review`, jwtCfp);
        await call("POST", `/api/articles/${archDocId}/approve`, jwtCfp, {
          notes: "Approved sebelum archive",
        });

        r = await call("POST", `/api/articles/${archDocId}/archive`, jwtA);
        expectStatus("Writer ditolak mengarsipkan artikel (403)", r, 403);

        r = await call("POST", `/api/articles/${archDocId}/archive`, jwtCfp);
        expectStatus("CFP ditolak mengarsipkan artikel (403)", r, 403);

        r = await call("POST", `/api/articles/${archDocId}/archive`, jwtAdmin, {
          reason: "Ditunda sementara",
        });
        expectStatus("Admin mengarsipkan artikel approved (200)", r, 200);
        check(
          "Status artikel berubah menjadi archived",
          r.json?.data?.review_status === "archived",
          `Actual review_status: ${r.json?.data?.review_status}`,
        );

        const futureDate = new Date(Date.now() + 60 * 60 * 1000).toISOString();
        r = await call(
          "POST",
          `/api/articles/${archDocId}/schedule`,
          jwtAdmin,
          { scheduled_at: futureDate },
        );
        expectStatus(
          "Artikel archived ditolak untuk di-schedule (400)",
          r,
          400,
        );

        r = await call("POST", `/api/articles/${archDocId}/publish`, jwtAdmin);
        expectStatus("Artikel archived ditolak untuk di-publish (400)", r, 400);

        r = await call("GET", "/api/archived-articles", jwtA);
        expectStatus(
          "Writer ditolak akses /api/archived-articles (403)",
          r,
          403,
        );

        r = await call("GET", "/api/archived-articles", jwtCfp);
        expectStatus("CFP ditolak akses /api/archived-articles (403)", r, 403);

        r = await call("GET", "/api/archived-articles", jwtAdmin);
        expectStatus("Admin mengakses /api/archived-articles (200)", r, 200);
        const archivedItem = (r.json?.data ?? []).find(
          (item) => item.documentId === archDocId,
        );
        check(
          "Artikel archived muncul di daftar dengan archive_info & review_history",
          Boolean(archivedItem) &&
            archivedItem.archive_info?.archived_reason ===
              "Ditunda sementara" &&
            Array.isArray(archivedItem.review_history) &&
            archivedItem.review_history.some((h) => h.action === "archived"),
          `reason: ${archivedItem?.archive_info?.archived_reason}`,
        );

        r = await call("GET", `/api/articles/${archDocId}/history`, jwtAdmin);
        expectStatus("Admin mengakses riwayat detail artikel (200)", r, 200);
        check(
          "Riwayat detail memuat aksi archived",
          Array.isArray(r.json?.data?.review_history) &&
            r.json.data.review_history.some((h) => h.action === "archived"),
          `total history: ${r.json?.data?.review_history?.length ?? 0}`,
        );
      }
    }

    setSection("Artikel: Setelah Terbit");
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

    setSection("Artikel: Cleanup");
    if (spoofId) {
      r = await call("DELETE", `/api/articles/${spoofId}`, jwtA);
      console.log(
        `  info  hapus artikel spoof (draft) oleh Writer A: ${r.status}`,
      );
    }
    if (noTitleId) {
      r = await call("DELETE", `/api/articles/${noTitleId}`, jwtA);
      console.log(
        `  info  hapus artikel tanpa judul (draft) oleh Writer A: ${r.status}`,
      );
    }
    if (insightDocId) {
      r = await call("DELETE", `/api/articles/${insightDocId}`, jwtA);
      console.log(
        `  info  hapus artikel insight (draft) oleh Writer A: ${r.status}`,
      );
    }
    if (catArticleId) {
      r = await call("DELETE", `/api/articles/${catArticleId}`, jwtA);
      console.log(
        `  info  hapus artikel kategori (draft) oleh Writer A: ${r.status}`,
      );
    }
    console.log(
      `  info  artikel terbit "${slug}" tidak bisa dihapus lewat API (sesuai PRD), hapus manual di Content Manager`,
    );
  } catch (e) {
    failed++;
    fatalError = e.message;
    console.error("\nERROR (Article Flow):", e.message);
  }

  const finishedAt = new Date();
  return { startedAt, finishedAt, passed, failed, fatalError, results };
}

const isMain =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMain) {
  console.log(`Target: ${DEFAULT_BASE}`);
  const summary = await runArticleFlowTests();
  const reportPath = writeHtmlReport(DEFAULT_REPORT_FILE, {
    baseUrl: DEFAULT_BASE,
    ...summary,
  });
  console.log(`\nHTML report updated: ${reportPath}`);
  console.log(
    `Hasil Article Flow: ${summary.passed} lulus, ${summary.failed} gagal`,
  );
  process.exit(summary.failed ? 1 : 0);
}
