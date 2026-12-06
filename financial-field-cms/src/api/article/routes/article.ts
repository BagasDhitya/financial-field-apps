/**
 * article router
 */

import { factories } from "@strapi/strapi";

export default factories.createCoreRouter("api::article.article", {
  config: {
    create: { policies: ["api::article.writer-ownership"] },
    update: { policies: ["api::article.writer-ownership"] },
    delete: { policies: ["api::article.writer-ownership"] },
  },
});
