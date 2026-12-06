import type { Core } from "@strapi/strapi";

const config = ({
  env,
}: Core.Config.Shared.ConfigParams): Core.Config.Middlewares => {
  const r2PublicUrl = env("R2_PUBLIC_URL");
  if (!r2PublicUrl) {
    throw new Error(
      "R2_PUBLIC_URL is required (e.g. https://pub-xxxx.r2.dev or https://img.example.com)",
    );
  }

  return [
    "strapi::logger",
    "strapi::errors",
    {
      name: "strapi::security",
      config: {
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            "connect-src": ["'self'", "https:"],
            "img-src": [
              "'self'",
              "data:",
              "blob:",
              "market-assets.strapi.io",
              r2PublicUrl,
            ],
            "media-src": [
              "'self'",
              "data:",
              "blob:",
              "market-assets.strapi.io",
              r2PublicUrl,
            ],
            upgradeInsecureRequests: null,
          },
        },
      },
    },
    "strapi::cors",
    "strapi::poweredBy",
    "strapi::query",
    {
      name: "strapi::body",
      config: {
        formLimit: "3mb",
        jsonLimit: "3mb",
        textLimit: "3mb",
        formidable: {
          maxFileSize: 2 * 1024 * 1024,
        },
      },
    },
    "strapi::session",
    "strapi::favicon",
    "strapi::public",
  ];
};

export default config;
