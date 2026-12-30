type CategoryPath = { slug: string; parentSlug?: string | null };

/** `path?key=value…` with empty values left out, in the given order. */
function withQuery(path: string, query: Record<string, string | undefined>): string {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value) {
			params.set(key, value);
		}
	}
	const text = params.toString();
	return text ? `${path}?${text}` : path;
}

/**
 * The only place an internal URL is built (ADR-0004: Indonesian segments;
 * ADR-0012: comparison URLs from the CMS slugs, one slug per URL). Changing the
 * URL scheme is one edit here plus the route folder names.
 */
export const routes = {
	home: () => '/',
	article: (slug: string) => `/artikel/${slug}`,
	category: ({ slug, parentSlug }: CategoryPath) =>
		parentSlug ? `/kategori/${parentSlug}/${slug}` : `/kategori/${slug}`,
	tag: (slug: string) => `/tag/${slug}`,
	/** A reviewer's profile (ADR-0022). Writers are a team and have no page. */
	reviewer: (slug: string) => `/peninjau/${slug}`,
	latest: () => '/terbaru',
	interviews: () => '/wawancara',
	/** Suara, the opinion section (ADR-0026); "Segera hadir" for now (ADR-0028). */
	columns: () => '/suara',
	videos: () => '/video',
	about: (slug?: string) => (slug ? `/tentang-kami/${slug}` : '/tentang-kami'),
	contact: () => '/hubungi-kami',
	glossary: () => '/kamus-keuangan',
	search: (query?: string) => (query ? `/cari?q=${encodeURIComponent(query)}` : '/cari'),
	searchPage: (query: string, page: number) =>
		page <= 1
			? `/cari?q=${encodeURIComponent(query)}`
			: `/cari?q=${encodeURIComponent(query)}&halaman=${page}`,
	ticker: (symbol: string) => `/saham/${symbol.toLowerCase()}`,
	/** Comparison (ADR-0012): sections are Product Categories, survey answers never enter a URL. */
	comparisonIndex: () => '/bandingkan',
	comparisonSection: (slug: string) => `/bandingkan/${slug}`,
	product: (slug: string) => `/produk/${slug}`,
	providers: () => '/penyedia',
	provider: (slug: string) => `/penyedia/${slug}`,
	calculator: () => '/kalkulator/cicilan-kredit',
	/**
	 * The staff dashboard (ADR-0027), behind FEATURE_DASHBOARD, never indexed.
	 * Filters, the month and the role preview are query parameters.
	 */
	dashboard: {
		home: () => '/dashboard',
		/** The sign-in page; `ke` is where to go after (ADR-0027 1.1.0). */
		login: (next?: string) => withQuery('/dashboard/masuk', { ke: next }),
		// Writer (the Manual Book §1).
		articles: (query: Record<string, string | undefined> = {}) =>
			withQuery('/dashboard/artikel', query),
		article: (id: string) => `/dashboard/artikel/${id}`,
		articleNew: () => '/dashboard/artikel/baru',
		revision: () => '/dashboard/revisi',
		// CFP.
		review: (query: Record<string, string | undefined> = {}) =>
			withQuery('/dashboard/tinjau', query),
		reviewArticle: (id: string) => `/dashboard/tinjau/${id}`,
		// Admin.
		publication: (query: Record<string, string | undefined> = {}) =>
			withQuery('/dashboard/publikasi', query),
		publicationArticle: (id: string) => `/dashboard/publikasi/${id}`,
		archive: () => '/dashboard/arsip',
		calendar: (month?: string) => withQuery('/dashboard/kalender', { bulan: month }),
		leads: () => '/dashboard/leads',
		leadSample: () => '/dashboard/leads/contoh',
		catalogue: () => '/dashboard/produk',
		product: (slug: string) => `/dashboard/produk/${slug}`,
		ads: () => '/dashboard/iklan',
		users: () => '/dashboard/pengguna',
	},
	/** Path pagination (REQ-SEO-006): page 1 is the base URL itself. */
	paged: (base: string, page: number) => (page <= 1 ? base : `${base}/halaman/${page}`),
} as const;

/**
 * The footer's "Tentang" column: exactly the client's Menus sheet, column
 * "Footer" (2026-12-03), in its order. Its second "Kebijakan Editorial" is a
 * repeat and shows once. The other trust pages (Tentang Kami, Kebijakan
 * Koreksi, Syarat Penggunaan) stay published, without a footer link.
 */
export const ABOUT_MENU = [
	{ label: 'Redaksi', href: routes.about('redaksi') },
	{ label: 'Metodologi', href: routes.about('metodologi-perbandingan') },
	{ label: 'Kebijakan Editorial', href: routes.about('kebijakan-editorial') },
	{ label: 'Pengungkapan Afiliasi', href: routes.about('pengungkapan-afiliasi') },
	{ label: 'Kebijakan Privasi', href: routes.about('kebijakan-privasi') },
	{ label: 'Hubungi Kami', href: routes.contact() },
] as const;

/** Calculators (frontend only, no CMS data), in menu order. */
export const CALCULATORS = [{ label: 'Cicilan Kredit', href: routes.calculator() }] as const;

/**
 * Segments still reserved; they must 404 until built (ADR-0004). Edukasi and
 * Panduan are article categories under /kategori for now (ADR-0022).
 */
export const RESERVED_SEGMENTS = ['edukasi', 'panduan'] as const;
