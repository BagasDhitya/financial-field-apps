import { type NextRequest } from 'next/server';

import { localClient } from '@/lib/workflow/local/client';
import { ok, withSession } from '@/lib/workflow/local/http';

export async function GET(request: NextRequest) {
	return withSession(request, async (session) =>
		ok(await localClient.publicationActivities(session)),
	);
}
