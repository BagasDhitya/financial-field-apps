const UID = "api::article.article";
const PROFILE = "api::writer-profile.writer-profile";
const docs = () => strapi.documents(UID);

const ADMIN_PUBLICATION_FIELDS = ["categories", "primary_category"] as const;

type ReviewStatus =
  | "draft"
  | "pending_review"
  | "in_review"
  | "revision_required"
  | "approved"
  | "scheduled"
  | "published";

type ReviewAction =
  | "submitted"
  | "resubmitted"
  | "review_started"
  | "sent_back"
  | "approved"
  | "published";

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

// Ubah status hanya jika status sekarang termasuk `from` dan catat riwayatnya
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

  async updatePublicationProperties(ctx: any) {
    const data = pickAdminFields(ctx.request.body?.data);
    if (!Object.keys(data).length) {
      return ctx.badRequest("Tidak ada properti publikasi yang diubah");
    }

    const article: any = await docs().findOne({
      documentId: ctx.params.id,
      status: "draft",
    });
    if (!article) return ctx.notFound();

    const updated = await docs().update({
      documentId: ctx.params.id,
      status: "draft",
      data: data as any,
      populate: {
        author: true,
        reviewer: true,
        categories: true,
        primary_category: true,
      },
    });

    if (article.review_status === "published") {
      await docs().publish({ documentId: ctx.params.id });
    }

    return { data: updated };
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

  async publish(ctx: any) {
    const article: any = await docs().findOne({
      documentId: ctx.params.id,
      status: "draft",
    });
    if (!article) return ctx.notFound();
    if (article.review_status !== "approved") {
      return ctx.badRequest("Artikel belum approved");
    }

    const prevHistory = Array.isArray(article.review_history)
      ? article.review_history
      : [];
    const publishEntry = buildHistoryEntry(ctx, null, {
      action: "published",
      from_status: article.review_status,
      to_status: "published",
      comment: null,
    });

    await docs().update({
      documentId: ctx.params.id,
      status: "draft",
      data: {
        review_status: "published",
        review_history: [...prevHistory, publishEntry],
      } as any,
    });
    await docs().publish({ documentId: ctx.params.id });
    return { data: { documentId: ctx.params.id, review_status: "published" } };
  },
};
