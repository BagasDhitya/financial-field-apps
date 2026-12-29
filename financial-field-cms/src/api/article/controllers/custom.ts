const UID = "api::article.article";
const PROFILE = "api::writer-profile.writer-profile";
const docs = () => strapi.documents(UID);

const MAX_EDITORIAL_PICKS = 5;

const HIGHLIGHT_FIELDS = [
  "is_editorial_pick",
  "is_main_banner",
  "banner_title",
  "banner_lead_text",
  "banner_image",
] as const;

const ADMIN_PUBLICATION_FIELDS = [
  "slug",
  "categories",
  "primary_category",
  "seo_title",
  "meta_description",
  "page_type",
  "post_date",
  "revision_date",
  "latest_check_date",
  "scheduled_at",
  "related_articles",
  ...HIGHLIGHT_FIELDS,
] as const;

type ReviewStatus =
  | "draft"
  | "pending_review"
  | "in_review"
  | "revision_required"
  | "approved"
  | "scheduled"
  | "published"
  | "archived";

type ReviewAction =
  | "submitted"
  | "resubmitted"
  | "review_started"
  | "sent_back"
  | "approved"
  | "scheduled"
  | "published"
  | "archived";

type AdminPublicationField = (typeof ADMIN_PUBLICATION_FIELDS)[number];

interface ReviewHistoryEntry {
  action: ReviewAction;
  from_status: ReviewStatus;
  to_status: ReviewStatus;
  decision: "approved" | "revision_required" | null;
  comment: string | null;
  actor_role: string | null;
  actor_name: string | null;
  actor_profile_id: string | null;
  occurred_at: string;
}

const actorProfile = (ctx: any) =>
  strapi.documents(PROFILE).findFirst({
    filters: { user: { id: ctx.state.user.id } },
  });

function buildHistoryEntry(
  ctx: any,
  profile: any,
  entry: {
    action: ReviewAction;
    from_status: ReviewStatus;
    to_status: ReviewStatus;
    decision?: "approved" | "revision_required" | null;
    comment?: string | null;
  },
): ReviewHistoryEntry {
  const user = ctx.state?.user;
  return {
    action: entry.action,
    from_status: entry.from_status,
    to_status: entry.to_status,
    decision: entry.decision ?? null,
    comment: entry.comment ? String(entry.comment).trim() : null,
    actor_role: user?.role?.type ?? null,
    actor_name:
      profile?.full_name || user?.username || user?.email || "Unknown",
    actor_profile_id: profile?.documentId ?? null,
    occurred_at: new Date().toISOString(),
  };
}

function extractRelationIds(raw: unknown): string[] {
  if (!raw) return [];
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "object" && Array.isArray((raw as any).connect)
      ? (raw as any).connect
      : [];

  return list
    .map((item: any) =>
      typeof item === "string"
        ? item.trim()
        : String(item?.documentId ?? item?.id ?? "").trim(),
    )
    .filter(Boolean);
}

async function validateRelatedArticles(
  rawRelated: unknown,
  currentDocId: string,
): Promise<{ ok: true; ids: string[] } | { ok: false; message: string }> {
  const ids = Array.from(new Set(extractRelationIds(rawRelated)));

  if (ids.length > 7) {
    return {
      ok: false,
      message: "Related articles maksimal 7 artikel",
    };
  }

  for (const relId of ids) {
    if (relId === currentDocId) {
      return {
        ok: false,
        message:
          "Artikel tidak boleh mereferensikan dirinya sendiri sebagai related article",
      };
    }

    const candidate: any = await docs().findOne({
      documentId: relId,
      status: "published",
    });

    const isPublished =
      Boolean(candidate) &&
      (candidate.review_status === "published" ||
        candidate.review_status == null);

    if (!isPublished) {
      return {
        ok: false,
        message: `Related article "${relId}" harus berstatus published`,
      };
    }
  }

  return { ok: true, ids };
}

async function isSlugTakenGlobally(
  slugValue: unknown,
  excludeDocumentId: string,
): Promise<boolean> {
  const normalizedSlug = String(slugValue ?? "").trim();
  if (!normalizedSlug) return false;

  const existing: any[] = await docs().findMany({
    filters: {
      slug: { $eq: normalizedSlug },
      documentId: { $ne: excludeDocumentId },
    },
    limit: 1,
  });

  return Array.isArray(existing) && existing.length > 0;
}

