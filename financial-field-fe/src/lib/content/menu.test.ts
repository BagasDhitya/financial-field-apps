import { describe, expect, it, vi } from 'vitest';

import type { CategoryNode, CategorySummary, MenuItem, ProductSection } from '@/types';

vi.mock('./categories', () => ({ getCategoryTree: vi.fn() }));
vi.mock('./comparison', () => ({
	getComparisonSections: vi.fn(),
	getProviders: vi.fn(),
	isComparisonEnabled: vi.fn(),
}));
vi.mock('./navigation', () => ({ getSiteNavigation: vi.fn() }));

const { buildMainMenu } = await import('./menu');

const pajak: CategoryNode = {
	id: 'cat-1',
	slug: 'pajak',
	name: 'Pajak',
	parentSlug: null,
	parentName: null,
	description: null,
	navOrder: 1,
	children: [{ id: 'cat-2', slug: 'pph', name: 'PPh', parentSlug: 'pajak', parentName: 'Pajak' }],
};
const investasi: CategoryNode = {
	id: 'cat-3',
	slug: 'investasi',
	name: 'Investasi',
	parentSlug: null,
	parentName: null,
	description: null,
	navOrder: 2,
	children: [],
};
const categoriesFixture = [pajak, investasi];

const pph = pajak.children[0] as CategorySummary;
const warisan: CategorySummary = {
	id: 'cat-9',
	slug: 'warisan',
	name: 'Warisan',
	parentSlug: null,
	parentName: null,
};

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

/** A first-row item, as the CMS sends it without CMS-34 (placement `top`, no sub-items). */
function item(label: string, url: string | null, categories: CategorySummary[] = []): MenuItem {
	return { label, url, categories, placement: 'top', subItems: [] };
}

const ITEMS: MenuItem[] = [
	item('Berita', null, [pajak, investasi]),
	item('Edukasi', null, [pajak]),
	item('Bandingkan', '/bandingkan'),
	item('Penyedia', '/penyedia'),
	item('Kalkulator', '/kalkulator'),
	item('Kamus Keuangan', '/kamus-keuangan'),
	item('Tentang Kami', '/tentang-kami'),
];

const SECTIONS = [
	section({
		slug: 'pinjaman',
		name: 'Pinjaman',
		children: [
			{
				id: 'b',
				slug: 'jaminan-bpkb',
				name: 'Jaminan BPKB',
				parentSlug: 'pinjaman',
				parentName: 'Pinjaman',
			},
		],
	}),
	section({
		slug: 'jaminan-bpkb',
		name: 'Jaminan BPKB',
		parentSlug: 'pinjaman',
		parentName: 'Pinjaman',
	}),
];

describe('buildMainMenu (ADR-0022)', () => {
	it('builds every entry kind in the CMS order', () => {
		const menu = buildMainMenu({
			items: ITEMS,
			tree: categoriesFixture,
			comparison: {
				sections: SECTIONS,
				providers: [{ id: 'p', slug: 'contoh-bank', name: 'Bank Contoh', logo: null }],
			},
		});
		expect(menu.map((entry) => `${entry.kind}:${entry.label}`)).toEqual([
			'topics:Berita',
			'menu:Edukasi',
			'menu:Bandingkan',
			'menu:Penyedia',
			'menu:Kalkulator',
			'link:Kamus Keuangan',
			'menu:Tentang Kami',
		]);
		const bandingkan = menu[2];
		// Only the comparison entry is highlighted (client request; CMS-32 pending).
		expect(menu.filter((entry) => entry.highlighted).map((entry) => entry.label)).toEqual([
			'Bandingkan',
		]);
		expect(bandingkan?.kind === 'menu' && bandingkan.groups).toEqual([
			{
				heading: { label: 'Pinjaman', href: '/bandingkan/pinjaman' },
				links: [{ label: 'Jaminan BPKB', href: '/bandingkan/jaminan-bpkb' }],
			},
		]);
		const edukasi = menu[1];
		expect(edukasi?.kind === 'menu' && edukasi.groups[0]?.links).toEqual([
			{ label: 'PPh', href: '/kategori/pajak/pph' },
		]);
	});

	it('leaves the comparison entries out while comparison is off (p3 AC2)', () => {
		const menu = buildMainMenu({ items: ITEMS, tree: categoriesFixture, comparison: null });
		expect(menu.map((entry) => entry.label)).toEqual([
			'Berita',
			'Edukasi',
			'Kamus Keuangan',
			'Tentang Kami',
		]);
	});

	it('falls back to the topic tree and Tentang Kami without a CMS menu', () => {
		const menu = buildMainMenu({ items: [], tree: categoriesFixture, comparison: null });
		expect(menu.map((entry) => `${entry.kind}:${entry.label}`)).toEqual([
			'topics:Berita',
			'link:Tentang Kami',
		]);
	});

	it('refuses external or protocol-relative URLs', () => {
		const menu = buildMainMenu({
			items: [item('Luar', 'https://example.com'), item('Relatif', '//example.com')],
			tree: [],
			comparison: null,
		});
		expect(menu.map((entry) => entry.label)).toEqual(['Tentang Kami']);
	});
});

