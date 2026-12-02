import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

import {
	type DashboardAuthConfig,
	isDashboardAuthConfigured,
	KEY_BYTES,
	readHashParts,
	SALT_BYTES,
	SCRYPT_PARAMS,
} from '@/lib/dashboard-auth-rules';
import { routes } from '@/lib/routes';
import { safeEqual } from '@/lib/security';

export {
	type DashboardAuthConfig,
	dashboardAuthIssues,
	isDashboardAuthConfigured,
	SCRYPT_PARAMS,
	SESSION_SECRET_MIN_BYTES,
} from '@/lib/dashboard-auth-rules';

/**
 * The staff dashboard's sign-in (ADR-0027 amendment 1.2.0): one account, set
 * by DASHBOARD_USER and DASHBOARD_PASSWORD_HASH (an scrypt hash, never the
 * password), and a session signed with DASHBOARD_SESSION_SECRET that the proxy
 * checks before any other dashboard route renders. With any of the three
 * missing or invalid no sign-in succeeds. Still a gate for a preview of
 * fictional data, not staff accounts (OQ-57).
 */

/** How long a sign-in lasts. */
export const DASHBOARD_SESSION_SECONDS = 8 * 60 * 60;

export type ScryptHash = { N: number; r: number; p: number; salt: Buffer; hash: Buffer };

/** True for `/dashboard` and every path under it. */
export function isDashboardPath(pathname: string): boolean {
	return pathname === '/dashboard' || pathname.startsWith('/dashboard/');
}

/** True for the sign-in page, the one dashboard path open without a session. */
export function isDashboardLoginPath(pathname: string): boolean {
	const login = routes.dashboard.login();
	return pathname === login || pathname === `${login}/`;
}

/** A stored hash's parts as bytes, or null when the rules refuse it. */
export function parsePasswordHash(value: string): ScryptHash | null {
	const parts = readHashParts(value);
	return parts
		? {
				N: parts.N,
				r: parts.r,
				p: parts.p,
				salt: Buffer.from(parts.salt, 'base64'),
				hash: Buffer.from(parts.hash, 'base64'),
			}
		: null;
}

function deriveKey(password: string, { N, r, p, salt }: ScryptHash, length: number) {
	return new Promise<Buffer>((resolve, reject) => {
		// scrypt needs 128·N·r bytes; allow that plus headroom.
		scrypt(
			password.normalize('NFC'),
			salt,
			length,
			{ N, r, p, maxmem: 128 * N * r + 16 * 1024 * 1024 },
			(error, key) => (error ? reject(error) : resolve(key)),
		);
	});
}

/** A new `scrypt:N:r:p:saltB64:hashB64` for the password, with a random salt. */
export async function hashDashboardPassword(password: string): Promise<string> {
	const salt = randomBytes(SALT_BYTES);
	const { N, r, p } = SCRYPT_PARAMS;
	const key = await deriveKey(password, { N, r, p, salt, hash: Buffer.alloc(0) }, KEY_BYTES);
	return ['scrypt', N, r, p, salt.toString('base64'), key.toString('base64')].join(':');
}

/** True when the password matches the stored hash; false for any malformed hash. */
export async function verifyDashboardPassword(password: string, stored: string): Promise<boolean> {
	const parsed = parsePasswordHash(stored);
	if (!parsed) {
		return false;
	}
	const key = await deriveKey(password, parsed, parsed.hash.length);
	return timingSafeEqual(key, parsed.hash);
}

/**
 * The typed username and password against the account, in constant time per
 * part. The hash runs even for a wrong username, so both take as long.
 */
export async function checkDashboardLogin(
	user: string,
	password: string,
	config: DashboardAuthConfig,
): Promise<boolean> {
	if (!isDashboardAuthConfigured(config)) {
		return false;
	}
	const userOk = safeEqual(user, config.user);
	const passwordOk = await verifyDashboardPassword(password, config.passwordHash);
	return userOk && passwordOk;
}

