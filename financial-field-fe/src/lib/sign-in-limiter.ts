/**
 * The dashboard sign-in's brute-force limit (ADR-0027 1.2.0): at most
 * MAX_FAILURES refused sign-ins per client address and per username in a
 * WINDOW_MS window; past that, both are locked until the window ends, even
 * for the right password. In memory, so per server instance: the Vercel
 * Firewall rate-limit rule in RUN-env-vars covers the platform as a whole.
 */

export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000;

/** Entries kept at most; the oldest go first, so a flood of usernames can't grow memory. */
const MAX_ENTRIES = 10_000;

type Entry = { failures: number; windowStart: number };

export type SignInLimiter = {
	/** True while either key has used up its failures in the current window. */
	isLocked(keys: readonly string[], now?: number): boolean;
	/** Counts one refused sign-in against every key. */
	recordFailure(keys: readonly string[], now?: number): void;
	/** Clears the keys after a successful sign-in. */
	reset(keys: readonly string[]): void;
};

/** A limiter with its own memory; the app uses the one shared instance below. */
export function createSignInLimiter(
	maxFailures = MAX_FAILURES,
	windowMs = WINDOW_MS,
): SignInLimiter {
	const entries = new Map<string, Entry>();

	function current(key: string, now: number): Entry | null {
		const entry = entries.get(key);
		if (!entry) {
			return null;
		}
		if (now - entry.windowStart >= windowMs) {
			entries.delete(key);
			return null;
		}
		return entry;
	}

	return {
		isLocked(keys, now = Date.now()) {
			return keys.some((key) => (current(key, now)?.failures ?? 0) >= maxFailures);
		},
		recordFailure(keys, now = Date.now()) {
			for (const key of keys) {
				const entry = current(key, now) ?? { failures: 0, windowStart: now };
				entry.failures += 1;
				// Re-insert so the Map's order stays oldest first.
				entries.delete(key);
				entries.set(key, entry);
			}
			while (entries.size > MAX_ENTRIES) {
				const oldest = entries.keys().next().value;
				if (oldest === undefined) {
					break;
				}
				entries.delete(oldest);
			}
		},
		reset(keys) {
			for (const key of keys) {
				entries.delete(key);
			}
		},
	};
}

/** The keys one attempt counts against: the client address and the typed username. */
export function signInKeys(address: string, user: string): string[] {
	return [`ip:${address}`, `user:${user.trim().toLowerCase().slice(0, 64)}`];
}

/** The server's limiter, shared by every sign-in this instance handles. */
export const signInLimiter = createSignInLimiter();
