import type { AdPlacement } from '@/lib/ads';

/** Where an ad placement sits and what it shows (ADR-0024). */
export type AdPlacementInfo = { page: string; size: string; rule: string };

/**
 * Every placement in AD_PLACEMENTS (src/lib/ads.ts), described for the
 * dashboard (ADR-0027). A Record keyed by the placement name, so a new
 * placement fails the typecheck until it is described here too. Sizes are the
 * ones the public pages render (SPC-ui-design-system §AdSlot).
 */
export const AD_PLACEMENT_INFO: Record<AdPlacement, AdPlacementInfo> = {
	'home-rail': {
		page: 'Beranda, kolom samping',
		size: '300 × 250',
		rule: 'Ruang iklan di bawah artikel PR terbaru (PR spot).',
	},
	'home-banner': {
		page: 'Beranda, di antara bagian',
		size: '320 × 100, 728 × 90 mulai 768 px',
		rule: 'Satu banner lebar di tengah beranda.',
	},
	'home-pr-articles': {
		page: 'Beranda, bagian "Rekomendasi"',
		size: 'Kartu artikel PR',
		rule: 'Artikel PR terbaru, berlabel PR.',
	},
	'article-body': {
		page: 'Artikel, di antara paragraf',
		size: '300 × 250',
		rule: 'Setelah paragraf 3, lalu tiap 6 paragraf; hanya di artikel dengan minimal 6 paragraf.',
	},
	'article-rail': {
		page: 'Artikel, kolom samping (lekat)',
		size: '300 × 250, 300 × 600 mulai 1280 px',
		rule: 'Hanya di desktop; disembunyikan saat pop-up tampil.',
	},
	'article-partner-links': {
		page: 'Artikel, "Dari mitra media"',
		size: 'Daftar tautan',
		rule: 'Tautan afiliasi ke situs berita mitra, rel="sponsored".',
	},
	'article-popup': {
		page: 'Artikel, pop-up',
		size: '300 × 250 desktop, 320 × 100 ponsel',
		rule: 'Tidak di artikel pertama sesi, sekali per sesi, setelah 50% isi, tidak saat banner persetujuan tampil, tidak di artikel PR.',
	},
	'product-rail': {
		page: 'Halaman produk, kolom samping',
		size: '300 × 250',
		rule: 'Satu slot di samping detail produk.',
	},
	'comparison-pr-top': {
		page: 'Hasil perbandingan, atas',
		size: 'Kartu produk mitra',
		rule: 'Produk mitra (is_partner), berlabel PR.',
	},
	'comparison-pr-panel': {
		page: 'Hasil perbandingan, "Rekomendasi"',
		size: 'Hingga 4 produk mitra',
		rule: 'Produk mitra di bagian yang sama, berlabel PR, dengan tautan detail dan situs resmi.',
	},
};
