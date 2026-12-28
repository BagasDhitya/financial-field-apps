import { createRunner } from "../runner.mjs";

export async function runArticleInsights({ client, state }) {
    const startedAt = new Date();
    const t = createRunner("Article Insights");
    let fatalError = null;

    const slug = state.mainArticle?.slug ?? `e2e-insight-${Date.now()}`;
    const insightContent = [
        { type: "heading", level: 1, children: [{ type: "text", text: "Judul H1" }] },
        { type: "heading", level: 2, children: [{ type: "text", text: "Bab Pertama" }] },
        {
            type: "paragraph",
            children: [{ type: "text", text: "Ini adalah paragraf contoh dengan delapan kata." }],
        },
        { type: "heading", level: 3, children: [{ type: "text", text: "Sub Bab Detail" }] },
        { type: "heading", level: 2, children: [{ type: "text", text: "Bab Pertama" }] },
    ];

    try {
        t.setSection("Artikel: Aktivitas & Insight Konten");
        let r = await client.call("POST", "/api/articles", "A", {
            data: {
                title: `E2E Insight Artikel ${Date.now()}`,
                slug: `${slug}-insight`,
                lead_text: "Tes hitung kata dan heading",
                article_type: "standard",
                content: insightContent,
            },
        });
        const insightDocId = r.json?.data?.documentId;
        if (insightDocId) {
            state.createdDrafts.push(insightDocId);
            state.insightDocId = insightDocId;
        }
        t.check("Writer A membuat draf H2/H3 (200)", r.status === 200 && Boolean(insightDocId));

        r = await client.call("GET", "/api/my-activities", null);
        t.check("Akses /api/my-activities tanpa token ditolak", [401, 403].includes(r.status));
        r = await client.call("GET", "/api/my-activities", "CFP");
        t.expectStatus("CFP ditolak /api/my-activities (403)", r, 403);
        r = await client.call("GET", "/api/my-activities", "ADMIN");
        t.expectStatus("Admin ditolak /api/my-activities (403)", r, 403);

        r = await client.call("GET", "/api/my-activities?includeInsights=true", "A");
        t.expectStatus("Writer A akses /api/my-activities (200)", r, 200);

        const insights = r.json?.data?.articleInsights ?? [];
        const target = insights.find((item) => item.documentId === insightDocId);
        t.check("wordCount akurat (17)", target?.wordCount === 17, `got ${target?.wordCount}`);
        t.check(
            "Anchor ID H2/H3 unik",
            target?.headings?.map((h) => h.anchorId).join(",") ===
            "bab-pertama,sub-bab-detail,bab-pertama-2",
        );

        r = await client.call("GET", "/api/review-activities", "CFP");
        t.expectStatus("CFP akses /api/review-activities (200)", r, 200);
        r = await client.call("GET", "/api/publication-activities", "ADMIN");
        t.expectStatus("Admin akses /api/publication-activities (200)", r, 200);
    } catch (e) {
        fatalError = e.message;
        t.check("Fatal error di article-insights", false, e.message);
    }

    return t.summary(startedAt, new Date(), fatalError);
}