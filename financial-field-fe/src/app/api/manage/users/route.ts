import { type NextRequest } from 'next/server';

import type { ManageUserInput } from '@/lib/workflow/client';
import { localClient } from '@/lib/workflow/local/client';
import { ok, withSession } from '@/lib/workflow/local/http';

export async function GET(request: NextRequest) {
	return withSession(request, async (session) => ok(await localClient.listUsers(session)));
}

export async function POST(request: NextRequest) {
	const body = (await request.json().catch(() => ({}))) as ManageUserInput;
	return withSession(request, async (session) => ok(await localClient.createUser(session, body)));
}
