import { type NextRequest } from 'next/server';

import type { ManageUserInput } from '@/lib/workflow/client';
import { localClient } from '@/lib/workflow/local/client';
import { ok, withSession } from '@/lib/workflow/local/http';

type Props = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Props) {
	const { id } = await params;
	const body = (await request.json().catch(() => ({}))) as ManageUserInput;
	return withSession(request, async (session) =>
		ok(await localClient.updateUser(session, Number(id), body)),
	);
}
