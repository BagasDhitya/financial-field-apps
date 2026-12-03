import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalScroll, expectNoSeriousA11yViolations } from './helpers';

/** The brand row's links, as on the reference site (ADR-0028); Bandingkan is the button. */
const LINKS: [label: string, href: string][] = [
	['Berita', '/terbaru'],
	['Edukasi', '/kategori/edukasi'],
	['Produk', '/penyedia'],
	['Kalkulator', '/kalkulator/cicilan-kredit'],
	['Kamus', '/kamus-keuangan'],
	['Suara', '/suara'],
];

/** The topic row (ADR-0028). */
const TOPICS = [
	'Tabungan',
	'Pinjaman',
	'Investasi',
	'Asuransi',
	'Bisnis',
	'Karier',
	'Hari Tua',
	'Pajak',
];

/** The categories the reference site doesn't have (ADR-0028): gone, so 404. */
const REMOVED = [
	'/kategori/pajak/pajak-pribadi',
	'/kategori/pinjaman/pinjaman-kta',
	'/kategori/investasi/investasi-kripto',
	'/kategori/karier/karier-pajak',
	'/kategori/bisnis/bisnis-legalitas',
];

function topicRow(page: Page) {
	return page.getByRole('navigation', { name: 'Topik berita' });
}

function topicButton(page: Page, name: string) {
	return topicRow(page).getByRole('button', { name, exact: true });
}

async function panelOf(page: Page, name: string) {
	const id = await topicButton(page, name).getAttribute('aria-controls');
	return page.locator(`[id="${id}"]`);
}

test('the brand row: wordmark, tagline, the links and the Bandingkan button (ADR-0028)', async ({
	page,
}) => {
	await page.goto('/');
	const banner = page.getByRole('banner');
	await expect(banner.getByText('Referensi Terbaik Keuangan Personal Anda')).toBeVisible();
	const nav = page.getByRole('navigation', { name: 'Utama' });
	await expect(nav.getByRole('link')).toHaveText(LINKS.map(([label]) => label));
	for (const [label, href] of LINKS) {
		await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute(
			'href',
			href,
		);
	}
	// Panduan and Tentang Kami are not in the header; their pages and the footer stay.
	await expect(banner.getByText('Panduan', { exact: true })).toHaveCount(0);
	await expect(banner.getByText('Tentang Kami', { exact: true })).toHaveCount(0);
	await expect(
		page.getByRole('contentinfo').getByRole('link', { name: 'Redaksi' }),
	).toBeVisible();

	// The current page is marked.
	await nav.getByRole('link', { name: 'Kamus', exact: true }).click();
	await expect(page).toHaveURL(/\/kamus-keuangan$/);
	await expect(
		page.getByRole('navigation', { name: 'Utama' }).getByRole('link', { name: 'Kamus' }),
	).toHaveAttribute('aria-current', 'page');
});

test('Bandingkan is the filled button, on desktop and in the sheet (client request)', async ({
	page,
}) => {
	const filled = 'rgb(0, 58, 160)';
	await page.goto('/');
	const button = page.getByRole('banner').getByRole('link', { name: 'Bandingkan', exact: true });
	await expect(button).toHaveAttribute('href', '/bandingkan');
	await expect(button).toHaveCSS('background-color', filled);
	await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');

	await page.setViewportSize({ width: 390, height: 844 });
	await page.getByRole('button', { name: 'Menu' }).click();
	const sheet = page.getByRole('dialog', { name: 'Menu' });
	await expect(sheet.getByRole('link', { name: 'Bandingkan', exact: true })).toHaveCSS(
		'background-color',
		filled,
	);
});

