import { NextResponse, type NextRequest } from 'next/server';

import {
	dashboardSessionCookie,
	isDashboardLoginPath,
	isDashboardPath,
} from '@/lib/dashboard-auth';
import { dashboardRoleConfig, readValidRoleSession } from '@/lib/dashboard-roles';
import { env } from '@/lib/env';
import { features } from '@/lib/features';
import { routes } from '@/lib/routes';
import {
	hasValidBasicAuth,
	isStagingAuthEnabled,
	isStagingAuthExempt,
	stagingAuthChallengeHeaders,
} from '@/lib/staging-auth';

const STAGING_AUTH_ON = isStagingAuthEnabled({
	siteEnv: env.siteEnv,
	user: env.stagingBasicAuth.user,
	password: env.stagingBasicAuth.password,
});

/**
 * Runs before routes render:
 * 0. staging basic auth, first, so a 401 reveals nothing, not even a redirect
 *    target (REQ-INFRA-006; off unless SITE_ENV=staging with both credentials);
 * 0b. the dashboard's sign-in (ADR-0027 1.1.0, 1.2.0): with FEATURE_DASHBOARD
 *    on, a dashboard path without a valid session goes to the sign-in page
 *    (with `ke`, the path to return to), and the sign-in page with one goes to
 *    the dashboard. Dashboard responses are never cached, framed, indexed or
 *    sent with a referrer. With the flag off the routes 404 as before;
 * 1. `/…/halaman/1` → its base URL (REQ-SEO-006);
 * 2. `X-Robots-Tag: noindex, nofollow` outside production (REQ-SEO-012).
 *
 * Slug-change redirects (REQ-SEO-015) came from the CMS; with the content in
 * src/data, a renamed slug gets a `redirects()` entry in next.config.ts.
 */
export function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;

	if (
		STAGING_AUTH_ON &&
		!isStagingAuthExempt(pathname) &&
		!hasValidBasicAuth(
			request.headers.get('authorization'),
			env.stagingBasicAuth.user,
			env.stagingBasicAuth.password,
		)
	) {
		return new NextResponse('Autentikasi diperlukan.', {
			status: 401,
			headers: stagingAuthChallengeHeaders(),
		});
	}

	if (features.dashboard && isDashboardPath(pathname)) {
		return dashboardGate(request);
	}

	const firstPage = pathname.match(/^(.*)\/halaman\/1\/?$/);
	if (firstPage) {
		return NextResponse.redirect(new URL(firstPage[1] || '/', request.url), 301);
	}

	const response = NextResponse.next();
	if (env.siteEnv !== 'production') {
		response.headers.set('X-Robots-Tag', 'noindex, nofollow');
	}
	return response;
}

/** Headers on every dashboard response (ADR-0027 1.2.0). */
const DASHBOARD_HEADERS = {
	'Cache-Control': 'private, no-store',
	'X-Robots-Tag': 'noindex, nofollow',
	'X-Frame-Options': 'DENY',
	'Content-Security-Policy': "frame-ancestors 'none'",
	'Referrer-Policy': 'no-referrer',
} as const;

const SESSION_COOKIE = dashboardSessionCookie(env.siteUrl).name;

/** The dashboard's sign-in check, with the dashboard's response headers. */
function dashboardGate(request: NextRequest): NextResponse {
	const { pathname, search } = request.nextUrl;
	const signedIn =
		readValidRoleSession(request.cookies.get(SESSION_COOKIE)?.value, dashboardRoleConfig()) !==
		null;
	let response: NextResponse;
	if (isDashboardLoginPath(pathname)) {
		response = signedIn
			? NextResponse.redirect(new URL(routes.dashboard.home(), request.url))
			: NextResponse.next();
	} else if (signedIn) {
		response = NextResponse.next();
	} else {
		response = NextResponse.redirect(
			new URL(routes.dashboard.login(`${pathname}${search}`), request.url),
		);
	}
	for (const [name, value] of Object.entries(DASHBOARD_HEADERS)) {
		response.headers.set(name, value);
	}
	return response;
}

export const config = {
	matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
