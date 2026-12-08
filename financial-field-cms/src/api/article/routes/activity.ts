export default {
  routes: [
    {
      method: "GET",
      path: "/my-activities",
      handler: "activity.myActivities",
      config: {
        policies: [],
      },
    },
    {
      method: "GET",
      path: "/review-activities",
      handler: "activity.reviewActivities",
      config: {
        policies: [],
      },
    },
    {
      method: "GET",
      path: "/publication-activities",
      handler: "activity.publicationActivities",
      config: {
        policies: [],
      },
    },
  ],
};
