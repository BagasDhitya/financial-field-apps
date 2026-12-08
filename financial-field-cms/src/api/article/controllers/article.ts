/**
 * article controller
 */

import { factories } from "@strapi/strapi";

const UID = "api::article.article";

// Writer hanya mengirim field konten. Properti publikasi milik Admin.
const CONTENT_FIELDS = [
  "title",
  "slug",
  "lead_text",
  "source_reference",
  "content",
  "featured_image",
  "article_type",
  "categories",
  "primary_category",
] as const;

type ContentField = (typeof CONTENT_FIELDS)[number];

const pick = (body: unknown): Partial<Record<ContentField, unknown>> => {
  if (!body || typeof body !== "object") return {};
  const record = body as Record<string, unknown>;
  return Object.fromEntries(
    CONTENT_FIELDS.filter((k) => k in record).map((k) => [k, record[k]]),
  ) as Partial<Record<ContentField, unknown>>;
};

export default factories.createCoreController(UID, ({ strapi }) => ({
  async create(ctx: any) {
    const profile = await strapi
      .documents("api::writer-profile.writer-profile")
      .findFirst({ filters: { user: { id: ctx.state.user.id } } });
    if (!profile) return ctx.forbidden("Writer profile not found");

    const picked = pick(ctx.request.body?.data);

    const data = await strapi.documents(UID).create({
      data: {
        ...picked,
        author: profile.documentId,
        review_status: "draft",
      } as any,
      populate: {
        author: true,
        categories: true,
        primary_category: true,
      },
    });
    return { data };
  },

  async update(ctx: any) {
    const data = pick(ctx.request.body?.data);
    if (!Object.keys(data).length) {
      return ctx.badRequest("Tidak ada field konten yang diubah");
    }
    const result = await strapi.documents(UID).update({
      documentId: ctx.params.id,
      data: data as any,
      populate: {
        author: true,
        categories: true,
        primary_category: true,
      },
    });
    return { data: result };
  },
}));
