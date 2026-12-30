import { expect, test, type Page } from '@playwright/test';

import { E2E_DASHBOARD_AUTH, E2E_DASHBOARD_ROLES } from '../e2e-env.mjs';

import { expectNoHorizontalScroll, expectNoSeriousA11yViolations } from './helpers';

/**
 * The staff dashboard: the editorial workflow for Writer, CFP and Admin on the
 * local demo data, behind FEATURE_DASHBOARD, never indexed, never linked from
 * the public site. Each role sees only its own screens.
 */

const SIGN_IN = 'sign-in';

type Role = 'writer' | 'cfp' | 'admin';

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

/** Signs in as a role through the sign-in page, like a person would. */
async function signIn(page: Page, role: Role, next = '/dashboard') {
	const account = E2E_DASHBOARD_ROLES[role];
	await page.goto(`/dashboard/masuk?ke=${encodeURIComponent(next)}`);
	await page.getByLabel('Nama pengguna').fill(account.user);
	await page.getByLabel('Kata sandi').fill(account.password);
	await page.getByRole('button', { name: 'Masuk' }).click();
	await page.waitForURL((url) => url.pathname === next.split('?')[0]);
}

/** Signs out, so the next role can sign in on the same page. */
async function signOut(page: Page) {
	await page.goto('/dashboard');
	await page.getByRole('button', { name: 'Keluar' }).first().click();
	await expect(page).toHaveURL(/\/dashboard\/masuk$/);
}

const PRODUCT = 'contoh-bank-utama-kredit-kendaraan';

/** The screens each role may open, with the heading that proves the right page. */
const PAGES: Record<Role, [path: string, heading: string | RegExp][]> = {
	writer: [
		['/dashboard', 'Ringkasan'],
		['/dashboard/artikel', 'Artikel saya'],
		['/dashboard/artikel/baru', 'Tulis artikel'],
		['/dashboard/revisi', 'Revisi'],
		['/dashboard/kalender', 'Kalender redaksi'],
	],
	cfp: [
		['/dashboard', 'Ringkasan'],
		['/dashboard/tinjau', 'Antrean tinjauan'],
		['/dashboard/kalender', 'Kalender redaksi'],
	],
	admin: [
		['/dashboard', 'Ringkasan'],
		['/dashboard/publikasi', 'Antrean publikasi'],
		['/dashboard/arsip', 'Arsip'],
		['/dashboard/kalender', 'Kalender redaksi'],
		['/dashboard/pengguna', 'Akun pengguna'],
		['/dashboard/leads', 'Leads'],
		['/dashboard/leads/contoh', 'Contoh struktur lead'],
		['/dashboard/produk', 'Katalog produk'],
		[`/dashboard/produk/${PRODUCT}`, /Kredit Kendaraan/],
		['/dashboard/iklan', 'Slot iklan'],
	],
};

/** A screen each role must not reach, because it belongs to another role. */
const FORBIDDEN: Record<Role, string[]> = {
	writer: [
		'/dashboard/tinjau',
		'/dashboard/publikasi',
		'/dashboard/arsip',
		'/dashboard/pengguna',
	],
	cfp: ['/dashboard/artikel', '/dashboard/revisi', '/dashboard/publikasi', '/dashboard/arsip'],
	admin: ['/dashboard/artikel', '/dashboard/revisi', '/dashboard/tinjau'],
};

