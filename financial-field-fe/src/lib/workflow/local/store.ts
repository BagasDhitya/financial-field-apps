/**
 * The local workflow's in-memory store. One
 * editorial record per article, seeded once from the hardcoded content (every
 * src/data article as `published`) plus the synthetic articles of seed.ts (one
 * in each earlier status), and the three staff accounts. It is the single
 * source of editorial truth for the dashboard; publish, archive and placement
 * flow to the public site through public-bridge.ts. The state lives on
 * globalThis so it survives dev hot reload, and resets when the server
 * restarts. Nothing is written to a file or the browser.
 */

import { COLLECTIONS, type Doc } from '@/lib/cms/local/documents';

import type {
	ManagedUser,
	ProfileRef,
	ReviewHistoryEntry,
	ReviewStatus,
	WorkflowCategory,
	WorkflowTag,
} from '../types';

import { SEED_ACCOUNTS, SEED_ARTICLES, type SeedAccount } from './seed';

/** An article's editorial record: the CMS's draft-version fields, by documentId. */
export type StoredArticle = {
	documentId: string;
	numericId: number;
	title: string;
	slug: string;
	lead_text: string | null;
	source_reference: string | null;
	content: readonly Record<string, unknown>[];
	article_type: string | null;
	review_status: ReviewStatus;
	review_notes: string | null;
	review_history: ReviewHistoryEntry[];
	authorId: string | null;
	reviewerId: string | null;
	suggested_category: string | null;
	primaryCategoryId: string | null;
	categoryIds: string[];
	tagIds: string[];
	seo_title: string | null;
	meta_description: string | null;
	page_type: 'seo_page' | 'non_seo_page';
	post_date: string | null;
	revision_date: string | null;
	latest_check_date: string | null;
	scheduled_at: string | null;
	related_articles: string[];
	is_editorial_pick: boolean;
	is_main_banner: boolean;
	banner_title: string | null;
	banner_lead_text: string | null;
	banner_image: string | null;
	createdAt: string;
	updatedAt: string;
	/** True when the article is one of the hardcoded public articles. */
	fromContent: boolean;
};

/** A resolved staff account: its profile and its display name. */
export type StoreAccount = SeedAccount & {
	profileId: string | null;
	full_name: string | null;
};

type Profile = { documentId: string; full_name: string; slug: string; userId: number };

export type WorkflowStore = {
	articles: Map<string, StoredArticle>;
	categories: Map<string, WorkflowCategory>;
	tags: Map<string, WorkflowTag>;
	profiles: Map<string, Profile>;
	profileBySlug: Map<string, Profile>;
	users: ManagedUser[];
	accounts: StoreAccount[];
	nextArticleId: number;
	nextUserId: number;
};

const GLOBAL_KEY = Symbol.for('ffid.workflow.store');

type GlobalWithStore = typeof globalThis & { [GLOBAL_KEY]?: WorkflowStore };

/** A category or tag doc's name/slug/documentId. */
function nameSlug(doc: Doc): { documentId: string; name: string; slug: string } {
	return {
		documentId: doc.documentId,
		name: String(doc.values.name ?? ''),
		slug: String(doc.values.slug ?? ''),
	};
}

function docList(type: string): readonly Doc[] {
	return (COLLECTIONS[type] ?? []) as readonly Doc[];
}

/** The author/reviewer/category documentId off a public article doc. */
function relationId(value: unknown): string | null {
	return value && typeof value === 'object' && 'documentId' in value
		? String((value as Doc).documentId)
		: null;
}

function relationIds(value: unknown): string[] {
	return Array.isArray(value)
		? value.map((item) => relationId(item)).filter((id): id is string => Boolean(id))
		: [];
}

/** Builds the store once: content as published, seed.ts as the earlier statuses. */
function build(): WorkflowStore {
	const categories = new Map<string, WorkflowCategory>();
	for (const doc of docList('categories')) {
		categories.set(doc.documentId, nameSlug(doc));
	}
	const tags = new Map<string, WorkflowTag>();
	for (const doc of docList('tags')) {
		tags.set(doc.documentId, nameSlug(doc));
	}
	const profiles = new Map<string, Profile>();
	const profileBySlug = new Map<string, Profile>();
	let userSeq = 100;
	for (const doc of docList('writer-profiles')) {
		const profile: Profile = {
			documentId: doc.documentId,
			full_name: String(doc.values.full_name ?? ''),
			slug: String(doc.values.slug ?? ''),
			userId: (userSeq += 1),
		};
		profiles.set(profile.documentId, profile);
		profileBySlug.set(profile.slug, profile);
	}

	const articles = new Map<string, StoredArticle>();
	let numericId = 0;
	for (const doc of docList('articles')) {
		numericId = Math.max(numericId, doc.id);
		articles.set(doc.documentId, fromContentDoc(doc));
	}

	const accounts: StoreAccount[] = SEED_ACCOUNTS.map((account) => {
		const profile = account.profileSlug ? profileBySlug.get(account.profileSlug) : undefined;
		return {
			...account,
			profileId: profile?.documentId ?? null,
			full_name: profile?.full_name ?? account.fallbackName,
		};
	});

	const store: WorkflowStore = {
		articles,
		categories,
		tags,
		profiles,
		profileBySlug,
		users: [],
		accounts,
		nextArticleId: numericId,
		nextUserId: 10,
	};

	seedSyntheticArticles(store);
	seedManagedUsers(store);
	return store;
}

