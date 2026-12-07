import type { Core } from "@strapi/strapi";

const STAFF = ["writer", "cfp"];
const PROFILE = "api::writer-profile.writer-profile";

export async function ensureWriterProfile(strapi: Core.Strapi, userId: number) {
  const user = await strapi.db
    .query("plugin::users-permissions.user")
    .findOne({ where: { id: userId }, populate: { role: true } });
  if (!user || !STAFF.includes(user.role?.type)) return null;

  const existing = await strapi
    .documents(PROFILE)
    .findFirst({ filters: { user: { id: userId } } });
  if (existing) return existing; // idempotent

  const slug =
    String(user.username)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") + `-${user.id}`;

  return strapi.documents(PROFILE).create({
    data: { full_name: user.username, slug, user: user.documentId },
  });
}
