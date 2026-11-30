import { createHmac } from 'node:crypto';

import { routes } from '@/lib/routes';
import { safeEqual } from '@/lib/security';

/**
 * The staff dashboard's sign-in (ADR-0027 amendment 1.1.0): a sign-in page at
 * /dashboard/masuk with one username and password from DASHBOARD_USER and
 * DASHBOARD_PASSWORD (never in the code), and a signed session cookie the
 * proxy checks before any other dashboard route renders. With either value
 * unset no sign-in succeeds. A demo gate for a read-only preview of fictional
 * data, not staff accounts (OQ-57).
 */

/** The session cookie's name; httpOnly, scoped to /dashboard. */
export const DASHBOARD_SESSION_COOKIE = 'ffid_dashboard_session';

/** How long a sign-in lasts. */
export const DASHBOARD_SESSION_SECONDS = 8 * 60 * 60;

export type DashboardCredentials = { readonly user: string; readonly password: string };

/** True for `/dashboard` and every path under it. */
export function isDashboardPath(pathname: string): boolean {
	return pathname === '/dashboard' || pathname.startsWith('/dashboard/');
}

/** True for the sign-in page, the one dashboard path open without a session. */
export function isDashboardLoginPath(pathname: string): boolean {
	const login = routes.dashboard.login();
	return pathname === login || pathname === `${login}/`;
}

/** True when both credentials are set; otherwise no sign-in can succeed. */
export function hasDashboardCredentials({ user, password }: DashboardCredentials): boolean {
	return user !== '' && password !== '';
}

/** The typed username and password against the configured ones, in constant time. */
export function checkDashboardLogin(
	user: string,
	password: string,
	expected: DashboardCredentials,
): boolean {
	if (!hasDashboardCredentials(expected)) {
		return false;
	}
	// Both comparisons always run, so a wrong username takes as long as a wrong password.
	const userOk = safeEqual(user, expected.user);
	const passwordOk = safeEqual(password, expected.password);
	return userOk && passwordOk;
}

function signature(expires: number, { user, password }: DashboardCredentials): string {
	// Keyed by the credentials: changing the password signs everyone out.
	return createHmac('sha256', `${user}\n${password}`)
		.update(`dashboard:${user}:${expires}`)
		.digest('base64url');
}

/** A session token `<expiry>.<signature>`, valid for DASHBOARD_SESSION_SECONDS from `now`. */
export function createDashboardSession(expected: DashboardCredentials, now = Date.now()): string {
	const expires = Math.floor(now / 1000) + DASHBOARD_SESSION_SECONDS;
	return `${expires}.${signature(expires, expected)}`;
}

/** True for an unexpired token signed with the current credentials; anything else is false. */
export function isValidDashboardSession(
	token: string | null | undefined,
	expected: DashboardCredentials,
	now = Date.now(),
): boolean {
	if (!token || !hasDashboardCredentials(expected)) {
		return false;
	}
	const [rawExpires, sig] = token.split('.');
	const expires = Number(rawExpires);
	if (!sig || !Number.isInteger(expires) || expires * 1000 <= now) {
		return false;
	}
	return safeEqual(sig, signature(expires, expected));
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
