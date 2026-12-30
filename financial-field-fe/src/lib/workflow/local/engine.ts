/**
 * The local workflow engine. A faithful
 * copy of financial-field-cms's custom article controller, activity controller
 * and user-management controller at `c349b60`: the same transitions, the same
 * role and ownership checks, the same validation and the same error status
 * codes, over the in-memory store. Every exported function acts as the actor
 * passed in and either returns data or throws a WorkflowError (errors.ts). The
 * published, archived and placement results flow to the public site through
 * public-bridge.ts.
 */

import type { ArticleHistory, ManageUserInput } from '../client';
import { badRequest, forbidden, notFound } from '../errors';
import type {
	ActivityFeed,
	ActivityFeedItem,
	ArchivedArticle,
	ArticleContentInput,
	ManagedUser,
	ProfileRef,
	PublicationPropertiesInput,
	ReviewAction,
	ReviewHistoryEntry,
	ReviewStatus,
	StatusSummary,
	WorkflowArticle,
	WorkflowCategory,
	WorkflowRole,
	WorkflowTag,
} from '../types';
import { REVIEW_STATUSES } from '../types';

import {
	addPublicArticle,
	clearPublicFlag,
	patchPublicArticle,
	removePublicArticle,
	type PublicArticleSeed,
} from './public-bridge';
import { contentDocResolver, type StoredArticle, type WorkflowStore } from './store';

/** The signed-in user an engine call acts as. */
export type Actor = {
	role: WorkflowRole;
	/** The writer-profile documentId; null for an admin without one. */
	profileId: string | null;
	full_name: string | null;
	username: string;
};

const MAX_EDITORIAL_PICKS = 5;
const MAX_RELATED = 7;

const HIGHLIGHT_FIELDS = [
	'is_editorial_pick',
	'is_main_banner',
	'banner_title',
	'banner_lead_text',
	'banner_image',
] as const;

const ADMIN_PUBLICATION_FIELDS = [
	'slug',
	'categories',
	'primary_category',
	'seo_title',
	'meta_description',
	'page_type',
	'post_date',
	'revision_date',
	'latest_check_date',
	'scheduled_at',
	'related_articles',
	...HIGHLIGHT_FIELDS,
] as const;

const CONTENT_FIELDS = [
	'title',
	'slug',
	'lead_text',
	'source_reference',
	'content',
	'featured_image',
	'article_type',
	'categories',
	'primary_category',
] as const;

// ---- Shaping ----------------------------------------------------------------

function profileRef(store: WorkflowStore, id: string | null): ProfileRef {
	if (!id) {
		return null;
	}
	const profile = store.profiles.get(id);
	return profile ? { documentId: profile.documentId, full_name: profile.full_name } : null;
}

function category(store: WorkflowStore, id: string | null): WorkflowCategory | null {
	return id ? (store.categories.get(id) ?? null) : null;
}

function categories(store: WorkflowStore, ids: string[]): WorkflowCategory[] {
	return ids
		.map((id) => store.categories.get(id))
		.filter((c): c is WorkflowCategory => Boolean(c));
}

function tags(store: WorkflowStore, ids: string[]): WorkflowTag[] {
	return ids.map((id) => store.tags.get(id)).filter((t): t is WorkflowTag => Boolean(t));
}

/** A stored record as the client's WorkflowArticle. */
export function shapeArticle(store: WorkflowStore, record: StoredArticle): WorkflowArticle {
	return {
		documentId: record.documentId,
		title: record.title,
		slug: record.slug,
		lead_text: record.lead_text,
		source_reference: record.source_reference,
		content: record.content,
		article_type: record.article_type,
		review_status: record.review_status,
		review_notes: record.review_notes,
		review_history: record.review_history,
		author: profileRef(store, record.authorId),
		reviewer: profileRef(store, record.reviewerId),
		suggested_category: record.suggested_category,
		primary_category: category(store, record.primaryCategoryId),
		categories: categories(store, record.categoryIds),
		tags: tags(store, record.tagIds),
		seo_title: record.seo_title,
		meta_description: record.meta_description,
		page_type: record.page_type,
		post_date: record.post_date,
		revision_date: record.revision_date,
		latest_check_date: record.latest_check_date,
		scheduled_at: record.scheduled_at,
		related_articles: record.related_articles,
		is_editorial_pick: record.is_editorial_pick,
		is_main_banner: record.is_main_banner,
		banner_title: record.banner_title,
		banner_lead_text: record.banner_lead_text,
		banner_image: record.banner_image,
		createdAt: record.createdAt,
		updatedAt: record.updatedAt,
	};
}

