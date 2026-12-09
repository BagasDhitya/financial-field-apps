const only = (...roles: string[]) => [
  { name: "api::article.has-role", config: { roles } },
];
const owns = (...statuses: string[]) => [
  { name: "api::article.writer-owns-article", config: { statuses } },
];

export default {
  routes: [
    {
      method: "GET",
      path: "/my-articles",
      handler: "custom.myArticles",
      config: { policies: only("writer") },
    },
    {
      method: "PATCH",
      path: "/articles/:id/publication-properties",
      handler: "custom.updatePublicationProperties",
      config: { policies: only("admin") },
    },
    {
      method: "GET",
      path: "/archived-articles",
      handler: "custom.archivedArticles",
      config: { policies: only("admin") },
    },
    {
      method: "GET",
      path: "/articles/:id/history",
      handler: "custom.articleHistory",
      config: { policies: only("cfp", "admin") },
    },
    {
      method: "POST",
      path: "/articles/:id/archive",
      handler: "custom.archive",
      config: { policies: only("admin") },
    },
    {
      method: "POST",
      path: "/articles/:id/schedule",
      handler: "custom.schedule",
      config: { policies: only("admin") },
    },
    {
      method: "POST",
      path: "/articles/:id/submit",
      handler: "custom.submit",
      config: { policies: owns("draft", "revision_required") },
    },
    {
      method: "POST",
      path: "/articles/:id/start-review",
      handler: "custom.startReview",
      config: { policies: only("cfp") },
    },
    {
      method: "POST",
      path: "/articles/:id/approve",
      handler: "custom.approve",
      config: { policies: only("cfp") },
    },
    {
      method: "POST",
      path: "/articles/:id/send-back",
      handler: "custom.sendBack",
      config: { policies: only("cfp") },
    },
    {
      method: "POST",
      path: "/articles/:id/publish",
      handler: "custom.publish",
      config: { policies: only("admin") },
    },
  ],
};
