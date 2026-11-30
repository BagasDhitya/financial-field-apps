import type { SiteNavigationEntry } from './types';

/**
 * Berita's topics without CMS-34: the eight groups of the client's Menus
 * sheet, as categories (their tree children show). With CMS-34 the groups
 * below replace them, with the sheet's own items and labels.
 */
const BERITA_GROUPS = [
	'tabungan',
	'pinjaman',
	'investasi',
	'asuransi',
	'bisnis',
	'karier',
	'hari-tua',
	'pajak',
];

/**
 * A group of the topic panel (planned CMS-34, ADR-0026): the group's own
 * category (its heading and "Semua <group>"), then its links with the labels
 * of the client's Menus sheet, each pointing at a category slug.
 */
function group(
	label: string,
	category: string,
	links: [label: string, category: string][],
): SiteNavigationEntry['menu_item'][number] {
	return {
		label,
		category_ref: [category],
		placement: 'topic_panel',
		sub_items: links.map(([text, slug]) => ({ label: text, category: slug })),
	};
}

/**
 * The Site Navigation single type (ADR-0022, ADR-0026). `menu_item` follows
 * the client's Menus sheet (REF-menus-sheet, 2026-11-30), in the CMS
 * developer's `navigation.menu-item` shape. The menu row is the sheet's "Top":
 * an entry with categories opens them (Berita, several: the topic panel); an
 * entry with a URL opens what lives there (comparison sections, providers as
 * "Produk", calculators) or is a plain link. The sheet's "Header" is the
 * hierarchy inside Berita: one group per entry placed in the topic panel
 * (CMS-34), its links with their own labels. A link reuses an existing
 * category wherever the meaning matches, so no URL moves.
 * `featured_articles` are the home page's lead story candidates, lead first
 * (PRP-0002.p1 §S4.4).
 */
export const SITE_NAVIGATION: SiteNavigationEntry = {
	menu_item: [
		{ label: 'Berita', category_ref: BERITA_GROUPS },
		{ label: 'Edukasi', category_ref: ['edukasi'] },
		{ label: 'Produk', url: '/penyedia' },
		{ label: 'Bandingkan', url: '/bandingkan' },
		{ label: 'Kalkulator', url: '/kalkulator' },
		{ label: 'Kamus', url: '/kamus-keuangan' },
		{ label: 'Suara', url: '/suara' },
		group('Tabungan', 'tabungan', [
			['Digital', 'tabungan-digital'],
			['Deposito', 'tabungan-deposito'],
			['Valas', 'tabungan-valas'],
			['Berjangka', 'tabungan-berjangka'],
		]),
		group('Pinjaman', 'pinjaman', [
			['Kartu Kredit', 'kartu-kredit'],
			['KTA', 'pinjaman-kta'],
			['KPR', 'pinjaman-kpr'],
			['Kredit Kendaraan', 'pinjaman-kendaraan'],
			['Kredit BPKB', 'pinjaman-bpkb'],
			['Gadai', 'pinjaman-gadai'],
			['Pinjaman Daring', 'pinjaman-daring'],
		]),
		group('Investasi', 'investasi', [
			['Reksa Dana', 'investasi-reksa-dana'],
			['SBN', 'investasi-sbn'],
			['Valas', 'investasi-saham-valas'],
			['Kripto', 'investasi-kripto'],
		]),
		group('Asuransi', 'asuransi', [
			['Kesehatan', 'asuransi-kesehatan'],
			['Jiwa', 'asuransi-jiwa'],
			['Kendaraan', 'asuransi-kendaraan'],
			['Umum', 'asuransi-umum'],
			['Pendidikan', 'asuransi-pendidikan'],
		]),
		group('Bisnis', 'bisnis', [
			['Modal Usaha', 'bisnis-pembiayaan'],
			['Legalitas', 'bisnis-legalitas'],
		]),
		group('Karier', 'karier', [
			['Penghasilan & Gaji', 'penghasilan'],
			['Pajak', 'karier-pajak'],
		]),
		group('Hari Tua', 'hari-tua', [
			['Warisan', 'warisan'],
			['Pajak', 'hari-tua-pajak'],
			['Pemakaman', 'warisan-pemakaman'],
			['Pensiun', 'pensiun'],
			['Perawatan Lansia', 'hari-tua-perawatan'],
		]),
		group('Pajak', 'pajak', [
			['Pribadi', 'pajak-pribadi'],
			['Perusahaan', 'pajak-perusahaan'],
			['Properti', 'pajak-properti'],
		]),
	],
	featured_articles: [
		'cara-membaca-slip-gaji-pph-21',
		'asuransi-jiwa-berjangka-atau-seumur-hidup',
		'investasi-rutin-reksa-dana-pemula',
		'berapa-besar-dana-darurat',
	],
};
