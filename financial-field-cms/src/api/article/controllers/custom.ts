const UID = "api::article.article";
const PROFILE = "api::writer-profile.writer-profile";
const docs = () => strapi.documents(UID);

type ReviewStatus =
  | "draft"
  | "pending_review"
  | "in_review"
  | "revision_required"
  | "approved"
  | "scheduled"
  | "published";

const actorProfile = (ctx: any) =>
  strapi.documents(PROFILE).findFirst({
    filters: { user: { id: ctx.state.user.id } },
  });

async function transition(
  ctx: any,
  from: ReviewStatus[],
  to: ReviewStatus,
  extra: Record<string, any> = {},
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
  const data = await docs().update({
    documentId: ctx.params.id,
    data: { review_status: to, ...extra } as any,
    populate: { author: true, reviewer: true },
  });
  return { data };
}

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

  // Submit dan resubmit
  submit(ctx: any) {
    return transition(ctx, ["draft", "revision_required"], "pending_review");
  },

  async startReview(ctx: any) {
    const profile = await actorProfile(ctx);
    if (!profile) return ctx.badRequest("Reviewer belum punya writer profile");
    return transition(ctx, ["pending_review"], "in_review", {
      reviewer: profile.documentId,
    });
  },

  async approve(ctx: any) {
    const profile = await actorProfile(ctx);
    if (!profile) return ctx.badRequest("Reviewer belum punya writer profile");
    const notes = String(ctx.request.body?.notes ?? "").trim();
    return transition(ctx, ["in_review"], "approved", {
      reviewer: profile.documentId,
      ...(notes ? { review_notes: notes } : {}),
    });
  },

  async sendBack(ctx: any) {
    const feedback = String(ctx.request.body?.feedback ?? "").trim();
    if (!feedback) return ctx.badRequest("feedback wajib diisi");
    const profile = await actorProfile(ctx);
    if (!profile) return ctx.badRequest("Reviewer belum punya writer profile");
    return transition(ctx, ["in_review"], "revision_required", {
      reviewer: profile.documentId,
      review_notes: feedback,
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
    await docs().update({
      documentId: ctx.params.id,
      data: { review_status: "published" } as any,
    });
    await docs().publish({ documentId: ctx.params.id });
    return { data: { documentId: ctx.params.id, review_status: "published" } };
  },
};