async function unsetOtherMainBanners(excludeDocumentId: string): Promise<void> {
  const activeBanners: any[] = await docs().findMany({
    filters: {
      is_main_banner: { $eq: true },
      documentId: { $ne: excludeDocumentId },
    },
    status: "draft",
  });

  for (const banner of activeBanners) {
    await docs().update({
      documentId: banner.documentId,
      status: "draft",
      data: { is_main_banner: false } as any,
    });
    if (banner.review_status === "published") {
      await docs().publish({ documentId: banner.documentId });
    }
  }
}

async function enforceEditorialPickLimit(
  currentDocumentId: string,
): Promise<void> {
  const activePicks: any[] = await docs().findMany({
    filters: {
      is_editorial_pick: { $eq: true },
      documentId: { $ne: currentDocumentId },
    },
    status: "draft",
    sort: [
      { updatedAt: "asc" },
      { publishedAt: "asc" },
      { documentId: "asc" },
    ] as any,
  });

  const overflowCount = activePicks.length - (MAX_EDITORIAL_PICKS - 1);
  if (overflowCount <= 0) return;

  const picksToRemove = activePicks.slice(0, overflowCount);
  for (const item of picksToRemove) {
    await docs().update({
      documentId: item.documentId,
      status: "draft",
      data: { is_editorial_pick: false } as any,
    });
    if (item.review_status === "published") {
      await docs().publish({ documentId: item.documentId });
    }
  }
}
async function transition(
  ctx: any,
  from: ReviewStatus[],
  to: ReviewStatus,
  options: {
    action: ReviewAction;
    decision?: "approved" | "revision_required" | null;
    comment?: string | null;
    profile?: any;
    extra?: Record<string, any>;
  },
) {
  const article: any = await docs().findOne({
    documentId: ctx.params.id,
    status: "draft",
  });
  if (!article) return ctx.notFound();
  if (!from.includes(article.review_status)) {
    return ctx.badRequest(
      `Status artikel harus ${from.join(" / ")}, sekarang ${article.review_status}`,
    );
  }
  if (to === "pending_review" && !String(article.title ?? "").trim()) {
    return ctx.badRequest("Judul artikel wajib diisi sebelum submit");
  }

  const prevHistory = Array.isArray(article.review_history)
    ? article.review_history
    : [];
  const nextEntry = buildHistoryEntry(ctx, options.profile, {
    action: options.action,
    from_status: article.review_status,
    to_status: to,
    decision: options.decision ?? null,
    comment: options.comment ?? null,
  });

  const data = await docs().update({
    documentId: ctx.params.id,
    data: {
      review_status: to,
      review_history: [...prevHistory, nextEntry],
      ...(options.extra ?? {}),
    } as any,
    populate: { author: true, reviewer: true },
  });
  return { data };
}

const pickAdminFields = (
  body: unknown,
): Partial<Record<AdminPublicationField, unknown>> => {
  if (!body || typeof body !== "object") return {};
  const record = body as Record<string, unknown>;
  return Object.fromEntries(
    ADMIN_PUBLICATION_FIELDS.filter((k) => k in record).map((k) => [
      k,
      record[k],
    ]),
  ) as Partial<Record<AdminPublicationField, unknown>>;
};

