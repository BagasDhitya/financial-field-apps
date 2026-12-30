import { cookies } from 'next/headers';

import { dashboardSessionCookie } from '@/lib/dashboard-auth';
import { dashboardRoleConfig, readValidRoleSession } from '@/lib/dashboard-roles';
import { env } from '@/lib/env';

import { localSessionForRole } from './local/client';
import type { WorkflowSession } from './types';

/**
 * The workflow session for the signed-in dashboard user. The role comes from
 * the signed session cookie (dashboard-roles.ts). Against the local workflow
 * copy the profile is read from the seed account; against the CMS the JWT
 * would be held in a server session keyed by this cookie, which is groundwork,
 * not wired here. The proxy has already refused
 * any dashboard path without a valid session, so pages can treat null as a
 * race and send the caller to sign in.
 */
export async function currentWorkflowSession(): Promise<WorkflowSession | null> {
	const store = await cookies();
	const token = store.get(dashboardSessionCookie(env.siteUrl).name)?.value;
	const valid = readValidRoleSession(token, dashboardRoleConfig());
	if (!valid) {
		return null;
	}
	return localSessionForRole(valid.role, valid.user);
}
