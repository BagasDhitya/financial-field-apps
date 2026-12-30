import { type NextRequest } from 'next/server';

import { localClient } from '@/lib/workflow/local/client';
import { ok, withSession } from '@/lib/workflow/local/http';
import type { PublicationPropertiesInput } from '@/lib/workflow/types';

type Props = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Props) {
	const { id } = await params;
	const body = (await request.json().catch(() => ({}))) as { data?: PublicationPropertiesInput };
	return withSession(request, async (session) =>
		ok(await localClient.publicationProperties(session, id, body.data ?? {})),
	);
}
