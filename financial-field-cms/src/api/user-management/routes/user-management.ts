const policies = ["api::user-management.is-admin"];

export default {
  routes: [
    {
      method: "GET",
      path: "/manage/users",
      handler: "user-management.list",
      config: { policies },
    },
    {
      method: "POST",
      path: "/manage/users",
      handler: "user-management.create",
      config: { policies },
    },
    {
      method: "PATCH",
      path: "/manage/users/:id",
      handler: "user-management.update",
      config: { policies },
    },
  ],
};
