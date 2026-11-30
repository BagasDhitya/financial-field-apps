import type { CategoryEntry } from './types';

/**
 * The topic tree (PRP-0002.p1 §S4.1): 13 news topics under "Berita", then
 * Tabungan, Edukasi and Panduan (ADR-0022, ADR-0026), each followed by its
 * sub-categories, 81 in all. The order here is the menu order: the local API
 * sets `nav_order` from it. Labels are working translations of the FF JP
 * topics until the client confirms them (OQ-06); the 2026-11-30 additions
 * follow the client's Menus sheet (REF-menus-sheet).
 */
export const CATEGORIES: CategoryEntry[] = [
	{
		slug: 'penghasilan',
		name: 'Penghasilan & Gaji',
		description:
			'Kumpulan artikel tentang penghasilan dan gaji: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'warisan',
		name: 'Warisan',
		description:
			'Kumpulan artikel tentang warisan dan perencanaan harta keluarga: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'warisan-wasiat',
		name: 'Surat Wasiat',
		description:
			'Kumpulan artikel tentang surat wasiat: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'warisan',
	},
	{
		slug: 'warisan-pajak-biaya',
		name: 'Pajak & Biaya Warisan',
		description:
			'Kumpulan artikel tentang pajak dan biaya warisan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'warisan',
	},
	{
		slug: 'warisan-hibah',
		name: 'Hibah',
		description:
			'Kumpulan artikel tentang hibah kepada keluarga: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'warisan',
	},
	{
		slug: 'warisan-pemakaman',
		name: 'Pemakaman',
		description:
			'Kumpulan artikel tentang perencanaan biaya pemakaman: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'warisan',
	},
	{
		slug: 'warisan-lainnya',
		name: 'Warisan Lainnya',
		description:
			'Kumpulan artikel tentang topik warisan lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'warisan',
	},
	{
		slug: 'pajak',
		name: 'Pajak',
		description:
			'Kumpulan artikel tentang pajak pribadi: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'pajak-pengurang',
		name: 'Pengurang Pajak',
		description:
			'Kumpulan artikel tentang pengurang penghasilan kena pajak: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pajak',
	},
	{
		slug: 'pajak-pph21',
		name: 'PPh 21 & Bukti Potong',
		description:
			'Kumpulan artikel tentang PPh 21 dan bukti potong: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pajak',
	},
	{
		slug: 'pajak-spt-tahunan',
		name: 'SPT Tahunan',
		description:
			'Kumpulan artikel tentang pelaporan SPT Tahunan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pajak',
	},
	{
		slug: 'pajak-zakat-donasi',
		name: 'Zakat & Donasi',
		description:
			'Kumpulan artikel tentang zakat dan donasi sebagai pengurang pajak: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pajak',
	},
	// The client's Menus sheet (REF-menus-sheet, ADR-0026): items with no existing match.
	{
		slug: 'pajak-pribadi',
		name: 'Pribadi',
		description:
			'Kumpulan artikel tentang pajak pribadi: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pajak',
	},
	{
		slug: 'pajak-perusahaan',
		name: 'Perusahaan',
		description:
			'Kumpulan artikel tentang pajak perusahaan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pajak',
	},
	{
		slug: 'pajak-properti',
		name: 'Properti',
		description:
			'Kumpulan artikel tentang pajak properti: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pajak',
	},
	{
		slug: 'pajak-lainnya',
		name: 'Pajak Lainnya',
		description:
			'Kumpulan artikel tentang topik pajak lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pajak',
	},
	{
		slug: 'pensiun',
		name: 'Pensiun',
		description:
			'Kumpulan artikel tentang program dan dana pensiun: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'pensiun-pemerintah',
		name: 'Program Pensiun Pemerintah',
		description:
			'Kumpulan artikel tentang program pensiun pemerintah: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pensiun',
	},
	{
		slug: 'pensiun-pemberi-kerja',
		name: 'Dana Pensiun Pemberi Kerja',
		description:
			'Kumpulan artikel tentang dana pensiun dari pemberi kerja: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pensiun',
	},
	{
		slug: 'pensiun-dplk',
		name: 'DPLK',
		description:
			'Kumpulan artikel tentang dana pensiun lembaga keuangan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pensiun',
	},
	{
		slug: 'pensiun-lainnya',
		name: 'Pensiun Lainnya',
		description:
			'Kumpulan artikel tentang topik pensiun lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pensiun',
	},
	{
		slug: 'asuransi',
		name: 'Asuransi',
		description:
			'Kumpulan artikel tentang asuransi untuk keluarga: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'asuransi-jiwa',
		name: 'Asuransi Jiwa',
		description:
			'Kumpulan artikel tentang asuransi jiwa: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'asuransi',
	},
	{
		slug: 'asuransi-umum',
		name: 'Asuransi Umum',
		description:
			'Kumpulan artikel tentang asuransi umum dan kerugian: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'asuransi',
	},
	{
		slug: 'asuransi-kendaraan',
		name: 'Asuransi Kendaraan',
		description:
			'Kumpulan artikel tentang asuransi kendaraan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'asuransi',
	},
	{
		slug: 'asuransi-pendidikan',
		name: 'Asuransi Pendidikan',
		description:
			'Kumpulan artikel tentang asuransi pendidikan anak: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'asuransi',
	},
	{
		slug: 'asuransi-kesehatan',
		name: 'Asuransi Kesehatan',
		description:
			'Kumpulan artikel tentang asuransi kesehatan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'asuransi',
	},
	{
		slug: 'asuransi-lainnya',
		name: 'Asuransi Lainnya',
		description:
			'Kumpulan artikel tentang topik asuransi lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'asuransi',
	},
	{
		slug: 'pinjaman',
		name: 'Pinjaman',
		description:
			'Kumpulan artikel tentang pinjaman dan cicilan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'pinjaman-kpr',
		name: 'KPR',
		description:
			'Kumpulan artikel tentang kredit pemilikan rumah: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pinjaman',
	},
	{
		slug: 'pinjaman-pendidikan',
		name: 'Pinjaman Pendidikan',
		description:
			'Kumpulan artikel tentang pinjaman pendidikan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pinjaman',
	},
	// The client's Menus sheet (REF-menus-sheet, ADR-0026): items with no existing match.
	{
		slug: 'pinjaman-kta',
		name: 'KTA',
		description:
			'Kumpulan artikel tentang kredit tanpa agunan (KTA): penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pinjaman',
	},
	{
		slug: 'pinjaman-kendaraan',
		name: 'Kredit Kendaraan',
		description:
			'Kumpulan artikel tentang kredit kendaraan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pinjaman',
	},
	{
		slug: 'pinjaman-bpkb',
		name: 'Kredit BPKB',
		description:
			'Kumpulan artikel tentang kredit dengan jaminan BPKB: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pinjaman',
	},
	{
		slug: 'pinjaman-gadai',
		name: 'Gadai',
		description:
			'Kumpulan artikel tentang gadai: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pinjaman',
	},
	{
		slug: 'pinjaman-daring',
		name: 'Pinjaman Daring',
		description:
			'Kumpulan artikel tentang pinjaman daring: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pinjaman',
	},
	{
		slug: 'pinjaman-lainnya',
		name: 'Pinjaman Lainnya',
		description:
			'Kumpulan artikel tentang topik pinjaman lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'pinjaman',
	},
	{
		slug: 'investasi',
		name: 'Investasi',
		description:
			'Kumpulan artikel tentang investasi untuk pemula: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'investasi-reksa-dana',
		name: 'Reksa Dana & Investasi Rutin',
		description:
			'Kumpulan artikel tentang reksa dana dan investasi rutin: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'investasi',
	},
	{
		slug: 'investasi-properti',
		name: 'Investasi Properti',
		description:
			'Kumpulan artikel tentang investasi properti: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'investasi',
	},
	{
		slug: 'investasi-saham-valas',
		name: 'Saham & Valas',
		description:
			'Kumpulan artikel tentang saham dan valuta asing: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'investasi',
	},
	// The client's Menus sheet (REF-menus-sheet, ADR-0026): items with no existing match.
	{
		slug: 'investasi-sbn',
		name: 'SBN',
		description:
			'Kumpulan artikel tentang Surat Berharga Negara (SBN): penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'investasi',
	},
	{
		slug: 'investasi-kripto',
		name: 'Kripto',
		description:
			'Kumpulan artikel tentang aset kripto: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'investasi',
	},
	{
		slug: 'investasi-lainnya',
		name: 'Investasi Lainnya',
		description:
			'Kumpulan artikel tentang topik investasi lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'investasi',
	},
	{
		slug: 'investasi-properti-lahan',
		name: 'Jual Properti & Lahan',
		description:
			'Kumpulan artikel tentang penjualan properti dan pemanfaatan lahan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'investasi',
	},
	{
		slug: 'gaya-hidup',
		name: 'Gaya Hidup',
		description:
			'Kumpulan artikel tentang keuangan dalam kehidupan sehari-hari: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'gaya-hidup-anak',
		name: 'Anak & Keluarga',
		description:
			'Kumpulan artikel tentang biaya membesarkan anak: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'gaya-hidup',
	},
	{
		slug: 'gaya-hidup-rumah',
		name: 'Perabot & Rumah',
		description:
			'Kumpulan artikel tentang perabot dan kebutuhan rumah: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'gaya-hidup',
	},
	{
		slug: 'gaya-hidup-nontunai',
		name: 'Nontunai',
		description:
			'Kumpulan artikel tentang pembayaran nontunai: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'gaya-hidup',
	},
	{
		slug: 'gaya-hidup-hewan',
		name: 'Hewan Peliharaan',
		description:
			'Kumpulan artikel tentang biaya hewan peliharaan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'gaya-hidup',
	},
	{
		slug: 'gaya-hidup-lainnya',
		name: 'Gaya Hidup Lainnya',
		description:
			'Kumpulan artikel tentang topik gaya hidup lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'gaya-hidup',
	},
	{
		slug: 'hari-tua',
		name: 'Hari Tua',
		description:
			'Kumpulan artikel tentang persiapan keuangan hari tua: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'hari-tua-perawatan',
		name: 'Perawatan Lansia',
		description:
			'Kumpulan artikel tentang biaya perawatan lansia: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'hari-tua',
	},
	{
		slug: 'hari-tua-pensiun-kerja',
		name: 'Berhenti Bekerja',
		description:
			'Kumpulan artikel tentang persiapan berhenti bekerja: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'hari-tua',
	},
	{
		slug: 'hari-tua-kehidupan-kedua',
		name: 'Kehidupan Kedua',
		description:
			'Kumpulan artikel tentang kehidupan setelah pensiun: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'hari-tua',
	},
	// The client's Menus sheet (REF-menus-sheet, ADR-0026): items with no existing match.
	{
		slug: 'hari-tua-pajak',
		name: 'Pajak',
		description:
			'Kumpulan artikel tentang pajak di hari tua: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'hari-tua',
	},
	{
		slug: 'hari-tua-lainnya',
		name: 'Hari Tua Lainnya',
		description:
			'Kumpulan artikel tentang topik hari tua lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'hari-tua',
	},
	{
		slug: 'keuangan-keluarga',
		name: 'Keuangan Keluarga',
		description:
			'Kumpulan artikel tentang anggaran dan tabungan keluarga: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'keluarga-anggaran',
		name: 'Evaluasi Anggaran',
		description:
			'Kumpulan artikel tentang evaluasi anggaran keluarga: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'keuangan-keluarga',
	},
	{
		slug: 'keluarga-menabung',
		name: 'Menabung',
		description:
			'Kumpulan artikel tentang kebiasaan menabung: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'keuangan-keluarga',
	},
	{
		slug: 'keluarga-rencana-hidup',
		name: 'Rencana Hidup',
		description:
			'Kumpulan artikel tentang rencana keuangan jangka panjang: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'keuangan-keluarga',
	},
	{
		slug: 'keluarga-cara-bekerja',
		name: 'Cara Bekerja',
		description:
			'Kumpulan artikel tentang penghasilan dari berbagai cara bekerja: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'keuangan-keluarga',
	},
	{
		slug: 'keluarga-lainnya',
		name: 'Keuangan Keluarga Lainnya',
		description:
			'Kumpulan artikel tentang topik keuangan keluarga lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'keuangan-keluarga',
	},
	{
		slug: 'keluarga-tagihan-ponsel',
		name: 'Tagihan Ponsel & Internet',
		description:
			'Kumpulan artikel tentang tagihan ponsel dan internet: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'keuangan-keluarga',
	},
	{
		slug: 'karier',
		name: 'Karier',
		description:
			'Kumpulan artikel tentang karier dan penghasilan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	// The client's Menus sheet (REF-menus-sheet, ADR-0026): items with no existing match.
	{
		slug: 'karier-pajak',
		name: 'Pajak',
		description:
			'Kumpulan artikel tentang pajak bagi pekerja: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'karier',
	},
	{
		slug: 'kartu-kredit',
		name: 'Kartu Kredit',
		description:
			'Kumpulan artikel tentang penggunaan kartu kredit: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'bisnis',
		name: 'Bisnis',
		description:
			'Kumpulan artikel tentang keuangan usaha kecil: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'bisnis-pembiayaan',
		name: 'Pembiayaan Usaha',
		description:
			'Kumpulan artikel tentang pembiayaan usaha: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'bisnis',
	},
	{
		slug: 'bisnis-pemasaran',
		name: 'Pemasaran',
		description:
			'Kumpulan artikel tentang pemasaran usaha kecil: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'bisnis',
	},
	// The client's Menus sheet (REF-menus-sheet, ADR-0026): items with no existing match.
	{
		slug: 'bisnis-legalitas',
		name: 'Legalitas',
		description:
			'Kumpulan artikel tentang legalitas usaha: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'bisnis',
	},
	{
		slug: 'bisnis-lainnya',
		name: 'Bisnis Lainnya',
		description:
			'Kumpulan artikel tentang topik bisnis lainnya: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'bisnis',
	},
	// Tabungan, a group of the client's Menus sheet (REF-menus-sheet, ADR-0026).
	{
		slug: 'tabungan',
		name: 'Tabungan',
		description:
			'Kumpulan artikel tentang tabungan: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
	},
	{
		slug: 'tabungan-digital',
		name: 'Digital',
		description:
			'Kumpulan artikel tentang tabungan digital: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'tabungan',
	},
	{
		slug: 'tabungan-deposito',
		name: 'Deposito',
		description:
			'Kumpulan artikel tentang deposito: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'tabungan',
	},
	{
		slug: 'tabungan-valas',
		name: 'Valas',
		description:
			'Kumpulan artikel tentang tabungan valuta asing (valas): penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'tabungan',
	},
	{
		slug: 'tabungan-berjangka',
		name: 'Berjangka',
		description:
			'Kumpulan artikel tentang tabungan berjangka: penjelasan dasar, langkah praktis, contoh perhitungan sederhana, dan kesalahan yang sering terjadi.',
		parent_category: 'tabungan',
	},
	// Edukasi and Panduan (ADR-0022): their own menu entries, not part of Berita.
	{
		slug: 'edukasi',
		name: 'Edukasi',
		description:
			'Penjelasan dasar tentang produk dan istilah keuangan: cara kerjanya, biayanya, dan hal yang perlu dipahami sebelum memakainya.',
	},
	{
		slug: 'edukasi-pinjaman-kredit',
		name: 'Pinjaman Kredit',
		description:
			'Penjelasan dasar tentang pinjaman dan kredit: cara bunga dihitung, biaya di luar bunga, riwayat kredit, dan pinjaman beragunan.',
		parent_category: 'edukasi',
	},
	{
		slug: 'panduan',
		name: 'Panduan',
		description:
			'Langkah demi langkah untuk keputusan keuangan sehari-hari, lengkap dengan contoh perhitungan dan daftar periksa.',
	},
	{
		slug: 'panduan-pinjaman-kredit',
		name: 'Pinjaman Kredit',
		description:
			'Panduan praktis seputar pinjaman dan kredit: menghitung cicilan yang aman, membandingkan penawaran, dan menyiapkan dokumen.',
		parent_category: 'panduan',
	},
];
