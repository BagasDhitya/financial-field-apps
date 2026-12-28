import { createRunner } from "../runner.mjs";

export async function runArticleWorkflow({ client, state }) {
    const startedAt = new Date();
    const t = createRunner("Article Workflow");
    let fatalError = null;

    const id = state.mainArticle?.id;
    const slug = state.mainArticle?.slug;
    const noTitleId = state.noTitleId;

    try {
        if (!id) throw new Error("mainArticle belum tersedia dari article-crud-rbac");

        t.setSection("Artikel: Submit");
        if (noTitleId) {
            const rNoTitle = await client.call(
                "POST",
                `/api/articles/${noTitleId}/submit`,
                "A",
            );
            t.expectStatus(
                "Submit artikel dengan judul kosong ditolak (400)",
                rNoTitle,
                400,
            );
        }

        let r = await client.call("POST", `/api/articles/${id}/submit`, "A");
        t.expectStatus("A submit artikel sendiri (200)", r, 200);
        t.check("Status jadi pending_review", r.json?.data?.review_status === "pending_review");

        r = await client.call("POST", `/api/articles/${id}/submit`, "A");
        t.expectStatus("A submit ulang saat pending_review (403)", r, 403);
        r = await client.call("PUT", `/api/articles/${id}`, "A", {
            data: { title: "Edit saat pending" },
        });
        t.expectStatus("A edit saat pending_review (403)", r, 403);
        r = await client.call("DELETE", `/api/articles/${id}`, "A");
        t.expectStatus("A hapus artikel non-draft (403)", r, 403);

        t.setSection("Artikel: Writer Dilarang Aksi Staff");
        for (const action of ["start-review", "approve", "send-back", "publish"]) {
            r = await client.call("POST", `/api/articles/${id}/${action}`, "A", {
                feedback: "x",
            });
            t.expectStatus(`A ${action} (403)`, r, 403);
        }

        t.setSection("Artikel: CFP Review & Send Back");
        r = await client.call("POST", `/api/articles/${id}/approve`, "CFP");
        t.expectStatus("Approve sebelum start-review (400)", r, 400);
        r = await client.call("POST", `/api/articles/${id}/start-review`, "CFP");
        t.expectStatus("CFP start-review (200)", r, 200);
        t.check("Status jadi in_review", r.json?.data?.review_status === "in_review");
        t.check("reviewer terisi saat start-review", Boolean(r.json?.data?.reviewer));

        r = await client.call("POST", `/api/articles/${id}/send-back`, "CFP", {});
        t.expectStatus("Send-back tanpa feedback (400)", r, 400);
        r = await client.call("POST", `/api/articles/${id}/send-back`, "CFP", {
            feedback: "Revisi lead text",
        });
        t.expectStatus("CFP send-back (200)", r, 200);
        t.check(
            "review_notes terisi",
            r.json?.data?.review_notes === "Revisi lead text",
            `Actual review_notes: ${r.json?.data?.review_notes}`,
        );

        t.setSection("Artikel: Revisi, Approve & Publish");
        r = await client.call("PUT", `/api/articles/${id}`, "A", {
            data: { lead_text: "Lead sudah direvisi" },
        });
        t.expectStatus("A edit artikel revision_required (200)", r, 200);

        r = await client.call("POST", `/api/articles/${id}/submit`, "A");
        t.expectStatus("A resubmit (200)", r, 200);
        r = await client.call("POST", `/api/articles/${id}/start-review`, "CFP");
        t.expectStatus("CFP start-review lagi (200)", r, 200);
        r = await client.call("POST", `/api/articles/${id}/approve`, "CFP", {
            notes: "OK terbit",
        });
        t.expectStatus("CFP approve (200)", r, 200);

        r = await client.call("POST", `/api/articles/${id}/publish`, "ADMIN");
        t.expectStatus("Admin publish (200)", r, 200);
        t.check("Status published", r.json?.data?.review_status === "published");

        r = await client.call("GET", `/api/articles?filters[slug][$eq]=${slug}`, null);
        t.check("Artikel muncul di API publik", r.json?.data?.length === 1);
        const pubItem = r.json?.data?.[0];
        t.check(
            "review_history & review_notes tidak bocor di publik",
            Boolean(pubItem) &&
                pubItem.review_history === undefined &&
                pubItem.review_notes === undefined,
        );

        t.setSection("Artikel: Riwayat Review & Proteksi Pasca-Terbit");
        const myRes = await client.call("GET", "/api/my-articles", "A");
        const target = myRes.json?.data?.find((a) => a.documentId === id);
        const history = Array.isArray(target?.review_history) ? target.review_history : [];
        const actions = history.map((h) => h.action);

        t.check(
            "Panjang review_history >= 7",
            history.length >= 7,
            `length: ${history.length}`,
        );
        t.check(
            "Urutan aksi review_history sesuai",
            JSON.stringify(actions.slice(0, 7)) ===
            JSON.stringify([
                "submitted",
                "review_started",
                "sent_back",
                "resubmitted",
                "review_started",
                "approved",
                "published",
            ]),
            actions.join(" -> "),
        );

        const sentBackEntry = history.find((h) => h.action === "sent_back");
        t.check(
            "Metadata sent_back lengkap (comment, actor_role, occurred_at)",
            Boolean(
                sentBackEntry &&
                    typeof sentBackEntry.comment === "string" &&
                    sentBackEntry.comment.trim().length > 0 &&
                    typeof sentBackEntry.actor_role === "string" &&
                    sentBackEntry.actor_role.trim().length > 0 &&
                    Boolean(sentBackEntry.occurred_at),
            ),
            JSON.stringify(sentBackEntry ?? null),
        );

        const approvedEntry = history.find((h) => h.action === "approved");
        t.check(
            "Metadata approved memuat comment",
            Boolean(
                approvedEntry &&
                    typeof approvedEntry.comment === "string" &&
                    approvedEntry.comment.trim().length > 0,
            ),
            JSON.stringify(approvedEntry ?? null),
        );

        r = await client.call("PUT", `/api/articles/${id}`, "A", {
            data: { title: "Edit setelah terbit" },
        });
        t.expectStatus("A edit artikel terbit (403)", r, 403);
        r = await client.call("PUT", `/api/articles/${id}?status=published`, "A", {
            data: { title: "Tembak published" },
        });
        t.expectStatus("A edit versi published langsung (403)", r, 403);
        r = await client.call("DELETE", `/api/articles/${id}`, "A");
        t.expectStatus("A hapus artikel terbit (403)", r, 403);
    } catch (e) {
        fatalError = e.message;
        t.check("Fatal error di article-workflow", false, e.message);
    }

    return t.summary(startedAt, new Date(), fatalError);
}
