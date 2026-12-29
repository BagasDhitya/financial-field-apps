import { createRunner } from "../runner.mjs";

export async function runArticleCrudRbac({ client, state }) {
    const startedAt = new Date();
    const t = createRunner("Article CRUD & RBAC");
    let fatalError = null;

    const stamp = Date.now();
    const slug = `e2e-tips-menabung-${stamp}`;
    const articleData = {
        title: "E2E Tips Menabung Uang",
        slug,
        lead_text: "Artikel tes otomatis",
        article_type: "standard",
    };

    try {
        t.setSection("Artikel: Create");
        let r = await client.call("POST", "/api/articles", "A", {
            data: {
                ...articleData,
                slug: `${slug}-spoof`,
                author: "dummy-id",
                review_status: "approved",
            },
        });
        t.expectStatus("Spoofing author/status diabaikan (200)", r, 200);
        const spoofId = r.json?.data?.documentId;
        if (spoofId) state.createdDrafts.push(spoofId);
        t.check(
            "review_status spoof tetap draft",
            r.json?.data?.review_status === "draft",
            `Actual review_status: ${r.json?.data?.review_status}`,
        );

        r = await client.call("POST", "/api/articles", "A", {
            data: {
                title: "   ",
                slug: `${slug}-notitle`,
                lead_text: "Draf tanpa judul",
                article_type: "standard",
            },
        });
        const noTitleId = r.json?.data?.documentId;
        if (noTitleId) state.createdDrafts.push(noTitleId);
        t.check(
            "Create draf dengan judul kosong/spasi diizinkan (200)",
            r.status === 200 && Boolean(noTitleId),
            `status ${r.status}`,
        );

        r = await client.call("POST", "/api/articles", "A", { data: articleData });
        t.expectStatus("Writer A create artikel (200)", r, 200);
        const id = r.json?.data?.documentId;
        if (!id) throw new Error("Artikel utama gagal dibuat");

        state.mainArticle = { id, slug };
        state.noTitleId = noTitleId;

        r = await client.call("POST", "/api/articles", "CFP", {
            data: { ...articleData, slug: `${slug}-cfp` },
        });
        t.expectStatus("CFP membuat artikel (403)", r, 403);

        r = await client.call("POST", "/api/articles", "ADMIN", {
            data: { ...articleData, slug: `${slug}-adm` },
        });
        t.expectStatus("Admin membuat artikel (403)", r, 403);

        t.setSection("Artikel: My articles");
        r = await client.call("GET", "/api/my-articles", "A");
        t.check(
            "Artikel muncul di my-articles Writer A",
            Boolean(r.json?.data?.some((a) => a.documentId === id)),
        );
        t.check(
            "Artikel spoof tetap milik Writer A",
            Boolean(spoofId && r.json?.data?.some((a) => a.documentId === spoofId)),
        );
        r = await client.call("GET", "/api/my-articles", "B");
        t.check(
            "Artikel TIDAK muncul di my-articles Writer B",
            r.status === 200 && !r.json?.data?.some((a) => a.documentId === id),
        );
        r = await client.call("GET", "/api/my-articles", "CFP");
        t.expectStatus("CFP akses my-articles (403)", r, 403);

        t.setSection("Artikel: Proteksi Kepemilikan & Read-Only");
        r = await client.call("PUT", `/api/articles/${id}`, "B", {
            data: { title: "Dibajak B" },
        });
        t.expectStatus("B update artikel A (403)", r, 403);
        r = await client.call("POST", `/api/articles/${id}/submit`, "B");
        t.expectStatus("B submit artikel A (403)", r, 403);
        r = await client.call("DELETE", `/api/articles/${id}`, "B");
        t.expectStatus("B delete artikel A (403)", r, 403);

        r = await client.call("PUT", `/api/articles/${id}`, "CFP", {
            data: { title: "Diedit CFP" },
        });
        t.expectStatus("CFP edit konten draft (403)", r, 403);
        r = await client.call("PUT", `/api/articles/${id}`, "ADMIN", {
            data: { title: "Diedit Admin" },
        });
        t.expectStatus("Admin edit konten draft (403)", r, 403);

        r = await client.call("DELETE", `/api/articles/${id}`, "CFP");
        t.expectStatus("CFP hapus artikel draft (403)", r, 403);
        r = await client.call("DELETE", `/api/articles/${id}`, "ADMIN");
        t.expectStatus("Admin hapus artikel draft (403)", r, 403);

        t.setSection("Artikel: Edit oleh Writer");
        r = await client.call("PUT", `/api/articles/${id}`, "A", {
            data: {
                lead_text: "Lead diedit writer",
                review_status: "approved",
                author: "dummy-id",
            },
        });
        t.expectStatus("A edit artikel draft (200)", r, 200);
        t.check(
            "review_status tidak bisa diubah lewat PUT",
            r.json?.data?.review_status === "draft",
        );

        await client.call("PUT", `/api/articles/${id}?status=published`, "A", {
            data: { lead_text: "Coba terbitkan lewat PUT" },
        });
        r = await client.call("GET", `/api/articles?filters[slug][$eq]=${slug}`, null);
        t.check(
            "Artikel draft tidak terbit lewat PUT ?status=published",
            r.status === 200 && r.json?.data?.length === 0,
        );
    } catch (e) {
        fatalError = e.message;
        t.check("Fatal error di article-crud-rbac", false, e.message);
    }

    return t.summary(startedAt, new Date(), fatalError);
}
