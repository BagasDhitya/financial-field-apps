import { describe, expect, it } from 'vitest';

import { findConfigProblems } from './config-check';
import {
	checkDashboardLogin,
	createDashboardSession,
	DASHBOARD_SESSION_SECONDS,
	dashboardAuthIssues,
	dashboardSessionCookie,
	hashDashboardPassword,
	isDashboardLoginPath,
	isDashboardPath,
	isValidDashboardSession,
	parsePasswordHash,
	safeNextPath,
	verifyDashboardPassword,
} from './dashboard-auth';

const NOW = Date.parse('2026-11-30T03:00:00Z');
const SECRET = 'rahasia-sesi-uji-yang-panjangnya-cukup-32b';
const HASH = await hashDashboardPassword('kata-sandi-uji');
const CONFIG = { user: 'staf', passwordHash: HASH, sessionSecret: SECRET };

describe('dashboard paths (ADR-0027)', () => {
	it('covers /dashboard and everything under it; only the sign-in page is open', () => {
		expect(isDashboardPath('/dashboard')).toBe(true);
		expect(isDashboardPath('/dashboard/artikel/x')).toBe(true);
		expect(isDashboardPath('/dashboardx')).toBe(false);
		expect(isDashboardLoginPath('/dashboard/masuk')).toBe(true);
		expect(isDashboardLoginPath('/dashboard/masukan')).toBe(false);
	});

	it('returns only to a dashboard page after signing in', () => {
		expect(safeNextPath('/dashboard/artikel?tipe=column')).toBe(
			'/dashboard/artikel?tipe=column',
		);
		for (const value of [
			undefined,
			'',
			'https://contoh.example/dashboard',
			'//contoh.example/dashboard',
			'/\\contoh.example',
			'/artikel/x',
			'/dashboard/masuk',
		]) {
			expect(safeNextPath(value)).toBe('/dashboard');
		}
	});
});

describe('the password hash (ADR-0027 1.2.0)', () => {
	it('writes scrypt:N:r:p:salt:hash with N = 2^15, r = 8, p = 1 and a 16-byte salt', () => {
		const parts = HASH.split(':');
		expect(parts.slice(0, 4)).toEqual(['scrypt', '32768', '8', '1']);
		expect(Buffer.from(parts[4] ?? '', 'base64')).toHaveLength(16);
		expect(Buffer.from(parts[5] ?? '', 'base64')).toHaveLength(32);
	});

	it('salts every hash, and verifies only the right password', async () => {
		expect(await hashDashboardPassword('kata-sandi-uji')).not.toBe(HASH);
		expect(await verifyDashboardPassword('kata-sandi-uji', HASH)).toBe(true);
		expect(await verifyDashboardPassword('kata-sandi-salah', HASH)).toBe(false);
		expect(await verifyDashboardPassword('', HASH)).toBe(false);
	});

	it('refuses malformed, mangled, weak or overly costly hashes', async () => {
		const [, , , , salt, hash] = HASH.split(':');
		for (const bad of [
			'',
			'kata-sandi-uji',
			`bcrypt:32768:8:1:${salt}$${hash}`,
			`scrypt:16384:8:1:${salt}$${hash}`,
			`scrypt:30000:8:1:${salt}$${hash}`,
			`scrypt:1048576:8:1:${salt}$${hash}`,
			`scrypt:32768:8:1:${salt}`,
			`scrypt:32768:8:1:c2FsdA==:${hash}`,
			// The dollar-separated form is refused: Next.js would expand it.
			`scrypt$32768$8$1$${salt}$${hash}`,
		]) {
			expect(parsePasswordHash(bad)).toBeNull();
			expect(await verifyDashboardPassword('kata-sandi-uji', bad)).toBe(false);
		}
	});
});

describe('signing in (ADR-0027 1.2.0)', () => {
	it('accepts only the configured username and password', async () => {
		expect(await checkDashboardLogin('staf', 'kata-sandi-uji', CONFIG)).toBe(true);
		expect(await checkDashboardLogin('staf', 'kata-sandi-salah', CONFIG)).toBe(false);
		expect(await checkDashboardLogin('tamu', 'kata-sandi-uji', CONFIG)).toBe(false);
	});

	it('signs no one in while a setting is missing or invalid', async () => {
		for (const config of [
			{ ...CONFIG, user: '' },
			{ ...CONFIG, passwordHash: '' },
			{ ...CONFIG, sessionSecret: 'pendek' },
		]) {
			expect(await checkDashboardLogin('staf', 'kata-sandi-uji', config)).toBe(false);
		}
		expect(dashboardAuthIssues({ user: '', passwordHash: '', sessionSecret: '' })).toEqual([
			'DASHBOARD_USER is not set',
			'DASHBOARD_PASSWORD_HASH is not set',
			'DASHBOARD_SESSION_SECRET is shorter than 32 bytes',
		]);
		expect(dashboardAuthIssues(CONFIG)).toEqual([]);
	});
});

