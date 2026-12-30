import { randomBytes, scryptSync } from 'node:crypto';

/** One environment for e2e, Lighthouse CI and the SEO check (the local API over src/data). */
export const E2E_PORT = 3100;

/** Test-only credentials for the dashboard login (ADR-0027); never used outside tests. */
export const E2E_DASHBOARD_AUTH = { user: 'e2e-dashboard', password: 'e2e-dashboard-password' };

/**
 * Test-only credentials per editorial role; never used outside tests. Admin has
 * no account of its own on purpose, so the run also covers the fallback to the
 * legacy single account above.
 */
export const E2E_DASHBOARD_ROLES = {
	writer: { user: 'e2e-writer', password: 'e2e-writer-password' },
	cfp: { user: 'e2e-cfp', password: 'e2e-cfp-password' },
	admin: E2E_DASHBOARD_AUTH,
};

/**
 * The test password as DASHBOARD_PASSWORD_HASH (ADR-0027 1.2.0), made fresh
 * each run with the same scrypt settings as `pnpm dashboard:hash`.
 */
function hashForTests(password) {
	const [N, r, p] = [2 ** 15, 8, 1];
	const salt = randomBytes(16);
	const key = scryptSync(password, salt, 32, { N, r, p, maxmem: 128 * N * r + 16 * 1024 * 1024 });
	return ['scrypt', N, r, p, salt.toString('base64'), key.toString('base64')].join(':');
}

export const e2eEnv = {
	// Empty on purpose: the local API, even when a developer's .env.local points at a CMS.
	CMS_URL: '',
	NEXT_PUBLIC_SITE_URL: `http://localhost:${E2E_PORT}`,
	SITE_ENV: 'production',
	NEXT_PUBLIC_GA_MEASUREMENT_ID: 'G-E2ETEST000',
	// As staging runs (ADR-0022): the comparison pages, the PR spot and the newsletter box.
	FEATURE_COMPARISON: '1',
	FEATURE_ADS: '1',
	FEATURE_NEWSLETTER: '1',
	// The staff dashboard preview (ADR-0027), off on staging until the owner turns it on.
	FEATURE_DASHBOARD: '1',
	// Test-only dashboard account; never used outside tests.
	DASHBOARD_USER: E2E_DASHBOARD_AUTH.user,
	DASHBOARD_PASSWORD_HASH: hashForTests(E2E_DASHBOARD_AUTH.password),
	DASHBOARD_SESSION_SECRET: randomBytes(32).toString('base64url'),
	// The writer and CFP accounts; admin resolves from the legacy pair above.
	DASHBOARD_WRITER_USER: E2E_DASHBOARD_ROLES.writer.user,
	DASHBOARD_WRITER_PASSWORD_HASH: hashForTests(E2E_DASHBOARD_ROLES.writer.password),
	DASHBOARD_CFP_USER: E2E_DASHBOARD_ROLES.cfp.user,
	DASHBOARD_CFP_PASSWORD_HASH: hashForTests(E2E_DASHBOARD_ROLES.cfp.password),
};

/** Second server on the same build, run as staging with basic auth (REQ-INFRA-006). */
export const E2E_STAGING_PORT = 3101;

/** Test-only credentials for the staging e2e server; never used outside tests. */
export const E2E_STAGING_AUTH = { user: 'e2e-staging', password: 'e2e-staging-password' };

export const e2eStagingEnv = {
	...e2eEnv,
	SITE_ENV: 'staging',
	STAGING_BASIC_AUTH_USER: E2E_STAGING_AUTH.user,
	STAGING_BASIC_AUTH_PASSWORD: E2E_STAGING_AUTH.password,
};
