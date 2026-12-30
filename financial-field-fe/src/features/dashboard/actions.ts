'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { dashboardSessionCookie, safeNextPath } from '@/lib/dashboard-auth';
import {
	createRoleSession,
	dashboardRoleConfig,
	resolveDashboardLogin,
} from '@/lib/dashboard-roles';
import { env } from '@/lib/env';
import { features } from '@/lib/features';
import { log } from '@/lib/log';
import { routes } from '@/lib/routes';
import { signInKeys, signInLimiter } from '@/lib/sign-in-limiter';

/** The form's state after a refused sign-in: the message, and the username to keep. */
export type SignInState = { error: string | null; user: string };

/** Every refused or locked attempt waits this long, so guessing is slow and timing says nothing. */
const REFUSAL_DELAY_MS = 1000;

const WRONG = 'Nama pengguna atau kata sandi salah.';
const LOCKED = 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.';

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The client's address as the platform reports it (Vercel overwrites these headers). */
async function clientAddress(): Promise<string> {
	const list = await headers();
	const forwarded = list.get('x-forwarded-for')?.split(',')[0]?.trim();
	return list.get('x-real-ip')?.trim() || forwarded || 'unknown';
}

/**
 * Signs in to the dashboard (ADR-0027 1.2.0): refuses while the address or
 * the username is locked out (5 refusals in 15 minutes), checks the form
 * against DASHBOARD_USER and the scrypt DASHBOARD_PASSWORD_HASH, sets the
 * signed session cookie and goes to the page the sign-in link came from. A
 * refusal waits a fixed delay, is logged without anything typed (W3) and is
 * answered with one message for both fields.
 */
export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
	if (!features.dashboard) {
		return { error: 'Dashboard tidak aktif.', user: '' };
	}
	const user = String(formData.get('username') ?? '').trim();
	const password = String(formData.get('password') ?? '');
	const keys = signInKeys(await clientAddress(), user);
	if (signInLimiter.isLocked(keys)) {
		log.warn('dashboard::signIn', 'sign-in locked');
		await wait(REFUSAL_DELAY_MS);
		return { error: LOCKED, user };
	}
	const config = dashboardRoleConfig();
	const role = await resolveDashboardLogin(user, password, config);
	if (!role) {
		signInLimiter.recordFailure(keys);
		log.warn('dashboard::signIn', 'sign-in refused');
		await wait(REFUSAL_DELAY_MS);
		return { error: signInLimiter.isLocked(keys) ? LOCKED : WRONG, user };
	}
	signInLimiter.reset(keys);
	const cookie = dashboardSessionCookie(env.siteUrl);
	const store = await cookies();
	store.set(cookie.name, createRoleSession(config, role), cookie.options);
	redirect(safeNextPath(String(formData.get('ke') ?? '')));
}

/** Signs out: removes the session cookie and returns to the sign-in page. */
export async function signOut(): Promise<void> {
	const cookie = dashboardSessionCookie(env.siteUrl);
	const store = await cookies();
	store.set(cookie.name, '', { ...cookie.options, maxAge: 0 });
	redirect(routes.dashboard.login());
}
