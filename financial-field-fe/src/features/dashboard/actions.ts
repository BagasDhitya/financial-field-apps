'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import {
	checkDashboardLogin,
	createDashboardSession,
	DASHBOARD_SESSION_COOKIE,
	DASHBOARD_SESSION_SECONDS,
	safeNextPath,
} from '@/lib/dashboard-auth';
import { env } from '@/lib/env';
import { features } from '@/lib/features';
import { log } from '@/lib/log';
import { routes } from '@/lib/routes';

/** The form's state after a refused sign-in: the message, and the username to keep. */
export type SignInState = { error: string | null; user: string };

/**
 * Signs in to the dashboard (ADR-0027 1.1.0): checks the form against
 * DASHBOARD_USER and DASHBOARD_PASSWORD, sets the signed httpOnly session
 * cookie and goes to the page the sign-in link came from. A refusal is logged
 * without anything typed (W3) and answered with one message for both fields.
 */
export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
	if (!features.dashboard) {
		return { error: 'Dashboard tidak aktif.', user: '' };
	}
	const user = String(formData.get('username') ?? '').trim();
	const password = String(formData.get('password') ?? '');
	if (!checkDashboardLogin(user, password, env.dashboardAuth)) {
		log.warn('dashboard::signIn', 'sign-in refused');
		return { error: 'Nama pengguna atau kata sandi salah.', user };
	}
	const store = await cookies();
	store.set(DASHBOARD_SESSION_COOKIE, createDashboardSession(env.dashboardAuth), {
		httpOnly: true,
		sameSite: 'lax',
		secure: env.siteUrl.startsWith('https://'),
		path: '/dashboard',
		maxAge: DASHBOARD_SESSION_SECONDS,
	});
	redirect(safeNextPath(String(formData.get('ke') ?? '')));
}

/** Signs out: removes the session cookie and returns to the sign-in page. */
export async function signOut(): Promise<void> {
	const store = await cookies();
	store.delete({ name: DASHBOARD_SESSION_COOKIE, path: '/dashboard' });
	redirect(routes.dashboard.login());
}
