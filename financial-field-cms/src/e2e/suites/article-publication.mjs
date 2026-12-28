import { createRunner } from "../runner.mjs";

async function createAndPublishArticle(client, label, stamp) {
    const slug = `e2e-${label}-${stamp}-${Math.random().toString(36).slice(2, 6)}`;
    const created = await client.call("POST", "/api/articles", "A", {
        data: {
            title: `E2E ${label} ${stamp}`,
            slug,
            lead_text: `Lead ${label}`,
            article_type: "standard",
        },
    });
    const docId = created.json?.data?.documentId;
    if (!docId) return null;

    await client.call("POST", `/api/articles/${docId}/submit`, "A");
    await client.call("POST", `/api/articles/${docId}/start-review`, "CFP");
    await client.call("POST", `/api/articles/${docId}/approve`, "CFP", {
        notes: "Auto approve E2E",
    });
    await client.call("POST", `/api/articles/${docId}/publish`, "ADMIN");
    return docId;
}

export async function runArticlePublication({ client, state }) {
    const startedAt = new Date();
    const t = createRunner("Article Publication");
    let fatalError = null;
    const stamp = Date.now();

    try {
        t.setSection("Artikel: Kategori, SEO & Related");
        let r = await client.call("GET", "/api/categories", "A");
        let rawCats = Array.isArray(r.json?.data) ? r.json.data : [];
        if (!rawCats.length) {
            const adminCat = await client.call("GET", "/api/categories", "ADMIN");
            if (Array.isArray(adminCat.json?.data)) rawCats = adminCat.json.data;
        }
        const catIds = rawCats.map((c) => c?.documentId ?? c?.id).filter(Boolean);

        let catArticleId = null;
        if (catIds.length) {
            const created = await client.call("POST", "/api/articles", "A", {
                data: {
                    title: "Artikel Uji Kategori & Properti Admin",
                    slug: `e2e-cat-${stamp}`,
                    lead_text: "Lead awal",
                    categories: [catIds[0]],
                    primary_category: catIds[0],
                },
            });
            catArticleId = created.json?.data?.documentId;
            if (catArticleId) state.createdDrafts.push(catArticleId);

            r = await client.call(
                "PATCH",
                `/api/articles/${catArticleId}/publication-properties`,
                "A",
                { data: { seo_title: "Spoof" } },
            );
            t.expectStatus("Writer ditolak publication-properties (403)", r, 403);

            r = await client.call(
                "PATCH",
                `/api/articles/${catArticleId}/publication-properties`,
                "ADMIN",
                {
                    data: {
                        seo_title: "SEO 2026",
                        page_type: "seo_page",
                    },
                },
            );
            t.expectStatus("Admin update SEO draft (200)", r, 200);

            if (state.insightDocId) {
                r = await client.call(
                    "PATCH",
                    `/api/articles/${catArticleId}/publication-properties`,
                    "ADMIN",
                    { data: { related_articles: [state.insightDocId] } },
                );
                t.expectStatus("Related article non-published ditolak (400)", r, 400);
            }
        }

        t.setSection("Artikel: Scheduled & Impromptu");
        const schedRes = await client.call("POST", "/api/articles", "A", {
            data: {
                title: "Artikel Uji Scheduled",
                slug: `e2e-sched-${stamp}`,
                lead_text: "Tes jadwal",
                article_type: "standard",
            },
        });
        const schedDocId = schedRes.json?.data?.documentId;
        if (schedDocId) {
            state.createdDrafts.push(schedDocId);
            await client.call("POST", `/api/articles/${schedDocId}/submit`, "A");
            await client.call("POST", `/api/articles/${schedDocId}/start-review`, "CFP");
            await client.call("POST", `/api/articles/${schedDocId}/approve`, "CFP", {
                notes: "Siap",
            });

            const futureDate = new Date(Date.now() + 3600_000).toISOString();
            r = await client.call("POST", `/api/articles/${schedDocId}/schedule`, "ADMIN", {
                scheduled_at: futureDate,
            });
            t.expectStatus("Admin schedule artikel (200)", r, 200);

            r = await client.call("POST", `/api/articles/${schedDocId}/publish`, "ADMIN");
            t.expectStatus("Impromptu publish dari scheduled (200)", r, 200);
        }

        t.setSection("Artikel: Gate Banner & Sorotan Redaksi (Belum Published)");
        const draftGateId = state.createdDrafts[0];
        if (draftGateId) {
            r = await client.call(
                "PATCH",
                `/api/articles/${draftGateId}/publication-properties`,
                "ADMIN",
                { data: { is_main_banner: true } },
            );
            t.expectStatus("Set main banner pada draft ditolak (400)", r, 400);

            r = await client.call(
                "PATCH",
                `/api/articles/${draftGateId}/publication-properties`,
                "ADMIN",
                { data: { is_editorial_pick: true } },
            );
            t.expectStatus("Set sorotan redaksi pada draft ditolak (400)", r, 400);

            r = await client.call(
                "PATCH",
                `/api/articles/${draftGateId}/publication-properties`,
                "ADMIN",
                { data: { is_main_banner: false } },
            );
            t.expectStatus("Toggle false banner pada draft ditolak (400)", r, 400);

            r = await client.call(
                "PATCH",
                `/api/articles/${draftGateId}/publication-properties`,
                "ADMIN",
                { data: { banner_title: "Judul Banner Draft" } },
            );
            t.expectStatus("Override banner pada draft ditolak (400)", r, 400);
        }

        t.setSection("Artikel: Main Banner (Single Active & Auto-Replace)");
        const bannerA = await createAndPublishArticle(client, "banner-a", stamp);
        const bannerB = await createAndPublishArticle(client, "banner-b", stamp);
        if (bannerA && bannerB) {
            state.createdPublished.push(bannerA, bannerB);

            r = await client.call(
                "PATCH",
                `/api/articles/${bannerA}/publication-properties`,
                "ADMIN",
                {
                    data: {
                        is_main_banner: true,
                        banner_title: "Override Banner A",
                        banner_lead_text: "Lead Banner A",
                    },
                },
            );
            t.expectStatus("Aktifkan main banner A (200)", r, 200);

            r = await client.call(
                "PATCH",
                `/api/articles/${bannerB}/publication-properties`,
                "ADMIN",
                { data: { is_main_banner: true } },
            );
            t.expectStatus("Aktifkan main banner B (200)", r, 200);

            const activeBanners = await client.call(
                "GET",
                "/api/articles?filters[is_main_banner][$eq]=true&status=published",
                null,
            );
            const ids = (activeBanners.json?.data ?? []).map((a) => a.documentId);
            t.check(
                "Hanya 1 main banner aktif & auto-replace ke B",
                ids.length === 1 && ids[0] === bannerB,
                `active: ${JSON.stringify(ids)}`,
            );
        }

        t.setSection("Artikel: Sorotan Redaksi (Maks 5 & Auto-Copot)");
        const pickIds = [];
        for (let i = 1; i <= 6; i++) {
            const docId = await createAndPublishArticle(client, `pick-${i}`, stamp);
            if (docId) {
                pickIds.push(docId);
                state.createdPublished.push(docId);
                r = await client.call(
                    "PATCH",
                    `/api/articles/${docId}/publication-properties`,
                    "ADMIN",
                    { data: { is_editorial_pick: true } },
                );
                t.expectStatus(`Set sorotan redaksi #${i} (200)`, r, 200);
            }
        }

        if (pickIds.length === 6) {
            const activePicks = await client.call(
                "GET",
                "/api/articles?filters[is_editorial_pick][$eq]=true&status=published",
                null,
            );
            const activeIds = (activePicks.json?.data ?? []).map((a) => a.documentId);
            t.check(
                "Sorotan redaksi maksimal 5 & pick #1 tercopot",
                activeIds.length <= 5 &&
                !activeIds.includes(pickIds[0]) &&
                activeIds.includes(pickIds[5]),
                `count: ${activeIds.length}`,
            );
        }
    } catch (e) {
        fatalError = e.message;
        t.check("Fatal error di article-publication", false, e.message);
    }

    return t.summary(startedAt, new Date(), fatalError);
}