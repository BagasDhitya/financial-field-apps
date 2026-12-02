/**
 * The dashboard account's setting rules (ADR-0027 1.2.0), without node:crypto
 * so the config check can load them anywhere. lib/dashboard-auth does the
 * hashing and signing.
 */

/** The least DASHBOARD_SESSION_SECRET may hold, in bytes. */
export const SESSION_SECRET_MIN_BYTES = 32;

/** The scrypt cost new hashes use, and the least a stored hash may use. */
export const SCRYPT_PARAMS = { N: 2 ** 15, r: 8, p: 1 } as const;

/** The most a stored hash may ask for, so a bad setting can't stall the server. */
const SCRYPT_LIMITS = { N: 2 ** 17, r: 16, p: 4 } as const;

export const SALT_BYTES = 16;
export const KEY_BYTES = 32;

export type DashboardAuthConfig = {
	readonly user: string;
	readonly passwordHash: string;
	readonly sessionSecret: string;
};

export type HashParts = { N: number; r: number; p: number; salt: string; hash: string };

function intOf(value: string | undefined): number {
	return value && /^\d+$/.test(value) ? Number(value) : Number.NaN;
}

function isPowerOfTwo(value: number): boolean {
	return Number.isInteger(value) && value > 1 && (value & (value - 1)) === 0;
}

/** Bytes a standard base64 string decodes to, or -1 when it isn't one. */
function base64Bytes(value: string): number {
	if (value.length === 0 || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
		return -1;
	}
	const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
	return (value.length / 4) * 3 - padding;
}

/**
 * `scrypt:N:r:p:saltB64:hashB64` → its parts, or null when malformed, weaker
 * than SCRYPT_PARAMS, or costlier than the server allows. Colons, not the
 * usual dollar signs: Next.js expands `$name` in environment values whenever
 * a .env file names the same key, which would silently corrupt the hash.
 */
export function readHashParts(value: string): HashParts | null {
	const parts = value.trim().split(':');
	if (parts.length !== 6 || parts[0] !== 'scrypt') {
		return null;
	}
	const N = intOf(parts[1]);
	const r = intOf(parts[2]);
	const p = intOf(parts[3]);
	const salt = parts[4] ?? '';
	const hash = parts[5] ?? '';
	const inRange =
		isPowerOfTwo(N) &&
		N >= SCRYPT_PARAMS.N &&
		N <= SCRYPT_LIMITS.N &&
		r >= SCRYPT_PARAMS.r &&
		r <= SCRYPT_LIMITS.r &&
		p >= SCRYPT_PARAMS.p &&
		p <= SCRYPT_LIMITS.p;
	if (!inRange || base64Bytes(salt) < SALT_BYTES || base64Bytes(hash) < KEY_BYTES) {
		return null;
	}
	return { N, r, p, salt, hash };
}

/** Why the settings can't sign anyone in, by setting name; empty when they can. */
export function dashboardAuthIssues({
	user,
	passwordHash,
	sessionSecret,
}: DashboardAuthConfig): string[] {
	const issues: string[] = [];
	if (user.trim() === '') {
		issues.push('DASHBOARD_USER is not set');
	}
	if (passwordHash.trim() === '') {
		issues.push('DASHBOARD_PASSWORD_HASH is not set');
	} else if (!readHashParts(passwordHash)) {
		issues.push(
			`DASHBOARD_PASSWORD_HASH is not a valid scrypt:N:r:p:salt:hash value (N ≥ ${SCRYPT_PARAMS.N}; make one with pnpm dashboard:hash)`,
		);
	}
	if (new TextEncoder().encode(sessionSecret).length < SESSION_SECRET_MIN_BYTES) {
		issues.push(`DASHBOARD_SESSION_SECRET is shorter than ${SESSION_SECRET_MIN_BYTES} bytes`);
	}
	return issues;
}

/** True when the settings can sign someone in. */
export function isDashboardAuthConfigured(config: DashboardAuthConfig): boolean {
	return dashboardAuthIssues(config).length === 0;
}
