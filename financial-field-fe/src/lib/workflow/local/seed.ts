/**
 * The local workflow's seed. Three staff accounts,
 * each tied to a hardcoded writer-profile, and a handful of articles in every
 * review_status so each dashboard screen has data. The published articles come
 * from src/data (the public content); these synthetic ones live only in the
 * workflow store and never reach the public site until the dashboard publishes
 * one. The store resolves the profile and category slugs against the local
 * content documents.
 */

import { h2, p } from '@/data/blocks';

import type { ReviewStatus } from '../types';

/** A local staff account. The password hash is read from the environment. */
export type SeedAccount = {
	role: 'writer' | 'cfp' | 'admin';
	/** The writer-profile slug this account acts as; admins may have none. */
	profileSlug: string | null;
	/** The env prefix for its username, password hash and (writer/cfp) full name. */
	envPrefix: 'DASHBOARD_WRITER' | 'DASHBOARD_CFP' | 'DASHBOARD_ADMIN';
	/** Fallback display name when the profile or env gives none. */
	fallbackName: string;
};

/**
 * The accounts. The writer acts as the shared editorial profile (it authors
 * most hardcoded articles, so My Articles is populated); the cfp as a reviewer
 * profile (start-review and approve need one); the admin needs no profile.
 */
export const SEED_ACCOUNTS: readonly SeedAccount[] = [
	{
		role: 'writer',
		profileSlug: 'tim-redaksi',
		envPrefix: 'DASHBOARD_WRITER',
		fallbackName: 'Tim Redaksi Financial Field',
	},
	{
		role: 'cfp',
		profileSlug: 'peninjau-contoh-satu',
		envPrefix: 'DASHBOARD_CFP',
		fallbackName: 'Peninjau Contoh Satu',
	},
	{
		role: 'admin',
		profileSlug: null,
		envPrefix: 'DASHBOARD_ADMIN',
		fallbackName: 'Admin Redaksi',
	},
];

/** A synthetic workflow article, seeded in one review_status. */
export type SeedArticle = {
	slug: string;
	title: string;
	lead_text: string;
	review_status: ReviewStatus;
	/** The author profile slug (a writer). */
	authorSlug: string;
	/** The writer's suggested category slug. */
	suggested_category: string;
	/** Set for in_review, revision_required and later: the reviewer profile slug. */
	reviewerSlug?: string;
	/** Days from "now" the article was created, so dates and deadlines look real. */
	createdDaysAgo: number;
	/** Feedback shown on a revision_required article. */
	feedback?: string;
	body: readonly Record<string, unknown>[];
};

const body = (intro: string, heading: string, detail: string) => [p(intro), h2(heading), p(detail)];

/**
 * One article in each pre-publication status, authored by the writer account's
 * profile and (from in_review on) reviewed by the cfp account's profile.
 */
