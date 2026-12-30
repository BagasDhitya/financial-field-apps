'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { routes } from '@/lib/routes';
import { WorkflowError } from '@/lib/workflow/errors';
import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';
import type {
	ArticleContentInput,
	PublicationPropertiesInput,
	WorkflowSession,
} from '@/lib/workflow/types';

import type { ActionState } from './action-state';

const NO_SESSION = 'Sesi berakhir. Silakan masuk kembali.';

async function session(): Promise<WorkflowSession | null> {
	return currentWorkflowSession();
}

/** Turns a thrown WorkflowError into a form message; rethrows redirects. */
function toState(error: unknown): ActionState {
	if (error instanceof WorkflowError) {
		return { error: error.message, ok: false };
	}
	throw error;
}

/** Refreshes the dashboard and the public pages a publish or archive can change. */
function revalidatePublic(): void {
	revalidatePath('/dashboard', 'layout');
	revalidatePath('/', 'layout');
}

function splitSources(raw: string): string {
	return raw
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean)
		.join('\n');
}

/** One paragraph per non-empty line: the fallback when the body is not Blocks JSON. */
function textToBlocks(raw: string): readonly Record<string, unknown>[] {
	return raw
		.split(/\n{2,}/)
		.map((para) => para.trim())
		.filter(Boolean)
		.map((para) => ({ type: 'paragraph', children: [{ type: 'text', text: para }] }));
}

/**
 * The body as Strapi Blocks. The rich editor (RichBody) submits serialized
 * Blocks JSON; anything else (a paste, a client without JS) is treated as plain
 * text, one paragraph per line, so a draft is never lost.
 */
function bodyToBlocks(raw: string): readonly Record<string, unknown>[] {
	const text = raw.trim();
	if (text.startsWith('[')) {
		try {
			const parsed: unknown = JSON.parse(text);
			if (Array.isArray(parsed)) {
				return parsed as readonly Record<string, unknown>[];
			}
		} catch {
			// Not JSON after all; fall through to the plain-text reading.
		}
	}
	return textToBlocks(raw);
}

function contentInput(formData: FormData): ArticleContentInput {
	return {
		title: String(formData.get('title') ?? '').trim(),
		lead_text: String(formData.get('lead_text') ?? '').trim(),
		source_reference: splitSources(String(formData.get('sources') ?? '')),
		content: bodyToBlocks(String(formData.get('content') ?? '')),
		primary_category: String(formData.get('primary_category') ?? '') || null,
	};
}

export async function createArticleAction(
	_prev: ActionState,
	formData: FormData,
): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	let id: string;
	try {
		const article = await workflowClient().createArticle(workflow, contentInput(formData));
		id = article.documentId;
	} catch (error) {
		return toState(error);
	}
	revalidatePath(routes.dashboard.articles(), 'page');
	redirect(routes.dashboard.article(id));
}

export async function saveDraftAction(
	_prev: ActionState,
	formData: FormData,
): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	try {
		await workflowClient().updateArticle(workflow, id, contentInput(formData));
	} catch (error) {
		return toState(error);
	}
	revalidatePath(routes.dashboard.article(id), 'page');
	return { error: null, ok: true };
}

export async function submitAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	try {
		await workflowClient().submit(workflow, id);
	} catch (error) {
		return toState(error);
	}
	revalidatePath(routes.dashboard.articles(), 'page');
	redirect(routes.dashboard.articles());
}

export async function startReviewAction(
	_prev: ActionState,
	formData: FormData,
): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	try {
		await workflowClient().startReview(workflow, id);
	} catch (error) {
		// Already in review (opened by another CFP) is fine; carry on to the article.
		if (!(error instanceof WorkflowError) || error.status !== 400) {
			return toState(error);
		}
	}
	redirect(routes.dashboard.reviewArticle(id));
}

export async function approveAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	const notes = String(formData.get('notes') ?? '').trim();
	try {
		await workflowClient().approve(workflow, id, notes);
	} catch (error) {
		return toState(error);
	}
	revalidatePath(routes.dashboard.review(), 'page');
	redirect(routes.dashboard.review());
}

export async function sendBackAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	const feedback = String(formData.get('feedback') ?? '').trim();
	try {
		await workflowClient().sendBack(workflow, id, feedback);
	} catch (error) {
		return toState(error);
	}
	revalidatePath(routes.dashboard.review(), 'page');
	redirect(routes.dashboard.review());
}

