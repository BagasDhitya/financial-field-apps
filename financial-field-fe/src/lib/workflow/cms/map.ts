/**
 * Maps the CMS's Strapi shapes to the workflow's types. The field names are
 * the CMS developer's built names, so this is a straight projection. Used only
 * in CMS mode.
 */

import type { ArticleHistory } from '../client';
import type {
	ActivityFeed,
	ActivityFeedItem,
	ArchivedArticle,
	ArchiveInfo,
	ManagedUser,
	PageType,
	ProfileRef,
	ReviewHistoryEntry,
	ReviewStatus,
	StatusSummary,
	WorkflowArticle,
	WorkflowCategory,
	WorkflowRole,
	WorkflowTag,
} from '../types';
import { REVIEW_STATUSES } from '../types';

type Rec = Record<string, unknown>;

const rec = (value: unknown): Rec => (value && typeof value === 'object' ? (value as Rec) : {});
const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const strOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null);

function profileRef(value: unknown): ProfileRef {
	const r = rec(value);
	return r.documentId ? { documentId: str(r.documentId), full_name: str(r.full_name) } : null;
}

export function mapNameSlug(value: unknown): WorkflowCategory {
	const r = rec(value);
	return { documentId: str(r.documentId), name: str(r.name), slug: str(r.slug) };
}

function categoryOrNull(value: unknown): WorkflowCategory | null {
	const r = rec(value);
	return r.documentId ? mapNameSlug(r) : null;
}

function list(value: unknown): Rec[] {
	return Array.isArray(value) ? value.map(rec) : [];
}

function relationIds(value: unknown): string[] {
	return list(value)
		.map((item) => str(item.documentId))
		.filter(Boolean);
}

function historyEntry(value: unknown): ReviewHistoryEntry {
	const r = rec(value);
	return {
		action: r.action as ReviewHistoryEntry['action'],
		from_status: r.from_status as ReviewStatus,
		to_status: r.to_status as ReviewStatus,
		decision: (r.decision as ReviewHistoryEntry['decision']) ?? null,
		comment: strOrNull(r.comment),
		actor_role: strOrNull(r.actor_role),
		actor_name: strOrNull(r.actor_name),
		actor_profile_id: strOrNull(r.actor_profile_id),
		occurred_at: str(r.occurred_at),
	};
}

export function mapWorkflowArticle(value: unknown): WorkflowArticle {
	const r = rec(value);
	const primary = categoryOrNull(r.primary_category);
	return {
		documentId: str(r.documentId),
		title: str(r.title),
		slug: str(r.slug),
		lead_text: strOrNull(r.lead_text),
		source_reference: strOrNull(r.source_reference),
		content: Array.isArray(r.content) ? (r.content as readonly Rec[]) : [],
		article_type: strOrNull(r.article_type),
		review_status: (r.review_status as ReviewStatus) ?? 'draft',
		review_notes: strOrNull(r.review_notes),
		review_history: Array.isArray(r.review_history) ? r.review_history.map(historyEntry) : [],
		author: profileRef(r.author),
		reviewer: profileRef(r.reviewer),
		suggested_category: primary?.slug ?? null,
		primary_category: primary,
		categories: list(r.categories).map(mapNameSlug),
		tags: list(r.tags).map(mapNameSlug),
		seo_title: strOrNull(r.seo_title),
		meta_description: strOrNull(r.meta_description),
		page_type: (r.page_type as PageType) ?? 'non_seo_page',
		post_date: strOrNull(r.post_date),
		revision_date: strOrNull(r.revision_date),
		latest_check_date: strOrNull(r.latest_check_date),
		scheduled_at: strOrNull(r.scheduled_at),
		related_articles: relationIds(r.related_articles),
		is_editorial_pick: r.is_editorial_pick === true,
		is_main_banner: r.is_main_banner === true,
		banner_title: strOrNull(r.banner_title),
		banner_lead_text: strOrNull(r.banner_lead_text),
		banner_image:
			typeof r.banner_image === 'object' ? strOrNull(rec(r.banner_image).url) : null,
		createdAt: str(r.createdAt),
		updatedAt: str(r.updatedAt),
	};
}

export function mapArchivedArticle(value: unknown): ArchivedArticle {
	const r = rec(value);
	const info = rec(r.archive_info);
	const archive: ArchiveInfo = r.archive_info
		? {
				archived_from: info.archived_from as ReviewStatus,
				archived_by: strOrNull(info.archived_by),
				archived_role: strOrNull(info.archived_role),
				archived_reason: strOrNull(info.archived_reason),
				archived_at: str(info.archived_at),
			}
		: null;
	return { ...mapWorkflowArticle(value), archive_info: archive };
}

export function mapHistory(value: unknown): ArticleHistory {
	const r = rec(value);
	return {
		documentId: str(r.documentId),
		title: str(r.title),
		slug: str(r.slug),
		review_status: (r.review_status as ReviewStatus) ?? 'draft',
		review_notes: strOrNull(r.review_notes),
		review_history: Array.isArray(r.review_history) ? r.review_history.map(historyEntry) : [],
	};
}

function emptySummary(): StatusSummary {
	return REVIEW_STATUSES.reduce((acc, status) => {
		acc[status] = 0;
		return acc;
	}, {} as StatusSummary);
}

function activityItem(value: unknown): ActivityFeedItem {
	const r = rec(value);
	return {
		id: str(r.id),
		articleDocumentId: strOrNull(r.articleDocumentId),
		articleTitle: str(r.articleTitle),
		action: str(r.action),
		fromStatus: strOrNull(r.fromStatus),
		toStatus: strOrNull(r.toStatus),
		decision: strOrNull(r.decision),
		comment: strOrNull(r.comment),
		actorRole: strOrNull(r.actorRole),
		actorName: strOrNull(r.actorName),
		actorProfileId: strOrNull(r.actorProfileId),
		occurredAt: str(r.occurredAt),
	};
}

export function mapActivityFeed(value: unknown, role: WorkflowRole): ActivityFeed {
	const r = rec(value);
	const summary = emptySummary();
	for (const [key, count] of Object.entries(rec(r.summary))) {
		if (key in summary) {
			summary[key as ReviewStatus] = Number(count) || 0;
		}
	}
	return {
		role: (r.role as WorkflowRole) ?? role,
		summary,
		activities: Array.isArray(r.activities) ? r.activities.map(activityItem) : [],
		totalArticles: Number(r.totalArticles) || 0,
	};
}

export function mapManagedUser(value: unknown): ManagedUser {
	const r = rec(value);
	const profile = rec(r.writer_profile);
	return {
		id: Number(r.id) || 0,
		username: str(r.username),
		email: str(r.email),
		blocked: r.blocked === true,
		role: (r.role as WorkflowRole) || undefined,
		writer_profile: r.writer_profile
			? { documentId: str(profile.documentId), full_name: str(profile.full_name) }
			: null,
	};
}

// A tag maps identically to a category reference.
export const mapTag = (value: unknown): WorkflowTag => mapNameSlug(value);