// ---- Helpers ----------------------------------------------------------------

function getArticle(store: WorkflowStore, id: string): StoredArticle {
	const record = store.articles.get(id);
	if (!record) {
		throw notFound();
	}
	return record;
}

function requireRole(actor: Actor, role: WorkflowRole): void {
	if (actor.role !== role) {
		throw forbidden(`Endpoint ini hanya untuk role ${role}`);
	}
}

function historyEntry(
	actor: Actor,
	from: ReviewStatus,
	to: ReviewStatus,
	action: ReviewAction,
	decision: ReviewHistoryEntry['decision'] = null,
	comment: string | null = null,
): ReviewHistoryEntry {
	return {
		action,
		from_status: from,
		to_status: to,
		decision,
		comment: comment ? comment.trim() : null,
		actor_role: actor.role,
		actor_name: actor.full_name || actor.username || 'Unknown',
		actor_profile_id: actor.profileId,
		occurred_at: new Date().toISOString(),
	};
}

/** The CMS's transition(): status guard, title guard for submit, history append. */
function transition(
	store: WorkflowStore,
	actor: Actor,
	record: StoredArticle,
	from: ReviewStatus[],
	to: ReviewStatus,
	options: {
		action: ReviewAction;
		decision?: ReviewHistoryEntry['decision'];
		comment?: string | null;
		apply?: (record: StoredArticle) => void;
	},
): StoredArticle {
	if (!from.includes(record.review_status)) {
		throw badRequest(
			`Status artikel harus ${from.join(' / ')}, sekarang ${record.review_status}`,
		);
	}
	if (to === 'pending_review' && !record.title.trim()) {
		throw badRequest('Judul artikel wajib diisi sebelum submit');
	}
	const entry = historyEntry(
		actor,
		record.review_status,
		to,
		options.action,
		options.decision,
		options.comment,
	);
	record.review_status = to;
	record.review_history = [...record.review_history, entry];
	record.updatedAt = entry.occurred_at;
	options.apply?.(record);
	return record;
}

/** A dashboard-authored article joins the public site on first publish. */
function reflectPublish(store: WorkflowStore, record: StoredArticle): void {
	if (record.fromContent) {
		patchPublicArticle(record.documentId, {
			review_status: 'published',
			post_date: record.post_date,
			revision_date: record.revision_date,
			latest_check_date: record.latest_check_date,
			seo_title: record.seo_title,
			meta_description: record.meta_description,
			page_type: record.page_type,
		});
		return;
	}
	const seed: PublicArticleSeed = {
		id: record.numericId,
		documentId: record.documentId,
		title: record.title,
		slug: record.slug,
		lead_text: record.lead_text,
		content: record.content,
		article_type: record.article_type,
		post_date: record.post_date ?? new Date().toISOString(),
		seo_title: record.seo_title,
		meta_description: record.meta_description,
		page_type: record.page_type,
		primaryCategoryId: record.primaryCategoryId,
		categoryIds: record.categoryIds,
		authorId: record.authorId,
		tagIds: record.tagIds,
	};
	addPublicArticle(seed, contentDocResolver());
}

// ---- Writer CRUD ------------------------------------------------------------

function slugify(value: string): string {
	return value
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9\s-]/g, '')
		.trim()
		.replace(/\s+/g, '-')
		.replace(/-+/g, '-');
}

function slugTaken(store: WorkflowStore, slug: string, excludeId: string): boolean {
	const normalized = slug.trim();
	if (!normalized) {
		return false;
	}
	for (const record of store.articles.values()) {
		if (record.documentId !== excludeId && record.slug === normalized) {
			return true;
		}
	}
	return false;
}

function pickContentFields(input: ArticleContentInput): Partial<ArticleContentInput> {
	const out: Record<string, unknown> = {};
	for (const key of CONTENT_FIELDS) {
		if (key in input) {
			out[key] = (input as Record<string, unknown>)[key];
		}
	}
	return out as Partial<ArticleContentInput>;
}