function publicationInput(formData: FormData): PublicationPropertiesInput {
	const input: PublicationPropertiesInput = {};
	const set = <K extends keyof PublicationPropertiesInput>(
		key: K,
		value: PublicationPropertiesInput[K],
	) => {
		input[key] = value;
	};
	if (formData.has('slug')) {
		set('slug', String(formData.get('slug') ?? '').trim());
	}
	if (formData.has('primary_category')) {
		set('primary_category', String(formData.get('primary_category') ?? '') || null);
	}
	if (formData.has('seo_title')) {
		set('seo_title', String(formData.get('seo_title') ?? '').trim());
	}
	if (formData.has('meta_description')) {
		set('meta_description', String(formData.get('meta_description') ?? '').trim());
	}
	if (formData.has('page_type')) {
		set(
			'page_type',
			String(formData.get('page_type') ?? 'non_seo_page') as 'seo_page' | 'non_seo_page',
		);
	}
	if (formData.has('post_date')) {
		set('post_date', isoOrNull(formData.get('post_date')));
	}
	if (formData.has('revision_date')) {
		set('revision_date', isoOrNull(formData.get('revision_date')));
	}
	if (formData.has('latest_check_date')) {
		set('latest_check_date', isoOrNull(formData.get('latest_check_date')));
	}
	const related = formData.getAll('related_articles').map(String).filter(Boolean);
	if (related.length > 0) {
		set('related_articles', related);
	}
	return input;
}

function isoOrNull(value: FormDataEntryValue | null): string | null {
	const text = String(value ?? '').trim();
	if (!text) {
		return null;
	}
	const date = new Date(text);
	return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function savePublicationAction(
	_prev: ActionState,
	formData: FormData,
): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	try {
		await workflowClient().publicationProperties(workflow, id, publicationInput(formData));
	} catch (error) {
		return toState(error);
	}
	revalidatePublic();
	return { error: null, ok: true };
}

export async function setPlacementAction(
	_prev: ActionState,
	formData: FormData,
): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	const placement = String(formData.get('placement') ?? 'none');
	const input: PublicationPropertiesInput = {
		is_main_banner: placement === 'banner',
		is_editorial_pick: placement === 'pick',
	};
	if (placement === 'banner') {
		input.banner_title = String(formData.get('banner_title') ?? '').trim() || null;
		input.banner_lead_text = String(formData.get('banner_lead_text') ?? '').trim() || null;
	}
	try {
		await workflowClient().publicationProperties(workflow, id, input);
	} catch (error) {
		return toState(error);
	}
	revalidatePublic();
	return { error: null, ok: true };
}

export async function scheduleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	const when = isoOrNull(formData.get('scheduled_at'));
	if (!when) {
		return { error: 'Tanggal dan waktu jadwal wajib diisi.', ok: false };
	}
	try {
		await workflowClient().schedule(workflow, id, when);
	} catch (error) {
		return toState(error);
	}
	revalidatePublic();
	return { error: null, ok: true };
}

export async function publishAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	try {
		await workflowClient().publish(workflow, id);
	} catch (error) {
		return toState(error);
	}
	revalidatePublic();
	redirect(routes.dashboard.publication());
}

export async function archiveAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = String(formData.get('id') ?? '');
	const reason = String(formData.get('reason') ?? '').trim();
	try {
		await workflowClient().archive(workflow, id, reason);
	} catch (error) {
		return toState(error);
	}
	revalidatePublic();
	redirect(routes.dashboard.archive());
}

export async function createUserAction(
	_prev: ActionState,
	formData: FormData,
): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	try {
		await workflowClient().createUser(workflow, {
			email: String(formData.get('email') ?? '').trim(),
			password: String(formData.get('password') ?? ''),
			role: String(formData.get('role') ?? 'writer') as 'writer' | 'cfp',
			full_name: String(formData.get('full_name') ?? '').trim(),
		});
	} catch (error) {
		return toState(error);
	}
	revalidatePath(routes.dashboard.users(), 'page');
	return { error: null, ok: true };
}

export async function updateUserAction(
	_prev: ActionState,
	formData: FormData,
): Promise<ActionState> {
	const workflow = await session();
	if (!workflow) {
		return { error: NO_SESSION, ok: false };
	}
	const id = Number(formData.get('id') ?? 0);
	try {
		await workflowClient().updateUser(workflow, id, {
			blocked: formData.get('blocked') === 'true',
		});
	} catch (error) {
		return toState(error);
	}
	revalidatePath(routes.dashboard.users(), 'page');
	return { error: null, ok: true };
}
