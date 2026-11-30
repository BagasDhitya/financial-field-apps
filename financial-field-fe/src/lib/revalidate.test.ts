import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REVALIDATE } from './revalidate';

const APP = path.resolve(__dirname, '../app');

/**
 * Route files must use literals (static analysis), so they are checked here.
 * Public pages sit in the (site) route group (ADR-0027).
 */
const ROUTES: [string, number][] = [
	['(site)/page.tsx', REVALIDATE.home],
	['(site)/artikel/[slug]/page.tsx', REVALIDATE.article],
	['(site)/kategori/[...segments]/page.tsx', REVALIDATE.categoryListing],
	['(site)/tag/[slug]/[[...paging]]/page.tsx', REVALIDATE.archive],
	['(site)/terbaru/[[...paging]]/page.tsx', REVALIDATE.archive],
	['(site)/wawancara/[[...paging]]/page.tsx', REVALIDATE.archive],
	['(site)/suara/[[...paging]]/page.tsx', REVALIDATE.archive],
	['(site)/video/[[...paging]]/page.tsx', REVALIDATE.archive],
	['(site)/peninjau/[slug]/page.tsx', REVALIDATE.archive],
	['(site)/saham/[symbol]/page.tsx', REVALIDATE.archive],
	['(site)/tentang-kami/[[...slug]]/page.tsx', REVALIDATE.staticPage],
	['(site)/hubungi-kami/page.tsx', REVALIDATE.staticPage],
	['(site)/kamus-keuangan/page.tsx', REVALIDATE.staticPage],
	['(site)/bandingkan/page.tsx', REVALIDATE.comparison],
	['(site)/bandingkan/[slug]/page.tsx', REVALIDATE.comparison],
	['(site)/produk/[slug]/page.tsx', REVALIDATE.comparison],
	['(site)/penyedia/page.tsx', REVALIDATE.comparison],
	['(site)/penyedia/[slug]/page.tsx', REVALIDATE.comparison],
	['og/artikel/[slug]/route.tsx', REVALIDATE.article],
	['sitemap.xml/route.ts', REVALIDATE.sitemap],
	['sitemaps/[file]/route.ts', REVALIDATE.sitemap],
];

describe('route revalidate literals match REVALIDATE', () => {
	it.each(ROUTES)('%s', (file, expected) => {
		const source = readFileSync(path.join(APP, file), 'utf8');
		const match = source.match(/export const revalidate = ([\d_]+);/);
		expect(match?.[1]?.replace(/_/g, '')).toBe(String(expected));
	});
});
