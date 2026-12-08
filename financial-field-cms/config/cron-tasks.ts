export default {
  publishScheduledArticles: {
    task: async ({ strapi }: { strapi: any }) => {
      const nowIso = new Date().toISOString();
      const dueArticles: any[] = await strapi
        .documents("api::article.article")
        .findMany({
          filters: {
            review_status: { $eq: "scheduled" },
            scheduled_at: { $lte: nowIso },
          },
          status: "draft",
          limit: 50,
        });

      for (const item of dueArticles ?? []) {
        const prevHistory = Array.isArray(item.review_history)
          ? item.review_history
          : [];
        const entry = {
          action: "published",
          from_status: "scheduled",
          to_status: "published",
          decision: null,
          comment: "Published automatically by scheduler",
          actor_role: "system",
          actor_name: "Scheduler",
          actor_profile_id: null,
          occurred_at: nowIso,
        };

        await strapi.documents("api::article.article").update({
          documentId: item.documentId,
          status: "draft",
          data: {
            review_status: "published",
            post_date: item.post_date ?? nowIso,
            review_history: [...prevHistory, entry],
          } as any,
        });
        await strapi.documents("api::article.article").publish({
          documentId: item.documentId,
        });
      }
    },
    options: {
      rule: "* * * * *", // cek setiap menit
    },
  },
};