describe('buildMainMenu: the topic panel groups (ADR-0026, CMS-34)', () => {
	const pajakGroup: MenuItem = {
		label: 'Pajak',
		url: null,
		categories: [pajak],
		placement: 'topic_panel',
		subItems: [
			{ label: 'Pribadi', url: null, category: pph },
			{ label: '', url: null, category: warisan },
			{ label: 'Luar', url: 'https://example.com', category: null },
			{ label: 'Kosong', url: null, category: null },
		],
	};
	const investasiGroup: MenuItem = {
		label: 'Investasi',
		url: null,
		categories: [investasi],
		placement: 'topic_panel',
		subItems: [],
	};

	it('fills Berita with the groups, their own labels and links, in Site Navigation order', () => {
		const menu = buildMainMenu({
			items: [...ITEMS, pajakGroup, investasiGroup],
			tree: categoriesFixture,
			comparison: null,
		});
		// One row: the groups are not entries of their own.
		expect(menu.map((entry) => entry.label)).toEqual([
			'Berita',
			'Edukasi',
			'Kamus Keuangan',
			'Tentang Kami',
		]);
		const berita = menu[0];
		expect(berita?.kind === 'topics' && berita.columns).toEqual([
			{
				heading: { label: 'Pajak', href: '/kategori/pajak' },
				links: [
					// The group's label, not the category name (the client's Menus sheet).
					{ label: 'Pribadi', href: '/kategori/pajak/pph' },
					// No label: the category's name. A link may point outside its group.
					{ label: 'Warisan', href: '/kategori/warisan' },
				],
			},
			// No usable links: the category's sub-categories (none here).
			{ heading: { label: 'Investasi', href: '/kategori/investasi' }, links: [] },
		]);
		expect(berita?.kind === 'topics' && berita.views.map((view) => view.label)).toEqual([
			'Terbaru',
			'Wawancara',
			'Video',
		]);
	});

	it('shows the category tree in Berita while the CMS has no groups (capability off)', () => {
		const menu = buildMainMenu({ items: ITEMS, tree: categoriesFixture, comparison: null });
		const berita = menu[0];
		expect(berita?.kind === 'topics' && berita.columns).toEqual([
			{
				heading: { label: 'Pajak', href: '/kategori/pajak' },
				links: [{ label: 'PPh', href: '/kategori/pajak/pph' }],
			},
			{ heading: { label: 'Investasi', href: '/kategori/investasi' }, links: [] },
		]);
	});

	it('drops a group without its own category, and groups with no topic panel to fill', () => {
		const menu = buildMainMenu({
			items: [item('Kamus', '/kamus-keuangan'), { ...pajakGroup, categories: [] }],
			tree: categoriesFixture,
			comparison: null,
		});
		expect(menu).toEqual([{ kind: 'link', label: 'Kamus', href: '/kamus-keuangan' }]);
	});
});
