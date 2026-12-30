import { createHmac } from 'node:crypto';

import { verifyDashboardPassword } from '@/lib/dashboard-auth';
import { readHashParts, SESSION_SECRET_MIN_BYTES } from '@/lib/dashboard-auth-rules';
import { env } from '@/lib/env';
import { safeEqual } from '@/lib/security';

/**
 * The dashboard's per-role sign-in. The Manual Book has three roles — Writer,
 * CFP and Admin — so the dashboard's single account becomes three, each a
 * username and an scrypt hash, with the session secret shared. The admin account falls back to the original
 * DASHBOARD_USER / DASHBOARD_PASSWORD_HASH so the current Vercel settings keep
 * working. The session carries the role; its signing key is bound to the
 * role's password hash, so changing a password signs that role out. In the
 * local workflow copy these accounts are the staff; against the CMS the login
 * is users-permissions and the role comes from the account there.
 */

export type DashboardRole = 'writer' | 'cfp' | 'admin';

export const DASHBOARD_ROLES: readonly DashboardRole[] = ['writer', 'cfp', 'admin'];

export type RoleCredentials = { user: string; passwordHash: string };

export type DashboardRoleConfig = {
	sessionSecret: string;
	accounts: Record<DashboardRole, RoleCredentials>;
};

/** How long a sign-in lasts, matching the single-account session. */
export const DASHBOARD_SESSION_SECONDS = 8 * 60 * 60;

const CLOCK_SKEW_SECONDS = 60;

/** The role accounts from the environment; admin falls back to the legacy single account. */
export function dashboardRoleConfig(): DashboardRoleConfig {
	const roles = env.dashboardRoles;
	const admin = roles.admin.user.trim()
		? roles.admin
		: { user: env.dashboardAuth.user, passwordHash: env.dashboardAuth.passwordHash };
	return {
		sessionSecret: env.dashboardAuth.sessionSecret,
		accounts: { writer: roles.writer, cfp: roles.cfp, admin },
	};
}

/** True when a role's account can sign in (username, a valid hash, a long-enough secret). */
export function isRoleConfigured(config: DashboardRoleConfig, role: DashboardRole): boolean {
	const creds = config.accounts[role];
	return (
		creds.user.trim() !== '' &&
		readHashParts(creds.passwordHash) !== null &&
		new TextEncoder().encode(config.sessionSecret).length >= SESSION_SECRET_MIN_BYTES
	);
}

/** The roles with a working account. */
export function configuredRoles(config: DashboardRoleConfig): DashboardRole[] {
	return DASHBOARD_ROLES.filter((role) => isRoleConfigured(config, role));
}

/** Issues the problems that keep every role from signing in, by setting name (W13). */
export function dashboardRolesIssues(config: DashboardRoleConfig): string[] {
	const issues: string[] = [];
	if (new TextEncoder().encode(config.sessionSecret).length < SESSION_SECRET_MIN_BYTES) {
		issues.push(`DASHBOARD_SESSION_SECRET is shorter than ${SESSION_SECRET_MIN_BYTES} bytes`);
	}
	if (configuredRoles(config).length === 0) {
		issues.push(
			'no dashboard role account is configured (DASHBOARD_WRITER_USER, DASHBOARD_CFP_USER, DASHBOARD_ADMIN_USER or the legacy DASHBOARD_USER, each with its password hash)',
		);
	}
	return issues;
}

/**
 * The role the username and password sign in as, or null. Every configured
 * account's password is checked so timing says nothing about which usernames
 * exist; the first match wins (usernames should be distinct).
 */
export async function resolveDashboardLogin(
	user: string,
	password: string,
	config: DashboardRoleConfig,
): Promise<DashboardRole | null> {
	let matched: DashboardRole | null = null;
	for (const role of DASHBOARD_ROLES) {
		if (!isRoleConfigured(config, role)) {
			continue;
		}
		const creds = config.accounts[role];
		const userOk = safeEqual(user, creds.user);
		const passwordOk = await verifyDashboardPassword(password, creds.passwordHash);
		if (userOk && passwordOk && matched === null) {
			matched = role;
		}
	}
	return matched;
}

type RoleSessionPayload = { u: string; r: DashboardRole; iat: number; exp: number };

function signingKey(config: DashboardRoleConfig, role: DashboardRole): Buffer {
	return createHmac('sha256', config.sessionSecret)
		.update(`ffid-dashboard-session\n${role}\n${config.accounts[role].passwordHash.trim()}`)
		.digest();
}

function sign(body: string, config: DashboardRoleConfig, role: DashboardRole): string {
	return createHmac('sha256', signingKey(config, role)).update(`v1.${body}`).digest('base64url');
}

/** A session token `<payload>.<signature>` carrying the username, role and expiry. */
export function createRoleSession(
	config: DashboardRoleConfig,
	role: DashboardRole,
	now = Date.now(),
): string {
	const iat = Math.floor(now / 1000);
	const payload: RoleSessionPayload = {
		u: config.accounts[role].user,
		r: role,
		iat,
		exp: iat + DASHBOARD_SESSION_SECONDS,
	};
	const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
	return `${body}.${sign(body, config, role)}`;
}

function readPayload(body: string): RoleSessionPayload | null {
	try {
		const value: unknown = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
		if (
			typeof value === 'object' &&
			value !== null &&
			typeof (value as RoleSessionPayload).u === 'string' &&
			DASHBOARD_ROLES.includes((value as RoleSessionPayload).r) &&
			Number.isInteger((value as RoleSessionPayload).iat) &&
			Number.isInteger((value as RoleSessionPayload).exp)
		) {
			return value as RoleSessionPayload;
		}
	} catch {
		// A forged or damaged token; refused below.
	}
	return null;
}

/** The valid session a token carries, or null when forged, expired or for an unconfigured role. */
export function readValidRoleSession(
	token: string | null | undefined,
	config: DashboardRoleConfig,
	now = Date.now(),
): { user: string; role: DashboardRole } | null {
	if (!token) {
		return null;
	}
	const [body, signature, extra] = token.split('.');
	if (!body || !signature || extra !== undefined) {
		return null;
	}
	const payload = readPayload(body);
	if (!payload || !isRoleConfigured(config, payload.r)) {
		return null;
	}
	if (!safeEqual(signature, sign(body, config, payload.r))) {
		return null;
	}
	const seconds = Math.floor(now / 1000);
	if (
		!safeEqual(payload.u, config.accounts[payload.r].user) ||
		payload.iat > seconds + CLOCK_SKEW_SECONDS ||
		payload.exp <= seconds ||
		payload.exp - payload.iat > DASHBOARD_SESSION_SECONDS
	) {
		return null;
	}
	return { user: payload.u, role: payload.r };
}
