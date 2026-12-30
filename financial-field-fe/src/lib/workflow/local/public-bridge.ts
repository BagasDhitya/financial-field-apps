/**
 * The bridge from the workflow store to the public local API. The public site
 * reads the hardcoded documents in
 * `src/lib/cms/local/documents.ts`; this module reflects the dashboard's
 * publish, archive and homepage-placement changes into those same documents,
 * so what staff do in the dashboard shows on the site in dev and e2e. In the
 * seeded state, with nothing published or archived from the dashboard, it
 * changes nothing, so the public pages stay byte-identical.
 */

import { COLLECTIONS, type Doc } from '@/lib/cms/local/documents';

import type { ReviewStatus } from '../types';

/** The articles array the local API serves, mutable despite its readonly type. */
function articleDocs(): Doc[] {
	return COLLECTIONS.articles as Doc[];
}

function findDoc(collection: readonly Doc[], documentId: string): Doc | undefined {
	return collection.find((doc) => doc.documentId === documentId);
}

/** A public article document by its documentId, or undefined when not public. */
export function publicArticle(documentId: string): Doc | undefined {
	return findDoc(articleDocs(), documentId);
}

/** The placement and date fields the home and the article page read off a public doc. */
export type PublicPatch = {
	review_status?: ReviewStatus;
	post_date?: string | null;
	revision_date?: string | null;
	latest_check_date?: string | null;
	seo_title?: string | null;
	meta_description?: string | null;
	page_type?: string;
	is_main_banner?: boolean;
	is_editorial_pick?: boolean;
	banner_title?: string | null;
	banner_lead_text?: string | null;
	banner_image?: string | null;
};

/** Writes publication fields onto a public doc, if the article is public. */
export function patchPublicArticle(documentId: string, patch: PublicPatch): void {
	const doc = publicArticle(documentId);
	if (doc) {
		Object.assign(doc.values, patch);
	}
}

/** Clears a flag from every public article except one (mirrors the CMS banner/pick eviction). */
export function clearPublicFlag(
	flag: 'is_main_banner' | 'is_editorial_pick',
	keepId: string,
): void {
	for (const doc of articleDocs()) {
		if (doc.documentId !== keepId && doc.values[flag] === true) {
			doc.values[flag] = false;
		}
	}
}

/** A resolver the store passes in, turning a relation documentId into its public doc. */
export type RelationResolver = {
	category: (documentId: string) => Doc | undefined;
	profile: (documentId: string) => Doc | undefined;
	tag: (documentId: string) => Doc | undefined;
};

/** The minimum an article needs to render on the public site once published. */
export type PublicArticleSeed = {
	id: number;
	documentId: string;
	title: string;
	slug: string;
	lead_text: string | null;
	content: readonly Record<string, unknown>[];
	article_type: string | null;
	post_date: string;
	seo_title: string | null;
	meta_description: string | null;
	page_type: string;
	primaryCategoryId: string | null;
	categoryIds: string[];
	authorId: string | null;
	tagIds: string[];
};

function pushRef(doc: Doc, attribute: string, item: Doc): void {
	const list = (doc.values[attribute] ??= []) as Doc[];
	if (!list.some((existing) => existing.documentId === item.documentId)) {
		list.push(item);
	}
}

function removeRef(doc: Doc, attribute: string, documentId: string): void {
	const list = doc.values[attribute] as Doc[] | undefined;
	if (Array.isArray(list)) {
		doc.values[attribute] = list.filter((item) => item.documentId !== documentId);
	}
}

/**
 * Adds a freshly published article to the public documents, resolving its
 * relations against the existing content and wiring the reverse references so
 * listings and the article page include it. A no-op if it is already public.
 */
export function addPublicArticle(seed: PublicArticleSeed, resolve: RelationResolver): void {
	if (publicArticle(seed.documentId)) {
		return;
	}
	const primary = seed.primaryCategoryId ? resolve.category(seed.primaryCategoryId) : undefined;
	const categories = seed.categoryIds
		.map((id) => resolve.category(id))
		.filter((doc): doc is Doc => Boolean(doc));
	const author = seed.authorId ? resolve.profile(seed.authorId) : undefined;
	const tags = seed.tagIds.map((id) => resolve.tag(id)).filter((doc): doc is Doc => Boolean(doc));

	const stamps = {
		createdAt: seed.post_date,
		updatedAt: seed.post_date,
		publishedAt: seed.post_date,
	};
	const doc: Doc = {
		id: seed.id,
		documentId: seed.documentId,
		values: {
			title: seed.title,
			slug: seed.slug,
			lead_text: seed.lead_text,
			content: seed.content,
			article_type: seed.article_type,
			source_reference: null,
			review_status: 'published',
			post_date: seed.post_date,
			revision_date: null,
			latest_check_date: null,
			scheduled_at: null,
			seo_title: seed.seo_title,
			meta_description: seed.meta_description,
			page_type: seed.page_type,
			sponsor_name: null,
			sponsor_url: null,
			sponsor_disclosure: null,
			featured_image: null,
			is_main_banner: false,
			is_editorial_pick: false,
			banner_title: null,
			banner_lead_text: null,
			banner_image: null,
			primary_category: primary ?? null,
			categories,
			author: author ?? null,
			reviewer: null,
			tags,
			stocks_mentioned: [],
			related_articles: [],
			seo: null,
			faq: [],
			sources: [],
			key_takeaways: [],
			corrections: [],
			interview_dialogues: [],
			video: null,
			...stamps,
		},
	};
	articleDocs().push(doc);
	if (primary) {
		pushRef(primary, 'category', doc);
	}
	for (const category of categories) {
		pushRef(category, 'articles', doc);
	}
	if (author) {
		pushRef(author, 'articles', doc);
	}
	for (const tag of tags) {
		pushRef(tag, 'articles', doc);
	}
}

/** Removes an article from the public documents and its reverse references (archive). */
export function removePublicArticle(documentId: string): void {
	const docs = articleDocs();
	const doc = findDoc(docs, documentId);
	if (!doc) {
		return;
	}
	const primary = doc.values.primary_category as Doc | null;
	if (primary) {
		removeRef(primary, 'category', documentId);
	}
	for (const category of (doc.values.categories as Doc[] | undefined) ?? []) {
		removeRef(category, 'articles', documentId);
	}
	const author = doc.values.author as Doc | null;
	if (author) {
		removeRef(author, 'articles', documentId);
	}
	for (const tag of (doc.values.tags as Doc[] | undefined) ?? []) {
		removeRef(tag, 'articles', documentId);
	}
	const index = docs.findIndex((candidate) => candidate.documentId === documentId);
	if (index >= 0) {
		docs.splice(index, 1);
	}
}