test('the topic row opens a panel: Subtopik, Alat, Terbaru and Semua (ADR-0028)', async ({
	page,
}) => {
	await page.goto('/');
	await expect(topicRow(page).getByRole('button')).toHaveText(TOPICS);
	await topicButton(page, 'Pinjaman').click();
	const panel = await panelOf(page, 'Pinjaman');
	await expect(panel.locator('p.type-label')).toHaveText([
		'Subtopik',
		'Alat',
		'Terbaru di Pinjaman',
	]);
	const columns = panel.locator('ul');
	await expect(columns.nth(0).getByRole('link')).toHaveText([
		'KPR',
		'Pinjaman Pendidikan',
		'Pinjaman Lainnya',
	]);
	await expect(columns.nth(1).getByRole('link')).toHaveText([
		'Bandingkan Pinjaman',
		'Bandingkan Jaminan BPKB',
		'Bandingkan Kredit Mobil',
		'Kalkulator Cicilan Kredit',
	]);
	await expect(columns.nth(2).getByRole('link')).toHaveCount(3);
	await expect(panel.getByRole('link', { name: 'Semua Pinjaman' })).toHaveAttribute(
		'href',
		'/kategori/pinjaman',
	);
	await expectNoSeriousA11yViolations(page);

	// Opening another topic closes the first; a column shows only with links.
	await topicButton(page, 'Tabungan').click();
	await expect(topicButton(page, 'Pinjaman')).toHaveAttribute('aria-expanded', 'false');
	const tabungan = await panelOf(page, 'Tabungan');
	await expect(tabungan.locator('p.type-label')).toHaveText(['Subtopik']);
	await expect(tabungan.getByRole('link')).toHaveText([
		'Tabungan Digital',
		'Deposito',
		'Tabungan Valas',
		'Tabungan Berjangka',
		'Semua Tabungan',
	]);
	await topicButton(page, 'Karier').click();
	await expect((await panelOf(page, 'Karier')).locator('p.type-label')).toHaveText([
		'Terbaru di Karier',
	]);

	// A link lands on its page and closes the panel; the topic is then current.
	await topicButton(page, 'Pinjaman').click();
	await (await panelOf(page, 'Pinjaman')).getByRole('link', { name: 'Semua Pinjaman' }).click();
	await expect(page).toHaveURL(/\/kategori\/pinjaman$/);
	await expect(topicButton(page, 'Pinjaman')).toHaveAttribute('aria-expanded', 'false');
	await expect(topicButton(page, 'Pinjaman')).toHaveAttribute('data-current', '');
});

test('topic panel: keyboard open, Escape closes, focus returns, no hover (AC3)', async ({
	page,
}) => {
	await page.goto('/');
	const trigger = topicButton(page, 'Pajak');
	await trigger.hover();
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await trigger.focus();
	await page.keyboard.press('Enter');
	await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	await expect(
		(await panelOf(page, 'Pajak')).getByRole('link', { name: 'SPT Tahunan', exact: true }),
	).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await expect(trigger).toBeFocused();

	await page.keyboard.press('Space');
	await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	await page.mouse.click(5, 790);
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('below 768 px the topics are links in a row that scrolls sideways', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	const row = topicRow(page);
	await expect(row.getByRole('button')).toHaveCount(0);
	await expect(row.getByRole('link')).toHaveText(TOPICS);
	await expect(row.getByRole('link', { name: 'Hari Tua' })).toHaveAttribute(
		'href',
		'/kategori/hari-tua',
	);
	await expectNoHorizontalScroll(page);
});

for (const width of [360, 390, 768]) {
	test(`Menu sheet at ${width} px: the links, then the topics, one open at a time`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto('/');
		await expectNoHorizontalScroll(page);
		await page.getByRole('button', { name: 'Menu' }).click();
		const sheet = page.getByRole('dialog', { name: 'Menu' });
		await expect(sheet).toBeVisible();
		const lists = sheet.locator('nav > ul');
		await expect(lists.first().locator(':scope > li > a')).toHaveText([
			'Berita',
			'Edukasi',
			'Produk',
			'Bandingkan',
			'Kalkulator',
			'Kamus',
			'Suara',
		]);
		await expect(sheet.getByText('Topik', { exact: true })).toBeVisible();
		await expect(
			lists.nth(1).locator(':scope > li > details > summary, :scope > li > a'),
		).toHaveText(TOPICS);
		// Karier has no sub-topics: a plain link.
		await expect(
			lists.nth(1).getByRole('link', { name: 'Karier', exact: true }),
		).toHaveAttribute('href', '/kategori/karier');

		await sheet.locator('summary', { hasText: /^Pinjaman$/ }).click();
		await expect(sheet.getByRole('link', { name: 'Semua Pinjaman' })).toBeVisible();
		await expect(sheet.getByRole('link', { name: 'KPR', exact: true })).toBeVisible();
		await sheet.locator('summary', { hasText: /^Hari Tua$/ }).click();
		await expect(sheet.getByRole('link', { name: 'KPR', exact: true })).toBeHidden();
		await expect(
			sheet.getByRole('link', { name: 'Perawatan Lansia', exact: true }),
		).toBeVisible();
		await expectNoHorizontalScroll(page);
		await page.keyboard.press('Escape');
		await expect(sheet).toBeHidden();
	});
}