function applyContent(
	store: WorkflowStore,
	record: StoredArticle,
	fields: Partial<ArticleContentInput>,
): void {
	if (fields.title !== undefined) {
		record.title = String(fields.title);
	}
	if (fields.slug !== undefined) {
		record.slug = String(fields.slug);
	}
	if (fields.lead_text !== undefined) {
		record.lead_text = fields.lead_text ?? null;
	}
	if (fields.source_reference !== undefined) {
		record.source_reference = fields.source_reference ?? null;
	}
	if (fields.content !== undefined) {
		record.content = fields.content ?? [];
	}
	if (fields.article_type !== undefined) {
		record.article_type = fields.article_type ?? null;
	}
	if (fields.primary_category !== undefined) {
		record.primaryCategoryId = fields.primary_category ?? null;
		record.suggested_category = fields.primary_category
			? (store.categories.get(fields.primary_category)?.slug ?? record.suggested_category)
			: record.suggested_category;
	}
	if (fields.categories !== undefined) {
		record.categoryIds = fields.categories ?? [];
	}
	if (fields.tags !== undefined) {
		record.tagIds = fields.tags ?? [];
	}
	record.updatedAt = new Date().toISOString();
}

export function createArticle(
	store: WorkflowStore,
	actor: Actor,
	input: ArticleContentInput,
): WorkflowArticle {
	requireRole(actor, 'writer');
	if (!actor.profileId) {
		throw forbidden('Profil writer tidak ditemukan');
	}
	const title = String(input.title ?? '').trim();
	const providedSlug = String(input.slug ?? '').trim();
	const slug = providedSlug || slugify(title) || `draf-${store.nextArticleId + 1}`;
	const now = new Date().toISOString();
	store.nextArticleId += 1;
	const record: StoredArticle = {
		documentId: contentDocumentId(slug, store.nextArticleId),
		numericId: store.nextArticleId,
		title,
		slug,
		lead_text: input.lead_text ?? null,
		source_reference: input.source_reference ?? null,
		content: input.content ?? [],
		article_type: input.article_type ?? 'standard',
		review_status: 'draft',
		review_notes: null,
		review_history: [],
		authorId: actor.profileId,
		reviewerId: null,
		suggested_category: input.primary_category
			? (store.categories.get(input.primary_category)?.slug ?? null)
			: null,
		primaryCategoryId: input.primary_category ?? null,
		categoryIds: input.categories ?? [],
		tagIds: input.tags ?? [],
		seo_title: null,
		meta_description: null,
		page_type: 'non_seo_page',
		post_date: null,
		revision_date: null,
		latest_check_date: null,
		scheduled_at: null,
		related_articles: [],
		is_editorial_pick: false,
		is_main_banner: false,
		banner_title: null,
		banner_lead_text: null,
		banner_image: null,
		createdAt: now,
		updatedAt: now,
		fromContent: false,
	};
	store.articles.set(record.documentId, record);
	return shapeArticle(store, record);
}

function contentDocumentId(slug: string, numericId: number): string {
	let id = '';
	let seed = 0x811c9dc5;
	while (id.length < 24) {
		for (const char of `${id.length}:new:${numericId}:${slug}`) {
			seed ^= char.codePointAt(0) ?? 0;
			seed = Math.imul(seed, 0x01000193) >>> 0;
		}
		id += seed.toString(36);
	}
	return id.slice(0, 24);
}

export function updateArticle(
	store: WorkflowStore,
	actor: Actor,
	id: string,
	input: ArticleContentInput,
): WorkflowArticle {
	const record = getArticle(store, id);
	// Policy writer-owns-article (statuses draft, revision_required).
	if (
		actor.role !== 'writer' ||
		record.authorId !== actor.profileId ||
		!['draft', 'revision_required'].includes(record.review_status)
	) {
		throw forbidden();
	}
	const fields = pickContentFields(input);
	if (Object.keys(fields).length === 0) {
		throw badRequest('Tidak ada field konten yang dikirim');
	}
	if (fields.slug !== undefined) {
		const next = String(fields.slug).trim();
		if (next && slugTaken(store, next, id)) {
			throw badRequest('Slug sudah digunakan secara global');
		}
	}
	applyContent(store, record, fields);
	return shapeArticle(store, record);
}

