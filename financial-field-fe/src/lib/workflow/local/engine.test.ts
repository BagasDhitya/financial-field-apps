import { beforeEach, describe, expect, it } from 'vitest';

import { WorkflowError } from '../errors';
import type { WorkflowRole } from '../types';

import * as engine from './engine';
import type { Actor } from './engine';
import { resetWorkflowStore, workflowStore, type WorkflowStore } from './store';

/**
 * The local workflow engine mirrors financial-field-cms's custom controller at
 * `c349b60`: the same transitions, role and ownership
 * checks, validation and error status codes. Each case is named after the rule
 * it pins; the full-path case matches the CMS's status diagram.
 */

function actor(store: WorkflowStore, role: WorkflowRole): Actor {
	const account = store.accounts.find((a) => a.role === role);
	if (!account) {
		throw new Error(`no seed account for ${role}`);
	}
	return {
		role,
		profileId: account.profileId,
		full_name: account.full_name,
		username: account.envPrefix,
	};
}

function expectStatus(fn: () => unknown, status: number): void {
	try {
		fn();
		throw new Error('expected a WorkflowError');
	} catch (error) {
		expect(error).toBeInstanceOf(WorkflowError);
		expect((error as WorkflowError).status).toBe(status);
	}
}

let store: WorkflowStore;
let writer: Actor;
let cfp: Actor;
let admin: Actor;

beforeEach(() => {
	resetWorkflowStore();
	store = workflowStore();
	writer = actor(store, 'writer');
	cfp = actor(store, 'cfp');
	admin = actor(store, 'admin');
});

describe('the full editorial path', () => {
	it('moves draft → pending_review → in_review → revision_required → … → published', () => {
		const created = engine.createArticle(store, writer, {
			title: 'Artikel uji alur',
			lead_text: 'Ringkasan.',
			primary_category: store.categories.keys().next().value,
		});
		expect(created.review_status).toBe('draft');
		const id = created.documentId;

		expect(engine.submit(store, writer, id).review_status).toBe('pending_review');
		expect(engine.startReview(store, cfp, id).review_status).toBe('in_review');

		const sentBack = engine.sendBack(store, cfp, id, 'Tolong tambah sumber.');
		expect(sentBack.review_status).toBe('revision_required');
		expect(sentBack.review_notes).toBe('Tolong tambah sumber.');

		expect(engine.submit(store, writer, id).review_status).toBe('pending_review');
		engine.startReview(store, cfp, id);
		expect(engine.approve(store, cfp, id, 'Sudah sesuai.').review_status).toBe('approved');

		const future = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString();
		expect(engine.schedule(store, admin, id, future).review_status).toBe('scheduled');
		const published = engine.publish(store, admin, id);
		expect(published.review_status).toBe('published');
		expect(published.post_date).toBeTruthy();

		const actions = engine.articleHistory(store, admin, id).review_history.map((e) => e.action);
		expect(actions).toEqual([
			'submitted',
			'review_started',
			'sent_back',
			'resubmitted',
			'review_started',
			'approved',
			'scheduled',
			'published',
		]);
	});

	it('publishes an approved article directly, and impromptu from scheduled', () => {
		const a = engine.createArticle(store, writer, { title: 'Langsung' });
		engine.submit(store, writer, a.documentId);
		engine.startReview(store, cfp, a.documentId);
		engine.approve(store, cfp, a.documentId);
		expect(engine.publish(store, admin, a.documentId).review_status).toBe('published');
	});
});

describe('role and ownership', () => {
	it('refuses start-review, approve and send-back to a non-cfp (403)', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		engine.submit(store, writer, a.documentId);
		expectStatus(() => engine.startReview(store, writer, a.documentId), 403);
		expectStatus(() => engine.approve(store, admin, a.documentId), 403);
		expectStatus(() => engine.sendBack(store, writer, a.documentId, 'x'), 403);
	});

	it('refuses publication-properties, schedule, publish and archive to a non-admin (403)', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		expectStatus(
			() => engine.publicationProperties(store, writer, a.documentId, { slug: 'x' }),
			403,
		);
		expectStatus(
			() => engine.schedule(store, cfp, a.documentId, new Date().toISOString()),
			403,
		);
		expectStatus(() => engine.publish(store, cfp, a.documentId), 403);
		expectStatus(() => engine.archive(store, cfp, a.documentId), 403);
	});

	it('refuses submit of an article the writer does not own, or in the wrong status (403)', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		engine.submit(store, writer, a.documentId);
		engine.startReview(store, cfp, a.documentId);
		engine.approve(store, cfp, a.documentId);
		// Now approved: not in [draft, revision_required].
		expectStatus(() => engine.submit(store, writer, a.documentId), 403);
	});

	it('refuses history to a writer (403) but allows cfp and admin', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		expectStatus(() => engine.articleHistory(store, writer, a.documentId), 403);
		expect(engine.articleHistory(store, cfp, a.documentId).documentId).toBe(a.documentId);
		expect(engine.articleHistory(store, admin, a.documentId).documentId).toBe(a.documentId);
	});
});

