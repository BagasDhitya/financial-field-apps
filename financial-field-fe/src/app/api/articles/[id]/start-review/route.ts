import { type NextRequest } from 'next/server';

import { localClient } from '@/lib/workflow/local/client';
import { ok, withSession } from '@/lib/workflow/local/http';

type Props = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Props) {
	const { id } = await params;
	return withSession(request, async (session) => ok(await localClient.startReview(session, id)));
}