export function deleteArticle(store: WorkflowStore, actor: Actor, id: string): WorkflowArticle {
	const record = getArticle(store, id);
	// Policy writer-owns-article (status draft only).
	if (
		actor.role !== 'writer' ||
		record.authorId !== actor.profileId ||
		record.review_status !== 'draft'
	) {
		throw forbidden();
	}
	store.articles.delete(id);
	return shapeArticle(store, record);
}

// ---- Transitions ------------------------------------------------------------

export function submit(store: WorkflowStore, actor: Actor, id: string): WorkflowArticle {
	const record = getArticle(store, id);
	if (
		actor.role !== 'writer' ||
		record.authorId !== actor.profileId ||
		!['draft', 'revision_required'].includes(record.review_status)
	) {
		throw forbidden();
	}
	const action: ReviewAction =
		record.review_status === 'revision_required' ? 'resubmitted' : 'submitted';
	transition(store, actor, record, ['draft', 'revision_required'], 'pending_review', { action });
	return shapeArticle(store, record);
}

export function startReview(store: WorkflowStore, actor: Actor, id: string): WorkflowArticle {
	requireRole(actor, 'cfp');
	if (!actor.profileId) {
		throw badRequest('Reviewer belum punya writer profile');
	}
	const record = getArticle(store, id);
	transition(store, actor, record, ['pending_review'], 'in_review', {
		action: 'review_started',
		apply: (r) => {
			r.reviewerId = actor.profileId;
		},
	});
	return shapeArticle(store, record);
}

export function approve(
	store: WorkflowStore,
	actor: Actor,
	id: string,
	notes?: string,
): WorkflowArticle {
	requireRole(actor, 'cfp');
	if (!actor.profileId) {
		throw badRequest('Reviewer belum punya writer profile');
	}
	const record = getArticle(store, id);
	const trimmed = String(notes ?? '').trim();
	transition(store, actor, record, ['in_review'], 'approved', {
		action: 'approved',
		decision: 'approved',
		comment: trimmed || null,
		apply: (r) => {
			r.reviewerId = actor.profileId;
			if (trimmed) {
				r.review_notes = trimmed;
			}
		},
	});
	return shapeArticle(store, record);
}

export function sendBack(
	store: WorkflowStore,
	actor: Actor,
	id: string,
	feedback: string,
): WorkflowArticle {
	requireRole(actor, 'cfp');
	const trimmed = String(feedback ?? '').trim();
	if (!trimmed) {
		throw badRequest('feedback wajib diisi');
	}
	if (!actor.profileId) {
		throw badRequest('Reviewer belum punya writer profile');
	}
	const record = getArticle(store, id);
	transition(store, actor, record, ['in_review'], 'revision_required', {
		action: 'sent_back',
		decision: 'revision_required',
		comment: trimmed,
		apply: (r) => {
			r.reviewerId = actor.profileId;
			r.review_notes = trimmed;
		},
	});
	return shapeArticle(store, record);
}

export function schedule(
	store: WorkflowStore,
	actor: Actor,
	id: string,
	scheduledAt: string,
): WorkflowArticle {
	requireRole(actor, 'admin');
	const date = scheduledAt ? new Date(scheduledAt) : null;
	if (!date || Number.isNaN(date.getTime())) {
		throw badRequest('scheduled_at wajib diisi dengan tanggal & waktu valid');
	}
	if (date.getTime() <= Date.now()) {
		throw badRequest('scheduled_at harus di masa depan');
	}
	const record = getArticle(store, id);
	transition(store, actor, record, ['approved', 'scheduled'], 'scheduled', {
		action: 'scheduled',
		apply: (r) => {
			r.scheduled_at = date.toISOString();
		},
	});
	return shapeArticle(store, record);
}