/** An editorial record mirroring a hardcoded public article (already published). */
function fromContentDoc(doc: Doc): StoredArticle {
	const v = doc.values;
	const now = String(v.post_date ?? v.createdAt ?? new Date().toISOString());
	return {
		documentId: doc.documentId,
		numericId: doc.id,
		title: String(v.title ?? ''),
		slug: String(v.slug ?? ''),
		lead_text: (v.lead_text as string | null) ?? null,
		source_reference: (v.source_reference as string | null) ?? null,
		content: (v.content as readonly Record<string, unknown>[]) ?? [],
		article_type: (v.article_type as string | null) ?? null,
		review_status: 'published',
		review_notes: null,
		review_history: [],
		authorId: relationId(v.author),
		reviewerId: relationId(v.reviewer),
		suggested_category: relationId(v.primary_category)
			? (categorySlugOf(v.primary_category) ?? null)
			: null,
		primaryCategoryId: relationId(v.primary_category),
		categoryIds: relationIds(v.categories),
		tagIds: relationIds(v.tags),
		seo_title: (v.seo_title as string | null) ?? null,
		meta_description: (v.meta_description as string | null) ?? null,
		page_type: (v.page_type as 'seo_page' | 'non_seo_page') ?? 'non_seo_page',
		post_date: (v.post_date as string | null) ?? null,
		revision_date: (v.revision_date as string | null) ?? null,
		latest_check_date: (v.latest_check_date as string | null) ?? null,
		scheduled_at: null,
		related_articles: relationIds(v.related_articles),
		is_editorial_pick: v.is_editorial_pick === true,
		is_main_banner: v.is_main_banner === true,
		banner_title: (v.banner_title as string | null) ?? null,
		banner_lead_text: (v.banner_lead_text as string | null) ?? null,
		banner_image: (v.banner_image as string | null) ?? null,
		createdAt: String(v.createdAt ?? now),
		updatedAt: String(v.updatedAt ?? now),
		fromContent: true,
	};
}

