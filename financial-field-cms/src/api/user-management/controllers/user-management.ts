import { ensureWriterProfile } from "../../../utils/ensure-writer-profile";

const USER = "plugin::users-permissions.user";
const ROLE = "plugin::users-permissions.role";
const PROFILE = "api::writer-profile.writer-profile";
const ASSIGNABLE = ["writer", "cfp"]; // admin hanya dibuat manual

const present = (u: any) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  blocked: u.blocked,
  role: u.role?.type,
  writer_profile: u.writer_profile
    ? {
        documentId: u.writer_profile.documentId,
        full_name: u.writer_profile.full_name,
      }
    : null,
});

const load = (id: number) =>
  strapi.db
    .query(USER)
    .findOne({ where: { id }, populate: { role: true, writer_profile: true } });

const roleId = async (type: string) =>
  (await strapi.db.query(ROLE).findOne({ where: { type } }))?.id;

const makeUsername = async (email: string) => {
  const base =
    email
      .split("@")[0]
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "") || "user";
  let candidate = base;
  while (
    await strapi.db.query(USER).findOne({ where: { username: candidate } })
  ) {
    candidate = `${base}${Math.floor(1000 + Math.random() * 9000)}`;
  }
  return candidate;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default {
  async list() {
    const users = await strapi.db.query(USER).findMany({
      where: { role: { type: { $in: ASSIGNABLE } } },
      populate: { role: true, writer_profile: true },
      orderBy: { createdAt: "desc" },
    });
    return { data: users.map(present) };
  },

  async create(ctx: any) {
    const { email, password, full_name } = ctx.request.body ?? {};
    const role = ctx.request.body?.role ?? "writer";

    if (!email || !EMAIL_RE.test(String(email))) {
      return ctx.badRequest("email tidak valid");
    }
    if (!password || String(password).length < 8) {
      return ctx.badRequest("password wajib, minimal 8 karakter");
    }
    if (!ASSIGNABLE.includes(role)) {
      return ctx.badRequest(
        `role harus salah satu dari: ${ASSIGNABLE.join(", ")}`,
      );
    }

    const normalizedEmail = String(email).toLowerCase();
    const dup = await strapi.db
      .query(USER)
      .findOne({ where: { email: normalizedEmail } });
    if (dup) return ctx.badRequest("email sudah dipakai");

    const rid = await roleId(role);
    if (!rid) return ctx.badRequest("role belum dibuat di Users & Permissions");

    const created = await strapi
      .plugin("users-permissions")
      .service("user")
      .add({
        username: await makeUsername(normalizedEmail),
        email: normalizedEmail,
        password,
        provider: "local",
        confirmed: true,
        blocked: false,
        role: rid,
      });

    const profile = await ensureWriterProfile(strapi, created.id);
    if (profile && full_name && profile.full_name !== full_name) {
      await strapi
        .documents(PROFILE)
        .update({ documentId: profile.documentId, data: { full_name } });
    }
    return { data: present(await load(created.id)) };
  },

  async update(ctx: any) {
    const id = Number(ctx.params.id);
    const { role, blocked, email, full_name } = ctx.request.body ?? {};
    const target = await load(id);
    if (!target) return ctx.notFound();
    if (!ASSIGNABLE.includes(target.role?.type)) {
      return ctx.forbidden("Hanya akun writer/cfp yang bisa diubah di sini");
    }

    const data: any = {};
    if (role !== undefined) {
      if (!ASSIGNABLE.includes(role)) {
        return ctx.badRequest("role tidak diizinkan");
      }
      data.role = await roleId(role);
    }
    if (typeof blocked === "boolean") {
      data.blocked = blocked;
    }

    let normalizedEmail: string | undefined;
    if (email !== undefined) {
      normalizedEmail = String(email).trim().toLowerCase();
      if (!normalizedEmail || !EMAIL_RE.test(normalizedEmail)) {
        return ctx.badRequest("email tidak valid");
      }
      const dup = await strapi.db.query(USER).findOne({
        where: { email: normalizedEmail, id: { $ne: id } },
      });
      if (dup) {
        return ctx.badRequest("email sudah dipakai");
      }
      data.email = normalizedEmail;
    }

    const normalizedFullName =
      full_name !== undefined ? String(full_name).trim() : undefined;

    if (!Object.keys(data).length && normalizedFullName === undefined) {
      return ctx.badRequest("tidak ada perubahan");
    }

    if (Object.keys(data).length) {
      await strapi.db.query(USER).update({ where: { id }, data });
    }

    const profile = await ensureWriterProfile(strapi, id);
    if (profile && normalizedFullName !== undefined) {
      await strapi.documents(PROFILE).update({
        documentId: profile.documentId,
        data: { full_name: normalizedFullName },
      });
    }

    return { data: present(await load(id)) };
  },
};
