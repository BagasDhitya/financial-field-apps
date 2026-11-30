import type { ReactNode } from 'react';

import { DashboardShell } from '@/features/dashboard/DashboardShell';

/** The signed-in dashboard pages, in the dashboard frame (ADR-0027). */
export default function DashboardAppLayout({ children }: { children: ReactNode }) {
	return <DashboardShell>{children}</DashboardShell>;
}
