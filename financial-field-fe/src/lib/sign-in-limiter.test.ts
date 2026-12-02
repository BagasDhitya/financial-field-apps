import { describe, expect, it } from 'vitest';

import { createSignInLimiter, MAX_FAILURES, signInKeys, WINDOW_MS } from './sign-in-limiter';

const T0 = Date.parse('2026-11-30T03:00:00Z');

describe('the sign-in limiter (ADR-0027 1.2.0)', () => {
	it('locks an address after five refusals in fifteen minutes, until the window ends', () => {
		const limiter = createSignInLimiter();
		const keys = signInKeys('203.0.113.7', 'staf');
		for (let attempt = 0; attempt < MAX_FAILURES - 1; attempt += 1) {
			limiter.recordFailure(keys, T0 + attempt);
		}
		expect(limiter.isLocked(keys, T0 + 10)).toBe(false);
		limiter.recordFailure(keys, T0 + 10);
		expect(limiter.isLocked(keys, T0 + 11)).toBe(true);
		expect(limiter.isLocked(keys, T0 + WINDOW_MS - 1)).toBe(true);
		expect(limiter.isLocked(keys, T0 + WINDOW_MS)).toBe(false);
	});

	it('counts per username across addresses and per address across usernames', () => {
		const limiter = createSignInLimiter();
		for (let attempt = 0; attempt < MAX_FAILURES; attempt += 1) {
			limiter.recordFailure(signInKeys(`198.51.100.${attempt}`, 'Staf '), T0);
		}
		// The username is locked from a new address, case and spaces aside.
		expect(limiter.isLocked(signInKeys('192.0.2.1', 'staf'), T0)).toBe(true);
		expect(limiter.isLocked(signInKeys('192.0.2.1', 'lain'), T0)).toBe(false);

		for (let attempt = 0; attempt < MAX_FAILURES; attempt += 1) {
			limiter.recordFailure(signInKeys('192.0.2.9', `tebakan-${attempt}`), T0);
		}
		// The address is locked for any username, the real one included.
		expect(limiter.isLocked(signInKeys('192.0.2.9', 'admin'), T0)).toBe(true);
	});

	it('forgets the keys after a successful sign-in', () => {
		const limiter = createSignInLimiter();
		const keys = signInKeys('203.0.113.7', 'staf');
		for (let attempt = 0; attempt < MAX_FAILURES - 1; attempt += 1) {
			limiter.recordFailure(keys, T0);
		}
		limiter.reset(keys);
		limiter.recordFailure(keys, T0);
		expect(limiter.isLocked(keys, T0)).toBe(false);
	});
});