describe('the session (ADR-0027 1.2.0)', () => {
	const token = createDashboardSession(CONFIG, NOW);
	const [body, signature] = token.split('.');

	it('carries the username, when it was issued and when it ends, eight hours later', () => {
		const payload = JSON.parse(Buffer.from(body ?? '', 'base64url').toString('utf8'));
		expect(payload).toEqual({
			u: 'staf',
			iat: NOW / 1000,
			exp: NOW / 1000 + DASHBOARD_SESSION_SECONDS,
		});
		expect(isValidDashboardSession(token, CONFIG, NOW + 1000)).toBe(true);
		expect(isValidDashboardSession(token, CONFIG, NOW + DASHBOARD_SESSION_SECONDS * 1000)).toBe(
			false,
		);
	});

	it('dies with a new secret, a new password hash or another username', async () => {
		expect(
			isValidDashboardSession(token, { ...CONFIG, sessionSecret: `${SECRET}!` }, NOW),
		).toBe(false);
		const newHash = await hashDashboardPassword('kata-sandi-baru');
		expect(isValidDashboardSession(token, { ...CONFIG, passwordHash: newHash }, NOW)).toBe(
			false,
		);
		expect(isValidDashboardSession(token, { ...CONFIG, user: 'lain' }, NOW)).toBe(false);
	});

	it('refuses forged, stretched or damaged tokens', () => {
		const forge = (payload: object) =>
			`${Buffer.from(JSON.stringify(payload)).toString('base64url')}.${signature}`;
		const iat = NOW / 1000;
		expect(
			isValidDashboardSession(forge({ u: 'staf', iat, exp: iat + 99_999 }), CONFIG, NOW),
		).toBe(false);
		expect(isValidDashboardSession(`${body}.palsu`, CONFIG, NOW)).toBe(false);
		expect(isValidDashboardSession(`${token}.lebih`, CONFIG, NOW)).toBe(false);
		expect(isValidDashboardSession('bukan-token', CONFIG, NOW)).toBe(false);
		expect(isValidDashboardSession(undefined, CONFIG, NOW)).toBe(false);
	});
});

describe('the session cookie (ADR-0027 1.2.0)', () => {
	it('is __Secure-, Secure, HttpOnly, SameSite=Strict, /dashboard and eight hours', () => {
		expect(dashboardSessionCookie('https://financial-field.id')).toEqual({
			name: '__Secure-ffid_dashboard_session',
			options: {
				httpOnly: true,
				secure: true,
				sameSite: 'strict',
				path: '/dashboard',
				maxAge: DASHBOARD_SESSION_SECONDS,
			},
		});
	});

	it('drops Secure only for a plain-http localhost site', () => {
		const local = dashboardSessionCookie('http://localhost:3000');
		expect(local.name).toBe('ffid_dashboard_session');
		expect(local.options.secure).toBe(false);
		expect(dashboardSessionCookie('http://localhost.example.com').options.secure).toBe(true);
	});
});

describe('the production guard (config check)', () => {
	const base = { cmsUrl: '', cmsCapabilities: '' };

	it('reports a dashboard that is on but cannot be signed in to, by name only', () => {
		expect(
			findConfigProblems({
				...base,
				featureFlags: { dashboard: '1' },
				dashboardAuth: {
					user: 'staf',
					passwordHash: 'scrypt',
					sessionSecret: 'pendek',
				},
			}),
		).toEqual([
			'FEATURE_DASHBOARD on but DASHBOARD_PASSWORD_HASH is not a valid scrypt:N:r:p:salt:hash value (N ≥ 32768; make one with pnpm dashboard:hash): no one can sign in',
			'FEATURE_DASHBOARD on but DASHBOARD_SESSION_SECRET is shorter than 32 bytes: no one can sign in',
		]);
		expect(
			findConfigProblems({
				...base,
				featureFlags: { dashboard: '1' },
				dashboardAuth: CONFIG,
			}),
		).toEqual([]);
		expect(
			findConfigProblems({
				...base,
				featureFlags: { dashboard: '0' },
				dashboardAuth: { user: '', passwordHash: '', sessionSecret: '' },
			}),
		).toEqual([]);
	});

	it('asks for the old plaintext password to be removed', () => {
		expect(
			findConfigProblems({
				...base,
				featureFlags: {},
				legacyDashboardPasswordSet: true,
			}),
		).toEqual([
			'DASHBOARD_PASSWORD is no longer read (use DASHBOARD_PASSWORD_HASH): remove it',
		]);
	});
});
