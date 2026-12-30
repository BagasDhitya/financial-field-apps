import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { routes } from '@/lib/routes';
import { currentWorkflowSession } from '@/lib/workflow/session';

import { DashboardShell } from '@/features/dashboard/DashboardShell';

/**
 * Every screen here reads the session cookie to know the role, so nothing in
 * this segment may be prerendered or cached. Without this a page that asks to
 * be statically generated fails at request time with DYNAMIC_SERVER_USAGE.
 */
export const dynamic = 'force-dynamic';

/** The signed-in dashboard pages, in the dashboard frame. */
export default async function DashboardAppLayout({ children }: { children: ReactNode }) {
	const session = await currentWorkflowSession();
	// The proxy already gates; this covers a cookie that lapses between the two.
	if (!session) {
		redirect(routes.dashboard.login());
	}
	return (
		<DashboardShell role={session.role} username={session.username}>
			{children}
		</DashboardShell>
	);
}
