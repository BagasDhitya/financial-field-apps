import { expect, test } from '@playwright/test';

import { expectNoHorizontalScroll, expectNoSeriousA11yViolations } from './helpers';

/** The client's Menus sheet, column B "Header": Berita's hierarchy (REF-menus-sheet, ADR-0026). */
/** Each group's own category page: its heading in the panel. */
const GROUP_PAGES: Record<string, string> = {
	Tabungan: '/kategori/tabungan',
	Pinjaman: '/kategori/pinjaman',
	Investasi: '/kategori/investasi',
	Asuransi: '/kategori/asuransi',
	Bisnis: '/kategori/bisnis',
	Karier: '/kategori/karier',
	'Hari Tua': '/kategori/hari-tua',
	Pajak: '/kategori/pajak',
};

const GROUPS: [group: string, links: [label: string, href: string][]][] = [
	[
		'Tabungan',
		[
			['Digital', '/kategori/tabungan/tabungan-digital'],
			['Deposito', '/kategori/tabungan/tabungan-deposito'],
			['Valas', '/kategori/tabungan/tabungan-valas'],
			['Berjangka', '/kategori/tabungan/tabungan-berjangka'],
		],
	],
	[
		'Pinjaman',
		[
			['Kartu Kredit', '/kategori/kartu-kredit'],
			['KTA', '/kategori/pinjaman/pinjaman-kta'],
			['KPR', '/kategori/pinjaman/pinjaman-kpr'],
			['Kredit Kendaraan', '/kategori/pinjaman/pinjaman-kendaraan'],
			['Kredit BPKB', '/kategori/pinjaman/pinjaman-bpkb'],
			['Gadai', '/kategori/pinjaman/pinjaman-gadai'],
			['Pinjaman Daring', '/kategori/pinjaman/pinjaman-daring'],
		],
	],
	[
		'Investasi',
		[
			['Reksa Dana', '/kategori/investasi/investasi-reksa-dana'],
			['SBN', '/kategori/investasi/investasi-sbn'],
			['Valas', '/kategori/investasi/investasi-saham-valas'],
			['Kripto', '/kategori/investasi/investasi-kripto'],
		],
	],
	[
		'Asuransi',
		[
			['Kesehatan', '/kategori/asuransi/asuransi-kesehatan'],
			['Jiwa', '/kategori/asuransi/asuransi-jiwa'],
			['Kendaraan', '/kategori/asuransi/asuransi-kendaraan'],
			['Umum', '/kategori/asuransi/asuransi-umum'],
			['Pendidikan', '/kategori/asuransi/asuransi-pendidikan'],
		],
	],
	[
		'Bisnis',
		[
			['Modal Usaha', '/kategori/bisnis/bisnis-pembiayaan'],
			['Legalitas', '/kategori/bisnis/bisnis-legalitas'],
		],
	],
	[
		'Karier',
		[
			['Penghasilan & Gaji', '/kategori/penghasilan'],
			['Pajak', '/kategori/karier/karier-pajak'],
		],
	],
	[
		'Hari Tua',
		[
			['Warisan', '/kategori/warisan'],
			['Pajak', '/kategori/hari-tua/hari-tua-pajak'],
			['Pemakaman', '/kategori/warisan/warisan-pemakaman'],
			['Pensiun', '/kategori/pensiun'],
			['Perawatan Lansia', '/kategori/hari-tua/hari-tua-perawatan'],
		],
	],
	[
		'Pajak',
		[
			['Pribadi', '/kategori/pajak/pajak-pribadi'],
			['Perusahaan', '/kategori/pajak/pajak-perusahaan'],
			['Properti', '/kategori/pajak/pajak-properti'],
		],
	],
];

test('Berita panel: keyboard open, Escape closes, focus returns (AC3)', async ({ page }) => {
	await page.goto('/');
	const trigger = page.getByRole('button', { name: 'Berita', exact: true });
	await trigger.focus();
	await page.keyboard.press('Enter');
	await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	await expect(
		page
			.getByRole('navigation', { name: 'Utama' })
			.getByRole('link', { name: 'Pribadi', exact: true }),
	).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await expect(trigger).toBeFocused();

	await page.keyboard.press('Space');
	await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	await page.mouse.click(5, 700);
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('topic panel closes on navigation', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Berita', exact: true }).click();
	await page
		.getByRole('navigation', { name: 'Utama' })
		.getByRole('link', { name: 'Investasi', exact: true })
		.click();
	await expect(page).toHaveURL(/\/kategori\/investasi$/);
	await expect(page.getByRole('button', { name: 'Berita', exact: true })).toHaveAttribute(
		'aria-expanded',
		'false',
	);
});

test('hover alone does not open the panel', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Berita', exact: true }).hover();
	await expect(page.getByRole('button', { name: 'Berita', exact: true })).toHaveAttribute(
		'aria-expanded',
		'false',
	);
});

