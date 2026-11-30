import { NextResponse, type NextRequest } from 'next/server';

import {
	DASHBOARD_SESSION_COOKIE,
	isDashboardLoginPath,
	isDashboardPath,
	isValidDashboardSession,
} from '@/lib/dashboard-auth';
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
 * 0b. the dashboard's sign-in (ADR-0027 1.1.0): with FEATURE_DASHBOARD on,
 *    a dashboard path without a valid session goes to the sign-in page (with
 *    `ke`, the path to return to), and the sign-in page with one goes to the
 *    dashboard. Dashboard responses are never cached. With the flag off the
 *    routes 404 as before;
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

/** The dashboard's sign-in check; never cached, never indexed. */
function dashboardGate(request: NextRequest): NextResponse {
	const { pathname, search } = request.nextUrl;
	const signedIn = isValidDashboardSession(
		request.cookies.get(DASHBOARD_SESSION_COOKIE)?.value,
		env.dashboardAuth,
	);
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
	response.headers.set('Cache-Control', 'private, no-store');
	response.headers.set('X-Robots-Tag', 'noindex, nofollow');
	return response;
}

export const config = {
	matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
