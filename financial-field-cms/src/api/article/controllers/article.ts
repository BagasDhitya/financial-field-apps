/**
 * article controller
 */

import { factories } from "@strapi/strapi";

export default factories.createCoreController(
  "api::article.article",
  ({ strapi }) => ({
    async create(ctx) {
      const profile = await strapi
        .documents("api::writer-profile.writer-profile")
        .findFirst({ filters: { user: { id: ctx.state.user.id } } });
      if (!profile) return ctx.forbidden("Writer profile not found");

      const {
        title,
        slug,
        lead_text,
        content,
        featured_image,
        article_type,
        categories,
        tags,
      } = ctx.request.body.data ?? {};

      const data = await strapi.documents("api::article.article").create({
        data: {
          title,
          slug,
          lead_text,
          content,
          featured_image,
          article_type,
          categories,
          tags,
          author: profile.documentId,
          review_status: "draft",
        },
      });
      return { data };
    },
  }),
);
