/**
 * The editorial workflow's types. Every name is
 * the CMS developer's built name (financial-field-cms custom controller and
 * `docs/custom-api.md` at `c349b60`), so the local copy in `local/` and the
 * CMS client in `cms/` speak the same contract. The dashboard reads and writes
 * only through the WorkflowClient interface below.
 */

/** The article's editorial state (financial-field-cms review_status enum). */
export type ReviewStatus =
	| 'draft'
	| 'pending_review'
	| 'in_review'
	| 'revision_required'
	| 'approved'
	| 'scheduled'
	| 'published'
	| 'archived';

/** Every review_status, in the CMS's enum order. */
export const REVIEW_STATUSES: readonly ReviewStatus[] = [
	'draft',
	'pending_review',
	'in_review',
	'revision_required',
	'approved',
	'scheduled',
	'published',
	'archived',
];

/** The action recorded on a transition (CMS `review_history[].action`). */
export type ReviewAction =
	| 'submitted'
	| 'resubmitted'
	| 'review_started'
	| 'sent_back'
	| 'approved'
	| 'scheduled'
	| 'published'
	| 'archived';

/** The users-permissions role a signed-in user holds. */
export type WorkflowRole = 'writer' | 'cfp' | 'admin';

/** Page type (CMS `page_type` enum). */
export type PageType = 'seo_page' | 'non_seo_page';

/** One entry of an article's review_history, as the CMS controller writes it. */
export type ReviewHistoryEntry = {
	action: ReviewAction;
	from_status: ReviewStatus;
	to_status: ReviewStatus;
	decision: 'approved' | 'revision_required' | null;
	comment: string | null;
	actor_role: string | null;
	actor_name: string | null;
	actor_profile_id: string | null;
	occurred_at: string;
};

/** The content fields a writer may set (CMS §3 POST/PUT allow-list). */
export type ArticleContentInput = {
	title?: string;
	slug?: string;
	lead_text?: string;
	source_reference?: string;
	content?: readonly Record<string, unknown>[];
	featured_image?: string | null;
	article_type?: string;
	categories?: string[];
	primary_category?: string | null;
	tags?: string[];
};

/** The publication properties an admin may set (CMS ADMIN_PUBLICATION_FIELDS). */
export type PublicationPropertiesInput = {
	slug?: string;
	categories?: string[];
	primary_category?: string | null;
	seo_title?: string;
	meta_description?: string;
	page_type?: PageType;
	post_date?: string | null;
	revision_date?: string | null;
	latest_check_date?: string | null;
	scheduled_at?: string | null;
	related_articles?: string[];
	is_editorial_pick?: boolean;
	is_main_banner?: boolean;
	banner_title?: string | null;
	banner_lead_text?: string | null;
	banner_image?: string | null;
};

/** A category as the workflow lists it (for pickers). */
export type WorkflowCategory = { documentId: string; name: string; slug: string };

/** A tag as the workflow lists it (for pickers). */
export type WorkflowTag = { documentId: string; name: string; slug: string };

/** A writer profile reference on an article. */
export type ProfileRef = { documentId: string; full_name: string } | null;

/**
 * An article as the workflow returns it. A superset of the CMS's shape: the
 * fields the dashboard screens read, with the CMS's names. Private fields
 * (review_notes, review_history) are included because the dashboard is the
 * authenticated staff tool, not the public API.
 */
export type WorkflowArticle = {
	documentId: string;
	title: string;
	slug: string;
	lead_text: string | null;
	source_reference: string | null;
	content: readonly Record<string, unknown>[];
	article_type: string | null;
	review_status: ReviewStatus;
	review_notes: string | null;
	review_history: ReviewHistoryEntry[];
	author: ProfileRef;
	reviewer: ProfileRef;
	/** The writer's suggested category slug, kept for the admin to see. */
	suggested_category: string | null;
	primary_category: WorkflowCategory | null;
	categories: WorkflowCategory[];
	tags: WorkflowTag[];
	seo_title: string | null;
	meta_description: string | null;
	page_type: PageType;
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
};

/** The archive audit block (CMS `archive_info`). */
export type ArchiveInfo = {
	archived_from: ReviewStatus;
	archived_by: string | null;
	archived_role: string | null;
	archived_reason: string | null;
	archived_at: string;
} | null;

/** An archived article with its audit block (CMS GET /archived-articles). */
export type ArchivedArticle = WorkflowArticle & { archive_info: ArchiveInfo };

/** One item of an activity feed (CMS article-insights ActivityFeedItem). */
export type ActivityFeedItem = {
	id: string;
	articleDocumentId: string | null;
	articleTitle: string;
	action: string;
	fromStatus: string | null;
	toStatus: string | null;
	decision: string | null;
	comment: string | null;
	actorRole: string | null;
	actorName: string | null;
	actorProfileId: string | null;
	occurredAt: string;
};

/** Status counts (CMS summarizeArticleStatuses). */
export type StatusSummary = Record<ReviewStatus, number>;

/** An activity feed response (CMS activity controllers). */
export type ActivityFeed = {
	role: WorkflowRole;
	summary: StatusSummary;
	activities: ActivityFeedItem[];
	totalArticles: number;
};

/** A managed user (CMS user-management `present`). */
export type ManagedUser = {
	id: number;
	username: string;
	email: string;
	blocked: boolean;
	role: WorkflowRole | undefined;
	writer_profile: { documentId: string; full_name: string } | null;
};

/** The signed-in user the client acts as (CMS /api/users/me). */
export type WorkflowSession = {
	token: string;
	role: WorkflowRole;
	username: string;
	email: string;
	/** The writer-profile documentId, needed by writer and cfp actions. */
	profileId: string | null;
	full_name: string | null;
};

/** Credentials for a local or CMS login (CMS POST /api/auth/local). */
export type LoginInput = { identifier: string; password: string };
