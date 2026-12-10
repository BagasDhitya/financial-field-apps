import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseMediaOrigin } from './media-origin';

describe('parseMediaOrigin (CMS_MEDIA_URL)', () => {
	it('treats an empty or missing value as none', () => {
		expect(parseMediaOrigin(undefined)).toEqual({ kind: 'none' });
		expect(parseMediaOrigin('  ')).toEqual({ kind: 'none' });
	});

	it('accepts a bare https origin, with or without a trailing slash', () => {
		for (const raw of ['https://pub-abc123.r2.dev', 'https://img.example.test/']) {
			const media = parseMediaOrigin(raw);
			expect(media.kind).toBe('origin');
		}
		const media = parseMediaOrigin('https://img.example.test:8443');
		expect(media.kind === 'origin' && media.url.port).toBe('8443');
	});

	it('refuses anything else, without repeating the value', () => {
		const cases: [string, string][] = [
			['not a url', 'is not a valid URL'],
			['http://pub-abc123.r2.dev', 'must start with https://'],
			['https://key:secret@pub-abc123.r2.dev', 'must not contain credentials'],
			['https://pub-abc123.r2.dev/uploads', 'must be an origin only, with no path or query'],
			['https://pub-abc123.r2.dev/?x=1', 'must be an origin only, with no path or query'],
		];
		for (const [raw, problem] of cases) {
			const media = parseMediaOrigin(raw);
			expect(media).toEqual({ kind: 'invalid', problem });
			expect(JSON.stringify(media)).not.toContain('secret');
		}
	});
});

describe('next.config with CMS_MEDIA_URL', () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	async function load() {
		vi.resetModules();
		const config = (await import('../../../next.config')).default;
		const headers = await config.headers?.();
		const csp = headers?.[0]?.headers.find(
			(header) => header.key === 'Content-Security-Policy',
		);
		return { patterns: config.images?.remotePatterns ?? [], csp: csp?.value ?? '' };
	}

	it('allows the media origin for images and the CSP when set', async () => {
		vi.stubEnv('CMS_MEDIA_URL', 'https://pub-abc123.r2.dev');
		const { patterns, csp } = await load();
		expect(patterns).toContainEqual({
			protocol: 'https',
			hostname: 'pub-abc123.r2.dev',
			port: '',
			pathname: '/**',
		});
		expect(csp).toContain(
			"img-src 'self' data: blob: http://cms.example.test https://pub-abc123.r2.dev ",
		);
	});

	it('leaves both exactly as before when unset or invalid', async () => {
		vi.stubEnv('CMS_MEDIA_URL', '');
		const before = await load();
		vi.stubEnv('CMS_MEDIA_URL', 'http://pub-abc123.r2.dev');
		const invalid = await load();
		expect(invalid).toEqual(before);
		expect(
			before.patterns.some(
				(pattern) => 'hostname' in pattern && pattern.hostname.endsWith('r2.dev'),
			),
		).toBe(false);
	});
});
