import { NextResponse, type NextRequest } from 'next/server';

import { usesLocalCms } from '@/lib/cms/client';
import { localCmsResponse } from '@/lib/cms/local/handler';
import { localClient } from '@/lib/workflow/local/client';
import { ok, withSession } from '@/lib/workflow/local/http';
import type { ArticleContentInput } from '@/lib/workflow/types';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/** GET /api/articles: the local content API (delegated unchanged from the catch-all). */
export async function GET(request: NextRequest) {
	if (!usesLocalCms) {
		return NextResponse.json(
			{
				data: null,
				error: { status: 404, name: 'NotFoundError', message: 'Not Found', details: {} },
			},
			{ status: 404, headers: HEADERS },
		);
	}
	const { status, body } = localCmsResponse('/articles', request.nextUrl.search);
	return NextResponse.json(body, { status, headers: HEADERS });
}

/** POST /api/articles: a writer creates a draft. */
export async function POST(request: NextRequest) {
	const body = (await request.json().catch(() => ({}))) as { data?: ArticleContentInput };
	return withSession(request, async (session) =>
		ok(await localClient.createArticle(session, body.data ?? {})),
	);
}