export function publish(store: WorkflowStore, actor: Actor, id: string): WorkflowArticle {
	requireRole(actor, 'admin');
	const record = getArticle(store, id);
	if (!['approved', 'scheduled'].includes(record.review_status)) {
		throw badRequest('Artikel harus berstatus approved atau scheduled untuk dipublikasikan');
	}
	const impromptu = record.review_status === 'scheduled';
	const nowIso = new Date().toISOString();
	const entry = historyEntry(
		actor,
		record.review_status,
		'published',
		'published',
		null,
		impromptu ? 'Impromptu publication' : null,
	);
	record.review_status = 'published';
	record.post_date = record.post_date ?? nowIso;
	record.review_history = [...record.review_history, entry];
	record.updatedAt = nowIso;
	reflectPublish(store, record);
	return shapeArticle(store, record);
}

export function archive(
	store: WorkflowStore,
	actor: Actor,
	id: string,
	reason?: string,
): WorkflowArticle {
	requireRole(actor, 'admin');
	const record = getArticle(store, id);
	if (!['approved', 'scheduled'].includes(record.review_status)) {
		throw badRequest(
			`Hanya artikel berstatus approved atau scheduled yang dapat diarsipkan, sekarang ${record.review_status}`,
		);
	}
	const trimmed = String(reason ?? '').trim() || null;
	transition(store, actor, record, ['approved', 'scheduled'], 'archived', {
		action: 'archived',
		comment: trimmed,
		apply: (r) => {
			r.scheduled_at = null;
		},
	});
	removePublicArticle(record.documentId);
	return shapeArticle(store, record);
}

// ---- Publication properties -------------------------------------------------

function extractRelationIds(raw: unknown): string[] {
	if (!raw) {
		return [];
	}
	const list = Array.isArray(raw) ? raw : [];
	return list
		.map((item) =>
			typeof item === 'string'
				? item.trim()
				: String((item as { documentId?: string })?.documentId ?? ''),
		)
		.filter(Boolean);
}

function validateRelated(store: WorkflowStore, raw: unknown, currentId: string): string[] {
	const ids = Array.from(new Set(extractRelationIds(raw)));
	if (ids.length > MAX_RELATED) {
		throw badRequest(`Related articles maksimal ${MAX_RELATED} artikel`);
	}
	for (const relId of ids) {
		if (relId === currentId) {
			throw badRequest(
				'Artikel tidak boleh mereferensikan dirinya sendiri sebagai related article',
			);
		}
		const target = store.articles.get(relId);
		if (!target || target.review_status !== 'published') {
			throw badRequest(`Related article "${relId}" harus berstatus published`);
		}
	}
	return ids;
}

export function publicationProperties(
	store: WorkflowStore,
	actor: Actor,
	id: string,
	input: PublicationPropertiesInput,
): WorkflowArticle {
	requireRole(actor, 'admin');
	const fields: Record<string, unknown> = {};
	for (const key of ADMIN_PUBLICATION_FIELDS) {
		if (key in input) {
			fields[key] = (input as Record<string, unknown>)[key];
		}
	}
	if (Object.keys(fields).length === 0) {
		throw badRequest('Tidak ada properti publikasi yang diubah');
	}
	const record = getArticle(store, id);
	if (record.review_status === 'archived') {
		throw badRequest('Artikel yang sudah diarsipkan tidak dapat diubah properti publikasinya');
	}
	const touchesHighlight = HIGHLIGHT_FIELDS.some((f) => f in fields);
	if (touchesHighlight && record.review_status !== 'published') {
		throw badRequest(
			'Hanya artikel yang berstatus Published yang bisa dijadikan main banner atau sorotan redaksi',
		);
	}
	if ('slug' in fields) {
		const next = String(fields.slug ?? '').trim();
		if (!next) {
			throw badRequest('Slug tidak boleh kosong');
		}
		if (slugTaken(store, next, id)) {
			throw badRequest('Slug sudah digunakan secara global');
		}
		record.slug = next;
	}
	if ('related_articles' in fields) {
		record.related_articles = validateRelated(store, fields.related_articles, id);
	}
	if (fields.is_main_banner === true) {
		for (const other of store.articles.values()) {
			if (other.documentId !== id && other.is_main_banner) {
				other.is_main_banner = false;
			}
		}
		clearPublicFlag('is_main_banner', id);
	}
	if (fields.is_editorial_pick === true) {
		enforceEditorialPickLimit(store, id);
	}
	assignPublicationFields(record, fields);
	record.updatedAt = new Date().toISOString();
	if (record.review_status === 'published') {
		patchPublicArticle(record.documentId, {
			post_date: record.post_date,
			revision_date: record.revision_date,
			latest_check_date: record.latest_check_date,
			seo_title: record.seo_title,
			meta_description: record.meta_description,
			page_type: record.page_type,
			is_main_banner: record.is_main_banner,
			is_editorial_pick: record.is_editorial_pick,
			banner_title: record.banner_title,
			banner_lead_text: record.banner_lead_text,
			banner_image: record.banner_image,
		});
	}
	return shapeArticle(store, record);
}