test('a link in the sheet closes it, even to the page already shown', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/terbaru');
	await page.getByRole('button', { name: 'Menu' }).click();
	const sheet = page.getByRole('dialog', { name: 'Menu' });
	await sheet.getByRole('link', { name: 'Berita', exact: true }).click();
	await expect(sheet).toBeHidden();
	await expect(page).toHaveURL(/\/terbaru$/);
});

test('Suara is "Segera hadir": noindex, out of the sitemap (ADR-0028)', async ({ page }) => {
	const response = await page.goto('/suara');
	expect(response?.status()).toBe(200);
	await expect(page.locator('h1')).toHaveText('Segera hadir');
	await expect(page.getByRole('main').getByText('Suara', { exact: true })).toBeVisible();
	await expect(page.getByRole('link', { name: 'berita terbaru' })).toHaveAttribute(
		'href',
		'/terbaru',
	);
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
	expect((await page.request.get('/suara/halaman/2')).status()).toBe(404);
	const sitemap = await (await page.request.get('/sitemaps/pages.xml')).text();
	expect(sitemap).not.toContain('/suara</loc>');
	// The columns stay readable as articles.
	expect((await page.request.get('/artikel/kolom-pensiun-adalah-bab-baru')).status()).toBe(200);
});

test('the topic tree matches the reference site (ADR-0028)', async ({ page }) => {
	for (const path of REMOVED) {
		expect((await page.request.get(path)).status(), path).toBe(404);
	}
	await page.goto('/kategori/tabungan');
	await expect(
		page.getByRole('main').getByRole('link', { name: 'Tabungan Valas' }),
	).toHaveAttribute('href', '/kategori/tabungan/tabungan-valas');
});

test('no search in the header or the mobile menu; /cari still works (client request)', async ({
	page,
}) => {
	await page.goto('/');
	await expect(page.getByRole('banner').getByRole('search')).toHaveCount(0);

	// Mobile (2026-11-19): no search icon in the header bar, no field in the Menu sheet.
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	const banner = page.getByRole('banner');
	await expect(banner.getByRole('link', { name: 'Cari' })).toHaveCount(0);
	await expect(banner.locator('a[href^="/cari"]')).toHaveCount(0);
	await page.getByRole('button', { name: 'Menu' }).click();
	const sheet = page.getByRole('dialog', { name: 'Menu' });
	await expect(sheet).toBeVisible();
	await expect(sheet.getByRole('search')).toHaveCount(0);
	await expect(sheet.getByRole('searchbox')).toHaveCount(0);

	const response = await page.goto('/cari?q=pajak');
	expect(response?.status()).toBe(200);
	await expect(page.getByRole('main').getByRole('searchbox')).toBeVisible();
});

test("the footer's Tentang column is the Menus sheet's Footer list", async ({ page }) => {
	await page.goto('/');
	const tentang = page.getByRole('navigation', { name: 'Footer' });
	await expect(tentang.getByRole('link')).toHaveText([
		'Redaksi',
		'Metodologi',
		'Kebijakan Editorial',
		'Pengungkapan Afiliasi',
		'Kebijakan Privasi',
		'Hubungi Kami',
	]);
	await expect(tentang.getByRole('link', { name: 'Metodologi' })).toHaveAttribute(
		'href',
		'/tentang-kami/metodologi-perbandingan',
	);
	// The other columns stay.
	await expect(page.getByRole('navigation', { name: 'Topik' }).getByRole('link')).not.toHaveCount(
		0,
	);
	await expect(
		page.getByRole('navigation', { name: 'Alat dan referensi' }).getByRole('link'),
	).not.toHaveCount(0);
});

test('skip link moves focus to the content (REQ-A11Y-002)', async ({ page }) => {
	await page.goto('/');
	await page.keyboard.press('Tab');
	await expect(page.getByRole('link', { name: 'Langsung ke konten' })).toBeFocused();
});