for (const role of ['writer', 'cfp', 'admin'] as Role[]) {
	for (const [path, heading] of PAGES[role]) {
		test(`${role} ${path} renders in its own frame, noindex, axe clean`, async ({ page }) => {
			await signIn(page, role);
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

	test(`${role} cannot open another role's screens`, async ({ page }) => {
		await signIn(page, role);
		for (const path of FORBIDDEN[role]) {
			const response = await page.goto(path);
			expect(response?.status(), `${role} must not reach ${path}`).toBe(404);
		}
	});
}

test('the signed-in role decides the menu', async ({ page }) => {
	await signIn(page, 'writer');
	const nav = page.getByRole('navigation', { name: 'Dashboard' }).first();
	await expect(nav.getByRole('link', { name: 'Artikel saya' })).toBeVisible();
	await expect(nav.getByRole('link', { name: 'Antrean publikasi' })).toHaveCount(0);

	await signOut(page);
	await signIn(page, 'admin');
	await expect(nav.getByRole('link', { name: 'Antrean publikasi' })).toBeVisible();
	await expect(nav.getByRole('link', { name: 'Artikel saya' })).toHaveCount(0);
});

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
	for (const path of [
		'/',
		'/artikel/cara-membaca-slip-gaji-pph-21',
		'/kategori/pajak',
		'/bandingkan',
		'/xyz',
	]) {
		await page.goto(path);
		await expect(page.locator('a[href^="/dashboard"]')).toHaveCount(0);
	}
});

test('the writer status filter lives in the URL; nothing is stored', async ({ page }) => {
	await signIn(page, 'writer');
	await page.goto('/dashboard/artikel');
	const rows = page.locator('main table tbody tr');
	const all = await rows.count();
	expect(all).toBeGreaterThan(0);

	await page.getByRole('link', { name: 'Perlu revisi', exact: true }).click();
	await expect(page).toHaveURL(/status=revision_required/);
	await expect(page.getByRole('link', { name: 'Perlu revisi', exact: true })).toHaveAttribute(
		'aria-current',
		'true',
	);
	for (const badge of await page.locator('main table tbody tr td span').all()) {
		const text = (await badge.textContent()) ?? '';
		if (text.trim()) {
			expect(text.toLowerCase()).toContain('perlu revisi');
		}
	}

	const stored = await page.evaluate(() => ({
		local: window.localStorage.length,
		session: window.sessionStorage.length,
	}));
	expect(stored).toEqual({ local: 0, session: 0 });
});

test('a draft goes writer to CFP and comes back as a revision', async ({ page }) => {
	test.slow();
	// Every Submit and Send Back asks to confirm first.
	page.on('dialog', (dialog) => dialog.accept());
	const title = `Draf uji ${randomTag()}`;

	await signIn(page, 'writer');
	await page.goto('/dashboard/artikel/baru');
	await page.getByLabel('Judul artikel').fill(title);
	await page.getByLabel('Ringkasan (excerpt)').fill('Ringkasan singkat untuk pengujian.');
	const body = page.getByRole('textbox', { name: 'Isi artikel' });
	await body.click();
	await page.keyboard.type('Paragraf pertama untuk pengujian alur redaksi.');
	await page.getByLabel('Saran kategori').selectOption({ index: 1 });
	await page.getByRole('button', { name: 'Simpan draf' }).click();

	await page.waitForURL(/\/dashboard\/artikel\/[^/]+$/);
	await expect(page.locator('h1')).toHaveText(title);
	await expect(page.getByText('Draf', { exact: true }).first()).toBeVisible();

	await page.getByRole('button', { name: 'Kirim untuk ditinjau' }).click();
	await page.waitForURL(/\/dashboard\/artikel$/);
	await expect(page.locator('main table tbody')).toContainText(title);

	await signOut(page);
	await signIn(page, 'cfp');
	await page.goto('/dashboard/tinjau');
	const queued = page.locator('main table tbody tr').filter({ hasText: title });
	await expect(queued).toHaveCount(1);
	await queued.getByRole('button', { name: 'Buka' }).click();

	await page.waitForURL(/\/dashboard\/tinjau\/[^/]+$/);
	await expect(page.locator('h1')).toHaveText(title);
	await expect(page.getByText('Paragraf pertama untuk pengujian alur redaksi.')).toBeVisible();
	await page.getByLabel('Umpan balik (wajib)').fill('Mohon tambahkan sumber data.');
	await page.getByRole('button', { name: 'Kembalikan untuk revisi' }).click();
	await page.waitForURL(/\/dashboard\/tinjau$/);

	await signOut(page);
	await signIn(page, 'writer');
	await page.goto('/dashboard/revisi');
	await expect(page.getByRole('region', { name: title })).toContainText(
		'Mohon tambahkan sumber data.',
	);
});

for (const width of [360, 390, 1280]) {
	test(`no horizontal page scroll at ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await signIn(page, 'admin');
		for (const [path] of PAGES.admin) {
			await page.goto(path);
			await expectNoHorizontalScroll(page);
		}
	});
}

test('below 1024 px the sidebar is a Menu sheet', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await signIn(page, 'admin');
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
		await expect(page.locator('h1')).toHaveText('Akun pengguna');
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
		await page.goto('/dashboard/publikasi');
		await expect(page).toHaveURL(/\/dashboard\/masuk\?ke=%2Fdashboard%2Fpublikasi$/);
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
