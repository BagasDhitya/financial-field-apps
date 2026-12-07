/**
 * article router
 */

import { factories } from "@strapi/strapi";

const owns = (...statuses: string[]) => [
  { name: "api::article.writer-owns-article", config: { statuses } },
];

export default factories.createCoreRouter("api::article.article", {
  config: {
    create: {
      policies: [
        { name: "api::article.has-role", config: { roles: ["writer"] } },
      ],
    },
    update: { policies: owns("draft", "revision_required") },
    delete: { policies: owns("draft") },
  },
});
