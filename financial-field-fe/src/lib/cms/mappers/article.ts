import type { Article, ArticleSummary, ArticleType, SeoFields } from '@/types';

import type { StrapiArticle } from '../strapi-types';

import { mapAuthorSummary } from './author';
import { mapCategorySummary } from './category';
import { mapDialogue } from './dialogue';
import { mapMedia, resolveBodyMedia } from './media';
import { mapSeo } from './seo';
import { mapTagSummary } from './tag';
import { mapStockMention } from './ticker';
import { mapVideo, mapVideoRef } from './video';

const ARTICLE_TYPES: readonly ArticleType[] = ['standard', 'pr_article', 'interview', 'column'];

function nonEmpty(value: string | null | undefined): string | null {
	const trimmed = value?.trim();
	return trimmed ? trimmed : null;
}

function toArticleType(value: string | null | undefined): ArticleType {
	return ARTICLE_TYPES.find((type) => type === value) ?? 'standard';
}

/**
 * The article's SEO: the CMS built CMS-01 for articles as the plain fields
 * `seo_title` and `meta_description`. They win over the planned `seo`
 * component, which still brings the rest (OG image, canonical, noindex) once
 * it exists. Null when neither has anything.
 */
function mapArticleSeo(entry: StrapiArticle): SeoFields | null {
	const seo = mapSeo(entry.seo);
	const metaTitle = nonEmpty(entry.seo_title);
	const metaDescription = nonEmpty(entry.meta_description);
	if (!metaTitle && !metaDescription) {
		return seo;
	}
	return {
		focusKeyword: null,
		ogImage: null,
		canonicalUrl: null,
		noIndex: false,
		...seo,
		metaTitle: metaTitle ?? seo?.metaTitle ?? null,
		metaDescription: metaDescription ?? seo?.metaDescription ?? null,
	};
}

/**
 * Every field is optional in the CMS until CMS-02 lands, so each one is
 * defended here rather than at dozens of render sites (W2: never throw).
 */
export function mapArticleSummary(entry: StrapiArticle): ArticleSummary {
	return {
		id: entry.documentId,
		slug: entry.slug ?? '',
		title: entry.title ?? '',
		leadText: nonEmpty(entry.lead_text),
		articleType: toArticleType(entry.article_type),
		featuredImage: mapMedia(entry.featured_image),
		video: mapVideoRef(entry.video),
		primaryCategory: entry.primary_category?.slug
			? mapCategorySummary(entry.primary_category)
			: null,
		author: entry.author?.slug ? mapAuthorSummary(entry.author) : null,
		verified: Boolean(entry.reviewer?.slug),
		publishedAt: entry.post_date ?? entry.publishedAt ?? null,
	};
}

/**
 * Full article for the detail page: the summary plus body, reviewer, sponsor
 * and the capability-gated fields. Blank or malformed entries are dropped,
 * never thrown (W2).
 */
export function mapArticle(entry: StrapiArticle): Article {
	const summary = mapArticleSummary(entry);
	const reviewer = entry.reviewer?.slug ? mapAuthorSummary(entry.reviewer) : null;
	const sponsorName = nonEmpty(entry.sponsor_name);

	return {
		...summary,
		video: mapVideo(entry.video, summary.title),
		body: resolveBodyMedia(entry.content ?? []),
		dialogue: mapDialogue(entry.interview_dialogues),
		reviewer,
		// The reviewer is the verification (ADR-0022); the check's date is the
		// CMS's `latest_check_date` (CMS-09 as built), shown once an admin sets it.
		lastReviewedAt: reviewer ? (entry.latest_check_date ?? null) : null,
		categories: (entry.categories ?? [])
			.filter((category) => category.slug)
			.map(mapCategorySummary),
		tags: (entry.tags ?? []).filter((tag) => tag.slug).map(mapTagSummary),
		stocksMentioned: (entry.stocks_mentioned ?? []).map(mapStockMention),
		contentUpdatedAt: entry.revision_date ?? null,
		seo: mapArticleSeo(entry),
		sponsor:
			summary.articleType === 'pr_article' && sponsorName
				? {
						name: sponsorName,
						url: nonEmpty(entry.sponsor_url),
						disclosure: nonEmpty(entry.sponsor_disclosure),
					}
				: null,
		keyTakeaways: (entry.key_takeaways ?? [])
			.map((item) => nonEmpty(item.text))
			.filter((text): text is string => text !== null)
			.slice(0, 5),
		faq: (entry.faq ?? []).flatMap((item) => {
			const question = nonEmpty(item.question);
			const answer = nonEmpty(item.answer);
			return question && answer ? [{ question, answer }] : [];
		}),
		sources: (entry.sources ?? []).flatMap((item) => {
			const title = nonEmpty(item.title);
			return title
				? [
						{
							title,
							publisher: nonEmpty(item.publisher),
							url: nonEmpty(item.url),
							accessedOn: item.accessed_on ?? null,
						},
					]
				: [];
		}),
		corrections: (entry.corrections ?? [])
			.flatMap((item) => {
				const note = nonEmpty(item.note);
				return note ? [{ date: item.date ?? null, note }] : [];
			})
			.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
	};
}