type SessionPayload = { u: string; iat: number; exp: number };

/** The signing key: the secret bound to the current password hash, so changing either signs everyone out. */
function signingKey({ sessionSecret, passwordHash }: DashboardAuthConfig): Buffer {
	return createHmac('sha256', sessionSecret)
		.update(`ffid-dashboard-session\n${passwordHash.trim()}`)
		.digest();
}

function sign(body: string, config: DashboardAuthConfig): string {
	return createHmac('sha256', signingKey(config)).update(`v1.${body}`).digest('base64url');
}

/**
 * A session token `<payload>.<signature>`: the username, when it was issued and
 * when it ends (DASHBOARD_SESSION_SECONDS later), signed with HMAC-SHA256.
 */
export function createDashboardSession(config: DashboardAuthConfig, now = Date.now()): string {
	const iat = Math.floor(now / 1000);
	const payload: SessionPayload = { u: config.user, iat, exp: iat + DASHBOARD_SESSION_SECONDS };
	const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
	return `${body}.${sign(body, config)}`;
}

function readPayload(body: string): SessionPayload | null {
	try {
		const value: unknown = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
		if (
			typeof value === 'object' &&
			value !== null &&
			typeof (value as SessionPayload).u === 'string' &&
			Number.isInteger((value as SessionPayload).iat) &&
			Number.isInteger((value as SessionPayload).exp)
		) {
			return value as SessionPayload;
		}
	} catch {
		// Not JSON: a forged or damaged token, refused below.
	}
	return null;
}

/** Leeway for clocks a little apart between server instances. */
const CLOCK_SKEW_SECONDS = 60;

/** True for an unexpired token signed for the current account; anything else is false. */
export function isValidDashboardSession(
	token: string | null | undefined,
	config: DashboardAuthConfig,
	now = Date.now(),
): boolean {
	if (!token || !isDashboardAuthConfigured(config)) {
		return false;
	}
	const [body, signature, extra] = token.split('.');
	if (!body || !signature || extra !== undefined || !safeEqual(signature, sign(body, config))) {
		return false;
	}
	const payload = readPayload(body);
	const seconds = Math.floor(now / 1000);
	return (
		payload !== null &&
		safeEqual(payload.u, config.user) &&
		payload.iat <= seconds + CLOCK_SKEW_SECONDS &&
		payload.exp > seconds &&
		payload.exp - payload.iat <= DASHBOARD_SESSION_SECONDS
	);
}

/** True for a site served from this machine over plain http (local development only). */
function isLocalHttp(siteUrl: string): boolean {
	return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(siteUrl);
}

/**
 * The session cookie's name and attributes: `__Secure-`, Secure, HttpOnly,
 * SameSite=Strict, scoped to /dashboard, eight hours. Only a plain-http
 * localhost site drops Secure (and so the prefix), since some browsers refuse
 * Secure cookies there.
 */
export function dashboardSessionCookie(siteUrl: string) {
	const secure = !isLocalHttp(siteUrl);
	return {
		name: secure ? '__Secure-ffid_dashboard_session' : 'ffid_dashboard_session',
		options: {
			httpOnly: true,
			secure,
			sameSite: 'strict' as const,
			path: '/dashboard',
			maxAge: DASHBOARD_SESSION_SECONDS,
		},
	};
}

/**
 * Where to go after signing in: a dashboard path from the sign-in link, else
 * the dashboard's home. Anything else (another site, `//host`, the sign-in
 * page itself) is ignored, so the link can't send anyone elsewhere.
 */
export function safeNextPath(value: string | null | undefined): string {
	const home = routes.dashboard.home();
	if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
		return home;
	}
	const pathname = value.split(/[?#]/)[0] ?? '';
	return isDashboardPath(pathname) && !isDashboardLoginPath(pathname) ? value : home;
}
