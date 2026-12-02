import type { SiteNavigationEntry } from './types';

/**
 * The Site Navigation single type (ADR-0022, ADR-0028), in the CMS
 * developer's `navigation.menu-item` shape, matching the reference site.
 * Items with a URL are the brand row's links, in order (the one pointing at
 * /bandingkan is drawn as the button). Items with categories and no URL are
 * the topic row's groups: each opens a panel built from its category's tree
 * (Subtopik), the tools for it (Alat) and its latest articles. No extra CMS
 * field is needed for the two rows.
 * `featured_articles` lead the home page in order (PRP-0002.p1 §S4.4): the
 * first is "Sorotan", the next two "Pilihan redaksi", the rest open
 * "Populer minggu ini" (ADR-0028).
 */
export const SITE_NAVIGATION: SiteNavigationEntry = {
	menu_item: [
		{ label: 'Berita', url: '/terbaru' },
		{ label: 'Edukasi', url: '/kategori/edukasi' },
		{ label: 'Produk', url: '/penyedia' },
		{ label: 'Bandingkan', url: '/bandingkan' },
		{ label: 'Kalkulator', url: '/kalkulator/cicilan-kredit' },
		{ label: 'Kamus', url: '/kamus-keuangan' },
		{ label: 'Suara', url: '/suara' },
		{ label: 'Tabungan', category_ref: ['tabungan'] },
		{ label: 'Pinjaman', category_ref: ['pinjaman'] },
		{ label: 'Investasi', category_ref: ['investasi'] },
		{ label: 'Asuransi', category_ref: ['asuransi'] },
		{ label: 'Bisnis', category_ref: ['bisnis'] },
		{ label: 'Karier', category_ref: ['karier'] },
		{ label: 'Hari Tua', category_ref: ['hari-tua'] },
		{ label: 'Pajak', category_ref: ['pajak'] },
	],
	featured_articles: [
		'mengecek-izin-perusahaan-pembiayaan',
		'cara-membaca-slip-gaji-pph-21',
		'asuransi-jiwa-berjangka-atau-seumur-hidup',
		'investasi-rutin-reksa-dana-pemula',
		'berapa-besar-dana-darurat',
	],
};
