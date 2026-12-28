import { createStrapi, compileStrapi } from "@strapi/strapi";

const COMMON_AUTH_AND_TAXONOMY = [
    "plugin::users-permissions.auth.callback",
    "plugin::users-permissions.user.me",
    "api::category.category.find",
    "api::category.category.findOne",
];

const ROLE_ACTIONS = {
    writer: [
        ...COMMON_AUTH_AND_TAXONOMY,
        "api::article.article.find",
        "api::article.article.findOne",
        "api::article.article.create",
        "api::article.article.update",
        "api::article.custom.myArticles",
        "api::article.custom.submit",
    ],
    cfp: [
        ...COMMON_AUTH_AND_TAXONOMY,
        "api::article.article.find",
        "api::article.article.findOne",
        "api::article.custom.startReview",
        "api::article.custom.approve",
        "api::article.custom.sendBack",
    ],
    admin: [
        ...COMMON_AUTH_AND_TAXONOMY,
        "api::article.article.find",
        "api::article.article.findOne",
        "api::article.article.create",
        "api::article.article.update",
        "api::article.article.delete",
        "api::article.custom.myArticles",
        "api::article.custom.updatePublicationProperties",
        "api::article.custom.schedule",
        "api::article.custom.submit",
        "api::article.custom.startReview",
        "api::article.custom.approve",
        "api::article.custom.sendBack",
        "api::article.custom.publish",
    ],
};

const USERS = [
    { email: "writera@mail.com", username: "writera", roleType: "writer", fullName: "Writer A" },
    { email: "writerb@mail.com", username: "writerb", roleType: "writer", fullName: "Writer B" },
    { email: "cfp1@mail.com", username: "cfp1", roleType: "cfp", fullName: "CFP 1" },
    { email: "admin1@mail.com", username: "admin1", roleType: "admin", fullName: "Admin 1" },
];

async function syncRolePermissions(strapi, roleId, allowedActions) {
    const permissionRepo = strapi.db.query("plugin::users-permissions.permission");
    const allPermissions = await permissionRepo.findMany({ populate: ["role"] });
    const allowedSet = new Set(allowedActions);

    for (const perm of allPermissions) {
        if (perm.role?.id !== roleId) continue;
        const shouldEnable = allowedSet.has(perm.action);
        if (perm.enabled !== shouldEnable) {
            await permissionRepo.update({
                where: { id: perm.id },
                data: { enabled: shouldEnable },
            });
        }
    }
}

async function seedArticles(strapi, categoryDocId, writerProfileDocId) {
    const docs = strapi.documents("api::article.article");
    const samples = [
        { slug: "e2e-draft-article", title: "E2E Draft Article", review_status: "draft", publish: false },
        { slug: "e2e-pending-article", title: "E2E Pending Article", review_status: "pending_review", publish: false },
        ...Array.from({ length: 6 }, (_, idx) => ({
            slug: `e2e-published-${idx + 1}`,
            title: `E2E Published Article ${idx + 1}`,
            review_status: "published",
            publish: true,
        })),
    ];

    for (const item of samples) {
        const existing = await docs.findFirst({ filters: { slug: item.slug } });
        if (existing) continue;

        const created = await docs.create({
            status: "draft",
            data: {
                title: item.title,
                slug: item.slug,
                excerpt: `${item.title} summary`,
                content: `<p>${item.title} body</p>`,
                review_status: item.review_status,
                primary_category: categoryDocId,
                categories: [categoryDocId],
                author: writerProfileDocId,
            },
        });

        if (item.publish) {
            await docs.publish({ documentId: created.documentId });
        }
    }
}

async function main() {
    const appContext = await compileStrapi();
    const strapi = await createStrapi(appContext).load();

    try {
        const roleService = strapi.plugin("users-permissions").service("role");
        const roles = await roleService.find();
        const roleByType = new Map(roles.map((r) => [r.type, r]));

        let writerAProfileDocId = null;

        for (const u of USERS) {
            const role = roleByType.get(u.roleType);
            if (!role) throw new Error(`Missing role: ${u.roleType}`);

            await syncRolePermissions(strapi, role.id, ROLE_ACTIONS[u.roleType] ?? []);

            let user = await strapi.db.query("plugin::users-permissions.user").findOne({
                where: { email: u.email },
            });

            const userService = strapi.plugin("users-permissions").service("user");
            if (!user) {
                user = await strapi.plugin("users-permissions").service("user").add({
                    username: u.username,
                    email: u.email,
                    password: `${u.username}12345`,
                    provider: "local",
                    confirmed: true,
                    blocked: false,
                    role: role.id,
                });
            } else {
                await userService.edit(user.id, {
                    password: `${u.username}12345`,
                    confirmed: true,
                    blocked: false,
                    role: role.id,
                });
            }

            const existingProfile = await strapi
                .documents("api::writer-profile.writer-profile")
                .findFirst({ filters: { user: { id: user.id } } });

            if (!existingProfile) {
                const createdProfile = await strapi
                    .documents("api::writer-profile.writer-profile")
                    .create({ data: { full_name: u.fullName, user: user.id } });
                if (u.email === "writera@mail.com") writerAProfileDocId = createdProfile.documentId;
            } else if (u.email === "writera@mail.com") {
                writerAProfileDocId = existingProfile.documentId;
            }
        }

        const catDocs = strapi.documents("api::category.category");
        let category = await catDocs.findFirst({ filters: { slug: "pasar-modal" } });
        if (!category) {
            category = await catDocs.create({ data: { name: "Pasar Modal", slug: "pasar-modal" } });
        }

        if (writerAProfileDocId) {
            await seedArticles(strapi, category.documentId, writerAProfileDocId);
        }

        console.log("[seed-e2e] Completed.");
    } finally {
        await strapi.destroy();
    }
}

main().catch((err) => {
    console.error("[seed-e2e] Failed:", err);
    process.exit(1);
});