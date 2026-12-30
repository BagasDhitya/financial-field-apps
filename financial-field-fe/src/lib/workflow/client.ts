/**
 * The workflow data layer the dashboard uses.
 * One method per CMS route, by the CMS's names. Two implementations stand
 * behind it: `local/` (an in-process copy of the CMS's workflow, on the
 * hardcoded data) and `cms/` (real HTTP to a Strapi at CMS_URL). The source is
 * chosen once, by env, in `source.ts`. Every method throws a WorkflowError
 * (errors.ts) on a non-2xx, exactly as the CMS would answer.
 */

import type {
	ActivityFeed,
	ArchivedArticle,
	ArticleContentInput,
	LoginInput,
	ManagedUser,
	PublicationPropertiesInput,
	WorkflowArticle,
	WorkflowCategory,
	WorkflowRole,
	WorkflowSession,
	WorkflowTag,
} from './types';

/** The article shape the history route returns (CMS articleHistory). */
export type ArticleHistory = Pick<
	WorkflowArticle,
	'documentId' | 'title' | 'slug' | 'review_status' | 'review_notes' | 'review_history'
>;

/** Input for creating or editing a managed user (CMS /manage/users). */
export type ManageUserInput = {
	email?: string;
	password?: string;
	role?: WorkflowRole;
	full_name?: string;
	blocked?: boolean;
};

/**
 * The workflow API. Every call acts as the session passed in, except `login`.
 * The dashboard holds the session in its signed cookie and never in the
 * browser; the CMS client sends the session's JWT as a Bearer token.
 */
export type WorkflowClient = {
	/** POST /api/auth/local, then GET /api/users/me: the session to act as. */
	login(input: LoginInput): Promise<WorkflowSession>;

	/** GET /api/my-articles: the writer's own articles, newest first. */
	myArticles(session: WorkflowSession): Promise<WorkflowArticle[]>;

	/** GET /api/articles/:id (draft version): one article the user may read. */
	getArticle(session: WorkflowSession, id: string): Promise<WorkflowArticle>;

	/** POST /api/articles: a new draft owned by the writer. */
	createArticle(session: WorkflowSession, input: ArticleContentInput): Promise<WorkflowArticle>;

	/** PUT /api/articles/:id: edit a draft or a revision_required article. */
	updateArticle(
		session: WorkflowSession,
		id: string,
		input: ArticleContentInput,
	): Promise<WorkflowArticle>;

	/** DELETE /api/articles/:id: delete a draft the writer owns. */
	deleteArticle(session: WorkflowSession, id: string): Promise<WorkflowArticle>;

	/** POST /api/articles/:id/submit: draft or revision_required → pending_review. */
	submit(session: WorkflowSession, id: string): Promise<WorkflowArticle>;

	/** POST /api/articles/:id/start-review: pending_review → in_review. */
	startReview(session: WorkflowSession, id: string): Promise<WorkflowArticle>;

	/** POST /api/articles/:id/approve: in_review → approved. */
	approve(session: WorkflowSession, id: string, notes?: string): Promise<WorkflowArticle>;

	/** POST /api/articles/:id/send-back: in_review → revision_required (feedback required). */
	sendBack(session: WorkflowSession, id: string, feedback: string): Promise<WorkflowArticle>;

	/** PATCH /api/articles/:id/publication-properties. */
	publicationProperties(
		session: WorkflowSession,
		id: string,
		input: PublicationPropertiesInput,
	): Promise<WorkflowArticle>;

	/** POST /api/articles/:id/schedule: approved or scheduled → scheduled. */
	schedule(session: WorkflowSession, id: string, scheduledAt: string): Promise<WorkflowArticle>;

	/** POST /api/articles/:id/publish: approved or scheduled → published. */
	publish(session: WorkflowSession, id: string): Promise<WorkflowArticle>;

	/** POST /api/articles/:id/archive: approved or scheduled → archived. */
	archive(session: WorkflowSession, id: string, reason?: string): Promise<WorkflowArticle>;

	/** GET /api/archived-articles. */
	archivedArticles(session: WorkflowSession): Promise<ArchivedArticle[]>;

	/** The CFP review queue: pending_review and in_review (derived, not a CMS route). */
	reviewQueue(session: WorkflowSession): Promise<WorkflowArticle[]>;

	/** The admin publication queue: approved, scheduled and published (derived). */
	publicationQueue(session: WorkflowSession): Promise<WorkflowArticle[]>;

	/** GET /api/articles/:id/history. */
	history(session: WorkflowSession, id: string): Promise<ArticleHistory>;

	/** GET /api/my-activities. */
	myActivities(session: WorkflowSession): Promise<ActivityFeed>;

	/** GET /api/review-activities. */
	reviewActivities(session: WorkflowSession): Promise<ActivityFeed>;

	/** GET /api/publication-activities. */
	publicationActivities(session: WorkflowSession): Promise<ActivityFeed>;

	/** GET /api/manage/users. */
	listUsers(session: WorkflowSession): Promise<ManagedUser[]>;

	/** POST /api/manage/users. */
	createUser(session: WorkflowSession, input: ManageUserInput): Promise<ManagedUser>;

	/** PATCH /api/manage/users/:id. */
	updateUser(session: WorkflowSession, id: number, input: ManageUserInput): Promise<ManagedUser>;

	/**
	 * Not a CMS route: the categories a picker offers. The CMS reads them from
	 * GET /api/categories; the local copy reads the hardcoded set.
	 */
	listCategories(): Promise<WorkflowCategory[]>;

	/** Not a CMS route: the tags a picker offers (GET /api/tags on the CMS). */
	listTags(): Promise<WorkflowTag[]>;
};
