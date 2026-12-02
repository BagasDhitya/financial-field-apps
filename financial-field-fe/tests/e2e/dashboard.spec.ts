import { expect, test, type Page } from '@playwright/test';

import { E2E_DASHBOARD_AUTH } from '../e2e-env.mjs';

import { expectNoHorizontalScroll, expectNoSeriousA11yViolations } from './helpers';

/**
 * The staff dashboard (ADR-0027): a UI preview on the hardcoded data, behind
 * FEATURE_DASHBOARD, never indexed, never linked from the public site, and it
 * stores nothing.
 */

const SIGN_IN = 'sign-in';

/**
 * Sends the sign-in form and waits until the answer is on the page: the form
 * resets after each answer, so typing earlier would be lost.
 */
async function submitAndWait(page: Page) {
	await Promise.all([
		page.waitForResponse(
			(response) =>
				response.request().method() === 'POST' &&
				new URL(response.url()).pathname === '/dashboard/masuk',
		),
		page.getByRole('button', { name: 'Masuk' }).click(),
	]);
	await expect(page.getByRole('button', { name: 'Masuk' })).toBeEnabled();
	await expect(page.getByLabel('Kata sandi')).toHaveValue('');
}

/** A number for one test run's own address and username in the sign-in limiter. */
function randomTag(): number {
	return Math.floor(Math.random() * 1_000_000);
}

/** Signs in through the sign-in page, like a person would (ADR-0027 1.1.0, 1.2.0). */
async function signIn(page: Page, next = '/dashboard') {
	await page.goto(`/dashboard/masuk?ke=${encodeURIComponent(next)}`);
	await page.getByLabel('Nama pengguna').fill(E2E_DASHBOARD_AUTH.user);
	await page.getByLabel('Kata sandi').fill(E2E_DASHBOARD_AUTH.password);
	await page.getByRole('button', { name: 'Masuk' }).click();
	await page.waitForURL((url) => url.pathname === next.split('?')[0]);
}

// Every test is signed in first, except the sign-in tests themselves.
test.beforeEach(async ({ page }, testInfo) => {
	if (!testInfo.titlePath.includes(SIGN_IN)) {
		await signIn(page);
	}
});

const ARTICLE = 'cara-membaca-slip-gaji-pph-21';
const PRODUCT = 'contoh-bank-utama-kredit-kendaraan';

const PAGES: [path: string, heading: string | RegExp][] = [
	['/dashboard', 'Ringkasan'],
	['/dashboard/artikel', 'Artikel'],
	[`/dashboard/artikel/${ARTICLE}`, /slip gaji/i],
	['/dashboard/kalender', 'Kalender redaksi'],
	['/dashboard/leads', 'Leads'],
	['/dashboard/leads/contoh', 'Contoh struktur lead'],
	['/dashboard/produk', 'Katalog produk'],
	[`/dashboard/produk/${PRODUCT}`, /Kredit Kendaraan/],
	['/dashboard/iklan', 'Slot iklan'],
	['/dashboard/pengguna', 'Pengguna & peran'],
];

for (const [path, heading] of PAGES) {
	test(`${path} renders in its own frame, noindex, axe clean`, async ({ page }) => {
		const response = await page.goto(path);
		expect(response?.status()).toBe(200);
		await expect(page.locator('h1')).toHaveText(heading);
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
			'content',
			/noindex, nofollow/,
		);
		// None of the public frame: header, footer, consent banner, analytics.
		await expect(page.getByRole('navigation', { name: 'Utama' })).toHaveCount(0);
		await expect(page.getByRole('contentinfo')).toHaveCount(0);
		await expect(page.getByRole('region', { name: 'Cookie analitik' })).toHaveCount(0);
		expect(await page.locator('script[src*="googletagmanager"]').count()).toBe(0);
		await expect(page.getByText('Pratinjau UI.')).toBeVisible();
		await expectNoSeriousA11yViolations(page);
	});
}

test('robots and sitemaps keep the dashboard out; no public page links to it', async ({
	page,
	request,
}) => {
	const robots = await (await request.get('/robots.txt')).text();
	expect(robots).toContain('Disallow: /dashboard');
	for (const file of ['pages', 'categories', 'articles-1']) {
		const xml = await (await request.get(`/sitemaps/${file}.xml`)).text();
		expect(xml).not.toContain('/dashboard');
	}
	for (const path of ['/', `/artikel/${ARTICLE}`, '/kategori/pajak', '/bandingkan', '/xyz']) {
		await page.goto(path);
		await expect(page.locator('a[href^="/dashboard"]')).toHaveCount(0);
	}
});

