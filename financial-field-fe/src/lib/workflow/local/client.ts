/**
 * The local WorkflowClient: the CMS's workflow run
 * in process against the in-memory store, for the dashboard on the hardcoded
 * data. It converts a session into the engine's actor and calls the engine,
 * which answers exactly as the CMS would. Scheduled articles that are due are
 * published on each read, mirroring the CMS's cron.
 */

import {
	createRoleSession,
	dashboardRoleConfig,
	resolveDashboardLogin,
	type DashboardRole,
} from '@/lib/dashboard-roles';

import type { ArticleHistory, ManageUserInput, WorkflowClient } from '../client';
import { badRequest } from '../errors';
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

import type { Actor } from './engine';
import * as engine from './engine';
import { runDuePublications, shapeArticle } from './engine';
import { workflowStore, type StoreAccount, type WorkflowStore } from './store';

/** The store account for a role, or undefined when none is seeded. */
function account(store: WorkflowStore, role: WorkflowRole): StoreAccount | undefined {
	return store.accounts.find((a) => a.role === role);
}

/** A session for a role for in-process dashboard use (no token needed). */
export function localSessionForRole(role: DashboardRole, username: string): WorkflowSession {
	const store = workflowStore();
	const acc = account(store, role);
	return {
		token: '',
		role,
		username,
		email: '',
		profileId: acc?.profileId ?? null,
		full_name: acc?.full_name ?? null,
	};
}

function actorOf(session: WorkflowSession): Actor {
	return {
		role: session.role,
		profileId: session.profileId,
		full_name: session.full_name,
		username: session.username,
	};
}

export class LocalWorkflowClient implements WorkflowClient {
	private store(): WorkflowStore {
		return workflowStore();
	}

	async login(input: LoginInput): Promise<WorkflowSession> {
		const config = dashboardRoleConfig();
		const role = await resolveDashboardLogin(input.identifier, input.password, config);
		if (!role) {
			throw badRequest('Invalid identifier or password');
		}
		const acc = account(this.store(), role);
		return {
			token: createRoleSession(config, role),
			role,
			username: config.accounts[role].user,
			email: '',
			profileId: acc?.profileId ?? null,
			full_name: acc?.full_name ?? null,
		};
	}

	async myArticles(session: WorkflowSession): Promise<WorkflowArticle[]> {
		const store = this.store();
		runDuePublications(store);
		return engine.myArticles(store, actorOf(session));
	}

	async getArticle(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		return engine.readArticle(this.store(), actorOf(session), id);
	}

	async createArticle(
		session: WorkflowSession,
		input: ArticleContentInput,
	): Promise<WorkflowArticle> {
		return engine.createArticle(this.store(), actorOf(session), input);
	}

	async updateArticle(
		session: WorkflowSession,
		id: string,
		input: ArticleContentInput,
	): Promise<WorkflowArticle> {
		return engine.updateArticle(this.store(), actorOf(session), id, input);
	}

	async deleteArticle(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		return engine.deleteArticle(this.store(), actorOf(session), id);
	}

	async submit(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		return engine.submit(this.store(), actorOf(session), id);
	}

	async startReview(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		return engine.startReview(this.store(), actorOf(session), id);
	}

	async approve(session: WorkflowSession, id: string, notes?: string): Promise<WorkflowArticle> {
		return engine.approve(this.store(), actorOf(session), id, notes);
	}

	async sendBack(
		session: WorkflowSession,
		id: string,
		feedback: string,
	): Promise<WorkflowArticle> {
		return engine.sendBack(this.store(), actorOf(session), id, feedback);
	}

	async publicationProperties(
		session: WorkflowSession,
		id: string,
		input: PublicationPropertiesInput,
	): Promise<WorkflowArticle> {
		return engine.publicationProperties(this.store(), actorOf(session), id, input);
	}

	async schedule(
		session: WorkflowSession,
		id: string,
		scheduledAt: string,
	): Promise<WorkflowArticle> {
		return engine.schedule(this.store(), actorOf(session), id, scheduledAt);
	}

	async publish(session: WorkflowSession, id: string): Promise<WorkflowArticle> {
		return engine.publish(this.store(), actorOf(session), id);
	}

	async archive(session: WorkflowSession, id: string, reason?: string): Promise<WorkflowArticle> {
		return engine.archive(this.store(), actorOf(session), id, reason);
	}

	async archivedArticles(session: WorkflowSession): Promise<ArchivedArticle[]> {
		return engine.archivedArticles(this.store(), actorOf(session));
	}

	async reviewQueue(session: WorkflowSession): Promise<WorkflowArticle[]> {
		const store = this.store();
		runDuePublications(store);
		return engine.reviewQueue(store, actorOf(session));
	}

	async publicationQueue(session: WorkflowSession): Promise<WorkflowArticle[]> {
		const store = this.store();
		runDuePublications(store);
		return engine.publicationQueue(store, actorOf(session));
	}

	async history(session: WorkflowSession, id: string): Promise<ArticleHistory> {
		return engine.articleHistory(this.store(), actorOf(session), id);
	}

	async myActivities(session: WorkflowSession): Promise<ActivityFeed> {
		const store = this.store();
		runDuePublications(store);
		return engine.myActivities(store, actorOf(session));
	}

	async reviewActivities(session: WorkflowSession): Promise<ActivityFeed> {
		const store = this.store();
		runDuePublications(store);
		return engine.reviewActivities(store, actorOf(session));
	}

	async publicationActivities(session: WorkflowSession): Promise<ActivityFeed> {
		const store = this.store();
		runDuePublications(store);
		return engine.publicationActivities(store, actorOf(session));
	}

	async listUsers(session: WorkflowSession): Promise<ManagedUser[]> {
		return engine.listUsers(this.store(), actorOf(session));
	}

	async createUser(session: WorkflowSession, input: ManageUserInput): Promise<ManagedUser> {
		return engine.createUser(this.store(), actorOf(session), input);
	}

	async updateUser(
		session: WorkflowSession,
		id: number,
		input: ManageUserInput,
	): Promise<ManagedUser> {
		return engine.updateUser(this.store(), actorOf(session), id, input);
	}

	async listCategories(): Promise<WorkflowCategory[]> {
		return [...this.store().categories.values()].sort((a, b) => a.name.localeCompare(b.name));
	}

	async listTags(): Promise<WorkflowTag[]> {
		return [...this.store().tags.values()].sort((a, b) => a.name.localeCompare(b.name));
	}
}

/** A shared local client for the HTTP routes and the dashboard's in-process calls. */
export const localClient = new LocalWorkflowClient();

/** For tests and the HTTP routes: shape a stored record by id without a role check. */
export { shapeArticle };