test("the menu row follows the client's Menus sheet, column Top (ADR-0026)", async ({ page }) => {
	await page.goto('/');
	const nav = page.getByRole('navigation', { name: 'Utama' });
	await expect(nav.locator(':scope > ul > li')).toHaveText([
		/^Berita/,
		/^Edukasi/,
		/^Produk/,
		/^Bandingkan/,
		/^Kalkulator/,
		/^Kamus/,
		/^Suara/,
	]);
	// Panduan and Tentang Kami left the menu; their pages and the footer stay.
	await expect(nav.getByText('Panduan', { exact: true })).toHaveCount(0);
	await expect(nav.getByText('Tentang Kami', { exact: true })).toHaveCount(0);
	await expect(
		page.getByRole('contentinfo').getByRole('link', { name: 'Redaksi' }),
	).toBeVisible();

	const bandingkan = nav.getByRole('button', { name: 'Bandingkan', exact: true });
	await bandingkan.click();
	await expect(bandingkan).toHaveAttribute('aria-expanded', 'true');
	await expect(nav.getByRole('link', { name: 'Pinjaman', exact: true })).toHaveAttribute(
		'href',
		'/bandingkan/pinjaman',
	);
	await expect(nav.getByRole('link', { name: 'Jaminan BPKB', exact: true })).toHaveAttribute(
		'href',
		'/bandingkan/jaminan-bpkb',
	);

	// Opening another entry closes the first. Produk is the provider list.
	const produk = nav.getByRole('button', { name: 'Produk', exact: true });
	await produk.click();
	await expect(bandingkan).toHaveAttribute('aria-expanded', 'false');
	await expect(nav.getByRole('link', { name: 'Semua penyedia' })).toHaveAttribute(
		'href',
		'/penyedia',
	);

	await expect(nav.getByRole('link', { name: 'Kamus', exact: true })).toHaveAttribute(
		'href',
		'/kamus-keuangan',
	);
	await expect(nav.getByRole('link', { name: 'Suara', exact: true })).toHaveAttribute(
		'href',
		'/suara',
	);

	await nav.getByRole('button', { name: 'Edukasi', exact: true }).click();
	await nav.getByRole('link', { name: 'Pinjaman Kredit', exact: true }).click();
	await expect(page).toHaveURL(/\/kategori\/edukasi\/edukasi-pinjaman-kredit$/);
	await expect(page.locator('h1')).toHaveText('Pinjaman Kredit');
});

test("Berita's panel is the Menus sheet's hierarchy, column Header (ADR-0026)", async ({
	page,
}) => {
	await page.goto('/');
	// One menu row: no second row of groups.
	await expect(page.getByRole('navigation', { name: 'Kategori' })).toHaveCount(0);
	await expect(page.getByRole('banner').locator('nav:visible')).toHaveCount(1);
	const nav = page.getByRole('navigation', { name: 'Utama' });
	const berita = nav.getByRole('button', { name: 'Berita', exact: true });
	await berita.click();
	const panel = nav.locator(`#${await berita.getAttribute('aria-controls')}`);
	const columns = panel.locator(':scope > div > ul').first().locator(':scope > li');
	await expect(columns.locator(':scope > a')).toHaveText(GROUPS.map(([group]) => group));
	for (const [index, [group, links]] of GROUPS.entries()) {
		const column = columns.nth(index);
		await expect(column.locator(':scope > a')).toHaveAttribute(
			'href',
			GROUP_PAGES[group] ?? '',
		);
		await expect(column.locator('ul > li > a')).toHaveText(links.map(([label]) => label));
		for (const [label, href] of links) {
			await expect(column.getByRole('link', { name: label, exact: true })).toHaveAttribute(
				'href',
				href,
			);
		}
	}
	await expect(panel.getByRole('link', { name: 'Terbaru', exact: true })).toBeVisible();
	await expectNoSeriousA11yViolations(page);

	// A link lands on its category page and closes the panel.
	await panel.getByRole('link', { name: 'Pribadi', exact: true }).click();
	await expect(page).toHaveURL(/\/kategori\/pajak\/pajak-pribadi$/);
	await expect(page.locator('h1')).toHaveText('Pribadi');
	await expect(nav.getByRole('button', { name: 'Berita', exact: true })).toHaveAttribute(
		'aria-expanded',
		'false',
	);
});