export default {
  async myArticles(ctx: any) {
    const profile = await actorProfile(ctx);
    if (!profile) return ctx.forbidden();
    const data = await docs().findMany({
      filters: { author: { documentId: profile.documentId } },
      status: "draft",
      sort: "updatedAt:desc",
    });
    return { data };
  },

  async archivedArticles(ctx: any) {
    const articles: any[] = await docs().findMany({
      filters: {
        review_status: { $eq: "archived" },
      },
      status: "draft",
      sort: "updatedAt:desc",
      populate: {
        author: true,
        reviewer: true,
        categories: true,
        primary_category: true,
      },
      limit: 200,
    });

    const list = (Array.isArray(articles) ? articles : []).map((article) => {
      const history = Array.isArray(article.review_history)
        ? article.review_history
        : [];
      const lastArchiveEntry = [...history]
        .reverse()
        .find((entry) => entry?.action === "archived");

      return {
        ...article,
        archive_info: lastArchiveEntry
          ? {
              archived_from: lastArchiveEntry.from_status,
              archived_by: lastArchiveEntry.actor_name,
              archived_role: lastArchiveEntry.actor_role,
              archived_reason: lastArchiveEntry.comment,
              archived_at: lastArchiveEntry.occurred_at,
            }
          : null,
      };
    });

    return {
      data: list,
      meta: {
        total: list.length,
      },
    };
  },

  async articleHistory(ctx: any) {
    const article: any = await docs().findOne({
      documentId: ctx.params.id,
      status: "draft",
      populate: {
        author: true,
        reviewer: true,
        categories: true,
        primary_category: true,
      },
    });
    if (!article) return ctx.notFound();

    return {
      data: {
        documentId: article.documentId,
        title: article.title,
        slug: article.slug,
        review_status: article.review_status,
        review_notes: article.review_notes ?? null,
        review_history: Array.isArray(article.review_history)
          ? article.review_history
          : [],
      },
    };
  },

  async updatePublicationProperties(ctx: any) {
    const rawData = pickAdminFields(ctx.request.body?.data);
    if (!Object.keys(rawData).length) {
      return ctx.badRequest("Tidak ada properti publikasi yang diubah");
    }

    const article: any = await docs().findOne({
      documentId: ctx.params.id,
      status: "draft",
    });
    if (!article) return ctx.notFound();
    if (article.review_status === "archived") {
      return ctx.badRequest(
        "Artikel yang sudah diarsipkan tidak dapat diubah properti publikasinya",
      );
    }

    const touchesHighlightFields = HIGHLIGHT_FIELDS.some(
      (field) => field in rawData,
    );
    if (touchesHighlightFields && article.review_status !== "published") {
      return ctx.badRequest(
        "Hanya artikel yang berstatus Published yang bisa dijadikan main banner atau sorotan redaksi",
      );
    }

    const updatePayload: Record<string, any> = { ...rawData };

    if ("slug" in rawData) {
      const nextSlug = String(rawData.slug ?? "").trim();
      if (!nextSlug) {
        return ctx.badRequest("Slug tidak boleh kosong");
      }
      const taken = await isSlugTakenGlobally(nextSlug, ctx.params.id);
      if (taken) {
        return ctx.badRequest("Slug sudah digunakan secara global");
      }
      updatePayload.slug = nextSlug;
    }

    if ("related_articles" in rawData) {
      const relCheck = await validateRelatedArticles(
        rawData.related_articles,
        ctx.params.id,
      );
      if (!relCheck.ok) {
        return ctx.badRequest(relCheck.message);
      }
      updatePayload.related_articles = relCheck.ids;
    }

    if (rawData.is_main_banner === true) {
      await unsetOtherMainBanners(ctx.params.id);
    }

    if (rawData.is_editorial_pick === true) {
      await enforceEditorialPickLimit(ctx.params.id);
    }

    const updated = await docs().update({
      documentId: ctx.params.id,
      status: "draft",
      data: updatePayload as any,
      populate: {
        author: true,
        reviewer: true,
        categories: true,
        primary_category: true,
        related_articles: true,
        banner_image: true,
      },
    });

    if (article.review_status === "published") {
      await docs().publish({ documentId: ctx.params.id });
    }

    return { data: updated };
  },

  async schedule(ctx: any) {
    const scheduledAtRaw =
      ctx.request.body?.scheduled_at ?? ctx.request.body?.data?.scheduled_at;
    const scheduledDate = scheduledAtRaw
      ? new Date(String(scheduledAtRaw))
      : null;

    if (!scheduledDate || Number.isNaN(scheduledDate.getTime())) {
      return ctx.badRequest(
        "scheduled_at wajib diisi dengan tanggal & waktu valid",
      );
    }
    if (scheduledDate.getTime() <= Date.now()) {
      return ctx.badRequest("scheduled_at harus di masa depan");
    }

    const profile = await actorProfile(ctx);
    return transition(ctx, ["approved", "scheduled"], "scheduled", {
      action: "scheduled",
      profile,
      extra: {
        scheduled_at: scheduledDate.toISOString(),
      },
    });
  },

  async archive(ctx: any) {
    const article: any = await docs().findOne({
      documentId: ctx.params.id,
      status: "draft",
    });
    if (!article) return ctx.notFound();
    if (!["approved", "scheduled"].includes(article.review_status)) {
      return ctx.badRequest(
        `Hanya artikel berstatus approved atau scheduled yang dapat diarsipkan, sekarang ${article.review_status}`,
      );
    }

    const reason = String(ctx.request.body?.reason ?? "").trim() || null;
    const profile = await actorProfile(ctx);
    const result = await transition(
      ctx,
      ["approved", "scheduled"],
      "archived",
      {
        action: "archived",
        comment: reason,
        profile,
        extra: {
          scheduled_at: null,
        },
      },
    );

    try {
      await docs().unpublish({ documentId: ctx.params.id });
    } catch {
      // Abaikan jika dokumen belum pernah dipublikasikan ke status published
    }

    return result;
  },

  // Submit dan resubmit
  async submit(ctx: any) {
    const article: any = await docs().findOne({
      documentId: ctx.params.id,
      status: "draft",
    });
    if (!article) return ctx.notFound();
    const isResubmit = article.review_status === "revision_required";
    const profile = await actorProfile(ctx);
    return transition(ctx, ["draft", "revision_required"], "pending_review", {
      action: isResubmit ? "resubmitted" : "submitted",
      profile,
    });
  },

  async startReview(ctx: any) {
    const profile = await actorProfile(ctx);
    if (!profile) return ctx.badRequest("Reviewer belum punya writer profile");
    return transition(ctx, ["pending_review"], "in_review", {
      action: "review_started",
      profile,
      extra: { reviewer: profile.documentId },
    });
  },

  async approve(ctx: any) {
    const profile = await actorProfile(ctx);
    if (!profile) return ctx.badRequest("Reviewer belum punya writer profile");
    const notes = String(ctx.request.body?.notes ?? "").trim();
    return transition(ctx, ["in_review"], "approved", {
      action: "approved",
      decision: "approved",
      comment: notes || null,
      profile,
      extra: {
        reviewer: profile.documentId,
        ...(notes ? { review_notes: notes } : {}),
      },
    });
  },

  async sendBack(ctx: any) {
    const feedback = String(ctx.request.body?.feedback ?? "").trim();
    if (!feedback) return ctx.badRequest("feedback wajib diisi");
    const profile = await actorProfile(ctx);
    if (!profile) return ctx.badRequest("Reviewer belum punya writer profile");
    return transition(ctx, ["in_review"], "revision_required", {
      action: "sent_back",
      decision: "revision_required",
      comment: feedback,
      profile,
      extra: {
        reviewer: profile.documentId,
        review_notes: feedback,
      },
    });
  },

  // Mendukung publikasi dari status approved maupun impromptu dari scheduled; menolak archived
  async publish(ctx: any) {
    const article: any = await docs().findOne({
      documentId: ctx.params.id,
      status: "draft",
    });
    if (!article) return ctx.notFound();
    if (!["approved", "scheduled"].includes(article.review_status)) {
      return ctx.badRequest(
        "Artikel harus berstatus approved atau scheduled untuk dipublikasikan",
      );
    }

    const profile = await actorProfile(ctx);
    const prevHistory = Array.isArray(article.review_history)
      ? article.review_history
      : [];
    const publishEntry = buildHistoryEntry(ctx, profile, {
      action: "published",
      from_status: article.review_status,
      to_status: "published",
      comment:
        article.review_status === "scheduled" ? "Impromptu publication" : null,
    });

    const nowIso = new Date().toISOString();
    await docs().update({
      documentId: ctx.params.id,
      status: "draft",
      data: {
        review_status: "published",
        post_date: article.post_date ?? nowIso,
        review_history: [...prevHistory, publishEntry],
      } as any,
    });
    await docs().publish({ documentId: ctx.params.id });
    return {
      data: {
        documentId: ctx.params.id,
        review_status: "published",
        post_date: article.post_date ?? nowIso,
      },
    };
  },
};