export const SEED_ARTICLES: readonly SeedArticle[] = [
	{
		slug: 'draf-dana-darurat-pekerja-lepas',
		title: 'Menyiapkan dana darurat untuk pekerja lepas',
		lead_text:
			'Pekerja lepas tidak punya gaji tetap, jadi dana darurat yang lebih besar memberi ruang napas saat proyek sepi.',
		review_status: 'draft',
		authorSlug: 'tim-redaksi',
		suggested_category: 'pengelolaan-keuangan',
		createdDaysAgo: 1,
		body: body(
			'Pekerja lepas menghadapi penghasilan yang naik turun setiap bulan.',
			'Berapa besar dana darurat yang cukup',
			'Sebagai titik awal, siapkan pengeluaran enam bulan di rekening terpisah yang mudah dicairkan.',
		),
	},
	{
		slug: 'tinjau-reksa-dana-pasar-uang-2026',
		title: 'Reksa dana pasar uang: pilihan untuk dana darurat?',
		lead_text:
			'Reksa dana pasar uang menawarkan imbal hasil sedikit di atas tabungan dengan risiko rendah, tetapi ada syaratnya.',
		review_status: 'pending_review',
		authorSlug: 'tim-redaksi',
		suggested_category: 'investasi',
		createdDaysAgo: 2,
		body: body(
			'Banyak pembaca bertanya apakah dana darurat boleh ditaruh di reksa dana pasar uang.',
			'Kelebihan dan kekurangannya',
			'Likuiditasnya baik, tetapi pencairan butuh satu sampai dua hari kerja, jadi sisakan sebagian di tabungan.',
		),
	},
	{
		slug: 'tinjau-asuransi-jiwa-berjangka',
		title: 'Asuransi jiwa berjangka untuk keluarga muda',
		lead_text:
			'Asuransi jiwa berjangka memberi perlindungan besar dengan premi terjangkau selama masa paling rentan sebuah keluarga.',
		review_status: 'in_review',
		authorSlug: 'tim-redaksi',
		suggested_category: 'asuransi',
		reviewerSlug: 'peninjau-contoh-satu',
		createdDaysAgo: 3,
		body: body(
			'Keluarga muda dengan satu pencari nafkah perlu memikirkan perlindungan penghasilan.',
			'Mengapa berjangka, bukan seumur hidup',
			'Premi berjangka jauh lebih ringan, sehingga sisa anggaran bisa dialihkan ke investasi.',
		),
	},
	{
		slug: 'revisi-cicilan-kpr-vs-sewa',
		title: 'Cicilan KPR atau tetap menyewa: mana yang masuk akal',
		lead_text:
			'Keputusan membeli rumah dengan KPR atau menyewa bergantung pada lama tinggal, uang muka, dan biaya perawatan.',
		review_status: 'revision_required',
		authorSlug: 'tim-redaksi',
		suggested_category: 'pinjaman',
		reviewerSlug: 'peninjau-contoh-satu',
		createdDaysAgo: 5,
		feedback:
			'Mohon tambahkan contoh perhitungan dengan angka, dan cantumkan sumber suku bunga KPR yang dipakai.',
		body: body(
			'Pertanyaan membeli atau menyewa rumah kembali ramai ketika suku bunga berubah.',
			'Faktor yang menentukan',
			'Lama tinggal adalah faktor terbesar: di bawah lima tahun, menyewa sering lebih murah.',
		),
	},
	{
		slug: 'siap-terbit-npwp-dan-pajak-freelance',
		title: 'NPWP dan pajak untuk pekerja lepas: panduan dasar',
		lead_text:
			'Pekerja lepas tetap wajib melaporkan pajak; memahami NPWP dan norma penghitungan membuat prosesnya sederhana.',
		review_status: 'approved',
		authorSlug: 'tim-redaksi',
		suggested_category: 'pajak',
		reviewerSlug: 'peninjau-contoh-satu',
		createdDaysAgo: 8,
		body: body(
			'Penghasilan dari banyak klien membuat sebagian pekerja lepas bingung soal pajak.',
			'Langkah pertama',
			'Daftar NPWP lebih dulu, lalu catat seluruh penghasilan bruto sepanjang tahun.',
		),
	},
	{
		slug: 'terjadwal-menyusun-anggaran-50-30-20',
		title: 'Menyusun anggaran dengan aturan 50/30/20',
		lead_text:
			'Aturan 50/30/20 membagi penghasilan ke kebutuhan, keinginan, dan tabungan, cara sederhana untuk mulai menata uang.',
		review_status: 'scheduled',
		authorSlug: 'tim-redaksi',
		suggested_category: 'pengelolaan-keuangan',
		reviewerSlug: 'peninjau-contoh-satu',
		createdDaysAgo: 10,
		body: body(
			'Banyak orang ingin menabung tetapi tidak tahu harus mulai dari mana.',
			'Membagi penghasilan',
			'Sisihkan 50 persen untuk kebutuhan, 30 persen untuk keinginan, dan 20 persen untuk tabungan.',
		),
	},
];