function categorySlugOf(value: unknown): string | undefined {
	return value && typeof value === 'object' && 'values' in value
		? String((value as Doc).values.slug ?? '')
		: undefined;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** An ISO time a number of days before now. */
function daysAgo(days: number): string {
	return new Date(Date.now() - days * DAY_MS).toISOString();
}

/** Adds the synthetic articles (seed.ts), building a plausible history per status. */
function seedSyntheticArticles(store: WorkflowStore): void {
	for (const seed of SEED_ARTICLES) {
		const author = store.profileBySlug.get(seed.authorSlug);
		const reviewer = seed.reviewerSlug ? store.profileBySlug.get(seed.reviewerSlug) : undefined;
		const primary = [...store.categories.values()].find(
			(c) => c.slug === seed.suggested_category,
		);
		const created = daysAgo(seed.createdDaysAgo);
		store.nextArticleId += 1;
		const record: StoredArticle = {
			documentId: documentIdFor(seed.slug),
			numericId: store.nextArticleId,
			title: seed.title,
			slug: seed.slug,
			lead_text: seed.lead_text,
			source_reference: null,
			content: seed.body,
			article_type: 'standard',
			review_status: seed.review_status,
			review_notes: seed.feedback ?? null,
			review_history: historyFor(seed, author, reviewer, created),
			authorId: author?.documentId ?? null,
			reviewerId: reviewer?.documentId ?? null,
			suggested_category: seed.suggested_category,
			primaryCategoryId: primary?.documentId ?? null,
			categoryIds: primary ? [primary.documentId] : [],
			tagIds: [],
			seo_title: null,
			meta_description: null,
			page_type: 'non_seo_page',
			post_date: null,
			revision_date: null,
			latest_check_date: null,
			scheduled_at:
				seed.review_status === 'scheduled'
					? new Date(Date.now() + 3 * DAY_MS).toISOString()
					: null,
			related_articles: [],
			is_editorial_pick: false,
			is_main_banner: false,
			banner_title: null,
			banner_lead_text: null,
			banner_image: null,
			createdAt: created,
			updatedAt: created,
			fromContent: false,
		};
		store.articles.set(record.documentId, record);
	}
}

/** A short review_history matching a seeded article's status. */
function historyFor(
	seed: (typeof SEED_ARTICLES)[number],
	author: Profile | undefined,
	reviewer: Profile | undefined,
	created: string,
): ReviewHistoryEntry[] {
	const authorRef = (): ProfileRef =>
		author ? { documentId: author.documentId, full_name: author.full_name } : null;
	const reviewerRef = (): ProfileRef =>
		reviewer ? { documentId: reviewer.documentId, full_name: reviewer.full_name } : null;
	const entry = (
		action: ReviewHistoryEntry['action'],
		from: ReviewStatus,
		to: ReviewStatus,
		who: ProfileRef,
		role: string,
		at: number,
		comment: string | null = null,
		decision: ReviewHistoryEntry['decision'] = null,
	): ReviewHistoryEntry => ({
		action,
		from_status: from,
		to_status: to,
		decision,
		comment,
		actor_role: role,
		actor_name: who?.full_name ?? null,
		actor_profile_id: who?.documentId ?? null,
		occurred_at: new Date(Date.parse(created) + at * 60 * 60 * 1000).toISOString(),
	});

	const h: ReviewHistoryEntry[] = [];
	const status = seed.review_status;
	if (status === 'draft') {
		return h;
	}
	h.push(entry('submitted', 'draft', 'pending_review', authorRef(), 'writer', 1));
	if (status === 'pending_review') {
		return h;
	}
	h.push(entry('review_started', 'pending_review', 'in_review', reviewerRef(), 'cfp', 2));
	if (status === 'in_review') {
		return h;
	}
	if (status === 'revision_required') {
		h.push(
			entry(
				'sent_back',
				'in_review',
				'revision_required',
				reviewerRef(),
				'cfp',
				4,
				seed.feedback ?? null,
				'revision_required',
			),
		);
		return h;
	}
	h.push(entry('approved', 'in_review', 'approved', reviewerRef(), 'cfp', 4, null, 'approved'));
	if (status === 'scheduled') {
		h.push(entry('scheduled', 'approved', 'scheduled', null, 'admin', 6));
	}
	return h;
}

/** The managed-user list the admin sees: the writer and cfp accounts' profiles. */
function seedManagedUsers(store: WorkflowStore): void {
	for (const account of store.accounts) {
		if (account.role === 'admin' || !account.profileId) {
			continue;
		}
		const profile = store.profiles.get(account.profileId);
		store.nextUserId += 1;
		store.users.push({
			id: store.nextUserId,
			username: account.profileSlug ?? account.role,
			email: `${account.profileSlug ?? account.role}@contoh.co.id`,
			blocked: false,
			role: account.role,
			writer_profile: profile
				? { documentId: profile.documentId, full_name: profile.full_name }
				: null,
		});
	}
}

/** FNV-1a, the same scheme documents.ts uses, so a seed slug has a stable id. */
function documentIdFor(name: string): string {
	let id = '';
	let seed = 0x811c9dc5;
	while (id.length < 24) {
		for (const char of `${id.length}:wf:${name}`) {
			seed ^= char.codePointAt(0) ?? 0;
			seed = Math.imul(seed, 0x01000193) >>> 0;
		}
		id += seed.toString(36);
	}
	return id.slice(0, 24);
}

/** The process-wide store, built on first use and kept on globalThis. */
export function workflowStore(): WorkflowStore {
	const holder = globalThis as GlobalWithStore;
	holder[GLOBAL_KEY] ??= build();
	return holder[GLOBAL_KEY];
}

/** Drops the store so the next call rebuilds it. For tests only. */
export function resetWorkflowStore(): void {
	delete (globalThis as GlobalWithStore)[GLOBAL_KEY];
}

/** A category/tag/profile doc for the public bridge's relation resolver. */
export function contentDocResolver() {
	const byId = (type: string) => {
		const map = new Map<string, Doc>();
		for (const doc of docList(type)) {
			map.set(doc.documentId, doc);
		}
		return map;
	};
	const categories = byId('categories');
	const profiles = byId('writer-profiles');
	const tags = byId('tags');
	return {
		category: (id: string) => categories.get(id),
		profile: (id: string) => profiles.get(id),
		tag: (id: string) => tags.get(id),
	};
}
