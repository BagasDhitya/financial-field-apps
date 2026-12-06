export default {
  routes: [
    { method: "GET", path: "/my-articles", handler: "custom.myArticles" },
    {
      method: "POST",
      path: "/articles/:id/submit",
      handler: "custom.submit",
      config: { policies: ["api::article.writer-owns-article"] },
    },
    { method: "POST", path: "/articles/:id/review", handler: "custom.review" },
    {
      method: "POST",
      path: "/articles/:id/publish",
      handler: "custom.publish",
    },
  ],
};
