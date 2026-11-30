import { describe, expect, it } from 'vitest';

import { findConfigProblems } from './config-check';
import {
	checkDashboardLogin,
	createDashboardSession,
	DASHBOARD_SESSION_SECONDS,
	isDashboardLoginPath,
	isDashboardPath,
	isValidDashboardSession,
	safeNextPath,
} from './dashboard-auth';

const CREDENTIALS = { user: 'staf', password: 'rahasia' };
const NOW = Date.parse('2026-11-30T03:00:00Z');

describe('dashboard sign-in (ADR-0027 1.1.0)', () => {
	it('covers /dashboard and everything under it; only the sign-in page is open', () => {
		expect(isDashboardPath('/dashboard')).toBe(true);
		expect(isDashboardPath('/dashboard/artikel/x')).toBe(true);
		expect(isDashboardPath('/dashboardx')).toBe(false);
		expect(isDashboardLoginPath('/dashboard/masuk')).toBe(true);
		expect(isDashboardLoginPath('/dashboard/masukan')).toBe(false);
	});

	it('accepts only the configured username and password, and nothing when unset', () => {
		expect(checkDashboardLogin('staf', 'rahasia', CREDENTIALS)).toBe(true);
		expect(checkDashboardLogin('staf', 'salah', CREDENTIALS)).toBe(false);
		expect(checkDashboardLogin('tamu', 'rahasia', CREDENTIALS)).toBe(false);
		expect(checkDashboardLogin('', '', { user: '', password: '' })).toBe(false);
	});

	it('signs a session that expires and dies with a changed password', () => {
		const token = createDashboardSession(CREDENTIALS, NOW);
		expect(isValidDashboardSession(token, CREDENTIALS, NOW + 1000)).toBe(true);
		expect(
			isValidDashboardSession(token, CREDENTIALS, NOW + DASHBOARD_SESSION_SECONDS * 1000),
		).toBe(false);
		expect(isValidDashboardSession(token, { user: 'staf', password: 'baru' }, NOW)).toBe(false);
		const [expires] = token.split('.');
		expect(isValidDashboardSession(`${expires}.palsu`, CREDENTIALS, NOW)).toBe(false);
		expect(isValidDashboardSession(`9999999999.${token.split('.')[1]}`, CREDENTIALS, NOW)).toBe(
			false,
		);
		expect(isValidDashboardSession(undefined, CREDENTIALS, NOW)).toBe(false);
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

	it('reports a dashboard that is on but cannot be signed in to, by name only', () => {
		const base = { cmsUrl: '', cmsCapabilities: '' };
		expect(
			findConfigProblems({
				...base,
				featureFlags: { dashboard: '1' },
				dashboardAuth: { user: '', password: '' },
			}),
		).toEqual([
			'FEATURE_DASHBOARD on without DASHBOARD_USER and DASHBOARD_PASSWORD: no one can sign in',
		]);
		expect(
			findConfigProblems({
				...base,
				featureFlags: { dashboard: '0' },
				dashboardAuth: { user: '', password: '' },
			}),
		).toEqual([]);
	});
});
