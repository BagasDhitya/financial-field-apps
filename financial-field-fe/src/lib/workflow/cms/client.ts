/**
 * The CMS WorkflowClient: the same contract against a real Strapi at CMS_URL.
 * It is the groundwork for the day the dashboard connects to the CMS; it is
 * not exercised end to end yet. Every call sends the session's
 * users-permissions JWT as a Bearer
 * token; the JWT lives only in the dashboard's server session, never in the
 * browser. A non-2xx is turned into a WorkflowError so the dashboard shows the
 * CMS's own message.
 */

import { env } from '@/lib/env';

import type { ArticleHistory, ManageUserInput, WorkflowClient } from '../client';
import { WorkflowError, type StrapiErrorName } from '../errors';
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
} from '../types';

import {
	mapActivityFeed,
	mapArchivedArticle,
	mapHistory,
	mapManagedUser,
	mapNameSlug,
	mapWorkflowArticle,
} from './map';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

function base(): string {
	return env.cmsUrl;
}

async function request(
	method: Method,
	path: string,
	token: string | null,
	body?: unknown,
): Promise<unknown> {
	const headers: Record<string, string> = {};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}
	if (body !== undefined) {
		headers['Content-Type'] = 'application/json';
	}
	const response = await fetch(`${base()}${path}`, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body),
		cache: 'no-store',
	});
	const text = await response.text();
	const parsed: unknown = text ? JSON.parse(text) : null;
	if (!response.ok) {
		const error = (parsed as { error?: { name?: string; message?: string } })?.error;
		throw new WorkflowError(
			response.status,
			(error?.name as StrapiErrorName) ?? 'ApplicationError',
			error?.message ?? `CMS ${response.status}`,
		);
	}
	return parsed;
}

function dataOf(parsed: unknown): unknown {
	return (parsed as { data?: unknown })?.data ?? null;
}

export class CmsWorkflowClient implements WorkflowClient {
	async login(input: LoginInput): Promise<WorkflowSession> {
		const auth = (await request('POST', '/api/auth/local', null, {
			identifier: input.identifier,
			password: input.password,
		})) as { jwt: string; user: { username: string; email: string } };
		const me = (await request(
			'GET',
			'/api/users/me?populate[role]=true&populate[writer_profile]=true',
			auth.jwt,
		)) as {
			username: string;
			email: string;
			role?: { type?: string };
			writer_profile?: { documentId?: string; full_name?: string };
		};
		return {
			token: auth.jwt,
			role: (me.role?.type as WorkflowRole) ?? 'writer',
			username: me.username ?? auth.user.username,
			email: me.email ?? auth.user.email,
			profileId: me.writer_profile?.documentId ?? null,
			full_name: me.writer_profile?.full_name ?? null,
		};
	}

	async myArticles(session: WorkflowSession): Promise<WorkflowArticle[]> {
		const data = dataOf(await request('GET', '/api/my-articles', session.token));
		return Array.isArray(data) ? data.map(mapWorkflowArticle) : [];
	}

	async getArticle(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		const data = dataOf(
			await request(
				'GET',
				`/api/articles/${id}?status=draft&populate[author]=true&populate[reviewer]=true&populate[primary_category]=true&populate[categories]=true&populate[tags]=true`,
				session.token,
			),
		);
		return mapWorkflowArticle(data);
	}

	async createArticle(
		session: WorkflowSession,
		input: ArticleContentInput,
	): Promise<WorkflowArticle> {
		const data = dataOf(await request('POST', '/api/articles', session.token, { data: input }));
		return mapWorkflowArticle(data);
	}

	async updateArticle(
		session: WorkflowSession,
		id: string,
		input: ArticleContentInput,
	): Promise<WorkflowArticle> {
		const data = dataOf(
			await request('PUT', `/api/articles/${id}`, session.token, { data: input }),
		);
		return mapWorkflowArticle(data);
	}

	async deleteArticle(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		return mapWorkflowArticle(
			dataOf(await request('DELETE', `/api/articles/${id}`, session.token)),
		);
	}

	async submit(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		return mapWorkflowArticle(
			dataOf(await request('POST', `/api/articles/${id}/submit`, session.token)),
		);
	}

	async startReview(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		return mapWorkflowArticle(
			dataOf(await request('POST', `/api/articles/${id}/start-review`, session.token)),
		);
	}

	async approve(session: WorkflowSession, id: string, notes?: string): Promise<WorkflowArticle> {
		return mapWorkflowArticle(
			dataOf(await request('POST', `/api/articles/${id}/approve`, session.token, { notes })),
		);
	}

