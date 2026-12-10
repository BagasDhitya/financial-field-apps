import type { ArticleSummary, ArticleType } from '@/types';

/** Rows per page in the dashboard's article table (ADR-0027). */
export const DASHBOARD_PAGE_SIZE = 10;

/** Article types as the CMS developer's enum has them, with their dashboard labels. */
export const ARTICLE_TYPE_LABELS: Record<ArticleType, string> = {
	standard: 'Standar',
	pr_article: 'PR',
	interview: 'Wawancara',
	column: 'Suara (kolom)',
};

/**
 * The status the dashboard can know today: Strapi's publication state only.
 * The CMS's approval state (`review_status`, CMS-05 as built) is public, but
 * the read-only token sees published articles only, where it always reads
 * `published`; the review steps need the CMS's signed-in workflow routes.
 */
export type PublicationStatus = 'draf' | 'terbit';

/** Labels for the publication states, in filter order. */
export const STATUS_LABELS: Record<PublicationStatus, string> = {
	draf: 'Draf',
	terbit: 'Terbit',
};

/** Draft or published, from the publication date. */
export function statusOf(article: ArticleSummary): PublicationStatus {
	return article.publishedAt ? 'terbit' : 'draf';
}

export type ArticleFilters = {
	status: PublicationStatus | null;
	category: string | null;
	type: ArticleType | null;
	page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string | undefined {
	return Array.isArray(value) ? value[0] : value;
}

/** Filters from the query string; unknown values are ignored, the page is at least 1. */
export function parseArticleFilters(params: SearchParams): ArticleFilters {
	const status = one(params.status);
	const type = one(params.tipe);
	const page = Number.parseInt(one(params.halaman) ?? '1', 10);
	return {
		status: status === 'draf' || status === 'terbit' ? status : null,
		category: one(params.kategori)?.trim() || null,
		type: type && type in ARTICLE_TYPE_LABELS ? (type as ArticleType) : null,
		page: Number.isFinite(page) && page > 0 ? page : 1,
	};
}

/** True when the article's primary category is the category or one of its children. */
function inCategory(article: ArticleSummary, slug: string): boolean {
	const category = article.primaryCategory;
	return Boolean(category && (category.slug === slug || category.parentSlug === slug));
}

/** The articles that pass every set filter, in their incoming order. */
export function filterArticles(
	articles: ArticleSummary[],
	filters: ArticleFilters,
): ArticleSummary[] {
	return articles.filter(
		(article) =>
			(!filters.status || statusOf(article) === filters.status) &&
			(!filters.type || article.articleType === filters.type) &&
			(!filters.category || inCategory(article, filters.category)),
	);
}

/** One page of a list; a page past the end is clamped to the last page. */
export function pageOf<T>(
	items: T[],
	page: number,
	size = DASHBOARD_PAGE_SIZE,
): { items: T[]; page: number; pageCount: number; total: number } {
	const pageCount = Math.max(1, Math.ceil(items.length / size));
	const current = Math.min(Math.max(1, page), pageCount);
	return {
		items: items.slice((current - 1) * size, current * size),
		page: current,
		pageCount,
		total: items.length,
	};
}

/** How many items fall under each key, most first, then by key. */
export function countBy<T>(items: T[], keyOf: (item: T) => string | null): [string, number][] {
	const counts = new Map<string, number>();
	for (const item of items) {
		const key = keyOf(item);
		if (key) {
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
	}
	return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id'));
}

const WIB_DATE = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'Asia/Jakarta',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
});

/** `YYYY-MM-DD` of an instant in Jakarta time, or null for a missing or bad date. */
export function dayWib(iso: string | null | undefined): string | null {
	if (!iso) {
		return null;
	}
	const date = new Date(iso);
	return Number.isNaN(date.getTime()) ? null : WIB_DATE.format(date);
}

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** The month to show: the asked one when valid, else the newest article's, else the fallback. */
export function monthToShow(
	asked: string | undefined,
	articles: ArticleSummary[],
	fallback: string,
): string {
	if (asked && MONTH.test(asked)) {
		return asked;
	}
	const newest = articles
		.map((article) => dayWib(article.publishedAt))
		.filter((day): day is string => day !== null)
		.sort()
		.at(-1);
	return newest ? newest.slice(0, 7) : fallback;
}

/** `YYYY-MM` moved by whole months. */
export function shiftMonth(month: string, delta: number): string {
	const match = MONTH.exec(month);
	if (!match) {
		return month;
	}
	const index = Number(match[1]) * 12 + Number(match[2]) - 1 + delta;
	return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export type CalendarDay = { day: string; articles: ArticleSummary[] };

/**
 * The month as weeks from Monday to Sunday: a day with the articles published
 * on it (Jakarta time), or null for the padding before the 1st and after the
 * last day.
 */
export function buildMonth(month: string, articles: ArticleSummary[]): (CalendarDay | null)[][] {
	const match = MONTH.exec(month);
	if (!match) {
		return [];
	}
	const year = Number(match[1]);
	const monthIndex = Number(match[2]) - 1;
	const days = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
	// getUTCDay: 0 = Sunday. Monday-first offset.
	const lead = (new Date(Date.UTC(year, monthIndex, 1)).getUTCDay() + 6) % 7;
	const byDay = new Map<string, ArticleSummary[]>();
	for (const article of articles) {
		const day = dayWib(article.publishedAt);
		if (day?.startsWith(month)) {
			byDay.set(day, [...(byDay.get(day) ?? []), article]);
		}
	}
	const cells: (CalendarDay | null)[] = [
		...Array.from({ length: lead }, () => null),
		...Array.from({ length: days }, (_, index) => {
			const day = `${month}-${String(index + 1).padStart(2, '0')}`;
			return { day, articles: byDay.get(day) ?? [] };
		}),
	];
	while (cells.length % 7 !== 0) {
		cells.push(null);
	}
	return Array.from({ length: cells.length / 7 }, (_, week) =>
		cells.slice(week * 7, week * 7 + 7),
	);
}
