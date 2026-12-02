import type { ArticleSummary } from '@/types';

export type HomeStories = {
	/** "Sorotan": the first featured article, else the newest. */
	lead: ArticleSummary | null;
	/** "Pilihan redaksi" beside the lead: the next featured articles. */
	picks: ArticleSummary[];
	/** "Artikel terbaru": the newest articles not shown above. */
	latest: ArticleSummary[];
	/** "Populer minggu ini": the remaining featured articles, then the next newest. */
	popular: ArticleSummary[];
};

const PICK_COUNT = 2;
const LATEST_COUNT = 6;
const POPULAR_COUNT = 3;

function isValid(article: ArticleSummary): boolean {
	return Boolean(article.slug && article.title);
}

/** The articles in order, without invalid entries, repeats or anything in `skip`. */
function pick(
	articles: ArticleSummary[],
	skip: ReadonlySet<string>,
	count: number,
): ArticleSummary[] {
	const seen = new Set(skip);
	const out: ArticleSummary[] = [];
	for (const article of articles) {
		if (out.length >= count) {
			break;
		}
		if (isValid(article) && !seen.has(article.id)) {
			seen.add(article.id);
			out.push(article);
		}
	}
	return out;
}

function ids(...groups: (ArticleSummary | null)[][]): Set<string> {
	return new Set(groups.flat().flatMap((article) => (article ? [article.id] : [])));
}

/**
 * The home page's stories (REQ-HOME-001/002, ADR-0028, the reference site):
 * the lead is the first featured article (or the newest); "Pilihan redaksi"
 * the next two featured; "Artikel terbaru" the six newest after those; and
 * "Populer minggu ini" the rest of the featured list, filled up from the next
 * newest. Without view counts, "popular" is the editors' choice. No
 * article appears twice.
 */
export function selectHomeStories(
	featured: ArticleSummary[],
	newest: ArticleSummary[],
): HomeStories {
	const lead = pick(featured, new Set(), 1)[0] ?? pick(newest, new Set(), 1)[0] ?? null;
	const picks = pick(featured, ids([lead]), PICK_COUNT);
	const latest = pick(newest, ids([lead], picks), LATEST_COUNT);
	const popular = pick([...featured, ...newest], ids([lead], picks, latest), POPULAR_COUNT);
	return { lead, picks, latest, popular };
}
