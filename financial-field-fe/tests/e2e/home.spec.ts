import { expect, test } from '@playwright/test';

import { expectNoHorizontalScroll, expectNoSeriousA11yViolations } from './helpers';

/**
 * The home page as on the reference site (ADR-0028): the commission note, the
 * banner, "Sorotan" with "Pilihan redaksi", "Artikel terbaru" and "Populer
 * minggu ini" beside the rail, then "Mengapa Financial Field".
 */

test('the sections come in the reference order, and no article appears twice', async ({ page }) => {
	await page.goto('/');
	const order = await page.evaluate(() => {
		const all = Array.from(document.querySelectorAll('main *'));
		return [
			'main p.type-meta',
			'[data-ad-placement="home-banner"]',
			'#sorotan',
			'#terbaru',
			'#populer',
			'main aside',
			'#kepercayaan',
		].map((selector) => {
			const node = document.querySelector(selector);
			return node ? all.indexOf(node) : -1;
		});
	});
	expect(order.every((index) => index >= 0)).toBe(true);
	expect([...order].sort((a, b) => a - b)).toEqual(order);

	// The lead is the first featured article; the next two are the editors' picks.
	await expect(page.locator('#sorotan a')).toHaveAttribute(
		'href',
		'/artikel/mengecek-izin-perusahaan-pembiayaan',
	);
	const picks = page.locator('[data-content-type="home_featured"]');
	await expect(picks).toHaveCount(2);
	await expect(picks.first()).toHaveAttribute('href', '/artikel/cara-membaca-slip-gaji-pph-21');
	await expect(page.locator('section[aria-labelledby="terbaru"] > ul > li')).toHaveCount(6);
	await expect(page.locator('section[aria-labelledby="populer"] > ol > li')).toHaveCount(3);

	const hrefs = await page
		.locator(
			'[data-content-type="home_lead"], [data-content-type="home_featured"], [data-content-type="home_latest"], [data-content-type="home_popular"]',
		)
		.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')));
	expect(hrefs).toHaveLength(12);
	expect(new Set(hrefs).size).toBe(hrefs.length);

	await expect(
		page.getByRole('main').getByRole('link', { name: 'Pengungkapan afiliasi', exact: true }),
	).toHaveAttribute('href', '/tentang-kami/pengungkapan-afiliasi');
	await expect(page.locator('section[aria-labelledby="kepercayaan"] li')).toHaveText([
		'Metodologi transparan',
		'Diperbarui mingguan',
		'Tanpa biaya tersembunyi',
		'Independen',
	]);
	await expectNoSeriousA11yViolations(page);
});

test('home cards trade the frame for a soft shadow; other pages keep the frame', async ({
	page,
}) => {
	await page.goto('/');
	const card = page.locator('section[aria-labelledby="terbaru"] article').first();
	await expect(card).toHaveCSS('border-top-width', '0px');
	await expect(card).toHaveCSS('box-shadow', 'rgba(0, 0, 0, 0.1) 0px 0px 10px 0px');
	await page.goto('/kategori/pajak');
	await expect(page.locator('main article').first()).toHaveCSS('border-top-width', '1px');
});

test('the banner shows its artwork with the Iklan badge, 728×90 then 320×100', async ({ page }) => {
	await page.goto('/');
	const banner = page.locator('[data-ad-placement="home-banner"]');
	await expect(banner.getByText('Iklan', { exact: true })).toBeVisible();
	let box = await banner.boundingBox();
	expect([Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)]).toEqual([728, 90]);
	await expect(banner.locator('img')).toHaveJSProperty(
		'currentSrc',
		new URL('/ads/dummy-728x90.svg', page.url()).href,
	);

	await page.setViewportSize({ width: 390, height: 844 });
	await page.reload();
	box = await banner.boundingBox();
	expect([Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)]).toEqual([320, 100]);
	await expect(banner.locator('img')).toHaveJSProperty(
		'currentSrc',
		new URL('/ads/dummy-320x100.svg', page.url()).href,
	);
	await expectNoHorizontalScroll(page);
});
