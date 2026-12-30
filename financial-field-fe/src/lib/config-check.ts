import { cmsCapabilities, unknownCapabilityNames } from '@/lib/cms/capabilities';
import { parseMediaOrigin } from '@/lib/cms/media-origin';
import { dashboardAuthIssues } from '@/lib/dashboard-auth-rules';
import { dashboardRolesIssues, type DashboardRoleConfig } from '@/lib/dashboard-roles';
import { env } from '@/lib/env';
import { isFlagValue, parseFlag } from '@/lib/features';
import { log } from '@/lib/log';

/** The env values this check reads; tests pass their own. */
export type ConfigSource = {
	cmsUrl: string;
	cmsCapabilities: string;
	/** CMS_MEDIA_URL; optional so older test sources need not name it. */
	cmsMediaUrl?: string;
	featureFlags: Readonly<Record<string, string | undefined>>;
	siteEnv?: string;
	stagingBasicAuth?: { readonly user: string; readonly password: string };
	dashboardAuth?: {
		readonly user: string;
		readonly passwordHash: string;
		readonly sessionSecret: string;
	};
	/** The per-role accounts; when present, they drive the dashboard check. */
	dashboardRoles?: {
		readonly writer: { readonly user: string; readonly passwordHash: string };
		readonly cfp: { readonly user: string; readonly passwordHash: string };
		readonly admin: { readonly user: string; readonly passwordHash: string };
	};
	/** WORKFLOW_SOURCE. */
	workflowSource?: string;
	/** DASHBOARD_PASSWORD (ADR-0027 1.1.0) still set: no longer read. */
	legacyDashboardPasswordSet?: boolean;
};

const VALUE_PREVIEW_MAX = 20;

/** `faqSchema` → `FEATURE_FAQ_SCHEMA`, the name in .env.example. */
function flagEnvName(key: string): string {
	return `FEATURE_${key.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}`;
}

/**
 * Settings the app will ignore (W13: an unknown key is reported, never
 * guessed). Names and values are operator configuration, not reader input,
 * so they may be logged; values are still cut short.
 */
export function findConfigProblems(source: ConfigSource = env): string[] {
	const problems = unknownCapabilityNames(source.cmsCapabilities).map(
		(name) => `CMS_CAPABILITIES: unknown "${name}" ignored`,
	);
	if (source.cmsUrl === '' && source.cmsCapabilities.trim() !== '') {
		problems.push('CMS_CAPABILITIES set but ignored: the local API has every field');
	}
	problems.push(...mediaOriginProblems(source));
	for (const [key, value] of Object.entries(source.featureFlags)) {
		if (!isFlagValue(value)) {
			const preview = String(value).slice(0, VALUE_PREVIEW_MAX);
			problems.push(`${flagEnvName(key)}: "${preview}" is not on/off, default used`);
		}
	}
	problems.push(...stagingAuthProblems(source));
	problems.push(...dashboardAuthProblems(source));
	problems.push(...workflowSourceProblems(source));
	return problems;
}

/**
 * WORKFLOW_SOURCE: only `local` or `cms` are understood, and
 * `cms` needs CMS_URL. An unusable value falls back to the local workflow.
 */
function workflowSourceProblems({ workflowSource, cmsUrl }: ConfigSource): string[] {
	if (workflowSource === undefined || workflowSource === '' || workflowSource === 'local') {
		return [];
	}
	if (workflowSource !== 'cms') {
		return [
			`WORKFLOW_SOURCE: "${workflowSource.slice(0, VALUE_PREVIEW_MAX)}" is not local/cms, local used`,
		];
	}
	if (cmsUrl === '') {
		return ['WORKFLOW_SOURCE=cms needs CMS_URL set: the local workflow is used'];
	}
	return [];
}

/**
 * CMS_MEDIA_URL: a value that isn't a bare https origin is not allowed for
 * images, so the CMS's R2 images would not load. Never echoes the value.
 */