for (const width of [360, 390, 768]) {
	test(`Menu sheet at ${width} px: the menu row, Berita's groups, then the trust links`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto('/');
		await expectNoHorizontalScroll(page);
		await page.getByRole('button', { name: 'Menu' }).click();
		const sheet = page.getByRole('dialog', { name: 'Menu' });
		await expect(sheet).toBeVisible();
		const entries = sheet.locator('nav > ul').first();
		await expect(entries.locator(':scope > li')).toHaveText([
			/^Berita/,
			/^Edukasi/,
			/^Produk/,
			/^Bandingkan/,
			/^Kalkulator/,
			/^Kamus/,
			/^Suara/,
		]);

		// Berita holds the groups; one group open at a time.
		await entries.locator('summary', { hasText: /^Berita$/ }).click();
		const berita = entries.locator(':scope > li > details', {
			has: page.locator('summary', { hasText: /^Berita$/ }),
		});
		await expect(berita.locator('details > summary')).toHaveText(
			GROUPS.map(([group]) => group),
		);
		await berita.locator('summary', { hasText: /^Pinjaman$/ }).click();
		await expect(sheet.getByRole('link', { name: 'Gadai', exact: true })).toBeVisible();
		await berita.locator('summary', { hasText: /^Hari Tua$/ }).click();
		await expect(sheet.getByRole('link', { name: 'Gadai', exact: true })).toBeHidden();
		await expect(
			sheet.getByRole('link', { name: 'Perawatan Lansia', exact: true }),
		).toBeVisible();

		for (const name of ['Redaksi', 'Kebijakan Editorial', 'Hubungi Kami']) {
			await expect(sheet.getByRole('link', { name, exact: true })).toBeAttached();
		}
		await expectNoHorizontalScroll(page);
		await page.keyboard.press('Escape');
		await expect(sheet).toBeHidden();
	});
}

test('Suara lists the opinion columns (ADR-0026)', async ({ page }) => {
	const response = await page.goto('/suara');
	expect(response?.status()).toBe(200);
	await expect(page.locator('h1')).toHaveText('Suara');
	await expect(page.locator('main article')).not.toHaveCount(0);
	await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
	const sitemap = await (await page.request.get('/sitemaps/pages.xml')).text();
	expect(sitemap).toContain('/suara</loc>');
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

test('skip link moves focus to the content (REQ-A11Y-002)', async ({ page }) => {
	await page.goto('/');
	await page.keyboard.press('Tab');
	await expect(page.getByRole('link', { name: 'Langsung ke konten' })).toBeFocused();
});

test('Bandingkan is the highlighted menu entry, on desktop and mobile (client request)', async ({
	page,
}) => {
	const filled = 'rgb(0, 58, 160)';
	const paper = 'rgb(255, 255, 255)';

	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/');
	const nav = page.getByRole('navigation', { name: 'Utama' });
	const bandingkan = nav.getByRole('button', { name: 'Bandingkan', exact: true });
	await expect(bandingkan).toHaveCSS('background-color', filled);
	await expect(bandingkan).toHaveCSS('color', paper);
	// No other entry is filled.
	for (const name of ['Berita', 'Edukasi', 'Produk', 'Kalkulator']) {
		await expect(nav.getByRole('button', { name, exact: true })).not.toHaveCSS(
			'background-color',
			filled,
		);
	}
	// Keyboard: it is still a disclosure button that opens and closes.
	await bandingkan.focus();
	await page.keyboard.press('Enter');
	await expect(bandingkan).toHaveAttribute('aria-expanded', 'true');
	await expect(nav.getByRole('link', { name: 'Semua perbandingan' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(bandingkan).toHaveAttribute('aria-expanded', 'false');
	await expect(bandingkan).toBeFocused();

	await page.setViewportSize({ width: 390, height: 844 });
	await page.getByRole('button', { name: 'Menu' }).click();
	const sheet = page.getByRole('dialog', { name: 'Menu' });
	const row = sheet.locator('summary', { hasText: /^Bandingkan$/ });
	await expect(row).toHaveCSS('background-color', filled);
	await row.click();
	await expect(sheet.getByRole('link', { name: 'Jaminan BPKB', exact: true })).toBeVisible();
});
