import { NextResponse, type NextRequest } from 'next/server';

import { usesLocalCms } from '@/lib/cms/client';
import { localCmsResponse } from '@/lib/cms/local/handler';
import { localClient } from '@/lib/workflow/local/client';
import { ok, withSession } from '@/lib/workflow/local/http';
import type { ArticleContentInput } from '@/lib/workflow/types';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

const HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/** GET /api/articles/:id: the local content API (delegated unchanged from the catch-all). */
export async function GET(request: NextRequest, { params }: Props) {
	const { id } = await params;
	if (!usesLocalCms) {
		return NextResponse.json(
			{
				data: null,
				error: { status: 404, name: 'NotFoundError', message: 'Not Found', details: {} },
			},
			{ status: 404, headers: HEADERS },
		);
	}
	const { status, body } = localCmsResponse(`/articles/${id}`, request.nextUrl.search);
	return NextResponse.json(body, { status, headers: HEADERS });
}

/** PUT /api/articles/:id: a writer edits a draft or a revision_required article (workflow). */
export async function PUT(request: NextRequest, { params }: Props) {
	const { id } = await params;
	const body = (await request.json().catch(() => ({}))) as { data?: ArticleContentInput };
	return withSession(request, async (session) =>
		ok(await localClient.updateArticle(session, id, body.data ?? {})),
	);
}

/** DELETE /api/articles/:id: a writer deletes a draft they own (workflow). */
export async function DELETE(request: NextRequest, { params }: Props) {
	const { id } = await params;
	return withSession(request, async (session) =>
		ok(await localClient.deleteArticle(session, id)),
	);
}
