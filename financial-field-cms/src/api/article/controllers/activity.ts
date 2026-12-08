import {
  aggregateRecentActivities,
  buildArticleInsights,
  summarizeArticleStatuses,
} from "../services/article-insights";

function getNormalizedRole(user: Record<string, any> | undefined): string {
  if (!user) return "";
  if (typeof user.role === "string") {
    return user.role.toLowerCase();
  }
  return String(user.role?.name ?? user.role?.type ?? "").toLowerCase();
}

function parseLimit(raw: unknown, fallback = 20): number {
  const num = Number(raw ?? fallback);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.min(num, 100);
}

export default {
  async myActivities(ctx: any) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized("Autentikasi diperlukan");
    }

    if (getNormalizedRole(user) !== "writer") {
      return ctx.forbidden("Endpoint ini hanya untuk role writer");
    }

    const profiles = await strapi
      .documents("api::writer-profile.writer-profile")
      .findMany({
        filters: { user: { id: user.id } },
        limit: 1,
      });
    const profile = Array.isArray(profiles) ? profiles[0] : profiles;
    if (!profile?.documentId) {
      return ctx.forbidden("Profil writer tidak ditemukan");
    }

    const limit = parseLimit(ctx.query?.limit, 20);
    const includeInsights =
      String(ctx.query?.includeInsights ?? "false") === "true";

    const articles = await strapi.documents("api::article.article").findMany({
      filters: {
        author: { documentId: profile.documentId },
      },
      populate: { author: true, reviewer: true },
      limit: limit,
    });

    const list = Array.isArray(articles) ? articles : [];
    const payload: Record<string, any> = {
      data: {
        role: "writer",
        summary: summarizeArticleStatuses(list),
        activities: aggregateRecentActivities(list, limit),
        totalArticles: list.length,
      },
    };

    if (includeInsights) {
      payload.data.articleInsights = list.map((article) =>
        buildArticleInsights(article),
      );
    }

    ctx.body = payload;
  },

  async reviewActivities(ctx: any) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized("Autentikasi diperlukan");
    }

    if (getNormalizedRole(user) !== "cfp") {
      return ctx.forbidden("Endpoint ini hanya untuk role cfp");
    }

    const limit = parseLimit(ctx.query?.limit, 20);
    const articles = await strapi.documents("api::article.article").findMany({
      populate: { author: true, reviewer: true },
      limit: 200,
    });

    const list = Array.isArray(articles) ? articles : [];
    ctx.body = {
      data: {
        role: "cfp",
        summary: summarizeArticleStatuses(list),
        activities: aggregateRecentActivities(list, limit),
        totalArticles: list.length,
      },
    };
  },

  async publicationActivities(ctx: any) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized("Autentikasi diperlukan");
    }

    if (getNormalizedRole(user) !== "admin") {
      return ctx.forbidden("Endpoint ini hanya untuk role admin");
    }

    const limit = parseLimit(ctx.query?.limit, 20);
    const articles = await strapi.documents("api::article.article").findMany({
      populate: { author: true, reviewer: true },
      limit: 200,
    });

    const list = Array.isArray(articles) ? articles : [];
    ctx.body = {
      data: {
        role: "admin",
        summary: summarizeArticleStatuses(list),
        activities: aggregateRecentActivities(list, limit),
        totalArticles: list.length,
      },
    };
  },
};
