import { describe, expect, it, vi } from 'vitest';

import type { ArticleSummary, CategoryNode, MenuItem, ProductSection } from '@/types';

vi.mock('./articles', () => ({ getArticlesInCategories: vi.fn() }));
vi.mock('./categories', () => ({ getCategoryTree: vi.fn() }));
vi.mock('./comparison', () => ({
	getComparisonSections: vi.fn(),
	isComparisonEnabled: vi.fn(),
}));
vi.mock('./navigation', () => ({ getSiteNavigation: vi.fn() }));

const { buildSiteMenu } = await import('./menu');

const pinjaman: CategoryNode = {
	id: 'cat-1',
	slug: 'pinjaman',
	name: 'Pinjaman',
	parentSlug: null,
	parentName: null,
	description: null,
	navOrder: 1,
	children: [
		{
			id: 'cat-2',
			slug: 'pinjaman-kpr',
			name: 'KPR',
			parentSlug: 'pinjaman',
			parentName: 'Pinjaman',
		},
	],
};
const karier: CategoryNode = {
	id: 'cat-3',
	slug: 'karier',
	name: 'Karier',
	parentSlug: null,
	parentName: null,
	description: null,
	navOrder: 2,
	children: [],
};
const TREE = [pinjaman, karier];

function section(overrides: Partial<ProductSection>): ProductSection {
	return {
		id: overrides.slug ?? 's',
		slug: 's',
		name: 'S',
		parentSlug: null,
		parentName: null,
		description: null,
		navOrder: 1,
		children: [],
		productCount: 1,
		seo: null,
		...overrides,
	};
}

const SECTIONS = [
	section({ slug: 'pinjaman', name: 'Pinjaman' }),
	section({
		slug: 'jaminan-bpkb',
		name: 'Jaminan BPKB',
		parentSlug: 'pinjaman',
		parentName: 'Pinjaman',
	}),
	section({ slug: 'asuransi-mobil', name: 'Asuransi Mobil' }),
];

function link(label: string, url: string): MenuItem {
	return { label, url, categories: [] };
}

function topic(label: string, category: CategoryNode): MenuItem {
	return { label, url: null, categories: [category] };
}

const ITEMS: MenuItem[] = [
	link('Berita', '/terbaru'),
	link('Produk', '/penyedia'),
	link('Bandingkan', '/bandingkan'),
	link('Kalkulator', '/kalkulator/cicilan-kredit'),
	link('Kamus', '/kamus-keuangan'),
	topic('Pinjaman', pinjaman),
	topic('Karier', karier),
];

const LATEST = new Map<string, ArticleSummary[]>([
	['pinjaman', [{ slug: 'cek-izin-ojk', title: 'Cara mengecek izin OJK' } as ArticleSummary]],
]);

describe('buildSiteMenu (ADR-0028)', () => {
	it('puts items with a URL in the brand row and items with categories in the topic row', () => {
		const menu = buildSiteMenu({
			items: ITEMS,
			tree: TREE,
			comparison: { sections: SECTIONS },
			latest: LATEST,
		});
		expect(menu.links).toEqual([
			{ label: 'Berita', href: '/terbaru', highlighted: false },
			{ label: 'Produk', href: '/penyedia', highlighted: false },
			// Only the comparison index is highlighted (client request; CMS-32 pending).
			{ label: 'Bandingkan', href: '/bandingkan', highlighted: true },
			{ label: 'Kalkulator', href: '/kalkulator/cicilan-kredit', highlighted: false },
			{ label: 'Kamus', href: '/kamus-keuangan', highlighted: false },
		]);
		expect(menu.topics.map((group) => group.label)).toEqual(['Pinjaman', 'Karier']);
	});

	it('fills a topic panel from the tree, the comparison sections and the newest articles', () => {
		const menu = buildSiteMenu({
			items: ITEMS,
			tree: TREE,
			comparison: { sections: SECTIONS },
			latest: LATEST,
		});
		expect(menu.topics[0]).toEqual({
			label: 'Pinjaman',
			href: '/kategori/pinjaman',
			subtopics: [{ label: 'KPR', href: '/kategori/pinjaman/pinjaman-kpr' }],
			// The topic's own section, the sections under it, then the calculators.
			tools: [
				{ label: 'Bandingkan Pinjaman', href: '/bandingkan/pinjaman' },
				{ label: 'Bandingkan Jaminan BPKB', href: '/bandingkan/jaminan-bpkb' },
				{ label: 'Kalkulator Cicilan Kredit', href: '/kalkulator/cicilan-kredit' },
			],
			latest: [{ label: 'Cara mengecek izin OJK', href: '/artikel/cek-izin-ojk' }],
		});
		// No sub-topics, tools or articles: only "Semua Karier" will show.
		expect(menu.topics[1]).toEqual({
			label: 'Karier',
			href: '/kategori/karier',
			subtopics: [],
			tools: [],
			latest: [],
		});
	});

	it('leaves the comparison links and tools out while comparison is off (p3 AC2)', () => {
		const menu = buildSiteMenu({ items: ITEMS, tree: TREE, comparison: null, latest: LATEST });
		expect(menu.links.map((item) => item.label)).toEqual(['Berita', 'Kamus']);
		expect(menu.topics[0]?.tools).toEqual([]);
	});

	it('drops the comparison button when there is nothing to compare', () => {
		const menu = buildSiteMenu({
			items: ITEMS,
			tree: TREE,
			comparison: { sections: [] },
			latest: LATEST,
		});
		expect(menu.links.some((item) => item.highlighted)).toBe(false);
	});

	it('refuses external or protocol-relative URLs and unknown topics', () => {
		const unknown: CategoryNode = { ...karier, slug: 'tidak-ada' };
		const menu = buildSiteMenu({
			items: [
				link('Luar', 'https://example.com'),
				link('Relatif', '//example.com'),
				link('Kamus', '/kamus-keuangan'),
				topic('Hilang', unknown),
			],
			tree: TREE,
			comparison: null,
			latest: new Map(),
		});
		expect(menu).toEqual({
			links: [{ label: 'Kamus', href: '/kamus-keuangan', highlighted: false }],
			topics: [],
		});
	});

	it('falls back to the topic tree and Tentang Kami without a CMS menu', () => {
		const menu = buildSiteMenu({ items: [], tree: TREE, comparison: null, latest: new Map() });
		expect(menu.links).toEqual([
			{ label: 'Tentang Kami', href: '/tentang-kami', highlighted: false },
		]);
		expect(menu.topics.map((group) => group.label)).toEqual(['Pinjaman', 'Karier']);
	});
});
