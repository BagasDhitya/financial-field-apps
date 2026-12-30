import { type NextRequest } from 'next/server';

import { localClient } from '@/lib/workflow/local/client';
import { fail, raw } from '@/lib/workflow/local/http';

/** POST /api/auth/local: the local copy's sign-in, mirroring users-permissions. */
export async function POST(request: NextRequest) {
	try {
		const body = (await request.json().catch(() => ({}))) as {
			identifier?: string;
			password?: string;
		};
		const session = await localClient.login({
			identifier: String(body.identifier ?? ''),
			password: String(body.password ?? ''),
		});
		return raw({
			jwt: session.token,
			user: { username: session.username, email: session.email, role: session.role },
		});
	} catch (error) {
		return fail(error);
	}
}