function mediaOriginProblems({ cmsUrl, cmsMediaUrl }: ConfigSource): string[] {
	const media = parseMediaOrigin(cmsMediaUrl);
	if (media.kind === 'invalid') {
		return [`CMS_MEDIA_URL ${media.problem}: images from the CMS's storage will not load`];
	}
	if (media.kind === 'origin' && cmsUrl === '') {
		return ['CMS_MEDIA_URL set but unused: the local API serves its images from this site'];
	}
	return [];
}

/**
 * REQ-INFRA-006: staging without both credentials is open; credentials outside
 * staging are ignored. Only the names are reported, never the values.
 */
function stagingAuthProblems({ siteEnv, stagingBasicAuth }: ConfigSource): string[] {
	if (siteEnv === undefined || stagingBasicAuth === undefined) {
		return [];
	}
	const missing = [
		stagingBasicAuth.user === '' ? 'STAGING_BASIC_AUTH_USER' : null,
		stagingBasicAuth.password === '' ? 'STAGING_BASIC_AUTH_PASSWORD' : null,
	].filter((name): name is string => name !== null);
	if (siteEnv === 'staging' && missing.length > 0) {
		return [`${missing.join(' and ')} not set: staging is not password-protected`];
	}
	if (siteEnv !== 'staging' && missing.length < 2) {
		return [`STAGING_BASIC_AUTH_* set but ignored: SITE_ENV is ${siteEnv}`];
	}
	return [];
}

/**
 * ADR-0027 1.2.0, the production guard: with the dashboard on, every account
 * setting must be present and valid, or no one can sign in; the old plaintext
 * DASHBOARD_PASSWORD must be gone. Only the names are reported, never the values.
 */
function dashboardAuthProblems({
	featureFlags,
	dashboardAuth,
	dashboardRoles,
	legacyDashboardPasswordSet,
}: ConfigSource): string[] {
	const problems = legacyDashboardPasswordSet
		? ['DASHBOARD_PASSWORD is no longer read (use DASHBOARD_PASSWORD_HASH): remove it']
		: [];
	if (!parseFlag(featureFlags.dashboard, false)) {
		return problems;
	}
	// The per-role accounts, when present, drive the check; admin falls
	// back to the legacy single account so the current Vercel settings keep working.
	if (dashboardRoles && dashboardAuth) {
		const admin = dashboardRoles.admin.user.trim()
			? dashboardRoles.admin
			: { user: dashboardAuth.user, passwordHash: dashboardAuth.passwordHash };
		const config: DashboardRoleConfig = {
			sessionSecret: dashboardAuth.sessionSecret,
			accounts: { writer: dashboardRoles.writer, cfp: dashboardRoles.cfp, admin },
		};
		return [
			...problems,
			...dashboardRolesIssues(config).map((issue) => `FEATURE_DASHBOARD on but ${issue}`),
		];
	}
	if (dashboardAuth === undefined) {
		return problems;
	}
	return [
		...problems,
		...dashboardAuthIssues(dashboardAuth).map(
			(issue) => `FEATURE_DASHBOARD on but ${issue}: no one can sign in`,
		),
	];
}

/** Where content comes from: the local API, or the CMS host (never the token). */
function cmsSource(cmsUrl: string): string {
	if (cmsUrl === '') {
		return 'local API (src/data)';
	}
	try {
		return new URL(cmsUrl).host;
	} catch {
		// Not a URL: the fetch fails loudly; here it only labels the log line.
		return 'CMS_URL (not a valid URL)';
	}
}

/**
 * Logs the content source and the active CMS capabilities once at info, and
 * each problem once at warn. Called by src/instrumentation.ts when a server
 * starts.
 */
export function reportConfig(
	source: ConfigSource = env,
	active: ReadonlySet<string> = cmsCapabilities,
): void {
	const names = [...active].sort();
	const media = parseMediaOrigin(source.cmsMediaUrl);
	log.info(
		'config::reportConfig',
		`CMS: ${cmsSource(source.cmsUrl)}${media.kind === 'origin' ? `; media: ${media.url.host}` : ''}; capabilities: ${names.length > 0 ? names.join(', ') : 'none'}`,
	);
	for (const problem of findConfigProblems(source)) {
		log.warn('config::reportConfig', problem);
	}
}