	async sendBack(
		session: WorkflowSession,
		id: string,
		feedback: string,
	): Promise<WorkflowArticle> {
		return mapWorkflowArticle(
			dataOf(
				await request('POST', `/api/articles/${id}/send-back`, session.token, { feedback }),
			),
		);
	}

	async publicationProperties(
		session: WorkflowSession,
		id: string,
		input: PublicationPropertiesInput,
	): Promise<WorkflowArticle> {
		return mapWorkflowArticle(
			dataOf(
				await request(
					'PATCH',
					`/api/articles/${id}/publication-properties`,
					session.token,
					{
						data: input,
					},
				),
			),
		);
	}

	async schedule(
		session: WorkflowSession,
		id: string,
		scheduledAt: string,
	): Promise<WorkflowArticle> {
		return mapWorkflowArticle(
			dataOf(
				await request('POST', `/api/articles/${id}/schedule`, session.token, {
					scheduled_at: scheduledAt,
				}),
			),
		);
	}

	async publish(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		return mapWorkflowArticle(
			dataOf(await request('POST', `/api/articles/${id}/publish`, session.token)),
		);
	}

	async archive(session: WorkflowSession, id: string, reason?: string): Promise<WorkflowArticle> {
		return mapWorkflowArticle(
			dataOf(await request('POST', `/api/articles/${id}/archive`, session.token, { reason })),
		);
	}

	async archivedArticles(session: WorkflowSession): Promise<ArchivedArticle[]> {
		const data = dataOf(await request('GET', '/api/archived-articles', session.token));
		return Array.isArray(data) ? data.map(mapArchivedArticle) : [];
	}

	private async queue(session: WorkflowSession, statuses: string[]): Promise<WorkflowArticle[]> {
		const filters = statuses
			.map((status, i) => `filters[review_status][$in][${i}]=${status}`)
			.join('&');
		const data = dataOf(
			await request(
				'GET',
				`/api/articles?status=draft&${filters}&populate[author]=true&populate[reviewer]=true&populate[primary_category]=true&pagination[pageSize]=200`,
				session.token,
			),
		);
		return Array.isArray(data) ? data.map(mapWorkflowArticle) : [];
	}

	async reviewQueue(session: WorkflowSession): Promise<WorkflowArticle[]> {
		return this.queue(session, ['pending_review', 'in_review']);
	}

	async publicationQueue(session: WorkflowSession): Promise<WorkflowArticle[]> {
		return this.queue(session, ['approved', 'scheduled', 'published']);
	}

	async history(session: WorkflowSession, id: string): Promise<ArticleHistory> {
		return mapHistory(
			dataOf(await request('GET', `/api/articles/${id}/history`, session.token)),
		);
	}

	async myActivities(session: WorkflowSession): Promise<ActivityFeed> {
		return mapActivityFeed(
			dataOf(await request('GET', '/api/my-activities', session.token)),
			'writer',
		);
	}

	async reviewActivities(session: WorkflowSession): Promise<ActivityFeed> {
		return mapActivityFeed(
			dataOf(await request('GET', '/api/review-activities', session.token)),
			'cfp',
		);
	}

	async publicationActivities(session: WorkflowSession): Promise<ActivityFeed> {
		return mapActivityFeed(
			dataOf(await request('GET', '/api/publication-activities', session.token)),
			'admin',
		);
	}

	async listUsers(session: WorkflowSession): Promise<ManagedUser[]> {
		const data = dataOf(await request('GET', '/api/manage/users', session.token));
		return Array.isArray(data) ? data.map(mapManagedUser) : [];
	}

	async createUser(session: WorkflowSession, input: ManageUserInput): Promise<ManagedUser> {
		return mapManagedUser(
			dataOf(await request('POST', '/api/manage/users', session.token, input)),
		);
	}

	async updateUser(
		session: WorkflowSession,
		id: number,
		input: ManageUserInput,
	): Promise<ManagedUser> {
		return mapManagedUser(
			dataOf(await request('PATCH', `/api/manage/users/${id}`, session.token, input)),
		);
	}

	async listCategories(): Promise<WorkflowCategory[]> {
		const data = dataOf(
			await request(
				'GET',
				'/api/categories?fields[0]=name&fields[1]=slug&pagination[pageSize]=200',
				null,
			),
		);
		return Array.isArray(data) ? data.map(mapNameSlug) : [];
	}

	async listTags(): Promise<WorkflowTag[]> {
		const data = dataOf(
			await request(
				'GET',
				'/api/tags?fields[0]=name&fields[1]=slug&pagination[pageSize]=200',
				null,
			),
		);
		return Array.isArray(data) ? data.map(mapNameSlug) : [];
	}
}
