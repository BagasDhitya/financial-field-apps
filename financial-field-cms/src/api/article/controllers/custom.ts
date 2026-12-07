import { factories } from "@strapi/strapi";

const docs = () => strapi.documents("api::article.article");
const isStaff = (ctx: any) =>
  ["cfp", "admin"].includes(ctx.state.user?.role?.type);

export default {
  async myArticles(ctx: any) {
    const profile = await strapi
      .documents("api::writer-profile.writer-profile")
      .findFirst({ filters: { user: { id: ctx.state.user.id } } });
    if (!profile) return ctx.forbidden();

    // status draft ikut dikembalikan; published ada di baris terpisah
    const data = await docs().findMany({
      filters: { author: { documentId: profile.documentId } },
      status: "draft",
      sort: "updatedAt:desc",
    });
    return { data };
  },

  async submit(ctx: any) {
    const data = await docs().update({
      documentId: ctx.params.id,
      data: { review_status: "in_review" },
    });
    return { data };
  },

  async review(ctx: any) {
    if (!isStaff(ctx)) return ctx.forbidden();
    const { decision, notes } = ctx.request.body;
    if (!["approved", "rejected"].includes(decision)) return ctx.badRequest();

    const reviewer = await strapi
      .documents("api::writer-profile.writer-profile")
      .findFirst({ filters: { user: { id: ctx.state.user.id } } });
    if (!reviewer) return ctx.badRequest("Reviewer has no writer profile");

    const data = await docs().update({
      documentId: ctx.params.id,
      data: {
        review_status: decision,
        review_notes: notes,
        reviewer: reviewer.documentId,
      },
      populate: { author: true, reviewer: true },
    });
    return { data };
  },

  async publish(ctx: any) {
    if (!isStaff(ctx)) return ctx.forbidden();
    const article = await docs().findOne({ documentId: ctx.params.id });
    if (article?.review_status !== "approved") {
      return ctx.badRequest("Artikel belum approved");
    }
    await docs().publish({ documentId: ctx.params.id });
    return { data: { documentId: ctx.params.id, published: true } };
  },
};