test('approve and publish are never allowed for Writer and Checker; every action is disabled', async ({
	page,
}) => {
	for (const role of ['penulis', 'pemeriksa']) {
		await page.goto(`/dashboard/artikel/${ARTICLE}?peran=${role}`);
		const actions = page.getByRole('list', { name: /^Aksi untuk/ });
		for (const name of ['Setujui', 'Terbitkan']) {
			const item = actions.getByRole('listitem').filter({
				has: page.getByRole('button', { name, exact: true }),
			});
			await expect(item.getByRole('button')).toBeDisabled();
			await expect(item).toContainText('Tidak diizinkan untuk peran ini');
		}
	}
	await page.goto(`/dashboard/artikel/${ARTICLE}?peran=admin`);
	const actions = page.getByRole('list', { name: 'Aksi untuk Admin' });
	await expect(actions.getByRole('button')).toHaveCount(6);
	for (const button of await actions.getByRole('button').all()) {
		await expect(button).toBeDisabled();
	}
	await expect(actions).toContainText('Diizinkan');
});

test('filters, paging and the month live in the URL; nothing is stored', async ({ page }) => {
	await page.goto('/dashboard/artikel');
	const rows = page.locator('main table tbody tr');
	await expect(rows).toHaveCount(10);
	await page.getByRole('link', { name: /^Suara \(kolom\)/ }).click();
	await expect(page).toHaveURL(/tipe=column/);
	await expect(rows).toHaveCount(2);
	await page
		.getByRole('link', { name: /^Semua/ })
		.nth(1)
		.click();
	await page.getByRole('link', { name: 'Berikutnya' }).click();
	await expect(page).toHaveURL(/halaman=2/);

	await page.goto('/dashboard/kalender?bulan=2026-11');
	await expect(page.getByRole('navigation', { name: 'Pilih bulan' })).toContainText(
		'November 2026',
	);
	await page.getByRole('link', { name: /Oktober 2026/ }).click();
	await expect(page).toHaveURL(/bulan=2026-10/);

	const stored = await page.evaluate(() => ({
		local: window.localStorage.length,
		session: window.sessionStorage.length,
		cookie: document.cookie,
	}));
	expect(stored).toEqual({ local: 0, session: 0, cookie: '' });
});

test('the lead pages show structure only, no people', async ({ page }) => {
	await page.goto('/dashboard/leads');
	await expect(page.getByText('Belum ada leads')).toBeVisible();
	await expect(page.locator('main table')).toContainText('consent_partner');
	await page.getByRole('link', { name: 'Lihat contoh struktur' }).click();
	await expect(page.locator('pre')).toContainText('"lead_status": "new"');
	await expect(page.locator('pre')).toContainText('"consent_version"');
	await expect(page.getByText('Belum dikonfigurasi')).toBeVisible();
});

