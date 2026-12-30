/**
 * The HTTP surface of the local workflow copy. The route handlers under
 * src/app/api mirror the CMS's paths so the same request works against the
 * local copy or the CMS, which the contract check relies on. Auth is a Bearer
 * token: the role-session token the local login issues
 * (dashboard-roles.ts), verified here into the actor. Errors come back in
 * Strapi's shape and status.
 */

import { NextResponse, type NextRequest } from 'next/server';

import { dashboardRoleConfig, readValidRoleSession } from '@/lib/dashboard-roles';

import { WorkflowError, errorBody, unauthorized } from '../errors';
import type { WorkflowSession } from '../types';

import { localSessionForRole } from './client';

const HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } as const;

/** The session a Bearer token stands for, or null when missing or invalid. */
export function sessionFromRequest(request: NextRequest): WorkflowSession | null {
	const header = request.headers.get('authorization') ?? '';
	const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
	if (!token) {
		return null;
	}
	const valid = readValidRoleSession(token, dashboardRoleConfig());
	if (!valid) {
		return null;
	}
	const session = localSessionForRole(valid.role, valid.user);
	return { ...session, token };
}

/** A 2xx JSON body in Strapi's `{ data }` shape. */
export function ok(data: unknown, status = 200): NextResponse {
	return NextResponse.json({ data }, { status, headers: HEADERS });
}

/** A JSON body already in its final shape (e.g. activity feeds that are not wrapped twice). */
export function raw(body: unknown, status = 200): NextResponse {
	return NextResponse.json(body, { status, headers: HEADERS });
}

/** Turns a WorkflowError into its Strapi response; rethrows anything else. */
export function fail(error: unknown): NextResponse {
	if (error instanceof WorkflowError) {
		return NextResponse.json(errorBody(error), { status: error.status, headers: HEADERS });
	}
	throw error;
}

/**
 * Runs a handler that needs a session: 401 when the Bearer token is missing or
 * invalid, the handler's result otherwise, and a WorkflowError as its status.
 */
export async function withSession(
	request: NextRequest,
	handler: (session: WorkflowSession) => Promise<NextResponse>,
): Promise<NextResponse> {
	const session = sessionFromRequest(request);
	if (!session) {
		return fail(unauthorized());
	}
	try {
		return await handler(session);
	} catch (error) {
		return fail(error);
	}
}
