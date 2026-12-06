import type { Core } from "@strapi/strapi";

const allowedMediaTypes = [
  "image/*",
  "video/*",
  "audio/*",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.*",
  "text/plain",
  "text/csv",
];

const deniedTypes = [
  "image/svg+xml",
  "application/vnd.microsoft.portable-executable",
  "application/x-msdownload",
  "application/x-msdos-program",
  "application/x-executable",
  "application/x-dosexec",
  "application/x-sh",
  "text/x-shellscript",
  "application/x-mach-binary",
];

const REQUIRED_ENV = [
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_ENDPOINT",
  "R2_BUCKET",
  "R2_PUBLIC_URL",
];

const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";

const config = ({
  env,
}: Core.Config.Shared.ConfigParams): Core.Config.Plugin => {
  const missing = REQUIRED_ENV.filter((key) => !env(key));
  if (missing.length) {
    throw new Error(`Missing required env: ${missing.join(", ")}`);
  }

  return {
    "users-permissions": {
      config: {
        jwtManagement: "refresh",
        sessions: {
          httpOnly: true,
        },
      },
    },
    upload: {
      config: {
        provider: "aws-s3",
        providerOptions: {
          // public base URL (r2.dev for dev, custom domain for prod)
          baseUrl: env("R2_PUBLIC_URL"),
          s3Options: {
            credentials: {
              accessKeyId: env("R2_ACCESS_KEY_ID"),
              secretAccessKey: env("R2_SECRET_ACCESS_KEY"),
            },
            endpoint: env("R2_ENDPOINT"),
            region: env("R2_REGION", "auto"),
            params: {
              Bucket: env("R2_BUCKET"),
            },
          },
        },
        actionOptions: {
          upload: { CacheControl: IMMUTABLE_CACHE },
          uploadStream: { CacheControl: IMMUTABLE_CACHE },
          delete: {},
        },
        sizeLimit: 2 * 1024 * 1024, // max 2 MB
        security: { allowedTypes: allowedMediaTypes, deniedTypes },
      },
    },
  };
};

export default config;