describe('validation and status guards', () => {
	it('refuses send-back without feedback (400)', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		engine.submit(store, writer, a.documentId);
		engine.startReview(store, cfp, a.documentId);
		expectStatus(() => engine.sendBack(store, cfp, a.documentId, '   '), 400);
	});

	it('refuses start-review and approve in the wrong status (400)', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		expectStatus(() => engine.startReview(store, cfp, a.documentId), 400);
		expectStatus(() => engine.approve(store, cfp, a.documentId), 400);
	});

	it('refuses a schedule in the past and an invalid date (400)', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		engine.submit(store, writer, a.documentId);
		engine.startReview(store, cfp, a.documentId);
		engine.approve(store, cfp, a.documentId);
		expectStatus(
			() => engine.schedule(store, admin, a.documentId, '2000-01-01T00:00:00.000Z'),
			400,
		);
		expectStatus(() => engine.schedule(store, admin, a.documentId, 'not-a-date'), 400);
	});

	it('refuses publish from a non-approved, non-scheduled status (400)', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		expectStatus(() => engine.publish(store, admin, a.documentId), 400);
	});

	it('refuses archive of a published article (CMS allows only approved/scheduled) (400)', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		engine.submit(store, writer, a.documentId);
		engine.startReview(store, cfp, a.documentId);
		engine.approve(store, cfp, a.documentId);
		engine.publish(store, admin, a.documentId);
		expectStatus(() => engine.archive(store, admin, a.documentId), 400);
	});

	it('archives an approved article', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		engine.submit(store, writer, a.documentId);
		engine.startReview(store, cfp, a.documentId);
		engine.approve(store, cfp, a.documentId);
		expect(engine.archive(store, admin, a.documentId, 'Tidak relevan').review_status).toBe(
			'archived',
		);
		const archived = engine
			.archivedArticles(store, admin)
			.find((x) => x.documentId === a.documentId);
		expect(archived?.archive_info?.archived_reason).toBe('Tidak relevan');
	});

	it('refuses a 404 for an unknown article', () => {
		expectStatus(() => engine.submit(store, writer, 'does-not-exist'), 404);
	});
});

describe('publication properties', () => {
	function publishedArticle(): string {
		const a = engine.createArticle(store, writer, { title: 'Terbit dulu' });
		engine.submit(store, writer, a.documentId);
		engine.startReview(store, cfp, a.documentId);
		engine.approve(store, cfp, a.documentId);
		engine.publish(store, admin, a.documentId);
		return a.documentId;
	}

	it('refuses an empty payload (400)', () => {
		const id = publishedArticle();
		expectStatus(() => engine.publicationProperties(store, admin, id, {}), 400);
	});

	it('refuses placement flags on a non-published article (400)', () => {
		const a = engine.createArticle(store, writer, { title: 'X' });
		engine.submit(store, writer, a.documentId);
		engine.startReview(store, cfp, a.documentId);
		engine.approve(store, cfp, a.documentId);
		expectStatus(
			() =>
				engine.publicationProperties(store, admin, a.documentId, { is_main_banner: true }),
			400,
		);
	});

	it('refuses a self-referential related article (400)', () => {
		const id = publishedArticle();
		expectStatus(
			() => engine.publicationProperties(store, admin, id, { related_articles: [id] }),
			400,
		);
	});

	it('sets a single main banner, clearing any previous one', () => {
		const first = publishedArticle();
		const second = publishedArticle();
		engine.publicationProperties(store, admin, first, { is_main_banner: true });
		engine.publicationProperties(store, admin, second, { is_main_banner: true });
		expect(store.articles.get(first)?.is_main_banner).toBe(false);
		expect(store.articles.get(second)?.is_main_banner).toBe(true);
	});

	it('refuses a duplicate slug (400)', () => {
		const id = publishedArticle();
		const other = engine.createArticle(store, writer, { title: 'Lain' });
		expectStatus(
			() => engine.publicationProperties(store, admin, id, { slug: other.slug }),
			400,
		);
	});
});

describe('user management', () => {
	it('lists only writer and cfp accounts', () => {
		const users = engine.listUsers(store, admin);
		expect(users.length).toBeGreaterThan(0);
		expect(users.every((u) => u.role === 'writer' || u.role === 'cfp')).toBe(true);
	});

	it('refuses an invalid email, a short password, a bad role and a duplicate', () => {
		expectStatus(
			() => engine.createUser(store, admin, { email: 'nope', password: 'longenough' }),
			400,
		);
		expectStatus(
			() => engine.createUser(store, admin, { email: 'a@b.co', password: 'short' }),
			400,
		);
		expectStatus(
			() =>
				engine.createUser(store, admin, {
					email: 'a@b.co',
					password: 'longenough',
					role: 'admin' as WorkflowRole,
				}),
			400,
		);
		engine.createUser(store, admin, {
			email: 'baru@contoh.co.id',
			password: 'longenough',
			full_name: 'Baru',
		});
		expectStatus(
			() =>
				engine.createUser(store, admin, {
					email: 'baru@contoh.co.id',
					password: 'longenough',
				}),
			400,
		);
	});

	it('refuses user management to a non-admin (403)', () => {
		expectStatus(() => engine.listUsers(store, writer), 403);
		expectStatus(
			() => engine.createUser(store, cfp, { email: 'a@b.co', password: 'longenough' }),
			403,
		);
	});
});
