import { type NextRequest } from 'next/server';

import { localClient } from '@/lib/workflow/local/client';
import { ok, withSession } from '@/lib/workflow/local/http';

type Props = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Props) {
	const { id } = await params;
	const body = (await request.json().catch(() => ({}))) as {
		scheduled_at?: string;
		data?: { scheduled_at?: string };
	};
	const scheduledAt = String(body.scheduled_at ?? body.data?.scheduled_at ?? '');
	return withSession(request, async (session) =>
		ok(await localClient.schedule(session, id, scheduledAt)),
	);
}