function assignPublicationFields(record: StoredArticle, fields: Record<string, unknown>): void {
	if ('categories' in fields) {
		record.categoryIds = extractRelationIds(fields.categories);
	}
	if ('primary_category' in fields) {
		record.primaryCategoryId = (fields.primary_category as string) ?? null;
	}
	if ('seo_title' in fields) {
		record.seo_title = (fields.seo_title as string) ?? null;
	}
	if ('meta_description' in fields) {
		record.meta_description = (fields.meta_description as string) ?? null;
	}
	if ('page_type' in fields) {
		record.page_type = (fields.page_type as 'seo_page' | 'non_seo_page') ?? 'non_seo_page';
	}
	if ('post_date' in fields) {
		record.post_date = (fields.post_date as string) ?? null;
	}
	if ('revision_date' in fields) {
		record.revision_date = (fields.revision_date as string) ?? null;
	}
	if ('latest_check_date' in fields) {
		record.latest_check_date = (fields.latest_check_date as string) ?? null;
	}
	if ('scheduled_at' in fields) {
		record.scheduled_at = (fields.scheduled_at as string) ?? null;
	}
	if ('is_editorial_pick' in fields) {
		record.is_editorial_pick = fields.is_editorial_pick === true;
	}
	if ('is_main_banner' in fields) {
		record.is_main_banner = fields.is_main_banner === true;
	}
	if ('banner_title' in fields) {
		record.banner_title = (fields.banner_title as string) ?? null;
	}
	if ('banner_lead_text' in fields) {
		record.banner_lead_text = (fields.banner_lead_text as string) ?? null;
	}
	if ('banner_image' in fields) {
		record.banner_image = (fields.banner_image as string) ?? null;
	}
}

function enforceEditorialPickLimit(store: WorkflowStore, currentId: string): void {
	const active = [...store.articles.values()]
		.filter((r) => r.documentId !== currentId && r.is_editorial_pick)
		.sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt));
	const overflow = active.length - (MAX_EDITORIAL_PICKS - 1);
	for (let i = 0; i < overflow; i += 1) {
		const item = active[i];
		if (item) {
			item.is_editorial_pick = false;
			patchPublicArticle(item.documentId, { is_editorial_pick: false });
		}
	}
}

// ---- Reads ------------------------------------------------------------------

export function myArticles(store: WorkflowStore, actor: Actor): WorkflowArticle[] {
	requireRole(actor, 'writer');
	if (!actor.profileId) {
		throw forbidden('Profil writer tidak ditemukan');
	}
	return [...store.articles.values()]
		.filter((r) => r.authorId === actor.profileId)
		.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
		.map((r) => shapeArticle(store, r));
}

export function readArticle(store: WorkflowStore, actor: Actor, id: string): WorkflowArticle {
	const record = getArticle(store, id);
	if (actor.role === 'writer' && record.authorId !== actor.profileId) {
		throw forbidden();
	}
	return shapeArticle(store, record);
}

export function archivedArticles(store: WorkflowStore, actor: Actor): ArchivedArticle[] {
	requireRole(actor, 'admin');
	return [...store.articles.values()]
		.filter((r) => r.review_status === 'archived')
		.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
		.map((record) => {
			const last = [...record.review_history].reverse().find((e) => e.action === 'archived');
			return {
				...shapeArticle(store, record),
				archive_info: last
					? {
							archived_from: last.from_status,
							archived_by: last.actor_name,
							archived_role: last.actor_role,
							archived_reason: last.comment,
							archived_at: last.occurred_at,
						}
					: null,
			};
		});
}

