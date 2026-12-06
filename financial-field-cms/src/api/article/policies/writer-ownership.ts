const STAFF = ["cfp", "admin"];

export default async (ctx: any, _cfg: any, { strapi }: any) => {
  const user = ctx.state.user;
  if (!user) return false;

  const role = user.role?.type;
  if (STAFF.includes(role)) return true;
  if (role !== "writer") return false;

  const profile = await strapi
    .documents("api::writer-profile.writer-profile")
    .findFirst({ filters: { user: { id: user.id } } });
  if (!profile) return false;

  const method = ctx.request.method;

  // CREATE: author diisi server, status dipaksa draft
  if (method === "POST") {
    const data = (ctx.request.body.data ??= {});
    data.author = profile.documentId;
    data.review_status = "draft";
    delete data.reviewer;
    delete data.review_notes;
    return true;
  }

  // UPDATE / DELETE: harus milik sendiri
  const article = await strapi.documents("api::article.article").findOne({
    documentId: ctx.params.id,
    populate: { author: true },
  });
  if (!article || article.author?.documentId !== profile.documentId)
    return false;

  // writer hanya boleh edit saat draft/rejected
  if (!["draft", "rejected"].includes(article.review_status)) return false;

  if (method === "PUT") {
    const data = ctx.request.body.data ?? {};
    delete data.author;
    delete data.reviewer;
    delete data.review_status;
    delete data.review_notes;
  }
  return true;
};
