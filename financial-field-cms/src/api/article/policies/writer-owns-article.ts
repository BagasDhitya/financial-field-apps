export default async (ctx: any, cfg: any, { strapi }: any) => {
  const user = ctx.state.user;
  if (user?.role?.type !== "writer") return false;

  const profile = await strapi
    .documents("api::writer-profile.writer-profile")
    .findFirst({ filters: { user: { id: user.id } } });
  if (!profile) return false;

  const article = await strapi.documents("api::article.article").findOne({
    documentId: ctx.params.id,
    status: "draft",
    populate: { author: true },
  });
  if (!article || article.author?.documentId !== profile.documentId)
    return false;

  return (cfg?.statuses ?? []).includes(article.review_status);
};