export function articleHistory(store: WorkflowStore, actor: Actor, id: string): ArticleHistory {
	if (actor.role !== 'cfp' && actor.role !== 'admin') {
		throw forbidden();
	}
	const record = getArticle(store, id);
	return {
		documentId: record.documentId,
		title: record.title,
		slug: record.slug,
		review_status: record.review_status,
		review_notes: record.review_notes,
		review_history: record.review_history,
	};
}

function emptySummary(): StatusSummary {
	return REVIEW_STATUSES.reduce((acc, status) => {
		acc[status] = 0;
		return acc;
	}, {} as StatusSummary);
}

function summarize(records: StoredArticle[]): StatusSummary {
	const summary = emptySummary();
	for (const record of records) {
		summary[record.review_status] = (summary[record.review_status] ?? 0) + 1;
	}
	return summary;
}

function aggregate(records: StoredArticle[], limit = 20): ActivityFeedItem[] {
	const items: ActivityFeedItem[] = [];
	for (const record of records) {
		record.review_history.forEach((entry, idx) => {
			items.push({
				id: `${record.documentId}-${entry.occurred_at || 'no-date'}-${idx}`,
				articleDocumentId: record.documentId,
				articleTitle: record.title || '(Tanpa Judul)',
				action: entry.action,
				fromStatus: entry.from_status ?? null,
				toStatus: entry.to_status ?? null,
				decision: entry.decision ?? null,
				comment: entry.comment ?? null,
				actorRole: entry.actor_role ?? null,
				actorName: entry.actor_name ?? null,
				actorProfileId: entry.actor_profile_id ?? null,
				occurredAt: entry.occurred_at,
			});
		});
	}
	items.sort((a, b) => (Date.parse(b.occurredAt) || 0) - (Date.parse(a.occurredAt) || 0));
	return limit > 0 ? items.slice(0, limit) : items;
}

function feed(role: WorkflowRole, records: StoredArticle[]): ActivityFeed {
	return {
		role,
		summary: summarize(records),
		activities: aggregate(records),
		totalArticles: records.length,
	};
}

export function myActivities(store: WorkflowStore, actor: Actor): ActivityFeed {
	requireRole(actor, 'writer');
	if (!actor.profileId) {
		throw forbidden('Profil writer tidak ditemukan');
	}
	const own = [...store.articles.values()].filter((r) => r.authorId === actor.profileId);
	return feed('writer', own);
}

export function reviewActivities(store: WorkflowStore, actor: Actor): ActivityFeed {
	requireRole(actor, 'cfp');
	return feed('cfp', [...store.articles.values()]);
}

export function publicationActivities(store: WorkflowStore, actor: Actor): ActivityFeed {
	requireRole(actor, 'admin');
	return feed('admin', [...store.articles.values()]);
}

/** Articles a CFP sees in the review queue: pending_review and in_review. */
export function reviewQueue(store: WorkflowStore, actor: Actor): WorkflowArticle[] {
	requireRole(actor, 'cfp');
	return [...store.articles.values()]
		.filter((r) => r.review_status === 'pending_review' || r.review_status === 'in_review')
		.sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt))
		.map((r) => shapeArticle(store, r));
}

/** Articles the admin publication queue shows: approved, scheduled, published. */
export function publicationQueue(store: WorkflowStore, actor: Actor): WorkflowArticle[] {
	requireRole(actor, 'admin');
	return [...store.articles.values()]
		.filter((r) => ['approved', 'scheduled', 'published'].includes(r.review_status))
		.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
		.map((r) => shapeArticle(store, r));
}

/**
 * Publishes any scheduled article whose time has passed, mirroring the CMS's
 * every-minute cron. Called on reads so the local demo keeps moving without a
 * timer. Returns the ids it published.
 */
export function runDuePublications(store: WorkflowStore): string[] {
	const now = Date.now();
	const due: string[] = [];
	for (const record of store.articles.values()) {
		if (
			record.review_status === 'scheduled' &&
			record.scheduled_at &&
			Date.parse(record.scheduled_at) <= now
		) {
			const entry = historyEntry(
				{ role: 'admin', profileId: null, full_name: 'Sistem', username: 'system' },
				'scheduled',
				'published',
				'published',
			);
			record.review_status = 'published';
			record.post_date = record.post_date ?? record.scheduled_at;
			record.review_history = [...record.review_history, entry];
			record.updatedAt = new Date().toISOString();
			reflectPublish(store, record);
			due.push(record.documentId);
		}
	}
	return due;
}