for (const width of [360, 390, 1280]) {
	test(`no horizontal page scroll at ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		for (const [path] of PAGES) {
			await page.goto(path);
			await expectNoHorizontalScroll(page);
		}
	});
}

test('below 1024 px the sidebar is a Menu sheet', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/dashboard');
	await page.getByRole('button', { name: 'Menu' }).click();
	const sheet = page.getByRole('dialog', { name: 'Menu dashboard' });
	await expect(sheet).toBeVisible();
	await sheet.getByRole('link', { name: 'Katalog produk' }).click();
	await expect(page).toHaveURL(/\/dashboard\/produk$/);
	await expect(sheet).toBeHidden();
	await page.getByRole('button', { name: 'Menu' }).click();
	await expect(sheet.getByRole('link', { name: 'Katalog produk' })).toHaveAttribute(
		'aria-current',
		'page',
	);
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
});

test.describe(SIGN_IN, () => {
	test('a dashboard link without a session opens the sign-in page first', async ({ page }) => {
		const response = await page.goto('/dashboard/pengguna');
		expect(response?.status()).toBe(200);
		await expect(page).toHaveURL(/\/dashboard\/masuk\?ke=%2Fdashboard%2Fpengguna$/);
		await expect(page.locator('h1')).toHaveText('Masuk');
		// Its own frame: no sidebar, no public header.
		await expect(page.getByRole('navigation')).toHaveCount(0);
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
			'content',
			/noindex, nofollow/,
		);
		await expectNoSeriousA11yViolations(page);
	});

	test('wrong credentials stay on the page with one message', async ({ browser }) => {
		// Its own address and username, so the refusal never counts against the
		// other tests (or a rerun) in the limiter.
		const tag = randomTag();
		const context = await browser.newContext({
			extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${tag % 250}` },
		});
		const page = await context.newPage();
		await page.goto('/dashboard/masuk');
		await page.getByLabel('Nama pengguna').fill(`penguji-${tag}`);
		await page.getByLabel('Kata sandi').fill('salah');
		await page.getByRole('button', { name: 'Masuk' }).click();
		await expect(page.locator('form').getByRole('alert')).toHaveText(
			'Nama pengguna atau kata sandi salah.',
		);
		await expect(page.getByLabel('Kata sandi')).toHaveAttribute('aria-invalid', 'true');
		// The username stays; the password is cleared.
		await expect(page.getByLabel('Nama pengguna')).toHaveValue(`penguji-${tag}`);
		await expect(page.getByLabel('Kata sandi')).toHaveValue('');
		await expect(page).toHaveURL(/\/dashboard\/masuk/);
		await context.close();
	});

	test('five refusals lock the address, even for the right password', async ({ browser }) => {
		test.slow();
		const tag = randomTag();
		const context = await browser.newContext({
			extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${tag % 250}` },
		});
		const page = await context.newPage();
		await page.goto('/dashboard/masuk');
		const alert = page.locator('form').getByRole('alert');
		for (let attempt = 1; attempt <= 5; attempt += 1) {
			await page.getByLabel('Nama pengguna').fill(`penebak-${tag}`);
			await page.getByLabel('Kata sandi').fill(`tebakan-${attempt}`);
			await submitAndWait(page);
			await expect(alert).toHaveText(
				attempt < 5
					? 'Nama pengguna atau kata sandi salah.'
					: 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.',
			);
		}
		await page.getByLabel('Nama pengguna').fill(E2E_DASHBOARD_AUTH.user);
		await page.getByLabel('Kata sandi').fill(E2E_DASHBOARD_AUTH.password);
		await submitAndWait(page);
		await expect(alert).toHaveText('Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.');
		await expect(page).toHaveURL(/\/dashboard\/masuk/);
		await context.close();
	});

	test('signing in returns to the page asked for; Keluar signs out', async ({ page }) => {
		await page.goto('/dashboard/pengguna');
		await page.getByLabel('Nama pengguna').fill(E2E_DASHBOARD_AUTH.user);
		await page.getByLabel('Kata sandi').fill(E2E_DASHBOARD_AUTH.password);
		await page.getByRole('button', { name: 'Masuk' }).click();
		await expect(page).toHaveURL(/\/dashboard\/pengguna$/);
		await expect(page.locator('h1')).toHaveText('Pengguna & peran');
		// Local http drops Secure and the __Secure- prefix; every https site has both (unit-tested).
		const cookies = await page.context().cookies();
		const session = cookies.find((cookie) => cookie.name === 'ffid_dashboard_session');
		expect(session?.httpOnly).toBe(true);
		expect(session?.sameSite).toBe('Strict');
		expect(session?.path).toBe('/dashboard');
		const hoursLeft = ((session?.expires ?? 0) * 1000 - Date.now()) / 3_600_000;
		expect(hoursLeft).toBeGreaterThan(7.9);
		expect(hoursLeft).toBeLessThanOrEqual(8);

		// Signed in, the sign-in page goes straight to the dashboard.
		await page.goto('/dashboard/masuk');
		await expect(page).toHaveURL(/\/dashboard$/);

		await page.getByRole('button', { name: 'Keluar' }).first().click();
		await expect(page).toHaveURL(/\/dashboard\/masuk$/);
		await page.goto('/dashboard/artikel');
		await expect(page).toHaveURL(/\/dashboard\/masuk\?ke=%2Fdashboard%2Fartikel$/);
	});

	test('the return link never leaves the dashboard', async ({ page }) => {
		await page.goto('/dashboard/masuk?ke=https%3A%2F%2Fcontoh.example%2F');
		await page.getByLabel('Nama pengguna').fill(E2E_DASHBOARD_AUTH.user);
		await page.getByLabel('Kata sandi').fill(E2E_DASHBOARD_AUTH.password);
		await page.getByRole('button', { name: 'Masuk' }).click();
		await expect(page).toHaveURL(/\/dashboard$/);
	});

	test('the redirect is never cached; the public site never asks', async ({ request }) => {
		const response = await request.get('/dashboard', { maxRedirects: 0 });
		expect(response.status()).toBe(307);
		expect(response.headers()['location']).toContain('/dashboard/masuk?ke=%2Fdashboard');
		for (const page of [response, await request.get('/dashboard/masuk')]) {
			const headers = page.headers();
			expect(headers['cache-control']).toBe('private, no-store');
			expect(headers['x-frame-options']).toBe('DENY');
			expect(headers['referrer-policy']).toBe('no-referrer');
			expect(headers['x-robots-tag']).toBe('noindex, nofollow');
		}
		for (const path of ['/', '/suara', '/robots.txt']) {
			expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(200);
		}
	});

	test('the sign-in page fits a phone', async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 740 });
		await page.goto('/dashboard/masuk');
		await expect(page.getByRole('button', { name: 'Masuk' })).toBeVisible();
		await expectNoHorizontalScroll(page);
	});
});
