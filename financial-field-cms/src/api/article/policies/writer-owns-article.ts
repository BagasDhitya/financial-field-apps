export default async (ctx: any, _cfg: any, { strapi }: any) => {
  const user = ctx.state.user;
  if (!user) return false;

  const role = user.role?.type;
  if (["cfp", "admin"].includes(role)) return true;
  if (role !== "writer") return false;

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

  return ["draft", "rejected"].includes(article.review_status);
};