// ---- User management --------------------------------------------------------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ASSIGNABLE: WorkflowRole[] = ['writer', 'cfp'];

export function listUsers(store: WorkflowStore, actor: Actor): ManagedUser[] {
	requireRole(actor, 'admin');
	return [...store.users].sort((a, b) => b.id - a.id);
}

function makeUsername(store: WorkflowStore, email: string): string {
	const base =
		email
			.split('@')[0]
			?.toLowerCase()
			.replace(/[^a-z0-9._-]/g, '') || 'user';
	let candidate = base;
	while (store.users.some((u) => u.username === candidate)) {
		candidate = `${base}${Math.floor(1000 + Math.random() * 9000)}`;
	}
	return candidate;
}

export function createUser(
	store: WorkflowStore,
	actor: Actor,
	input: ManageUserInput,
): ManagedUser {
	requireRole(actor, 'admin');
	const email = String(input.email ?? '');
	const role = (input.role ?? 'writer') as WorkflowRole;
	if (!email || !EMAIL_RE.test(email)) {
		throw badRequest('email tidak valid');
	}
	if (!input.password || String(input.password).length < 8) {
		throw badRequest('password wajib, minimal 8 karakter');
	}
	if (!ASSIGNABLE.includes(role)) {
		throw badRequest(`role harus salah satu dari: ${ASSIGNABLE.join(', ')}`);
	}
	const normalizedEmail = email.toLowerCase();
	if (store.users.some((u) => u.email === normalizedEmail)) {
		throw badRequest('email sudah dipakai');
	}
	store.nextUserId += 1;
	const profileId = `wf-profile-${store.nextUserId}`;
	const fullName = String(input.full_name ?? '').trim() || normalizedEmail;
	store.profiles.set(profileId, {
		documentId: profileId,
		full_name: fullName,
		slug: makeUsername(store, normalizedEmail),
		userId: store.nextUserId,
	});
	const user: ManagedUser = {
		id: store.nextUserId,
		username: makeUsername(store, normalizedEmail),
		email: normalizedEmail,
		blocked: false,
		role,
		writer_profile: { documentId: profileId, full_name: fullName },
	};
	store.users.push(user);
	return user;
}

export function updateUser(
	store: WorkflowStore,
	actor: Actor,
	id: number,
	input: ManageUserInput,
): ManagedUser {
	requireRole(actor, 'admin');
	const user = store.users.find((u) => u.id === id);
	if (!user) {
		throw notFound();
	}
	if (!user.role || !ASSIGNABLE.includes(user.role)) {
		throw forbidden('Hanya akun writer/cfp yang bisa diubah di sini');
	}
	const hasRole = input.role !== undefined;
	const hasBlocked = typeof input.blocked === 'boolean';
	const hasEmail = input.email !== undefined;
	const hasName = input.full_name !== undefined;
	if (hasRole && !ASSIGNABLE.includes(input.role as WorkflowRole)) {
		throw badRequest('role tidak diizinkan');
	}
	let normalizedEmail: string | undefined;
	if (hasEmail) {
		normalizedEmail = String(input.email).trim().toLowerCase();
		if (!normalizedEmail || !EMAIL_RE.test(normalizedEmail)) {
			throw badRequest('email tidak valid');
		}
		if (store.users.some((u) => u.email === normalizedEmail && u.id !== id)) {
			throw badRequest('email sudah dipakai');
		}
	}
	if (!hasRole && !hasBlocked && !hasEmail && !hasName) {
		throw badRequest('tidak ada perubahan');
	}
	if (hasRole) {
		user.role = input.role as WorkflowRole;
	}
	if (hasBlocked) {
		user.blocked = input.blocked as boolean;
	}
	if (normalizedEmail) {
		user.email = normalizedEmail;
	}
	if (hasName && user.writer_profile) {
		user.writer_profile.full_name = String(input.full_name).trim();
		const profile = store.profiles.get(user.writer_profile.documentId);
		if (profile) {
			profile.full_name = user.writer_profile.full_name;
		}
	}
	return user;
}
