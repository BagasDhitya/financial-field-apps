const SITE_ENVS = ['local', 'staging', 'production'] as const;

export type SiteEnv = (typeof SITE_ENVS)[number];

function readSiteEnv(value: string | undefined): SiteEnv {
	return SITE_ENVS.find((siteEnv) => siteEnv === value) ?? 'local';
}

/**
 * The only module that reads process.env (lint-enforced). Values stay raw
 * strings where another module owns the parsing rules (features,
 * capabilities). Without `CMS_URL` the content comes from the local API over
 * src/data (PRP-0002.p1 §S4.8), so no setting is required.
 */
export const env = {
	siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
	/** Strapi origin, no trailing slash. Empty = the local API. */
	cmsUrl: (process.env.CMS_URL ?? '').trim().replace(/\/+$/, ''),
	cmsApiToken: process.env.CMS_API_TOKEN ?? '',
	/** The CMS's media origin (R2), parsed by src/lib/cms/media-origin.ts. Empty = none. */
	cmsMediaUrl: process.env.CMS_MEDIA_URL ?? '',
	cmsCapabilities: process.env.CMS_CAPABILITIES ?? '',
	siteEnv: readSiteEnv(process.env.SITE_ENV),
	gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '',
	// Staging-only HTTP basic auth (REQ-INFRA-006); empty leaves the site open.
	stagingBasicAuth: {
		user: process.env.STAGING_BASIC_AUTH_USER ?? '',
		password: process.env.STAGING_BASIC_AUTH_PASSWORD ?? '',
	},
	// The staff dashboard's account (ADR-0027 1.2.0); any value missing keeps it locked.
	// Kept as the Admin account for compatibility with the current Vercel settings.
	dashboardAuth: {
		user: process.env.DASHBOARD_USER ?? '',
		passwordHash: process.env.DASHBOARD_PASSWORD_HASH ?? '',
		sessionSecret: process.env.DASHBOARD_SESSION_SECRET ?? '',
	},
	// The per-role dashboard accounts. Each is a
	// username and an scrypt hash, like the single account; the session secret
	// above is shared. A role with no account configured cannot sign in.
	dashboardRoles: {
		writer: {
			user: process.env.DASHBOARD_WRITER_USER ?? '',
			passwordHash: process.env.DASHBOARD_WRITER_PASSWORD_HASH ?? '',
		},
		cfp: {
			user: process.env.DASHBOARD_CFP_USER ?? '',
			passwordHash: process.env.DASHBOARD_CFP_PASSWORD_HASH ?? '',
		},
		admin: {
			user: process.env.DASHBOARD_ADMIN_USER ?? '',
			passwordHash: process.env.DASHBOARD_ADMIN_PASSWORD_HASH ?? '',
		},
	},
	/** Which workflow source the dashboard uses: `cms` with CMS_URL set, else the local copy. */
	workflowSource: (process.env.WORKFLOW_SOURCE ?? '').trim().toLowerCase(),
	/** The plaintext password of ADR-0027 1.1.0: no longer read, only reported if still set. */
	legacyDashboardPasswordSet: (process.env.DASHBOARD_PASSWORD ?? '') !== '',
	featureFlags: {
		comparison: process.env.FEATURE_COMPARISON,
		ads: process.env.FEATURE_ADS,
		newsletter: process.env.FEATURE_NEWSLETTER,
		harness: process.env.FEATURE_HARNESS,
		faqSchema: process.env.FEATURE_FAQ_SCHEMA,
		dashboard: process.env.FEATURE_DASHBOARD,
	},
} as const;
